import { isEmailAllowed } from "@/lib/allowed-emails";
import { auth } from "@/lib/auth";
import { resolveDemoLogin } from "@/lib/demo-account";
import { ensureDemoUsers } from "@/lib/demo-users-db.mjs";

type Context = { params: Promise<{ path: string[] }> };

export function GET(request: Request, context: Context) {
  return auth().handler().GET(request, context);
}

export async function POST(request: Request, context: Context) {
  const { path } = await context.params;
  const route = path.join("/");
  // Registrace jen pro e-maily z env ALLOWED_EMAILS; přihlášení existujících účtů beze změny.
  if (route.endsWith("sign-up/email")) {
    const body = await request.clone().json().catch(() => ({}));
    if (!isEmailAllowed(String(body.email ?? ""), process.env.ALLOWED_EMAILS)) {
      return Response.json({ message: "Registrace je jen pro pozvané" }, { status: 403 });
    }
  }
  if (route.endsWith("sign-in/email")) return demoSignIn(request, path);
  return auth().handler().POST(request, context);
}

function jsonRequest(request: Request, body: unknown): Request {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method: "POST", headers, body: JSON.stringify(body) });
}

/**
 * Přihlášení demo jménem (`ridic.pavel`, `servis.smichov`, `provozovatel`; skryté aliasy `demo`, `demo1`–`demo3`)
 * a heslem `demo` přepíše na demo účet
 * (heslo z env DEMO_PASSWORD). Účty zakládá build; když přesto chybí (nebo neodpovídá heslo),
 * založí/opraví je lib/demo-users-db.mjs přímo v databázi a přihlášení se zopakuje.
 */
async function demoSignIn(request: Request, path: string[]): Promise<Response> {
  const context = { params: Promise.resolve({ path }) };
  const body = await request.clone().json().catch(() => null);
  const resolved = body ? resolveDemoLogin(String(body.email ?? ""), String(body.password ?? ""), process.env.DEMO_PASSWORD) : null;
  if (!resolved?.account) return auth().handler().POST(request, context);

  const credentials = { ...body, email: resolved.email, password: resolved.password };
  const signedIn = await auth().handler().POST(jsonRequest(request, credentials), context);
  if (signedIn.status !== 401) return signedIn;

  try {
    await ensureDemoUsers({ connectionString: process.env.DATABASE_URL!, password: resolved.password });
  } catch (error) {
    console.error("demo účty:", error);
    return signedIn;
  }
  return auth().handler().POST(jsonRequest(request, credentials), context);
}
