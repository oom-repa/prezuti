import assert from "node:assert/strict";
import { test } from "node:test";
import { resetDemoData, RESET_STEPS } from "../lib/demo-reset.mjs";
import { DEMO_SHOP_ID, DEMO_USERS } from "../lib/demo-users.mjs";
import { SEED_SQL } from "../lib/seed-data.mjs";

// Bez databáze: falešný klient si zapisuje dotazy.
function fakeClient(failOn?: string) {
  const calls: { text: string; params?: unknown[] }[] = [];
  let ended = false;
  return {
    calls,
    ended: () => ended,
    client: {
      async connect() {},
      async end() {
        ended = true;
      },
      async query(text: string, params?: unknown[]) {
        calls.push({ text, params });
        if (failOn && text.includes(failOn)) throw new Error("chyba");
        return { rows: [] };
      },
    },
  };
}

test("reset smaže demo data a nahraje seed v jedné transakci", async () => {
  const fake = fakeClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await resetDemoData({ connectionString: "x" }, () => fake.client as any);
  const texts = fake.calls.map((c) => c.text);
  assert.equal(texts[0], "BEGIN");
  assert.equal(texts.at(-1), "COMMIT");
  assert.ok(texts.indexOf(SEED_SQL) > texts.indexOf(RESET_STEPS.at(-1)!.sql), "seed až po smazání");
  const shopDelete = fake.calls.find((c) => c.text.startsWith("DELETE FROM shops"))!;
  assert.deepEqual(shopDelete.params, [DEMO_USERS.map((u) => u.email), DEMO_SHOP_ID]);
  assert.ok(fake.ended());
});

test("při chybě se reset vrátí a nic nezmění", async () => {
  const fake = fakeClient("DELETE FROM shops");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await assert.rejects(resetDemoData({ connectionString: "x" }, () => fake.client as any));
  const texts = fake.calls.map((c) => c.text);
  assert.ok(texts.includes("ROLLBACK"));
  assert.ok(!texts.includes("COMMIT"));
  assert.ok(fake.ended());
});

test("výchozí sada nemá testovací zbytky a data jsou relativní k dnešku", () => {
  const values = SEED_SQL.split("\n").filter((line) => !line.trim().startsWith("--")).join("\n");
  assert.doesNotMatch(values, /test|e2e|pokus/i);
  assert.match(values, /now\(\)/);
  assert.doesNotMatch(values, /'20\d\d-\d\d-\d\d/, "žádná pevná data");
});
