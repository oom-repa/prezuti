"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_LOGIN, type DemoAccount } from "@/lib/demo-account";

export function AuthForm({ mode, next = "" }: { mode: "sign-in" | "sign-up"; next?: string }) {
  // Návrat tam, odkud uživatel přišel (např. rozpracovaná rezervace); jen cesty v rámci appky.
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const query = target === "/" ? "" : `?next=${encodeURIComponent(target)}`;
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function signIn(email: string, password: string, home = target) {
    setPending(true);
    setError("");
    try {
      // @neon/auth při chybě (např. špatné heslo) výjimku vyhazuje, jindy ji vrací v `error`.
      const { error } = await authClient.signIn.email({ email, password });
      if (error) throw error;
      window.location.assign(home);
    } catch (e) {
      const message = (e as { message?: string } | null)?.message ?? "";
      setError(message === "Invalid email or password" ? "Špatný e-mail nebo heslo" : message || "Nepovedlo se");
      setPending(false);
    }
  }

  /** Demo přihlášení jménem role a heslem `demo` (server ho přeloží na demo účet). */
  function tryDemo(account: DemoAccount) {
    return signIn(account.login, DEMO_PASSWORD_LOGIN, target === "/" ? account.home : target);
  }

  // onSubmit místo `action`: React po akci formulář vyprázdní a po špatném hesle by zmizel i e-mail.
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    if (mode === "sign-in") return signIn(email, password);
    setPending(true);
    setError("");
    try {
      const { error } = await authClient.signUp.email({ email, password, name: String(form.get("name")) });
      if (error) throw error;
      window.location.assign(target);
    } catch (e) {
      const message = (e as { message?: string } | null)?.message ?? "";
      setError(message === "Invalid email or password" ? "Špatný e-mail nebo heslo" : message || "Nepovedlo se");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-3 px-4">
      <h1 className="text-2xl font-bold">{mode === "sign-up" ? "Registrace" : "Přihlášení"}</h1>
      {mode === "sign-up" && <input name="name" placeholder="Jméno" required className="input" />}
      <input
        name="email"
        type={mode === "sign-up" ? "email" : "text"}
        inputMode="email"
        autoComplete="username"
        placeholder={mode === "sign-in" ? "E-mail nebo demo jméno" : "E-mail"}
        required
        className="input"
      />
      <input name="password" type="password" placeholder="Heslo (aspoň 8 znaků)" minLength={mode === "sign-up" ? 8 : undefined} required className="input" />
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {mode === "sign-up" ? "Zaregistrovat" : "Přihlásit"}
      </button>
      {mode === "sign-up" ? (
        <Link href={`/auth/sign-in${query}`} className="text-sm text-slate-500">
          Už mám účet
        </Link>
      ) : (
        <Link href={`/auth/sign-up${query}`} className="text-sm text-slate-500">
          Nemám účet – registrace
        </Link>
      )}
      {mode === "sign-in" && (
        <section className="mt-6 flex flex-col gap-2 border-t border-slate-200 pt-4" data-testid="demo-accounts">
          <h2 className="font-semibold">Vyzkoušet bez registrace</h2>
          <p className="text-sm text-slate-500">
            Nebo se přihlaste ručně: {DEMO_ACCOUNTS.map((a) => a.login).join(", ")}; heslo vždy {DEMO_PASSWORD_LOGIN}.
          </p>
          {DEMO_ACCOUNTS.map((account) => (
            <button key={account.login} type="button" disabled={pending} onClick={() => tryDemo(account)} className="btn text-left">
              <span className="font-medium">Vyzkoušet jako {account.title}</span>
              <span className="block text-xs text-slate-500">
                {account.title} – {account.login} · {account.description}
              </span>
            </button>
          ))}
          <Link href="/o-demu" className="text-sm text-teal-800">
            O tomto demu: co funguje, co je ukázkové a jak demo předvést
          </Link>
        </section>
      )}
    </form>
  );
}
