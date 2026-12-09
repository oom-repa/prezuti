// Idempotentní založení demo účtů přímo v Neon Auth (schéma neon_auth v naší databázi).
// Volá ho build (scripts/seed.mjs) a jako pojistku první demo přihlášení (app/api/auth), když účet chybí.
//
// Proč přímý zápis a ne sign-up endpoint: build nepotřebuje síť k Neon Auth ani Origin z trusted domains,
// neprojde blokujícím webhookem (ten u prvního nasazení běží ještě ve staré verzi appky) a e-mail rovnou
// označí jako ověřený. Heslo ukládá ve formátu Better Auth (scrypt N=16384, r=16, p=1, 64 B, `salt:hash`
// v hex) – stejně jako `hashPassword` z @better-auth/utils, test to ověřuje proti knihovně.
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import pg from "pg";
import { DEMO_SHOP_ID, DEMO_USERS } from "./demo-users.mjs";

const SCRYPT = { N: 16384, r: 16, p: 1, dkLen: 64 };

/** @param {string} password @param {string} salt @returns {Promise<Buffer>} */
function scryptKey(password, salt) {
  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, SCRYPT.dkLen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 128 * SCRYPT.N * SCRYPT.r * 2 },
      (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** Hash hesla ve formátu Better Auth. @param {string} password */
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await scryptKey(password, salt)).toString("hex")}`;
}

/** @param {string | null | undefined} hash @param {string} password */
export async function verifyPassword(hash, password) {
  const [salt, key] = (hash ?? "").split(":");
  if (!salt || !key) return false;
  const expected = Buffer.from(key, "hex");
  const actual = await scryptKey(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * Založí chybějící demo účty (uživatel + přihlášení heslem), opraví heslo, když neodpovídá `password`
 * (např. po změně DEMO_PASSWORD), označí e-mail jako ověřený, srovná jméno (i na rezervacích demo řidiče),
 * nastaví roli v `profiles` a demo servisu předá servis ze seedu. Bezpečné spouštět opakovaně i souběžně.
 * @param {{ connectionString: string, password: string }} options
 * @returns {Promise<{ login: string, userId: string, created: boolean }[]>}
 */
export async function ensureDemoUsers({ connectionString, password }) {
  if (!password || password.length < 8) throw new Error("DEMO_PASSWORD chybí nebo má méně než 8 znaků");
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('prezuti-demo-users'))");
    const result = [];
    for (const demo of DEMO_USERS) {
      let created = false;
      let { rows: [user] } = await client.query(
        `SELECT id::text AS id FROM neon_auth."user" WHERE lower(email) = $1`,
        [demo.email],
      );
      if (!user) {
        ({ rows: [user] } = await client.query(
          `INSERT INTO neon_auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
           VALUES ($1, $2, $3, true, now(), now()) RETURNING id::text AS id`,
          [randomUUID(), demo.name, demo.email],
        ));
        created = true;
      } else {
        // Ověřený e-mail a aktuální jméno (účty založené dřív se jmenovaly „Demo …“).
        await client.query(
          `UPDATE neon_auth."user" SET "emailVerified" = true, name = $2, "updatedAt" = now()
           WHERE id::text = $1 AND (NOT "emailVerified" OR name IS DISTINCT FROM $2)`,
          [user.id, demo.name],
        );
      }

      const { rows: [account] } = await client.query(
        `SELECT id::text AS id, password FROM neon_auth.account WHERE "userId"::text = $1 AND "providerId" = 'credential'`,
        [user.id],
      );
      if (!account) {
        await client.query(
          `INSERT INTO neon_auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
           VALUES ($1, $2, 'credential', $3, $4, now(), now())`,
          [randomUUID(), user.id, user.id, await hashPassword(password)],
        );
      } else if (!(await verifyPassword(account.password, password))) {
        await client.query(`UPDATE neon_auth.account SET password = $2, "updatedAt" = now() WHERE id::text = $1`, [
          account.id,
          await hashPassword(password),
        ]);
      }

      await client.query(
        `INSERT INTO profiles (user_id, email, role) VALUES ($1, $2, $3)
         ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, role = EXCLUDED.role`,
        [user.id, demo.email, demo.role],
      );
      if (demo.role === "driver") {
        // Ukázkové rezervace demo řidiče nesou jeho jméno (i ty založené pod dřívějším „Demo řidič“).
        await client.query("UPDATE bookings SET name = $2 WHERE driver_id = $1 AND name IS DISTINCT FROM $2", [user.id, demo.name]);
      }
      if (demo.role === "shop") {
        await client.query("UPDATE shops SET user_id = $2, approved = true WHERE id = $1", [DEMO_SHOP_ID, user.id]);
      }
      result.push({ login: demo.login, userId: user.id, created });
    }
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}
