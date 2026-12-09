"use client";

import { cleanRef, REF_COOKIE, type FeedbackInput } from "./feedback";

// Prohlížečová část zpětné vazby: sběr kontextu (stránka, prohlížeč, okno, poslední chyba) a odeslání na server.
// Obsah, který uživatel do appky vložil (rezervace, SPZ, telefon), se nepřikládá.

let lastError: string | null = null;
let installed = false;

/** Zachytává poslední chybu z konzole; volá se jednou z tlačítka zpětné vazby. */
export function installErrorCapture() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const original = console.error;
  console.error = (...args: unknown[]) => {
    lastError = args.map((a) => (a instanceof Error ? a.message : String(a))).join(" ").slice(0, 1000);
    original(...args);
  };
  window.addEventListener("error", (e) => {
    lastError = String(e.message || e.error).slice(0, 1000);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    lastError = (r instanceof Error ? r.message : String(r)).slice(0, 1000);
  });
}

/** `?od=jmeno` z odkazu uloží do cookie, server ho přidá ke všemu, co člověk pošle. */
export function rememberRef() {
  const ref = cleanRef(new URLSearchParams(window.location.search).get("od"));
  if (ref) document.cookie = `${REF_COOKIE}=${encodeURIComponent(ref)}; path=/; max-age=31536000; samesite=lax`;
}

type Payload = Omit<FeedbackInput, "page_url" | "user_agent" | "viewport" | "last_error">;

export async function sendFeedback(payload: Payload): Promise<void> {
  const res = await fetch("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      page_url: window.location.pathname,
      user_agent: navigator.userAgent,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      last_error: lastError,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(data?.error ?? "Odeslání se nepovedlo.");
  }
}

/** Jednorázové otázky: nejvýš jednou za návštěvu (sessionStorage). */
export function askedThisVisit(key: string): boolean {
  try {
    return sessionStorage.getItem(`prezuti:asked:${key}`) === "1";
  } catch {
    return false;
  }
}

export function markAsked(key: string) {
  try {
    sessionStorage.setItem(`prezuti:asked:${key}`, "1");
  } catch {
    // soukromý režim apod.
  }
}
