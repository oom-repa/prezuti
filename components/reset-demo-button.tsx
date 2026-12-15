"use client";

import { useFormStatus } from "react-dom";
import { resetDemo } from "@/app/actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn">
      {pending ? "Přegenerovávám…" : "Přegenerovat demo data"}
    </button>
  );
}

/** Tlačítko „Přegenerovat demo data“ s potvrzením (pro provozovatele: administrace a stránka O tomto demu). */
export function ResetDemoButton({ back }: { back: "/admin" | "/o-demu" }) {
  return (
    <form
      action={resetDemo}
      onSubmit={(event) => {
        const ok = window.confirm(
          "Smazat všechna ukázková data (servisy ze seedu, demo rezervace a vše, co v demu přibylo) a nahrát výchozí sadu znovu?",
        );
        if (!ok) event.preventDefault();
      }}
    >
      <input type="hidden" name="back" value={back} />
      <Submit />
    </form>
  );
}

/** Hláška po přegenerování (`?pregenerovano=ok|bez-hesla`). */
export function ResetDemoNotice({ status }: { status?: string }) {
  if (!status) return null;
  return status === "bez-hesla" ? (
    <p className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-800">
      Demo data jsou znovu ve výchozím stavu. Demo účty se nesrovnaly, protože na serveru chybí DEMO_PASSWORD.
    </p>
  ) : (
    <p className="mb-4 rounded bg-emerald-50 p-3 text-sm text-emerald-800" data-testid="demo-reset-done">
      Hotovo: demo data jsou znovu ve výchozím stavu (termíny od dneška, demo účty všech rolí).
    </p>
  );
}
