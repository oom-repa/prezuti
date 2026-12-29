# Přezutí (prezuti)

**Běží na:** https://prezuti.vercel.app

Marketplace pro přezutí pneumatik (MVP): pneuservisy vypíšou sloty, řidič si z mobilu zarezervuje přesný čas (v servisu nebo mobilní službu s příplatkem), servis odbavuje denní frontu a sleduje obsazenost. Platba na místě.

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

## Kontext

Co appka řeší a proč. Tahle sekce je zadání pro vývojáře a coding agenty; zbytek README popisuje, co je hotové a jak to spustit.

### Problém
Přezouvání pneumatik je dvakrát ročně boj: fronty, čekání, nejistý čas.

### Pro koho
Řidiči a pneuservisy; provozovatel schvaluje servisy.

### Co má appka dělat
- Profil servisu: adresa, otevírací doba, služby a ceník podle typu vozu, mobilní služba ano nebo ne (příplatek a oblast), počet stání.
- Termíny: servis je generuje hromadně (rozsah dní, hodiny, délka, počet stání) a může je ručně blokovat; denní mřížka se stavem.
- Rezervace řidičem je jádro: hledání podle města, data a typu služby (v servisu nebo mobilní), seznam servisů s nejbližšími volnými termíny a cenou, formulář (jméno, telefon, SPZ, typ vozu, pneu na discích, uskladněné pneu a číslo úložky, poznámka, u mobilní služby adresa).
- Potvrzení je okamžité a termín se zabere atomicky, bez dvojích rezervací.
- Řidič má lehkou registraci, přehled rezervací a zrušení do nastaveného počtu hodin předem.
- Servis: denní fronta (čas, SPZ, služba, telefon) se stavy přijato, hotovo, nedorazil; tisková sjetina; přehled obsazenosti po dnech, aby viděl špičky.
- Provozovatel: schvalování servisů, přehled rezervací, základní čísla (rezervace za týden, podíl nedorazivších).
- Řidič má zarezervovat z mobilu do 90 sekund; pohled servisu je fronta na tabletu u pultu.

### Co záměrně není v rozsahu
- Online platby, SMS a e-maily, sklad pneumatik (jen číslo úložky), věrnostní program, mapy, AI.

### Hotovo, když
1. Servis si vygeneruje termíny na dva týdny se dvěma stáními.
2. Řidič najde nejbližší volný termín a zarezervuje s SPZ; dvojí rezervace téhož termínu není možná.
3. Servis odbavuje denní frontu a označuje hotovo nebo nedorazil; přehled ukazuje špičky.
4. Mobilní služba jde rezervovat s adresou a příplatkem.

### Kde je potenciál a co má prototyp ověřit
- Bolest je skutečná a každoroční, ale větší servisy a řetězce mají vlastní rezervace.
- Servisy nemají důvod platit provizi, když mají ve špičce plno i bez appky.
- Zajímavější je mobilní přezutí (skutečná úspora času), ale je provozně náročné a taky sezónní.
- Pokud vůbec, pak jako funkce existujícího softwaru pro autoservisy.
- Ověřit: je rezervace pro řidiče rychlejší než telefon?

### Rizika a hranice
- Sezónní tržiště je nejtěžší druh: poptávka je ve dvou krátkých obdobích a dvakrát ročně je třeba znovu získat pozornost obou stran.
- Tenké marže, platba na místě.
- Nápad je v archivu.

### Zásady pro prototyp
- Řeší se hlavní průchod, ne okrajové stavy. Appka má vypadat jako hotový produkt, uvnitř zůstat jednoduchá.
- Nemusí být v produkční kvalitě, ale musí jít snadno hlásit a rychle opravovat chyby.
- Rozhoduje, jestli prototyp ukáže podnikatelský potenciál nápadu.
- Repo je veřejné: žádná tajemství, v seedu jen vymyšlená data.

## Demo

Stejný text je v appce na stránce **O tomto demu** (`/o-demu`, odkaz v hlavičce a na přihlašovací stránce, i bez přihlášení).

Přezutí je rezervační systém pro přezouvání pneumatik. Pneuservisy vypíšou volné termíny a řidič si z mobilu za minutu zarezervuje přesný čas, v servisu nebo s mobilní službou, která přijede za ním. Servis pak u pultu odbavuje denní frontu a vidí, kdy má špičky. Platí se na místě. Všechna data v demu (servisy, ceníky, řidiči, SPZ, rezervace) jsou vymyšlená.

**Role:** řidič (hledá a rezervuje, může zrušit), servis (profil s ceníkem, termíny, denní fronta, obsazenost), provozovatel (schvaluje servisy, sleduje čísla). Demo účty `ridic.pavel`, `servis.smichov`, `provozovatel`, heslo vždy `demo`; na přihlašovací stránce tlačítka „Vyzkoušet jako …“.

**Co skutečně funguje** (ukládá se do databáze):
- hledání volných termínů a rezervace, termín se zabere okamžitě a dva řidiči ho dostat nemohou;
- mobilní služba s příplatkem a adresou, cena podle ceníku servisu a typu vozu;
- přehled vlastních rezervací a zrušení do lhůty nastavené servisem;
- profil servisu, ceník, hromadné generování termínů, ruční blokace;
- denní fronta (přijato, hotovo, nedorazil), tisková sjetina, obsazenost po dnech;
- schvalování servisů a čísla v administraci;
- zpětná vazba z každé stránky a poptávka, když není volný termín.

**Co je ukázkové nebo zatím chybí:**
- servisy, ceníky a termíny na dva týdny dopředu jsou předvyplněné, demo servis má každý den připravenou frontu tří řidičů;
- demo řidič (i každý nový řidič) dostane automaticky dvě ukázkové rezervace, nadcházející a hotovou;
- demo účty sdílí všichni zájemci, demo provozovatel smí měnit jen ukázková data;
- potvrzení je jen na obrazovce: SMS, e-maily ani online platba nejsou (platí se na místě);
- mapa servisů, sklad pneumatik (jen číslo úložky) a věrnostní program nejsou;
- registrace nových účtů je jen pro pozvané.

**Ukázka za pět minut:**
1. **Řidič:** „Vyzkoušet jako Řidič Pavel“ → „Praha“ → „Hledat volné termíny“ → nejbližší termín, SPZ, potvrdit. Rezervace je hned v „Moje rezervace“, kde jde i zrušit.
2. **Mobilní služba:** ve vyhledávání „Mobilní (přijedeme)“; u servisu je příplatek za výjezd, ve formuláři adresa.
3. **Servis:** odhlásit, „Vyzkoušet jako Servis Pneu Smíchov“ → v dnešní frontě přijato, pak hotovo nebo nedorazil; odtud i tisková sjetina.
4. **Obsazenost:** „Můj servis“ → obsazenost po dnech (špičky) a hromadné vygenerování termínů (např. dva týdny, dvě stání).
5. **Provozovatel:** „Vyzkoušet jako Provozovatel“ → schvalování servisů, rezervace po týdnech, podíl nedorazivších, poptávky. Po ukázce „Přegenerovat demo data“.

**Přegenerovat demo data** (administrace provozovatele a pro provozovatele i stránka O tomto demu): po potvrzení smaže všechna ukázková data (servisy ze seedu a demo účtů i s ceníky, termíny a rezervacemi, rezervace fiktivních a demo řidičů jinde) a v jedné transakci nahraje výchozí sadu z `lib/seed-data.mjs` s termíny od dneška; pak srovná demo účty všech rolí a demo servisu připraví dnešní frontu (`lib/demo-reset.mjs`, akce `resetDemo`). Skutečné servisy, zpětnou vazbu a poptávky nechá být. Výchozí sada nemá testovací zbytky (hlídá `tests/demo-reset.test.ts`); automatické testy do databáze nesahají.

## Role a stránky

- **Řidič** (každý přihlášený): `/` hledání (město/část, datum od–do, v servisu / mobilní, vůz) → nejbližší volné sloty s cenou → `/rezervace/nova` → `/moje` (přehled, zrušení do X hodin předem podle servisu).
- **Servis** (`/servis/profil` – vyplněním profilu se z řidiče stane servis): profil, ceník (služba × osobní/SUV/dodávka), mobilní služba; `/servis` heatmapa obsazenosti po dnech + hromadné generování slotů; `/servis/den` denní fronta (přijato → hotovo / nedorazil) a mřížka slotů s ruční blokací; `/servis/tisk` tisková sjetina.
- **Admin** (`/admin`): schvalování servisů (neschválený servis není ve vyhledávání), rezervace po týdnech, no-show rate, poslední rezervace, tlačítko „Přegenerovat demo data“. Admina nastaví `npm run db:make-admin -- <email>` (uživatel se nejdřív zaregistruje).

## Struktura

- `app/actions.ts` – všechny zápisy; oprávnění („RLS“ ze zadání) se kontrolují tady a v `lib/queries.ts` (servis jen svá data, řidič své rezervace)
- `lib/tires.ts` – čistá logika: číselníky, cena, plán slotů, lhůta zrušení, heatmapa (testy v `tests/`)
- `lib/access.ts` – profil a role přihlášeného; `lib/auth.ts` – Neon Auth
- Rezervace je atomická: `UPDATE slots … WHERE status = 'free'` s `FOR UPDATE SKIP LOCKED` v transakci + unikátní index „jedna platná rezervace na slot“
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); `lib/seed-data.mjs` + `scripts/seed.mjs` – fiktivní data (3 servisy s ceníky, sloty na 14 dní se 2 stáními, 5 rezervací) a demo účty, při každém produkčním buildu, idempotentně
- `lib/demo-data.ts` – řidič bez rezervací dostane po přihlášení 2 ukázkové (nadcházející přezutí a jedno hotové)
- Zpětná vazba (`components/feedback.tsx`, `app/api/feedback`, `lib/feedback*.ts`): tlačítko „Zpětná vazba“ na každé stránce i bez přihlášení (Chyba / Nápad / Dojem, diktování, nepovinné „Kdo jste“), po rezervaci jednou za návštěvu „Bylo to rychlejší než volat do servisu?“ (palec), v denní frontě servisu „Co mi tu chybí?“. Hledání bez volného termínu nabídne „Kdy a kde potřebujete přezout?“ a uloží poptávku (`saveDemand`, tabulka `demands`, přehled v `/admin`). Vše jde do DB a s `FEEDBACK_GITHUB_TOKEN` (jen právo zakládat issues v jednom repu) i jako issue do `FEEDBACK_GITHUB_REPO` (výchozí `oom-repa/zpetna-vazba`) se štítkem `prezuti`. Přikládá se stránka, verze (commit), účet a role, prohlížeč, okno a poslední chyba z konzole, nikdy obsah rezervací. Odkaz `?od=jmeno` se uloží do cookie a přidá se ke všemu, co ten člověk pošle.

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole
npm install
npm run db:migrate && npm run db:seed   # seed = ukázková data + demo účty (na Vercelu běží sám při buildu)
npm run dev
npm test && npm run lint && npm run build
```

Docker: `docker build -t prezuti . && docker run -p 3000:3000 --env-file .env.local prezuti` (při startu proběhnou migrace).

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build` (migrace → seed a demo účty → `next build`), proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce – účet pro každou roli, heslo vždy `demo` (na přihlašovací stránce tlačítka „Vyzkoušet jako …“):

| Jméno | Role / jméno v appce | Co má hotové |
| --- | --- | --- |
| `ridic.pavel` | řidič Pavel Horák | nadcházející rezervace (+ jedna hotová) u servisu Pneu Smíchov, na jeho jméno |
| `servis.smichov` | servis Pneu Smíchov | schválený servis ze seedu s ceníkem, sloty na 14 dní a dnešní frontou (doplňuje se denně) |
| `provozovatel` | provozovatel | administrace; měnit smí jen ukázková data (servisy ze seedu a demo účtů) |

Skryté aliasy (na stránce nejsou): `demo` / `demo` = provozovatel, dřívější `demo1`–`demo3` = řidič, servis, provozovatel. Server (`app/api/auth`) jméno přeloží na technický e-mail demo účtu (`lib/demo-users.mjs`, uživatel ho nevidí; zůstává z dřívějška `demoN@prezuti-demo.cz`, takže se nezakládají nové účty) a heslo na env `DEMO_PASSWORD` (společné pro všechny, ve Vercelu typ sensitive).

**Nic se nezakládá ručně.** Produkční build (`vercel-build`) po migracích spustí `scripts/seed.mjs`: doplní ukázková data z `lib/seed-data.mjs` (idempotentně) a `lib/demo-users-db.mjs` založí chybějící demo účty přímo ve schématu `neon_auth` (uživatel s ověřeným e-mailem + přihlášení heslem ve formátu Better Auth, scrypt), srovná jejich jméno (i na rezervacích demo řidiče), nastaví roli v `profiles` a demo servisu předá servis ze seedu. Když heslo neodpovídá `DEMO_PASSWORD` (např. po jeho změně), přepíše ho. Přímý zápis nepotřebuje síť k Neon Auth, trusted domains ani webhook. Pojistka: když demo přihlášení selže, server totéž udělá za běhu a přihlášení zopakuje. Role demo účtů je pevná (`lib/access.ts`), denně doplňovaná demo data řeší `lib/demo-data.ts`. E-maily demo účtů se běžnou registrací zabrat nedají.
