import assert from "node:assert/strict";
import { test } from "node:test";
import { isEmailAllowed } from "../lib/allowed-emails.ts";
import { DEMO_ACCOUNTS } from "../lib/demo-account.ts";

test("povolený e-mail i doména, bez ohledu na velikost písmen a mezery", () => {
  const list = " Jan@Firma.cz , @mildblue.cz ";
  assert.equal(isEmailAllowed("jan@firma.cz", list), true);
  assert.equal(isEmailAllowed(" JAN@firma.CZ ", list), true);
  assert.equal(isEmailAllowed("eva@MildBlue.cz", list), true);
  assert.equal(isEmailAllowed("eva@firma.cz", list), false);
  assert.equal(isEmailAllowed("eva@jinamildblue.cz", list), false);
  assert.equal(isEmailAllowed("eva@mildblue.cz", "jan@firma.cz;@mildblue.cz"), true);
});

test("prázdný nebo chybějící seznam nepovolí nikoho", () => {
  assert.equal(isEmailAllowed("jan@firma.cz", undefined), false);
  assert.equal(isEmailAllowed("jan@firma.cz", ""), false);
  assert.equal(isEmailAllowed("jan@firma.cz", " , "), false);
  assert.equal(isEmailAllowed("", "@firma.cz"), false);
});

test("e-maily demo účtů se registrovat nedají (zakládá je build)", () => {
  for (const account of DEMO_ACCOUNTS) assert.equal(isEmailAllowed(account.email, "jan@firma.cz"), false);
  assert.equal(isEmailAllowed("demo@prezuti-demo.cz", undefined), false);
});
