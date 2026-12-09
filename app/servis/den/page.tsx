import Link from "next/link";
import { setBookingStatus, toggleBlock } from "@/app/actions";
import { FeedbackLink } from "@/components/feedback";
import { requireShop } from "@/lib/access";
import { shopDay } from "@/lib/queries";
import { addDays, BOOKING_STATUS_LABELS, formatDay, formatTime, pragueDate, SERVICE_LABELS, VEHICLE_LABELS } from "@/lib/tires";

const SLOT_CLASS = { free: "bg-emerald-50 text-emerald-800", booked: "bg-teal-700 text-white", blocked: "bg-slate-300 text-slate-600" };

// Den servisu: fronta rezervací k odbavení (tablet u pultu) a mřížka slotů s blokací.
export default async function ShopDayPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const shop = await requireShop();
  const day = (await searchParams).d || pragueDate();
  const rows = await shopDay(shop.id, day);
  const queue = rows.filter((r) => r.booking);
  const times = [...new Set(rows.map((r) => r.slot.startAt.getTime()))];
  const bays = Math.max(0, ...rows.map((r) => r.slot.bayNo));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={`/servis/den?d=${addDays(day, -1)}`} className="btn" aria-label="Předchozí den">
          ←
        </Link>
        <h1 className="h1 mb-0">{formatDay(day)}</h1>
        <Link href={`/servis/den?d=${addDays(day, 1)}`} className="btn" aria-label="Další den">
          →
        </Link>
        <span className="ml-auto flex gap-2">
          <FeedbackLink
            label="Co mi tu chybí?"
            topic="shop_queue"
            title="Co vám u fronty chybí?"
            placeholder="Co byste u pultu potřebovali vidět nebo udělat jinak?"
          />
          <Link href={`/servis/tisk?d=${day}`} className="btn">
            Tisková sjetina
          </Link>
          <Link href="/servis" className="btn">
            Přehled
          </Link>
        </span>
      </div>

      <h2 className="h2">Fronta ({queue.length})</h2>
      {queue.length === 0 && <p className="text-slate-500">Na tento den nikdo nemá rezervaci.</p>}
      <ul className="flex flex-col gap-2">
        {queue.map(({ slot, booking: b }) => (
          <li key={b!.id} className="card flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="queue-item">
            <span className="text-xl font-bold">{formatTime(slot.startAt)}</span>
            <span className="rounded border-2 border-slate-800 px-2 font-mono font-bold">{b!.plate}</span>
            <span className="text-sm">
              {b!.services.map((s) => SERVICE_LABELS[s]).join(", ")} · {VEHICLE_LABELS[b!.vehicleClass]} · stání {slot.bayNo}
              {b!.serviceType === "mobile" && <strong> · MOBILNÍ: {b!.address}</strong>}
              {b!.storedTires && ` · úložka ${b!.storageNo || "?"}`}
              {b!.note && ` · ${b!.note}`}
            </span>
            <a href={`tel:${b!.phone}`} className="text-sm text-teal-800">
              {b!.name}, {b!.phone}
            </a>
            <span className="ml-auto flex items-center gap-2">
              <span className="badge bg-slate-100" data-testid="status">
                {BOOKING_STATUS_LABELS[b!.status]}
              </span>
              {b!.status === "booked" && (
                <form action={setBookingStatus.bind(null, b!.id, "arrived")}>
                  <button className="btn">Přijato</button>
                </form>
              )}
              {(b!.status === "booked" || b!.status === "arrived") && (
                <>
                  <form action={setBookingStatus.bind(null, b!.id, "done")}>
                    <button className="btn-primary">Hotovo</button>
                  </form>
                  <form action={setBookingStatus.bind(null, b!.id, "no_show")}>
                    <button className="btn text-red-700">Nedorazil</button>
                  </form>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>

      <h2 className="h2">Sloty</h2>
      {times.length === 0 ? (
        <p className="text-slate-500">
          Na tento den nejsou sloty. <Link href="/servis">Vygenerovat</Link>
        </p>
      ) : (
        <>
          <p className="mb-2 text-xs text-slate-500">Klepnutím na volný slot ho zablokujete, na blokovaný uvolníte.</p>
          <table className="text-sm">
            <thead>
              <tr>
                <th />
                {Array.from({ length: bays }, (_, i) => (
                  <th key={i} className="px-2 font-medium text-slate-500">
                    Stání {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {times.map((t) => (
                <tr key={t}>
                  <td className="pr-2 font-medium">{formatTime(new Date(t))}</td>
                  {Array.from({ length: bays }, (_, i) => {
                    const cell = rows.find((r) => r.slot.startAt.getTime() === t && r.slot.bayNo === i + 1);
                    if (!cell) return <td key={i} />;
                    const { slot, booking } = cell;
                    return (
                      <td key={i} className="p-0.5">
                        {slot.status === "booked" ? (
                          <div className={`rounded px-2 py-1 ${SLOT_CLASS.booked}`}>{booking?.plate ?? "rezervováno"}</div>
                        ) : (
                          <form action={toggleBlock.bind(null, slot.id)}>
                            <button className={`w-full rounded px-2 py-1 ${SLOT_CLASS[slot.status]}`}>
                              {slot.status === "free" ? "volno" : "blokováno"}
                            </button>
                          </form>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
