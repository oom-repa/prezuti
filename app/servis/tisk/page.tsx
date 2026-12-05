import { PrintButton } from "@/components/print-button";
import { requireShop } from "@/lib/access";
import { shopDay } from "@/lib/queries";
import { formatDay, formatTime, pragueDate, SERVICE_LABELS, VEHICLE_LABELS } from "@/lib/tires";

// Denní tisková sjetina rezervací.
export default async function PrintPage({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const shop = await requireShop();
  const day = (await searchParams).d || pragueDate();
  const queue = (await shopDay(shop.id, day)).filter((r) => r.booking);

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <h1 className="text-xl font-bold">
          {shop.name} – {formatDay(day)} ({queue.length} rezervací)
        </h1>
        <PrintButton />
      </div>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-slate-800 text-left">
            <th className="p-1">Čas</th>
            <th className="p-1">Stání</th>
            <th className="p-1">SPZ</th>
            <th className="p-1">Vůz</th>
            <th className="p-1">Služba</th>
            <th className="p-1">Zákazník</th>
            <th className="p-1">Poznámka</th>
            <th className="p-1">✓</th>
          </tr>
        </thead>
        <tbody>
          {queue.map(({ slot, booking: b }) => (
            <tr key={b!.id} className="border-b border-slate-300 align-top">
              <td className="p-1 font-bold">{formatTime(slot.startAt)}</td>
              <td className="p-1">{slot.bayNo}</td>
              <td className="p-1 font-mono font-bold">{b!.plate}</td>
              <td className="p-1">{VEHICLE_LABELS[b!.vehicleClass]}</td>
              <td className="p-1">
                {b!.services.map((s) => SERVICE_LABELS[s]).join(", ")}
                {b!.serviceType === "mobile" && <div className="font-semibold">Mobilní: {b!.address}</div>}
                {b!.storedTires && <div>Úložka: {b!.storageNo || "?"}</div>}
              </td>
              <td className="p-1">
                {b!.name}
                <br />
                {b!.phone}
              </td>
              <td className="p-1">{b!.note}</td>
              <td className="p-1">☐</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
