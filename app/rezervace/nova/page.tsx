import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { BookingForm } from "@/components/booking-form";
import { requireProfile } from "@/lib/access";
import { db } from "@/lib/db";
import { priceLists } from "@/lib/queries";
import { shops } from "@/lib/schema";
import { formatDateTime, VEHICLE_CLASSES, type VehicleClass } from "@/lib/tires";

type Params = { shop?: string; start?: string; mode?: string; vehicle?: string; error?: string };

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireProfile();
  const params = await searchParams;
  const [shop] = params.shop
    ? await db().select().from(shops).where(and(eq(shops.id, params.shop), eq(shops.approved, true)))
    : [];
  if (!shop || !params.start) {
    return (
      <p>
        Termín nenalezen. <Link href="/">Zpět na hledání</Link>
      </p>
    );
  }
  const mode = params.mode === "mobile" && shop.mobileService ? "mobile" : "shop";
  const vehicle = (VEHICLE_CLASSES.includes(params.vehicle as VehicleClass) ? params.vehicle : "car") as VehicleClass;
  const prices = (await priceLists([shop.id])).get(shop.id) ?? [];

  return (
    <div className="mx-auto max-w-md">
      <h1 className="h1">Rezervace</h1>
      <div className="card mb-4">
        <p className="font-semibold">{shop.name}</p>
        <p className="text-sm text-slate-600">
          {shop.address}, {shop.city}
        </p>
        <p className="mt-2 text-lg font-bold">{formatDateTime(new Date(params.start))}</p>
        <p className="text-sm text-slate-600">{mode === "mobile" ? `Mobilní služba – ${shop.mobileArea}` : "V servisu"}</p>
      </div>
      {params.error === "taken" && (
        <p className="mb-4 rounded bg-red-50 p-3 text-red-700" role="alert">
          Tento termín si mezitím zarezervoval někdo jiný. <Link href="/" className="underline">Vyberte jiný.</Link>
        </p>
      )}
      <BookingForm
        shopId={shop.id}
        start={params.start}
        mode={mode}
        vehicle={vehicle}
        prices={prices}
        mobileFee={mode === "mobile" ? shop.mobileFee : 0}
        cancelHours={shop.cancelHours}
      />
    </div>
  );
}
