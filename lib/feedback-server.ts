import { cookies } from "next/headers";
import { currentProfile } from "@/lib/access";
import { demoAccountByEmail } from "@/lib/demo-account";
import { APP_NAME, cleanRef, DEFAULT_FEEDBACK_REPO, REF_COOKIE } from "@/lib/feedback";
import { GITHUB_TIMEOUT_MS } from "@/lib/feedback-limit";

// Serverová část zpětné vazby: kontext odesílatele a založení issue v soukromém repu.
// Token FEEDBACK_GITHUB_TOKEN (jen právo zakládat issues v jednom repu) nikdy neopouští server.

const ROLE_LABELS = { driver: "řidič", shop: "servis", admin: "admin" } as const;

/** Přihlášený účet a role, `?od=` z cookie a verze appky (commit). */
export async function feedbackContext() {
  const profile = await currentProfile().catch(() => null);
  const ref = cleanRef((await cookies()).get(REF_COOKIE)?.value);
  const role = profile ? `${ROLE_LABELS[profile.role]}${demoAccountByEmail(profile.email) ? " (demo účet)" : ""}` : null;
  return {
    userId: profile?.userId ?? null,
    userEmail: profile?.email ?? null,
    role,
    ref,
    appVersion: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? process.env.APP_VERSION ?? "dev",
  };
}

/** Založí issue se štítkem appky; bez tokenu nebo při chybě vrátí null (záznam zůstane v DB). */
export async function createFeedbackIssue(title: string, body: string): Promise<string | null> {
  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (!token) return null;
  const repo = process.env.FEEDBACK_GITHUB_REPO || DEFAULT_FEEDBACK_REPO;
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": APP_NAME,
      },
      body: JSON.stringify({ title, body, labels: [APP_NAME] }),
    });
    if (!res.ok) {
      console.error("Zpětná vazba: issue se nepodařilo založit", res.status, await res.text());
      return null;
    }
    return ((await res.json()) as { html_url?: string }).html_url ?? null;
  } catch (error) {
    console.error("Zpětná vazba: GitHub nedostupný", error);
    return null;
  }
}
