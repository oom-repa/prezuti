import type { Role } from "./tires.ts";

/**
 * Demo účty pro zájemce – jeden pro každou roli, přihlášení jménem (`demo-ridic`, `demo-servis`, `demo`)
 * a heslem `demo`. Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před
 * přihlášením přeloží jméno na e-mail demo účtu a heslo na `DEMO_PASSWORD` z env (společné pro všechny).
 * Role demo účtu je pevná (lib/access.ts), data dostane ze seedu (lib/demo-data.ts).
 */
export const DEMO_PASSWORD_LOGIN = "demo";

export type DemoAccount = {
  login: string;
  email: string;
  role: Role;
  name: string;
  label: string;
  description: string;
  /** Kam po přihlášení. */
  home: string;
};

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    login: "demo-ridic",
    email: "demo-ridic@prezuti-demo.cz",
    role: "driver",
    name: "Demo řidič",
    label: "řidič",
    description: "najde termín a zarezervuje přezutí; jednu rezervaci už má",
    home: "/",
  },
  {
    login: "demo-servis",
    email: "demo-servis@prezuti-demo.cz",
    role: "shop",
    name: "Demo servis",
    label: "servis",
    description: "schválený pneuservis s ceníkem, sloty a dnešní frontou",
    home: "/servis/den",
  },
  {
    login: "demo",
    email: "demo@prezuti-demo.cz",
    role: "admin",
    name: "Demo provozovatel",
    label: "provozovatel",
    description: "administrace: schvalování servisů a čísla",
    home: "/admin",
  },
];

/** E-mail demo provozovatele (dřívější jediný demo účet). */
export const DEMO_EMAIL = "demo@prezuti-demo.cz";

export function demoAccountByEmail(email: string | null | undefined): DemoAccount | undefined {
  const address = (email ?? "").trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === address);
}

/** Vlastník dat ze seedu (`seed-…`) nebo demo účtu – jen taková data smí měnit demo provozovatel. */
export function isDemoOwner(userId: string, demoUserIds: ReadonlySet<string>): boolean {
  return userId.startsWith("seed-") || demoUserIds.has(userId);
}

/**
 * Demo jméno + heslo `demo` → e-mail demo účtu a `demoPassword` (+ účet);
 * jinak (i bez `demoPassword`) beze změny.
 */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string; account?: DemoAccount } {
  const login = email.trim().toLowerCase();
  const account = DEMO_ACCOUNTS.find((a) => a.login === login);
  if (demoPassword && account && password === DEMO_PASSWORD_LOGIN) {
    return { email: account.email, password: demoPassword, account };
  }
  return { email, password };
}
