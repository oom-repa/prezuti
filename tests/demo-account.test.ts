import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, demoAccountByEmail, isDemoOwner, resolveDemoLogin } from "../lib/demo-account.ts";

const strip = (r: ReturnType<typeof resolveDemoLogin>) => ({ email: r.email, password: r.password, role: r.account?.role });

test("ridic.pavel, servis.smichov, provozovatel = řidič, servis, provozovatel s heslem z env", () => {
  assert.deepEqual(DEMO_ACCOUNTS.map((a) => [a.login, a.role]), [["ridic.pavel", "driver"], ["servis.smichov", "shop"], ["provozovatel", "admin"]]);
  assert.deepEqual(strip(resolveDemoLogin("ridic.pavel", "demo", "x")), { email: "demo1@prezuti-demo.cz", password: "x", role: "driver" });
  assert.deepEqual(strip(resolveDemoLogin("servis.smichov", "demo", "x")), { email: "demo2@prezuti-demo.cz", password: "x", role: "shop" });
  assert.deepEqual(strip(resolveDemoLogin(" Provozovatel ", "demo", "x")), { email: "demo3@prezuti-demo.cz", password: "x", role: "admin" });
});

test("přihlašovací jména: role.jméno malými písmeny bez diakritiky, jméno v appce odpovídá", () => {
  for (const a of DEMO_ACCOUNTS) assert.match(a.login, /^[a-z]+(\.[a-z]+)?$/);
  assert.equal(DEMO_ACCOUNTS.find((a) => a.login === "ridic.pavel")?.name.split(" ")[0], "Pavel");
  assert.equal(DEMO_ACCOUNTS.find((a) => a.login === "servis.smichov")?.name, "Pneu Smíchov");
});

test("skryté aliasy: demo = provozovatel, dřívější demo1–demo3", () => {
  assert.deepEqual(strip(resolveDemoLogin("demo", "demo", "smyslene-heslo")), { email: "demo3@prezuti-demo.cz", password: "smyslene-heslo", role: "admin" });
  assert.deepEqual(strip(resolveDemoLogin(" Demo ", "demo", "smyslene-heslo")).role, "admin");
  assert.deepEqual(strip(resolveDemoLogin("demo1", "demo", "x")).role, "driver");
  assert.deepEqual(strip(resolveDemoLogin("demo2", "demo", "x")).role, "shop");
  assert.deepEqual(strip(resolveDemoLogin(" DEMO3 ", "demo", "x")).role, "admin");
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("ridic.pavel", "demo", ""), { email: "ridic.pavel", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "jine", "x"), { email: "demo", password: "jine" });
  assert.deepEqual(resolveDemoLogin("servis.smichov", "jine", "x"), { email: "servis.smichov", password: "jine" });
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
