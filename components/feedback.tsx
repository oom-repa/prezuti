"use client";

import { useEffect, useRef, useState } from "react";
import { KIND_LABELS, type FeedbackTopic } from "@/lib/feedback";
import { askedThisVisit, installErrorCapture, markAsked, rememberRef, sendFeedback } from "@/lib/feedback-client";

type PanelKind = "bug" | "idea" | "impression";
type OpenDetail = { kind?: PanelKind; topic?: FeedbackTopic; title?: string; placeholder?: string };
const OPEN_EVENT = "prezuti:feedback";
const AUTHOR_KEY = "prezuti:feedback-author";

/** Otevře panel zpětné vazby odkudkoli v appce (např. „Co mi tu chybí“ v denní frontě servisu). */
export function openFeedback(detail: OpenDetail = {}) {
  window.dispatchEvent(new CustomEvent<OpenDetail>(OPEN_EVENT, { detail }));
}

/** Tlačítko „Zpětná vazba“ na každé stránce (i pro nepřihlášené) a panel s formulářem. */
export function FeedbackButton() {
  const [open, setOpen] = useState<OpenDetail | null>(null);

  useEffect(() => {
    installErrorCapture();
    rememberRef();
    const onOpen = (e: Event) => setOpen((e as CustomEvent<OpenDetail>).detail ?? {});
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen({})}
        data-testid="feedback-button"
        className="fixed right-0 top-1/2 z-40 origin-bottom-right -translate-y-1/2 -rotate-90 rounded-t-md bg-teal-800 px-3 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-teal-900 print:hidden"
      >
        Zpětná vazba
      </button>
      {open && <FeedbackPanel {...open} onClose={() => setOpen(null)} />}
    </>
  );
}

function FeedbackPanel({ kind: initialKind = "bug", topic, title, placeholder, onClose }: OpenDetail & { onClose: () => void }) {
  const [kind, setKind] = useState<PanelKind>(initialKind);
  const [message, setMessage] = useState("");
  const [author, setAuthor] = useState(() => {
    try {
      return localStorage.getItem(AUTHOR_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dictation = useDictation((text) => setMessage((m) => (m ? `${m.trimEnd()} ${text}` : text)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await sendFeedback({ kind, topic: topic ?? null, message, author: author || null });
      try {
        localStorage.setItem(AUTHOR_KEY, author);
      } catch {
        // nevadí
      }
      setSent(true);
      setTimeout(onClose, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Odeslání se nepovedlo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center print:hidden" onClick={onClose}>
      <form
        role="dialog"
        aria-label="Zpětná vazba"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-3 rounded-t-xl bg-white p-5 shadow-xl sm:rounded-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title ?? "Zpětná vazba"}</h2>
          <button type="button" aria-label="Zavřít" className="px-2 text-xl text-slate-500" onClick={onClose}>
            ×
          </button>
        </div>
        {sent ? (
          <p className="rounded bg-emerald-50 p-3 text-emerald-800" role="status">
            Díky, zpětná vazba odešla.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Typ">
              {(["bug", "idea", "impression"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={kind === k}
                  onClick={() => setKind(k)}
                  className={`rounded-md border px-3 py-2 text-sm font-medium ${kind === k ? "border-teal-700 bg-teal-50 text-teal-800" : "border-slate-300"}`}
                >
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>
            <div className="relative">
              <textarea
                className="input min-h-32 pr-12"
                placeholder={placeholder ?? (kind === "bug" ? "Co nefunguje? Co jste dělali?" : kind === "idea" ? "Co vám chybí?" : "Jak na vás appka působí?")}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                data-testid="feedback-message"
                autoFocus
              />
              {dictation.supported && (
                <button
                  type="button"
                  aria-label={dictation.listening ? "Zastavit diktování" : "Diktovat"}
                  aria-pressed={dictation.listening}
                  onClick={dictation.toggle}
                  className={`absolute bottom-3 right-2 rounded-full px-2 py-1 text-lg ${dictation.listening ? "animate-pulse bg-red-600 text-white" : "text-slate-500 hover:text-slate-900"}`}
                >
                  🎤
                </button>
              )}
            </div>
            <label className="label">
              Kdo jste (nepovinné)
              <input className="input" placeholder="Jméno, servis nebo e-mail" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={120} />
            </label>
            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn-primary py-2 text-base" disabled={busy || !message.trim()} data-testid="feedback-submit">
              {busy ? "Odesílám…" : "Odeslat"}
            </button>
            <p className="text-center text-xs text-slate-500">
              Přiložíme adresu stránky, verzi appky, účet, prohlížeč a poslední chybu. Vaše rezervace ani údaje v nich ne.
            </p>
          </>
        )}
      </form>
    </div>
  );
}

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** Diktování (cs-CZ) do textového pole, kde to prohlížeč umí. */
function useDictation(onText: (text: string) => void) {
  // Panel se vykresluje jen v prohlížeči (po kliknutí), window je k dispozici.
  const supported = Boolean(recognitionCtor());
  const [listening, setListening] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const cbRef = useRef(onText);
  useEffect(() => {
    cbRef.current = onText;
  });
  useEffect(() => () => recRef.current?.abort(), []);

  function toggle() {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "cs-CZ";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) cbRef.current(ev.results[i][0].transcript.trim());
      }
    };
    recRef.current = rec;
    rec.start();
  }

  return { supported, listening, toggle };
}

/** Tlačítko, které otevře panel zpětné vazby s předvyplněným typem a místem. */
export function FeedbackLink(props: OpenDetail & { label: string; className?: string }) {
  const { label, className, ...detail } = props;
  return (
    <button type="button" className={className ?? "btn"} onClick={() => openFeedback({ kind: "idea", ...detail })} data-testid="feedback-link">
      {label}
    </button>
  );
}

/**
 * Jedna otázka ve správnou chvíli: palec nahoru / dolů a nepovinná věta.
 * Nejvýš jednou za návštěvu (sessionStorage), jde zavřít.
 */
export function QuickQuestion({ topic, question }: { topic: FeedbackTopic; question: string }) {
  const [show, setShow] = useState(false);
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");

  useEffect(() => {
    if (askedThisVisit(topic)) return;
    markAsked(topic);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage je jen v prohlížeči
    setShow(true);
  }, [topic]);

  // Jeden klik stačí: palec se odešle hned. Nepovinná věta pak odejde jako „Dojem“ ze stejného místa.
  async function rate(r: 1 | -1) {
    setRating(r);
    setState("busy");
    try {
      await sendFeedback({ kind: "rating", topic, rating: r });
      setState("idle");
    } catch {
      setState("error");
    }
  }

  async function sendNote() {
    setState("busy");
    try {
      await sendFeedback({ kind: "impression", topic, message: `${rating === 1 ? "👍" : "👎"} ${note}` });
      setState("sent");
    } catch {
      setState("error");
    }
  }

  if (!show) return null;
  if (state === "sent") {
    return (
      <p className="mb-4 text-sm text-slate-600" data-testid={`question-sent-${topic}`}>
        Díky za odpověď.
      </p>
    );
  }

  return (
    <div className="card relative mb-4 flex flex-col gap-2 pr-10 print:hidden" data-testid={`question-${topic}`}>
      <button type="button" aria-label="Zavřít otázku" className="absolute right-3 top-2 text-xl text-slate-400 hover:text-slate-700" onClick={() => setShow(false)}>
        ×
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{question}</span>
        {([1, -1] as const).map((r) => (
          <button
            key={r}
            type="button"
            aria-label={r === 1 ? "Ano, palec nahoru" : "Ne, palec dolů"}
            aria-pressed={rating === r}
            disabled={state === "busy" || rating !== null}
            className={`rounded-md border px-3 py-1 text-lg ${rating === r ? "border-teal-700 bg-teal-50" : "border-slate-300"}`}
            onClick={() => rate(r)}
          >
            {r === 1 ? "👍" : "👎"}
          </button>
        ))}
      </div>
      {rating !== null && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="input py-1.5 text-sm" placeholder="Díky! Chcete něco dodat? (nepovinné)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          <button type="button" className="btn-primary shrink-0" disabled={state === "busy" || !note.trim()} onClick={sendNote}>
            Odeslat
          </button>
        </div>
      )}
      {state === "error" && <p className="text-sm text-red-600">Odpověď se nepodařilo odeslat.</p>}
    </div>
  );
}
