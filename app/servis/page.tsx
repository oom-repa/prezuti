import Link from "next/link";
import { generateSlots } from "@/app/actions";
import { requireShop } from "@/lib/access";
import { shopHeatmap } from "@/lib/queries";
import { addDays, calendarWeeks, heatClass, occupancy, pragueDate, SLOT_LENGTHS } from "@/lib/tires";

const WEEKS = 5;
const WEEKDAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];

// Dashboard servisu: sezónní obsazenost (heatmapa) a hromadné generování slotů.
export default async function ShopDashboard({ searchParams }: { searchParams: Promise<{ vygenerovano?: string }> }) {
  const shop = await requireShop();
  const { vygenerovano } = await searchParams;
  const today = pragueDate();
  const days = calendarWeeks(today, WEEKS);
  const heat = await shopHeatmap(shop.id, days[0], days.length);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="h1 mb-0">{shop.name}</h1>
        {!shop.approved && <span className="badge bg-amber-100 text-amber-800">Čeká na schválení</span>}
        <span className="ml-auto flex gap-2">
          <Link href={`/servis/den?d=${today}`} className="btn-primary">
            Dnešní fronta
          </Link>
          <Link href="/servis/profil" className="btn">
            Profil a ceník
          </Link>
        </span>
      </div>

      <h2 className="h2">Obsazenost po dnech</h2>
      <div className="grid grid-cols-7 gap-1 text-center text-xs" data-testid="heatmap">
        {WEEKDAYS.map((d) => (
          <div key={d} className="font-medium text-slate-500">
            {d}
          </div>
        ))}
        {days.map((day) => {
          const h = heat.get(day);
          const value = h ? occupancy(h) : null;
          return (
            <Link
              key={day}
              href={`/servis/den?d=${day}`}
              className={`rounded p-1 sm:p-2 ${heatClass(value)} ${day === today ? "ring-2 ring-teal-700" : ""}`}
              title={h ? `${h.booked} rezervováno, ${h.free} volno, ${h.blocked} blokováno` : "bez slotů"}
            >
              <div className="font-semibold">{Number(day.slice(8))}.</div>
              <div>{value === null ? "–" : `${Math.round(value * 100)} %`}</div>
            </Link>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Zelená = volno, žlutá ≥ 30 %, oranžová ≥ 60 %, červená ≥ 90 % obsazeno. Ve špičkách otevřete víkendové sloty.
      </p>

      <h2 className="h2">Vygenerovat sloty</h2>
      {vygenerovano && (
        <p className="mb-3 rounded bg-emerald-50 p-3 text-sm text-emerald-800" role="status">
          Hotovo: {vygenerovano} slotů (už existující se přeskočí).
        </p>
      )}
      <form action={generateSlots} className="card grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="label">
          Od
          <input name="dateFrom" type="date" required defaultValue={today} className="input" />
        </label>
        <label className="label">
          Do
          <input name="dateTo" type="date" required defaultValue={addDays(today, 13)} className="input" />
        </label>
        <label className="label">
          Otevírá
          <input name="timeFrom" type="time" required defaultValue="08:00" className="input" />
        </label>
        <label className="label">
          Zavírá
          <input name="timeTo" type="time" required defaultValue="17:00" className="input" />
        </label>
        <label className="label">
          Délka slotu
          <select name="length" defaultValue="60" className="input">
            {SLOT_LENGTHS.map((l) => (
              <option key={l} value={l}>
                {l} min
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Stání paralelně
          <input name="bays" type="number" min={1} max={20} required defaultValue={shop.bays} className="input" />
        </label>
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input name="weekends" type="checkbox" /> Včetně víkendů
        </label>
        <button className="btn-primary col-span-2 py-2 sm:col-span-4">Vygenerovat</button>
      </form>
    </div>
  );
}
