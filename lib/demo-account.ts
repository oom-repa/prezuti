import { DEMO_LOGIN_ALIASES, DEMO_USERS, type DemoUser } from "./demo-users.mjs";

/**
 * Demo účty pro zájemce – jeden pro každou roli, přihlášení jménem (`ridic.pavel`, `servis.smichov`, `provozovatel`)
 * a heslem `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením přeloží jméno
 * na technický e-mail demo účtu a heslo na `DEMO_PASSWORD` z env (společné pro všechny). Účty zakládá sám
 * build (scripts/seed.mjs → lib/demo-users-db.mjs), pojistkou je první demo přihlášení.
 * Role demo účtu je pevná (lib/access.ts), data dostane ze seedu (lib/demo-data.ts).
 */
export const DEMO_PASSWORD_LOGIN = "demo";

export type DemoAccount = DemoUser & {
  label: string;
  description: string;
  /** Kam po přihlášení. */
  home: string;
};

const UI: Record<DemoUser["role"], Pick<DemoAccount, "label" | "description" | "home">> = {
  driver: { label: "řidič", description: "najde termín a zarezervuje přezutí; jednu rezervaci už má", home: "/" },
  shop: { label: "servis", description: "schválený pneuservis s ceníkem, sloty a dnešní frontou", home: "/servis/den" },
  admin: { label: "provozovatel", description: "administrace: schvalování servisů a čísla", home: "/admin" },
};

export const DEMO_ACCOUNTS: readonly DemoAccount[] = DEMO_USERS.map((user) => ({ ...user, ...UI[user.role] }));


export function demoAccountByEmail(email: string | null | undefined): DemoAccount | undefined {
  const address = (email ?? "").trim().toLowerCase();
  return DEMO_ACCOUNTS.find((a) => a.email === address);
}

/** Vlastník dat ze seedu (`seed-…`) nebo demo účtu – jen taková data smí měnit demo provozovatel. */
export function isDemoOwner(userId: string, demoUserIds: ReadonlySet<string>): boolean {
  return userId.startsWith("seed-") || demoUserIds.has(userId);
}

/**
 * Demo jméno (`ridic.pavel`…, skryté aliasy `demo` a `demoN`) + heslo `demo` → e-mail demo účtu a `demoPassword` (+ účet);
 * jinak (i bez `demoPassword`) beze změny.
 */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string; account?: DemoAccount } {
  const typed = email.trim().toLowerCase();
  const login: string = DEMO_LOGIN_ALIASES[typed as keyof typeof DEMO_LOGIN_ALIASES] ?? typed;
  const account = DEMO_ACCOUNTS.find((a) => a.login === login);
  if (demoPassword && account && password === DEMO_PASSWORD_LOGIN) {
    return { email: account.email, password: demoPassword, account };
  }
  return { email, password };
}
