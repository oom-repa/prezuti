// Demo účty – jeden na roli. Čisté JS bez importů: používá ho appka (lib/demo-account.ts, i v prohlížeči)
// i build (scripts/seed.mjs přes lib/demo-users-db.mjs), který účty zakládá.
// Přihlašuje se jménem (`demo1`…) a heslem `demo`; e-mail je jen technický, uživatel ho nevidí.

/**
 * @typedef {{ login: string, email: string, role: "driver" | "shop" | "admin", name: string }} DemoUser
 */

/** @type {readonly DemoUser[]} */
export const DEMO_USERS = [
  { login: "demo1", email: "demo1@prezuti-demo.cz", role: "driver", name: "Demo řidič" },
  { login: "demo2", email: "demo2@prezuti-demo.cz", role: "shop", name: "Demo servis" },
  { login: "demo3", email: "demo3@prezuti-demo.cz", role: "admin", name: "Demo provozovatel" },
];

/** Starší přihlášení `demo` / `demo` = provozovatel (zpětná kompatibilita, na stránce se neukazuje). */
export const DEMO_LOGIN_ALIASES = { demo: "demo3" };

/** Servis ze seedu, který patří demo servisu; demo řidič má rezervaci právě u něj. */
export const DEMO_SHOP_ID = "a0000000-0000-4000-8000-000000000001";
