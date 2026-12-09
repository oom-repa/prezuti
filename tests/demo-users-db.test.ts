import assert from "node:assert/strict";
import { test } from "node:test";
// Implementace hesel, kterou používá Neon Auth (Better Auth) – tu, kterou balí @neon/auth.
import * as betterAuth from "../node_modules/@neon/auth/node_modules/@better-auth/utils/dist/password.node.mjs";
import { hashPassword, verifyPassword } from "../lib/demo-users-db.mjs";

test("hash demo hesla je ve formátu Better Auth a knihovna ho přijme", async () => {
  const hash = await hashPassword("smyslene-heslo");
  assert.match(hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(await betterAuth.verifyPassword(hash, "smyslene-heslo"), true);
  assert.equal(await betterAuth.verifyPassword(hash, "jine-heslo"), false);
});

test("ověření hesla rozumí hashi z Better Auth", async () => {
  const hash = await betterAuth.hashPassword("smyslene-heslo");
  assert.equal(await verifyPassword(hash, "smyslene-heslo"), true);
  assert.equal(await verifyPassword(hash, "jine-heslo"), false);
  assert.equal(await verifyPassword(null, "smyslene-heslo"), false);
  assert.equal(await verifyPassword("rozbity", "smyslene-heslo"), false);
});
