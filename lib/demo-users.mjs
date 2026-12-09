// Demo účty – jeden na roli. Čisté JS bez importů: používá ho appka (lib/demo-account.ts, i v prohlížeči)
// i build (scripts/seed.mjs přes lib/demo-users-db.mjs), který účty zakládá.
// Přihlašuje se jménem (role + křestní jméno / název, malými písmeny bez diakritiky, např. `ridic.pavel`) a heslem
// `demo`; e-mail je jen technický, uživatel ho nevidí. E-maily zůstávají z dřívějška (`demoN@…`), aby se nové
// účty nezakládaly vedle starých – jméno a data účtu srovná lib/demo-users-db.mjs.

/**
 * @typedef {{ login: string, email: string, role: "driver" | "shop" | "admin", name: string, title: string }} DemoUser
 * `name` = jméno účtu v appce (a na rezervacích), `title` = popisek na přihlašovací stránce.
 */

/** @type {readonly DemoUser[]} */
export const DEMO_USERS = [
  { login: "ridic.pavel", email: "demo1@prezuti-demo.cz", role: "driver", name: "Pavel Horák", title: "Řidič Pavel" },
  { login: "servis.smichov", email: "demo2@prezuti-demo.cz", role: "shop", name: "Pneu Smíchov", title: "Servis Pneu Smíchov" },
  { login: "provozovatel", email: "demo3@prezuti-demo.cz", role: "admin", name: "Provozovatel Přezutí", title: "Provozovatel" },
];

/**
 * Skryté aliasy (zpětná kompatibilita, na stránce se neukazují): `demo` / `demo` = provozovatel
 * a dřívější `demo1`–`demo3`.
 */
export const DEMO_LOGIN_ALIASES = { demo: "provozovatel", demo1: "ridic.pavel", demo2: "servis.smichov", demo3: "provozovatel" };

/** Servis ze seedu, který patří demo servisu; demo řidič má rezervaci právě u něj. */
export const DEMO_SHOP_ID = "a0000000-0000-4000-8000-000000000001";
