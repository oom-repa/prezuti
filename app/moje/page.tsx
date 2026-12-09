import Link from "next/link";
import { cancelBooking } from "@/app/actions";
import { QuickQuestion } from "@/components/feedback";
import { requireProfile } from "@/lib/access";
import { driverBookings } from "@/lib/queries";
import { BOOKING_STATUS_LABELS, canCancel, formatDateTime, formatPrice, SERVICE_LABELS, VEHICLE_LABELS } from "@/lib/tires";

export default async function MyBookingsPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const profile = await requireProfile();
  const { ok } = await searchParams;
  const rows = await driverBookings(profile.userId);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h1">Moje rezervace</h1>
      {ok && (
        <p className="mb-4 rounded bg-emerald-50 p-3 text-emerald-800" role="status">
          Hotovo, termín je váš. Platí se na místě.
        </p>
      )}
      {ok && <QuickQuestion topic="after_booking" question="Bylo to rychlejší než volat do servisu?" />}
      {rows.length === 0 && (
        <p className="text-slate-500">
          Zatím nic. <Link href="/">Najít termín</Link>
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {rows.map(({ booking, slot, shop }) => (
          <li key={booking.id} className={`card ${booking.id === ok ? "border-emerald-500" : ""}`} data-testid="booking">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-lg font-bold">{formatDateTime(slot.startAt)}</span>
              <span className="badge bg-slate-100">{BOOKING_STATUS_LABELS[booking.status]}</span>
            </div>
            <p className="font-medium">{shop.name}</p>
            <p className="text-sm text-slate-600">
              {booking.serviceType === "mobile" ? `Mobilní služba: ${booking.address}` : `${shop.address}, ${shop.city}`}
              {shop.phone && ` · tel. ${shop.phone}`}
            </p>
            <p className="text-sm">
              {booking.plate} · {VEHICLE_LABELS[booking.vehicleClass]} · {booking.services.map((s) => SERVICE_LABELS[s]).join(", ")} ·{" "}
              <strong>{formatPrice(booking.price)}</strong>
            </p>
            {canCancel(booking.status, slot.startAt, shop.cancelHours) && (
              <form action={cancelBooking.bind(null, booking.id)} className="mt-2">
                <button className="btn text-red-700">Zrušit rezervaci</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
