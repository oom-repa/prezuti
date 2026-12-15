import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { FeedbackButton } from "@/components/feedback";
import { SignOutButton } from "@/components/sign-out-button";
import { currentProfile } from "@/lib/access";
import "./globals.css";

export const metadata: Metadata = { title: "Přezutí – rezervace přezutí pneumatik" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await currentProfile();

  return (
    <html lang="cs">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b border-slate-200 bg-white print:hidden">
          <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
            <Link href="/" className="mr-2 text-lg font-bold tracking-tight text-teal-800">
              Přezutí
            </Link>
            <Link href="/">Najít termín</Link>
            {profile && <Link href="/moje">Moje rezervace</Link>}
            {profile && (profile.role === "shop" ? <Link href="/servis">Můj servis</Link> : <Link href="/servis/profil">Pro servisy</Link>)}
            {profile?.role === "admin" && <Link href="/admin">Admin</Link>}
            <Link href="/o-demu">O tomto demu</Link>
            <span className="ml-auto flex items-center gap-3">
              {profile ? (
                <>
                  <span className="hidden text-slate-500 sm:inline">{profile.email}</span>
                  <SignOutButton />
                </>
              ) : (
                <>
                  <Link href="/auth/sign-in">Přihlásit</Link>
                  <Link href="/auth/sign-up" className="font-semibold text-teal-800">
                    Registrace
                  </Link>
                </>
              )}
            </span>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6 print:p-0">{children}</main>
        <FeedbackButton />
      </body>
    </html>
  );
}
