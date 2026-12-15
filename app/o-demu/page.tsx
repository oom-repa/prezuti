import Link from "next/link";
import { ResetDemoButton, ResetDemoNotice } from "@/components/reset-demo-button";
import { currentProfile } from "@/lib/access";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_LOGIN } from "@/lib/demo-account";

export const metadata = { title: "O tomto demu – Přezutí" };

// Popis dema pro člověka, který ho nestavěl: co appka dělá, role, co je skutečné a co ukázkové, postup ukázky.
// Stejný text je v README (sekce „Demo“). Stránka je veřejná (proxy.ts).
export default async function AboutDemoPage({ searchParams }: { searchParams: Promise<{ pregenerovano?: string }> }) {
  const { pregenerovano } = await searchParams;
  const profile = await currentProfile();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="h1">O tomto demu</h1>
      <ResetDemoNotice status={pregenerovano} />
      <p className="mb-3">
        Přezutí je rezervační systém pro přezouvání pneumatik. Pneuservisy vypíšou volné termíny a řidič si z mobilu za
        minutu zarezervuje přesný čas, v servisu nebo s mobilní službou, která přijede za ním. Servis pak u pultu odbavuje
        denní frontu a vidí, kdy má špičky. Platí se na místě.
      </p>
      <p className="mb-3 text-sm text-slate-600">Všechna data v demu (servisy, ceníky, řidiči, SPZ, rezervace) jsou vymyšlená.</p>

      <h2 className="h2">Role</h2>
      <ul className="mb-3 list-disc pl-5">
        <li>
          <strong>Řidič</strong> hledá termín podle města, data a typu služby, rezervuje a může rezervaci zrušit.
        </li>
        <li>
          <strong>Servis</strong> má profil s ceníkem, generuje termíny, odbavuje denní frontu a sleduje obsazenost.
        </li>
        <li>
          <strong>Provozovatel</strong> schvaluje nové servisy a sleduje čísla (rezervace po týdnech, podíl nedorazivších,
          poptávky).
        </li>
      </ul>
      <p className="mb-3 text-sm">
        Každá role má demo účet, heslo je vždy <strong>{DEMO_PASSWORD_LOGIN}</strong>:{" "}
        {DEMO_ACCOUNTS.map((a, i) => (
          <span key={a.login}>
            {i > 0 && ", "}
            <code>{a.login}</code> ({a.label})
          </span>
        ))}
        . Na <Link href="/auth/sign-in">přihlašovací stránce</Link> stačí kliknout na „Vyzkoušet jako …“.
      </p>

      <h2 className="h2">Co skutečně funguje</h2>
      <ul className="mb-3 list-disc pl-5">
        <li>Hledání volných termínů a rezervace. Vše se ukládá do databáze a termín se zabere okamžitě, dva řidiči ho dostat nemohou.</li>
        <li>Mobilní služba s příplatkem a adresou, výpočet ceny podle ceníku servisu a typu vozu.</li>
        <li>Přehled vlastních rezervací a zrušení (jen do lhůty, kterou si nastavil servis).</li>
        <li>Profil servisu, ceník, hromadné generování termínů, ruční blokace termínu.</li>
        <li>Denní fronta servisu se stavy přijato, hotovo a nedorazil, tisková sjetina a přehled obsazenosti po dnech.</li>
        <li>Schvalování servisů (neschválený servis se ve vyhledávání neukáže) a čísla v administraci.</li>
        <li>Tlačítko „Zpětná vazba“ na každé stránce a poptávka, když se žádný volný termín nenajde.</li>
      </ul>

      <h2 className="h2">Co je ukázkové nebo zatím chybí</h2>
      <ul className="mb-3 list-disc pl-5">
        <li>Servisy, ceníky a termíny na dva týdny dopředu jsou předvyplněné. Demo servis má každý den připravenou frontu tří řidičů.</li>
        <li>Demo řidič (i každý nový řidič) dostane automaticky dvě ukázkové rezervace: jednu nadcházející a jednu hotovou.</li>
        <li>Demo účty sdílí všichni zájemci. Demo provozovatel smí měnit jen ukázková data.</li>
        <li>
          Potvrzení rezervace je jen na obrazovce. SMS ani e-maily se neposílají, online platba není (platí se na místě).
        </li>
        <li>Mapa servisů, sklad pneumatik (jen číslo úložky) a věrnostní program nejsou.</li>
        <li>Registrace nových účtů je jen pro pozvané.</li>
      </ul>

      <h2 className="h2">Ukázka za pět minut</h2>
      <ol className="mb-3 list-decimal pl-5">
        <li className="mb-1">
          <strong>Řidič:</strong> „Vyzkoušet jako Řidič Pavel“ → zadejte „Praha“ a „Hledat volné termíny“ → klikněte na
          nejbližší termín, vyplňte SPZ a potvrďte. Rezervace je hned v „Moje rezervace“, kde jde i zrušit.
        </li>
        <li className="mb-1">
          <strong>Mobilní služba:</strong> ve vyhledávání přepněte na „Mobilní (přijedeme)“. U servisu je vidět příplatek za
          výjezd a ve formuláři se zadává adresa.
        </li>
        <li className="mb-1">
          <strong>Servis:</strong> odhlaste se a „Vyzkoušet jako Servis Pneu Smíchov“ → v dnešní frontě označte řidiče jako
          přijatého, pak hotovo nebo nedorazil. Odtud je i tisková sjetina.
        </li>
        <li className="mb-1">
          <strong>Obsazenost:</strong> v „Můj servis“ je přehled obsazenosti po dnech (špičky) a hromadné vygenerování
          termínů, třeba na dva týdny se dvěma stáními.
        </li>
        <li className="mb-1">
          <strong>Provozovatel:</strong> „Vyzkoušet jako Provozovatel“ → v administraci schvalování servisů, rezervace po
          týdnech, podíl nedorazivších a poptávky. Po ukázce tu demo vrátíte do výchozího stavu tlačítkem „Přegenerovat demo data“.
        </li>
      </ol>

      <h2 className="h2">Vrátit demo do výchozího stavu</h2>
      <p className="mb-3 text-sm">
        Tlačítko „Přegenerovat demo data“ smaže všechno, co v demu přibylo nebo se změnilo, a nahraje výchozí ukázková data
        s termíny od dneška včetně demo účtů všech rolí. Jde to opakovat kdykoli. Najdete ho v administraci provozovatele
        {profile?.role === "admin" ? " a tady:" : " (přihlaste se jako Provozovatel)."}
      </p>
      {profile?.role === "admin" && <ResetDemoButton back="/o-demu" />}
    </div>
  );
}
