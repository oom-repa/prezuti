import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, DEMO_EMAIL, demoAccountByEmail, isDemoOwner, resolveDemoLogin } from "../lib/demo-account.ts";

const strip = (r: ReturnType<typeof resolveDemoLogin>) => ({ email: r.email, password: r.password, role: r.account?.role });

test("demo / demo se přeloží na demo provozovatele s heslem z env", () => {
  assert.deepEqual(strip(resolveDemoLogin("demo", "demo", "smyslene-heslo")), { email: DEMO_EMAIL, password: "smyslene-heslo", role: "admin" });
  assert.deepEqual(strip(resolveDemoLogin(" Demo ", "demo", "smyslene-heslo")), { email: DEMO_EMAIL, password: "smyslene-heslo", role: "admin" });
});

test("každá role má vlastní demo jméno", () => {
  assert.deepEqual(strip(resolveDemoLogin("demo-ridic", "demo", "x")), { email: "demo-ridic@prezuti-demo.cz", password: "x", role: "driver" });
  assert.deepEqual(strip(resolveDemoLogin("demo-servis", "demo", "x")), { email: "demo-servis@prezuti-demo.cz", password: "x", role: "shop" });
  assert.deepEqual(new Set(DEMO_ACCOUNTS.map((a) => a.role)), new Set(["driver", "shop", "admin"]));
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", ""), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "jine", "x"), { email: "demo", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo-servis", "jine", "x"), { email: "demo-servis", password: "jine" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", "x"), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("demo účet podle e-mailu a vlastník ukázkových dat", () => {
  assert.equal(demoAccountByEmail("DEMO-SERVIS@prezuti-demo.cz")?.role, "shop");
  assert.equal(demoAccountByEmail("jan@firma.cz"), undefined);
  assert.equal(isDemoOwner("seed-shop-1", new Set()), true);
  assert.equal(isDemoOwner("u-demo", new Set(["u-demo"])), true);
  assert.equal(isDemoOwner("u-skutecny", new Set(["u-demo"])), false);
});
