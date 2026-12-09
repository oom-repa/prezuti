import { isEmailAllowed } from "@/lib/allowed-emails";
import { auth } from "@/lib/auth";
import { resolveDemoLogin } from "@/lib/demo-account";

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

function jsonRequest(request: Request, url: string, body: unknown): Request {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(url, { method: "POST", headers, body: JSON.stringify(body) });
}

/**
 * Přihlášení demo jménem (`demo-ridic`, `demo-servis`, `demo`) a heslem `demo` přepíše na demo účet
 * (heslo z env DEMO_PASSWORD). Když demo účet ještě neexistuje, rovnou ho založí a přihlásí
 * (registraci demo e-mailů pouští lib/allowed-emails.ts i webhook).
 */
async function demoSignIn(request: Request, path: string[]): Promise<Response> {
  const context = { params: Promise.resolve({ path }) };
  const body = await request.clone().json().catch(() => null);
  const resolved = body ? resolveDemoLogin(String(body.email ?? ""), String(body.password ?? ""), process.env.DEMO_PASSWORD) : null;
  if (!resolved?.account) return auth().handler().POST(request, context);

  const credentials = { email: resolved.email, password: resolved.password };
  const signedIn = await auth().handler().POST(jsonRequest(request, request.url, { ...body, ...credentials }), context);
  if (signedIn.status !== 401) return signedIn;

  const url = new URL(request.url);
  url.pathname = url.pathname.replace(/sign-in\/email$/, "sign-up/email");
  const signUpPath = [...path.slice(0, -2), "sign-up", "email"];
  const created = await auth()
    .handler()
    .POST(jsonRequest(request, url.toString(), { ...credentials, name: resolved.account.name }), {
      params: Promise.resolve({ path: signUpPath }),
    });
  return created.ok ? created : signedIn;
}
