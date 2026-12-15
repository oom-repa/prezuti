// „Přegenerovat demo data“: smaže všechna ukázková data a nahraje výchozí sadu znovu (lib/seed-data.mjs,
// data relativně k dnešku). Demo účty pak srovná ensureDemoUsers (volá app/actions.ts → resetDemo).
//
// Ukázková data = servisy ze seedu (`seed-…`) a demo účtů i se vším, co k nim patří (ceník, sloty, rezervace
// i cizích řidičů), a rezervace fiktivních řidičů ze seedu a demo účtů u jiných servisů (jejich sloty se uvolní).
// Nesahá na servisy a rezervace skutečných účtů, zpětnou vazbu ani poptávky.
import pg from "pg";
import { DEMO_SHOP_ID, DEMO_USERS } from "./demo-users.mjs";
import { SEED_SQL } from "./seed-data.mjs";

// $1 = e-maily demo účtů; jejich id jsou v profiles.
const DEMO_IDS = "SELECT user_id FROM profiles WHERE email = ANY($1::text[])";

/** Kroky resetu (před nahráním seedu), v tomto pořadí. Parametry: $1 = e-maily demo účtů, $2 = id demo servisu. */
export const RESET_STEPS = [
  // Rezervace demo a fiktivních řidičů u ostatních servisů: uvolnit slot, pak smazat.
  {
    sql: `UPDATE slots SET status = 'free'
          WHERE status = 'booked' AND id IN (
            SELECT slot_id FROM bookings
            WHERE status <> 'cancelled' AND (driver_id LIKE 'seed-%' OR driver_id IN (${DEMO_IDS})))`,
    withShop: false,
  },
  { sql: `DELETE FROM bookings WHERE driver_id LIKE 'seed-%' OR driver_id IN (${DEMO_IDS})`, withShop: false },
  // Servisy ze seedu a demo účtů; ceník, sloty a rezervace jdou s nimi (ON DELETE CASCADE).
  { sql: `DELETE FROM shops WHERE user_id LIKE 'seed-%' OR user_id IN (${DEMO_IDS}) OR id = $2::uuid`, withShop: true },
];

/**
 * Smaže ukázková data a nahraje výchozí sadu, vše v jedné transakci (při chybě zůstane demo, jak bylo).
 * @param {{ connectionString: string }} options
 * @param {(connectionString: string) => Pick<pg.Client, "connect" | "query" | "end">} [makeClient]
 */
export async function resetDemoData({ connectionString }, makeClient = (cs) => new pg.Client({ connectionString: cs })) {
  const client = makeClient(connectionString);
  await client.connect();
  try {
    await client.query("BEGIN");
    // Stejné zámky jako seed demo účtů a demo servisu, ať se reset nepotká s jejich doplňováním.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('prezuti-demo-users'))");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('prezuti-demo-shop'))");
    const emails = DEMO_USERS.map((u) => u.email);
    for (const step of RESET_STEPS) await client.query(step.sql, step.withShop ? [emails, DEMO_SHOP_ID] : [emails]);
    await client.query(SEED_SQL);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}
