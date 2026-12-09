import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { currentUser, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { demoAccountByEmail } from "@/lib/demo-account";
import { ensureDemoShop } from "@/lib/demo-data";
import { profiles, shops } from "@/lib/schema";

// Role (v zadání „RLS“) se hlídají tady a v každém dotazu: servis jen svá data, řidič své rezervace.
// Každý přihlášený je řidič; servisem se stane vyplněním profilu servisu; admina nastaví skript.
// Demo účty mají roli pevnou (lib/demo-account.ts) a změnit ji nejde.

async function ensureProfile(user: { id: string; email: string }) {
  const demo = demoAccountByEmail(user.email);
  if (demo) {
    await db()
      .insert(profiles)
      .values({ userId: user.id, email: user.email, role: demo.role })
      .onConflictDoUpdate({ target: profiles.userId, set: { role: demo.role } });
    if (demo.role === "shop") await ensureDemoShop(user.id);
  } else {
    await db().insert(profiles).values({ userId: user.id, email: user.email, role: "driver" }).onConflictDoNothing();
  }
  const [profile] = await db().select().from(profiles).where(eq(profiles.userId, user.id));
  return profile;
}

/** Přihlášený uživatel s profilem, nebo null. */
export async function currentProfile() {
  const user = await currentUser();
  return user ? ensureProfile(user) : null;
}

export async function requireProfile() {
  return ensureProfile(await requireUser());
}

export async function getOwnShop(userId: string) {
  const [shop] = await db().select().from(shops).where(eq(shops.userId, userId));
  return shop ?? null;
}

/** Servis přihlášeného uživatele; bez profilu servisu → jeho vyplnění. */
export async function requireShop() {
  const profile = await requireProfile();
  const shop = await getOwnShop(profile.userId);
  if (!shop) redirect("/servis/profil");
  return shop;
}

export async function requireAdmin() {
  const profile = await requireProfile();
  if (profile.role !== "admin") throw new Error("Jen pro admina");
  return profile;
}

/** Je profil demo účtem (veřejný přístup)? */
export function isDemoProfile(profile: { email: string }) {
  return Boolean(demoAccountByEmail(profile.email));
}
