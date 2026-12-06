import Link from "next/link";
import { currentProfile } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { ensureDemoData } from "@/lib/demo-data";
import { searchShops } from "@/lib/queries";
import {
  formatDateTime,
  formatPrice,
  formatShortDate,
  formatTime,
  priceOf,
  pragueDate,
  VEHICLE_CLASSES,
  VEHICLE_LABELS,
  type ServiceMode,
  type VehicleClass,
} from "@/lib/tires";

type Search = { q?: string; from?: string; to?: string; mode?: string; vehicle?: string };

// Hledání řidiče: město/část + datum od–do + v servisu / mobilní → servisy s nejbližšími volnými sloty.
export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const from = params.from || pragueDate();
  const to = params.to || pragueDate(7);
  const mode: ServiceMode = params.mode === "mobile" ? "mobile" : "shop";
  const vehicle = (VEHICLE_CLASSES.includes(params.vehicle as VehicleClass) ? params.vehicle : "car") as VehicleClass;
  const user = await currentUser();
  // Přihlášený řidič bez rezervací dostane ukázkové (profil s rolí řidiče vznikne v currentProfile).
  if (user && (await currentProfile())) await ensureDemoData(user);
  const results = await searchShops({ q, from, to, mode });

  function bookHref(shopId: string, start: Date) {
    const target = `/rezervace/nova?${new URLSearchParams({ shop: shopId, start: start.toISOString(), mode, vehicle })}`;
    return user ? target : `/auth/sign-in?next=${encodeURIComponent(target)}`;
  }

  return (
    <div>
      <h1 className="h1">Přezutí bez fronty</h1>
      <form className="card mb-6 grid grid-cols-2 gap-3 sm:grid-cols-6">
        <label className="label col-span-2">
          Město nebo část
          <input name="q" defaultValue={q} placeholder="např. Praha 5, Brno" className="input" />
        </label>
        <label className="label">
          Od
          <input name="from" type="date" defaultValue={from} className="input" />
        </label>
        <label className="label">
          Do
          <input name="to" type="date" defaultValue={to} className="input" />
        </label>
        <label className="label">
          Služba
          <select name="mode" defaultValue={mode} className="input">
            <option value="shop">V servisu</option>
            <option value="mobile">Mobilní (přijedeme)</option>
          </select>
        </label>
        <label className="label">
          Vůz
          <select name="vehicle" defaultValue={vehicle} className="input">
            {VEHICLE_CLASSES.map((v) => (
              <option key={v} value={v}>
                {VEHICLE_LABELS[v]}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-primary col-span-2 py-2 text-base sm:col-span-6">Hledat volné termíny</button>
      </form>

      {results.length === 0 && <p className="text-slate-500">Nic jsme nenašli. Zkuste jiné město nebo delší rozsah dní.</p>}
      <ul className="flex flex-col gap-4">
        {results.map((shop) => {
          const rims = priceOf(shop.prices, "rims", vehicle);
          const tires = priceOf(shop.prices, "tires", vehicle);
          return (
            <li key={shop.id} className="card" data-testid="shop">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{shop.name}</h2>
                <span className="text-sm text-slate-500">
                  {shop.address}, {shop.city}
                  {shop.district && ` – ${shop.district}`}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {rims !== undefined && <>Na discích {formatPrice(rims)}</>}
                {rims !== undefined && tires !== undefined && " · "}
                {tires !== undefined && <>přehození gum {formatPrice(tires)}</>}
                {mode === "mobile" && <> · příplatek za výjezd {formatPrice(shop.mobileFee)} ({shop.mobileArea})</>}
              </p>
              {shop.openingHours && <p className="text-xs text-slate-500">Otevřeno: {shop.openingHours}</p>}
              {shop.slots.length ? (
                <>
                  <p className="mt-3 text-sm font-medium">Nejbližší volný: {formatDateTime(shop.slots[0])}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {shop.slots.map((t) => (
                      <Link key={t.toISOString()} href={bookHref(shop.id, t)} className="btn" title={formatDateTime(t)}>
                        {formatShortDate(t)} <strong>{formatTime(t)}</strong>
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500">V tomto rozsahu nemá volné termíny.</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
