# Přezutí (prezuti)

Marketplace pro přezutí pneumatik (MVP): pneuservisy vypíšou sloty, řidič si z mobilu zarezervuje přesný čas (v servisu nebo mobilní službu s příplatkem), servis odbavuje denní frontu a sleduje obsazenost. Platba na místě. Zadání: https://trello.com/c/IhWau8Wj

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

## Role a stránky

- **Řidič** (každý přihlášený): `/` hledání (město/část, datum od–do, v servisu / mobilní, vůz) → nejbližší volné sloty s cenou → `/rezervace/nova` → `/moje` (přehled, zrušení do X hodin předem podle servisu).
- **Servis** (`/servis/profil` – vyplněním profilu se z řidiče stane servis): profil, ceník (služba × osobní/SUV/dodávka), mobilní služba; `/servis` heatmapa obsazenosti po dnech + hromadné generování slotů; `/servis/den` denní fronta (přijato → hotovo / nedorazil) a mřížka slotů s ruční blokací; `/servis/tisk` tisková sjetina.
- **Admin** (`/admin`): schvalování servisů (neschválený servis není ve vyhledávání), rezervace po týdnech, no-show rate, poslední rezervace. Admina nastaví `npm run db:make-admin -- <email>` (uživatel se nejdřív zaregistruje).

## Struktura

- `app/actions.ts` – všechny zápisy; oprávnění („RLS“ ze zadání) se kontrolují tady a v `lib/queries.ts` (servis jen svá data, řidič své rezervace)
- `lib/tires.ts` – čistá logika: číselníky, cena, plán slotů, lhůta zrušení, heatmapa (testy v `tests/`)
- `lib/access.ts` – profil a role přihlášeného; `lib/auth.ts` – Neon Auth
- Rezervace je atomická: `UPDATE slots … WHERE status = 'free'` s `FOR UPDATE SKIP LOCKED` v transakci + unikátní index „jedna platná rezervace na slot“
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); `seed.sql` – fiktivní data (3 servisy s ceníky, sloty na 14 dní se 2 stáními, 5 rezervací)
- `lib/demo-data.ts` – řidič bez rezervací dostane po přihlášení 2 ukázkové (nadcházející přezutí a jedno hotové)

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole
npm install
npm run db:migrate && npm run db:seed
npm run dev
npm test && npm run lint && npm run build
```

Docker: `docker build -t prezuti . && docker run -p 3000:3000 --env-file .env.local prezuti` (při startu proběhnou migrace).

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce: přihlášení jménem `demo` a heslem `demo` server přeloží na demo účet `demo@prezuti-demo.cz` (`lib/demo-account.ts`); jeho heslo je jen v env `DEMO_PASSWORD` (ve Vercelu typ sensitive).
