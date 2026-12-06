import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, profiles, shopServices, shops, slots } from "@/lib/schema";

// Ukázková data pro každého řidiče: kdo ještě nemá žádnou rezervaci, dostane dvě fiktivní –
// nadcházející přezutí v servisu ze seedu (zabere volný slot) a jedno už hotové z minulosti.
// Servisy a jejich sloty jsou sdílené ze seed.sql. Servisy a admin data nedostávají.

type Query = Pick<ReturnType<typeof db>, "select">;

async function hasBooking(q: Query, userId: string) {
  const [row] = await q.select({ id: bookings.id }).from(bookings).where(eq(bookings.driverId, userId)).limit(1);
  return Boolean(row);
}

/** Malé číslo odvozené z id, ať minulé sloty různých uživatelů nepadnou na stejný čas. */
function spread(userId: string, mod: number) {
  let h = 0;
  for (const c of userId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % mod;
}

/** Idempotentní: zámek podle uživatele + kontrola v jedné transakci, takže ani souběžné načtení nezdvojí data. */
export async function ensureDemoData(user: { id: string; name: string }) {
  if (await hasBooking(db(), user.id)) return;

  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${user.id}))`);
    const [profile] = await tx.select({ role: profiles.role }).from(profiles).where(eq(profiles.userId, user.id));
    if (profile?.role !== "driver" || (await hasBooking(tx, user.id))) return;

    const [shop] = await tx.select({ id: shops.id }).from(shops).where(eq(shops.approved, true)).orderBy(asc(shops.createdAt)).limit(1);
    if (!shop) return;
    const [rims] = await tx
      .select({ price: shopServices.price })
      .from(shopServices)
      .where(and(eq(shopServices.shopId, shop.id), eq(shopServices.type, "rims"), eq(shopServices.vehicleClass, "car")));
    const driver = {
      driverId: user.id,
      serviceType: "shop" as const,
      vehicleClass: "car" as const,
      services: ["rims" as const],
      price: rims?.price ?? 600,
      name: user.name || "Ukázkový řidič",
      phone: "+420 700 000 099",
      plate: "1AB 0099",
      onRims: true,
      storedTires: false,
      storageNo: "",
      note: "",
    };

    // Nadcházející: první volný slot servisu od pozítří (zabere ho stejně jako běžná rezervace).
    const { rows: upcoming } = await tx.execute<{ id: string }>(sql`
      UPDATE slots SET status = 'booked'
      WHERE id = (
        SELECT id FROM slots
        WHERE shop_id = ${shop.id} AND status = 'free'
          AND start_at > ((now() AT TIME ZONE 'Europe/Prague')::date + 2) AT TIME ZONE 'Europe/Prague'
        ORDER BY start_at, bay_no LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id`);
    if (upcoming[0]) await tx.insert(bookings).values({ ...driver, slotId: upcoming[0].id, status: "booked" });

    // Hotové: nový slot v minulosti (pracovní doba, den a hodina podle uživatele).
    const [past] = await tx
      .insert(slots)
      .values({
        shopId: shop.id,
        startAt: sql`(((now() AT TIME ZONE 'Europe/Prague')::date - ${20 + spread(user.id, 40)}::int)
          + make_interval(hours => ${8 + spread(user.id, 9)}::int)) AT TIME ZONE 'Europe/Prague'`,
        duration: 60,
        bayNo: 1,
        status: "booked",
      })
      .onConflictDoNothing()
      .returning({ id: slots.id });
    if (past) await tx.insert(bookings).values({ ...driver, slotId: past.id, services: ["tires"], price: driver.price + 400, onRims: false, status: "done" });
  });
}
