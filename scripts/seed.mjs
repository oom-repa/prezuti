// Ukázková data a demo účty. Běží samo při produkčním buildu po migracích (vercel-build) a v Dockeru
// při startu; ručně: npm run db:seed. Idempotentní: SQL z lib/seed-data.mjs jen doplní, co chybí, a demo účty
// (lib/demo-users-db.mjs) se založí, jen když chybí.
import pg from "pg";
import { ensureDemoUsers } from "../lib/demo-users-db.mjs";
import { SEED_SQL } from "../lib/seed-data.mjs";

if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log(`seed: přeskočeno (VERCEL_ENV=${process.env.VERCEL_ENV})`);
  process.exit(0);
}

// Přímé spojení, ne přes pooler (stejně jako migrace).
const url = process.env.DATABASE_URL.replace("-pooler.", ".");
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(SEED_SQL);
await client.end();
console.log("seed: ukázková data hotová");

// Demo účty: chyba build neshodí (appka jede dál a účet se zkusí založit při prvním demo přihlášení).
const password = process.env.DEMO_PASSWORD;
if (!password) {
  console.warn("seed: DEMO_PASSWORD není nastavené, demo účty přeskočeny");
} else {
  try {
    for (const { login, created } of await ensureDemoUsers({ connectionString: url, password })) {
      console.log(`seed: demo účet ${login} ${created ? "založen" : "existuje"}`);
    }
  } catch (error) {
    console.warn("seed: demo účty se nepodařilo založit:", error);
  }
}
