import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { DEMO_ACCOUNTS, isDemoOwner } from "@/lib/demo-account";
import { bookings, profiles, shopServices, shops, slots } from "@/lib/schema";
import { TIME_ZONE } from "@/lib/tires";

// Ukázková data pro každého řidiče: kdo ještě nemá žádnou rezervaci, dostane dvě fiktivní –
// nadcházející přezutí v servisu ze seedu (zabere volný slot) a jedno už hotové z minulosti.
// Servisy a jejich sloty jsou sdílené ze seed.sql. Servisy a admin data nedostávají.
// Demo servis (`demo-servis`) dostane servis ze seedu i s ceníkem, sloty a dnešní frontou (ensureDemoShop).

/** Servis ze seedu, který patří demo servisu; demo řidič má rezervaci právě u něj. */
export const DEMO_SHOP_ID = "a0000000-0000-4000-8000-000000000001";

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

    const [shop] = await tx.select({ id: shops.id }).from(shops)
      .where(eq(shops.approved, true))
      .orderBy(desc(sql`${shops.id} = ${DEMO_SHOP_ID}`), asc(shops.createdAt))
      .limit(1);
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

/** Id uživatelů demo účtů (podle e-mailu v profilu). */
export async function demoUserIds(): Promise<Set<string>> {
  const rows = await db()
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(inArray(profiles.email, DEMO_ACCOUNTS.map((a) => a.email)));
  return new Set(rows.map((r) => r.userId));
}

/** Patří servis seedu nebo demo účtu? Jen takové smí měnit demo provozovatel. */
export async function isDemoShop(shopId: string) {
  const [shop] = await db().select({ userId: shops.userId }).from(shops).where(eq(shops.id, shopId));
  return Boolean(shop) && isDemoOwner(shop.userId, await demoUserIds());
}

const today = sql`(now() AT TIME ZONE ${TIME_ZONE})::date`;

/**
 * Demo servis: servis ze seedu (založí ho, kdyby seed neproběhl) převezme demo účet, je schválený,
 * má ceník, sloty na 14 dní (2 stání) a dnes tři rezervace ve frontě. Levná kontrola na začátku,
 * plné doplnění jen když dnes ve frontě nic není (tj. jednou denně), takže demo nikdy nezestárne.
 */
export async function ensureDemoShop(userId: string) {
  const { rows } = await db().execute<{ ok: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM shops sh JOIN slots s ON s.shop_id = sh.id JOIN bookings b ON b.slot_id = s.id
      WHERE sh.id = ${DEMO_SHOP_ID} AND sh.user_id = ${userId} AND sh.approved AND b.status <> 'cancelled'
        AND (s.start_at AT TIME ZONE ${TIME_ZONE})::date = ${today}) AS ok`);
  if (rows[0]?.ok) return;

  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('prezuti-demo-shop'))`);
    await tx.execute(sql`
      INSERT INTO shops (id, user_id, name, address, city, district, opening_hours, phone, bays,
                         mobile_service, mobile_area, mobile_fee, cancel_hours, approved)
      VALUES (${DEMO_SHOP_ID}, ${userId}, 'Pneu Smíchov', 'Nádražní 12', 'Praha', 'Praha 5',
              'Po–Pá 8–17, So 8–12', '+420 600 000 101', 2, true, 'Praha 5, Praha 13', 490, 24, true)
      ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, approved = true`);
    await tx.execute(sql`
      INSERT INTO shop_services (shop_id, type, vehicle_class, price)
      SELECT ${DEMO_SHOP_ID}::uuid, p.type, p.vehicle_class, p.price
      FROM (VALUES ('rims', 'car', 600), ('rims', 'suv', 800), ('rims', 'van', 950),
                   ('tires', 'car', 1000), ('tires', 'suv', 1300), ('tires', 'van', 1500),
                   ('balancing', 'car', 400), ('balancing', 'suv', 500), ('balancing', 'van', 600),
                   ('storage', 'car', 800), ('storage', 'suv', 1000), ('storage', 'van', 1100)) AS p(type, vehicle_class, price)
      WHERE NOT EXISTS (SELECT 1 FROM shop_services WHERE shop_id = ${DEMO_SHOP_ID})`);
    // Sloty jako v seedu (Po–Pá 8–17, So 8–12, 2 stání) na 14 dní od dneška; existující zůstanou.
    await tx.execute(sql`
      INSERT INTO slots (shop_id, start_at, duration, bay_no)
      SELECT ${DEMO_SHOP_ID}::uuid, ((d + make_interval(hours => h)) AT TIME ZONE ${TIME_ZONE}), 60, b
      FROM (SELECT ${today} + i AS d FROM generate_series(0, 13) AS i) AS days,
           generate_series(8, 16) AS h, generate_series(1, 2) AS b
      WHERE extract(isodow FROM d) < 6 OR (extract(isodow FROM d) = 6 AND h < 12)
      ON CONFLICT DO NOTHING`);
    // Dnešní fronta: tři fiktivní řidiči v 9, 11 a 14 h na stání 1 (sloty založí i o víkendu).
    await tx.execute(sql`
      INSERT INTO slots (shop_id, start_at, duration, bay_no)
      SELECT ${DEMO_SHOP_ID}::uuid, ((${today} + make_interval(hours => h)) AT TIME ZONE ${TIME_ZONE}), 60, 1
      FROM unnest(ARRAY[9, 11, 14]) AS h
      ON CONFLICT DO NOTHING`);
    await tx.execute(sql`
      WITH picked AS (
        SELECT s.id, row_number() OVER (ORDER BY s.start_at) AS n
        FROM slots s
        WHERE s.shop_id = ${DEMO_SHOP_ID} AND s.bay_no = 1 AND s.status = 'free'
          AND (s.start_at AT TIME ZONE ${TIME_ZONE})::date = ${today}
          AND extract(hour FROM s.start_at AT TIME ZONE ${TIME_ZONE}) IN (9, 11, 14)
      ), demo (n, driver, plate, name, phone, vehicle, on_rims, services, price) AS (
        VALUES (1, 'seed-driver-1', '1AB 2345', 'Jan Testovací', '+420 700 000 001', 'car', true, ARRAY['rims'], 600),
               (2, 'seed-driver-2', '2BC 3456', 'Eva Ukázková', '+420 700 000 002', 'suv', false, ARRAY['tires', 'balancing'], 1800),
               (3, 'seed-driver-4', '4DE 5678', 'Lucie Vzorová', '+420 700 000 004', 'car', true, ARRAY['rims', 'storage'], 1400)
      ), inserted AS (
        INSERT INTO bookings (slot_id, driver_id, service_type, vehicle_class, services, price, name, phone, plate, on_rims)
        SELECT p.id, d.driver, 'shop', d.vehicle, d.services, d.price, d.name, d.phone, d.plate, d.on_rims
        FROM picked p JOIN demo d ON d.n = p.n
        RETURNING slot_id
      )
      UPDATE slots SET status = 'booked' WHERE id IN (SELECT slot_id FROM inserted)`);
  });
}
