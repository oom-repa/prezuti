import { setShopApproved } from "@/app/actions";
import { ResetDemoButton, ResetDemoNotice } from "@/components/reset-demo-button";
import { isDemoProfile, requireAdmin } from "@/lib/access";
import { isDemoOwner } from "@/lib/demo-account";
import { demoUserIds } from "@/lib/demo-data";
import { allShops, bookingSpeedVotes, recentBookings, recentDemands, weeklyMetrics } from "@/lib/queries";
import { BOOKING_STATUS_LABELS, formatDateTime, formatDay, formatPrice, noShowRate, VEHICLE_LABELS } from "@/lib/tires";

const percent = (v: number | null) => (v === null ? "–" : `${Math.round(v * 100)} %`);

// Admin platformy: schvalování servisů, metriky, přehled rezervací.
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ pregenerovano?: string }> }) {
  const { pregenerovano } = await searchParams;
  const admin = await requireAdmin();
  const [shopList, bookingList, weeks, demandList, votes, demoIds] = await Promise.all([
    allShops(),
    recentBookings(),
    weeklyMetrics(),
    recentDemands(),
    bookingSpeedVotes(),
    demoUserIds(),
  ]);
  // Demo provozovatel je veřejný: skutečné servisy jen vidí a SPZ skutečných řidičů má skryté.
  const demo = isDemoProfile(admin);
  const editable = (userId: string) => !demo || isDemoOwner(userId, demoIds);
  const done = weeks.reduce((s, w) => s + w.done, 0);
  const noShow = weeks.reduce((s, w) => s + w.no_show, 0);

  return (
    <div>
      <h1 className="h1">Admin</h1>
      <ResetDemoNotice status={pregenerovano} />
      {demo && (
        <p className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-800">
          Demo účet provozovatele: měnit jde jen ukázková data, skutečné servisy a údaje řidičů jsou jen pro čtení.
        </p>
      )}

      <section className="card mb-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 text-sm">
          <strong>Demo data</strong>
          <span className="block text-slate-500">
            Smaže ukázkové servisy, termíny a rezervace (i to, co přibylo při zkoušení) a nahraje výchozí sadu s termíny od
            dneška včetně demo účtů všech rolí. Skutečné servisy, zpětnou vazbu a poptávky nechá být.
          </span>
        </div>
        <ResetDemoButton back="/admin" />
      </section>

      <h2 className="h2">Servisy</h2>
      <ul className="flex flex-col gap-2">
        {shopList.map((shop) => (
          <li key={shop.id} className="card flex flex-wrap items-center gap-3" data-testid="admin-shop">
            <span className="font-medium">{shop.name}</span>
            <span className="text-sm text-slate-500">
              {shop.city} {shop.district} · {shop.bays} stání {shop.mobileService && "· mobilní"}
            </span>
            <span className="ml-auto flex items-center gap-2">
              {shop.approved ? (
                <span className="badge bg-emerald-100 text-emerald-800">Schválen</span>
              ) : (
                <span className="badge bg-amber-100 text-amber-800">Čeká</span>
              )}
              {editable(shop.userId) && (
                <form action={setShopApproved.bind(null, shop.id, !shop.approved)}>
                  <button className={shop.approved ? "btn" : "btn-primary"}>{shop.approved ? "Pozastavit" : "Schválit"}</button>
                </form>
              )}
            </span>
          </li>
        ))}
      </ul>

      <h2 className="h2">Metriky</h2>
      <p className="mb-2 text-sm">
        No-show rate (8 týdnů): <strong data-testid="no-show-rate">{percent(noShowRate(done, noShow))}</strong> ({noShow} z{" "}
        {done + noShow} odbavených)
      </p>
      <table className="text-sm">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="pr-4">Týden od</th>
            <th className="pr-4">Rezervací</th>
            <th className="pr-4">Hotovo</th>
            <th className="pr-4">Nedorazil</th>
            <th>Zrušeno</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((w) => (
            <tr key={w.week}>
              <td className="pr-4">{formatDay(w.week)}</td>
              <td className="pr-4 font-semibold">{w.total}</td>
              <td className="pr-4">{w.done}</td>
              <td className="pr-4">{w.no_show}</td>
              <td>{w.cancelled}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-4 text-sm">
        Rychlejší než volat do servisu? <strong data-testid="speed-votes">👍 {votes.up} · 👎 {votes.down}</strong>
      </p>

      <h2 className="h2">Poptávky bez volného termínu ({demandList.length})</h2>
      {demandList.length === 0 ? (
        <p className="text-sm text-slate-500">Zatím žádné.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="pr-3">Kdy přišla</th>
                <th className="pr-3">Kde</th>
                <th className="pr-3">Kdy</th>
                <th className="pr-3">Služba</th>
                <th className="pr-3">Kontakt</th>
                <th>Poznámka</th>
              </tr>
            </thead>
            <tbody>
              {demandList.map((d) => (
                <tr key={d.id} className="border-t border-slate-200" data-testid="admin-demand">
                  <td className="pr-3">{formatDateTime(d.createdAt)}</td>
                  <td className="pr-3">{d.place}</td>
                  <td className="pr-3">{d.wantedWhen}</td>
                  <td className="pr-3">
                    {d.serviceType === "mobile" ? "mobilní" : "v servisu"}, {VEHICLE_LABELS[d.vehicleClass]}
                  </td>
                  <td className="pr-3">{d.contact}</td>
                  <td>{d.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="h2">Poslední rezervace</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="pr-3">Termín</th>
              <th className="pr-3">Servis</th>
              <th className="pr-3">SPZ</th>
              <th className="pr-3">Typ</th>
              <th className="pr-3">Cena</th>
              <th>Stav</th>
            </tr>
          </thead>
          <tbody>
            {bookingList.map(({ booking, slot, shopName }) => (
              <tr key={booking.id} className="border-t border-slate-200">
                <td className="pr-3">{formatDateTime(slot.startAt)}</td>
                <td className="pr-3">{shopName}</td>
                <td className="pr-3 font-mono">{editable(booking.driverId) ? booking.plate : "•••"}</td>
                <td className="pr-3">{booking.serviceType === "mobile" ? "mobilní" : "v servisu"}</td>
                <td className="pr-3">{formatPrice(booking.price)}</td>
                <td>{BOOKING_STATUS_LABELS[booking.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
