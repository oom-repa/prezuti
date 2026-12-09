// Zpětná vazba a poptávky: typy, validace a text issue. Čistý modul (bez Next/DB), testy v tests/feedback.test.ts.

export const APP_NAME = "prezuti";
export const DEFAULT_FEEDBACK_REPO = "oom-repa/zpetna-vazba";
/** Cookie s `?od=jmeno` z odkazu pro konkrétního člověka. */
export const REF_COOKIE = "prezuti_od";

export const KIND_LABELS = { bug: "Chyba", idea: "Nápad", impression: "Dojem", rating: "Hodnocení", demand: "Poptávka" } as const;
export type FeedbackKind = keyof typeof KIND_LABELS;
/** Odkud zpětná vazba přišla (jednorázové otázky a tlačítka v konkrétních místech appky). */
export const TOPIC_LABELS = {
  after_booking: "Po rezervaci: rychlejší než volat do servisu?",
  shop_queue: "Servis v denní frontě: co mi tu chybí",
  no_slot: "Hledání bez volného termínu",
} as const;
export type FeedbackTopic = keyof typeof TOPIC_LABELS;

/** Co posílá prohlížeč. Účet, roli a verzi doplní server. */
export type FeedbackInput = {
  kind: FeedbackKind;
  topic?: FeedbackTopic | null;
  rating?: 1 | -1 | null;
  message?: string | null;
  author?: string | null;
  page_url?: string | null;
  user_agent?: string | null;
  viewport?: string | null;
  last_error?: string | null;
};

export type FeedbackRecord = FeedbackInput & {
  ref?: string | null;
  user_email?: string | null;
  role?: string | null;
  app_version?: string | null;
};

const str = (v: unknown, max: number) => {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, max);
  return s || null;
};

/** Ověří a ořízne vstup z prohlížeče; neplatný typ → null. */
export function parseFeedbackInput(raw: unknown): FeedbackInput | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.kind !== "string" || !(o.kind in KIND_LABELS) || o.kind === "demand") return null;
  const kind = o.kind as FeedbackKind;
  const topic = typeof o.topic === "string" && o.topic in TOPIC_LABELS ? (o.topic as FeedbackTopic) : null;
  const rating = o.rating === 1 || o.rating === -1 ? o.rating : null;
  if (kind === "rating" && rating === null) return null;
  const input: FeedbackInput = {
    kind,
    topic,
    rating,
    message: str(o.message, 5000),
    author: str(o.author, 120),
    page_url: str(o.page_url, 500),
    user_agent: str(o.user_agent, 500),
    viewport: str(o.viewport, 40),
    last_error: str(o.last_error, 1000),
  };
  if (kind !== "rating" && !input.message) return null;
  return input;
}

/** Normalizace `?od=` (krátké jméno, jen bezpečné znaky). */
export function cleanRef(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().slice(0, 60).replace(/[^\p{L}\p{N} ._-]/gu, "");
  return v || null;
}

export function issueTitle(f: FeedbackRecord): string {
  const kind = KIND_LABELS[f.kind];
  if (f.kind === "rating") {
    const thumb = f.rating === 1 ? "👍" : "👎";
    return `[${kind}] ${thumb} ${f.topic ? TOPIC_LABELS[f.topic] : ""}`.trim().slice(0, 200);
  }
  const first = (f.message ?? "").split("\n")[0].trim();
  return `[${kind}] ${first.length > 80 ? first.slice(0, 77) + "…" : first || "(bez textu)"}`;
}

export function issueBody(f: FeedbackRecord): string {
  const lines: string[] = [];
  if (f.kind === "rating") lines.push(`**Hodnocení:** ${f.rating === 1 ? "👍 palec nahoru" : "👎 palec dolů"}`);
  if (f.topic) lines.push(`**Kde:** ${TOPIC_LABELS[f.topic]}`);
  if (f.message) lines.push("", f.message);
  lines.push("", "---", "| | |", "|---|---|");
  const row = (k: string, v: string | number | null | undefined) => {
    if (v !== null && v !== undefined && v !== "") lines.push(`| ${k} | ${String(v).replace(/\|/g, "\\|").replace(/\n/g, " ")} |`);
  };
  row("Typ", KIND_LABELS[f.kind]);
  row("Kdo jste", f.author);
  row("Odkaz od", f.ref);
  row("Účet", f.user_email ?? "nepřihlášený");
  row("Role", f.role);
  row("Stránka", f.page_url);
  row("Verze", f.app_version);
  row("Prohlížeč", f.user_agent);
  row("Okno", f.viewport);
  row("Poslední chyba", f.last_error);
  return lines.join("\n");
}

/** Neúspěšné hledání uložené jako poptávka („Kdy a kde potřebujete přezout?“). */
export type Demand = {
  place: string;
  when: string;
  mode: "shop" | "mobile";
  vehicle: string;
  contact?: string | null;
  note?: string | null;
  search?: string | null;
};

export function demandText(d: Demand): string {
  const lines = [
    `**Kde:** ${d.place || "–"}`,
    `**Kdy:** ${d.when || "–"}`,
    `**Služba:** ${d.mode === "mobile" ? "mobilní" : "v servisu"}, vůz ${d.vehicle}`,
  ];
  if (d.contact) lines.push(`**Kontakt:** ${d.contact}`);
  if (d.note) lines.push("", d.note);
  if (d.search) lines.push("", `Hledání: ${d.search}`);
  return lines.join("\n");
}
