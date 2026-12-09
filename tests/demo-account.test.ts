import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, demoAccountByEmail, isDemoOwner, resolveDemoLogin } from "../lib/demo-account.ts";

const strip = (r: ReturnType<typeof resolveDemoLogin>) => ({ email: r.email, password: r.password, role: r.account?.role });

test("demo1–demo3 = řidič, servis, provozovatel s heslem z env", () => {
  assert.deepEqual(DEMO_ACCOUNTS.map((a) => [a.login, a.role]), [["demo1", "driver"], ["demo2", "shop"], ["demo3", "admin"]]);
  assert.deepEqual(strip(resolveDemoLogin("demo1", "demo", "x")), { email: "demo1@prezuti-demo.cz", password: "x", role: "driver" });
  assert.deepEqual(strip(resolveDemoLogin("demo2", "demo", "x")), { email: "demo2@prezuti-demo.cz", password: "x", role: "shop" });
  assert.deepEqual(strip(resolveDemoLogin(" DEMO3 ", "demo", "x")), { email: "demo3@prezuti-demo.cz", password: "x", role: "admin" });
});

test("starší demo / demo = provozovatel", () => {
  assert.deepEqual(strip(resolveDemoLogin("demo", "demo", "smyslene-heslo")), { email: "demo3@prezuti-demo.cz", password: "smyslene-heslo", role: "admin" });
  assert.deepEqual(strip(resolveDemoLogin(" Demo ", "demo", "smyslene-heslo")).role, "admin");
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo1", "demo", ""), { email: "demo1", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "jine", "x"), { email: "demo", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo2", "jine", "x"), { email: "demo2", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo4", "demo", "x"), { email: "demo4", password: "demo" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", "x"), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("demo účet podle e-mailu a vlastník ukázkových dat", () => {
  assert.equal(demoAccountByEmail("DEMO2@prezuti-demo.cz")?.role, "shop");
  assert.equal(demoAccountByEmail("jan@firma.cz"), undefined);
  assert.equal(isDemoOwner("seed-shop-1", new Set()), true);
  assert.equal(isDemoOwner("u-demo", new Set(["u-demo"])), true);
  assert.equal(isDemoOwner("u-skutecny", new Set(["u-demo"])), false);
});
