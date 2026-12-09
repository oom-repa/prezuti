import { saveShop } from "@/app/actions";
import Link from "next/link";
import { getOwnShop, isDemoProfile, requireProfile } from "@/lib/access";
import { priceLists } from "@/lib/queries";
import { priceOf, SERVICE_LABELS, SERVICE_TYPES, VEHICLE_CLASSES, VEHICLE_LABELS } from "@/lib/tires";

// Profil servisu a ceník. Vyplněním se z řidiče stane servis (do schválení adminem neveřejný).
export default async function ShopProfilePage() {
  const profile = await requireProfile();
  if (isDemoProfile(profile) && profile.role !== "shop") {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="h1">Pro servisy</h1>
        <p>
          Demo účet má pevnou roli. Pohled servisu si vyzkoušíte po{" "}
          <Link href="/auth/sign-in" className="font-semibold text-teal-800">
            přihlášení jako demo servis
          </Link>{" "}
          (jméno servis.smichov, heslo demo).
        </p>
      </div>
    );
  }
  const shop = await getOwnShop(profile.userId);
  const prices = shop ? ((await priceLists([shop.id])).get(shop.id) ?? []) : [];

  return (
    <form action={saveShop} className="mx-auto flex max-w-xl flex-col gap-3">
      <h1 className="h1">{shop ? "Profil servisu" : "Registrace pneuservisu"}</h1>
      {shop && !shop.approved && (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">Čekáte na schválení provozovatelem. Sloty už můžete připravit.</p>
      )}
      <label className="label">
        Název servisu
        <input name="name" required defaultValue={shop?.name} className="input" />
      </label>
      <label className="label">
        Adresa
        <input name="address" required defaultValue={shop?.address} className="input" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Město
          <input name="city" required defaultValue={shop?.city} className="input" />
        </label>
        <label className="label">
          Část města
          <input name="district" defaultValue={shop?.district} className="input" />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Otevírací doba
          <input name="openingHours" defaultValue={shop?.openingHours} placeholder="Po–Pá 8–17, So 8–12" className="input" />
        </label>
        <label className="label">
          Telefon
          <input name="phone" type="tel" defaultValue={shop?.phone} className="input" />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">
          Počet stání
          <input name="bays" type="number" min={1} max={20} required defaultValue={shop?.bays ?? 2} className="input" />
        </label>
        <label className="label">
          Zrušení nejpozději (hodin předem)
          <input name="cancelHours" type="number" min={0} defaultValue={shop?.cancelHours ?? 24} className="input" />
        </label>
      </div>

      <fieldset className="card flex flex-col gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input name="mobileService" type="checkbox" defaultChecked={shop?.mobileService} /> Nabízíme mobilní službu (technik přijede)
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="label">
            Obsluhovaná oblast
            <input name="mobileArea" defaultValue={shop?.mobileArea} placeholder="Praha 5, Praha 13" className="input" />
          </label>
          <label className="label">
            Příplatek (Kč)
            <input name="mobileFee" type="number" min={0} defaultValue={shop?.mobileFee ?? 0} className="input" />
          </label>
        </div>
      </fieldset>

      <h2 className="h2">Ceník (Kč, prázdné = nenabízíme)</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th />
              {VEHICLE_CLASSES.map((v) => (
                <th key={v} className="px-1 text-left">
                  {VEHICLE_LABELS[v]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SERVICE_TYPES.map((type) => (
              <tr key={type}>
                <td className="pr-2">{SERVICE_LABELS[type]}</td>
                {VEHICLE_CLASSES.map((v) => (
                  <td key={v} className="p-1">
                    <input
                      name={`price-${type}-${v}`}
                      type="number"
                      min={0}
                      defaultValue={priceOf(prices, type, v)}
                      aria-label={`${SERVICE_LABELS[type]} – ${VEHICLE_LABELS[v]}`}
                      className="input"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button className="btn-primary py-2">Uložit</button>
    </form>
  );
}
