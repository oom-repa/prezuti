import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, demands, shopServices, shops, slots } from "@/lib/schema";
import { TIME_ZONE, type PriceList, type ServiceMode } from "@/lib/tires";

// Čtení. Každý dotaz pro servis/řidiče filtruje podle vlastníka (v zadání „RLS“).

/** Začátek dne (YYYY-MM-DD) v pražském čase jako SQL timestamptz. */
const dayStart = (date: string) => sql`((${date}::date)::timestamp AT TIME ZONE ${TIME_ZONE})`;
const dayEnd = (date: string) => sql`((${date}::date + 1)::timestamp AT TIME ZONE ${TIME_ZONE})`;

export type SearchResult = {
  id: string;
  name: string;
  address: string;
  city: string;
  district: string;
  openingHours: string;
  mobileService: boolean;
  mobileArea: string;
  mobileFee: number;
  slots: Date[];
  prices: PriceList;
};

/**
 * Hledání řidiče: schválené servisy v městě/části s volnými sloty v rozsahu dní,
 * seřazené podle nejbližšího volného termínu. Slot = čas, kdy je volné aspoň jedno stání.
 */
export async function searchShops(filter: { q: string; from: string; to: string; mode: ServiceMode }) {
  const { rows } = await db().execute<{
    id: string;
    name: string;
    address: string;
    city: string;
    district: string;
    opening_hours: string;
    mobile_service: boolean;
    mobile_area: string;
    mobile_fee: number;
    slots: string[] | null;
  }>(sql`
    SELECT sh.id, sh.name, sh.address, sh.city, sh.district, sh.opening_hours,
      sh.mobile_service, sh.mobile_area, sh.mobile_fee,
      (SELECT json_agg(t ORDER BY t) FROM (
         SELECT DISTINCT s.start_at AS t FROM slots s
         WHERE s.shop_id = sh.id AND s.status = 'free' AND s.start_at > now()
           AND s.start_at >= ${dayStart(filter.from)} AND s.start_at < ${dayEnd(filter.to)}
         ORDER BY t LIMIT 8) f) AS slots
    FROM shops sh
    WHERE sh.approved
      AND unaccent(sh.city || ' ' || sh.district || ' ' || sh.mobile_area) ILIKE unaccent(${`%${filter.q}%`})
      AND (${filter.mode} = 'shop' OR sh.mobile_service)
  `);
  const prices = await priceLists(rows.map((r) => r.id));
  const results: SearchResult[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    address: r.address,
    city: r.city,
    district: r.district,
    openingHours: r.opening_hours,
    mobileService: r.mobile_service,
    mobileArea: r.mobile_area,
    mobileFee: r.mobile_fee,
    slots: (r.slots ?? []).map((t) => new Date(t)),
    prices: prices.get(r.id) ?? [],
  }));
  const first = (r: SearchResult) => r.slots[0]?.getTime() ?? Infinity;
  return results.sort((a, b) => first(a) - first(b));
}

export async function priceLists(shopIds: string[]) {
  const map = new Map<string, PriceList>();
  if (!shopIds.length) return map;
  const rows = await db().select().from(shopServices).where(inArray(shopServices.shopId, shopIds));
  for (const r of rows) map.set(r.shopId, [...(map.get(r.shopId) ?? []), r]);
  return map;
}

/** Sloty jednoho dne servisu i s rezervacemi (pro mřížku a denní frontu). */
export async function shopDay(shopId: string, date: string) {
  return db()
    .select({ slot: slots, booking: bookings })
    .from(slots)
    .leftJoin(bookings, and(eq(bookings.slotId, slots.id), sql`${bookings.status} <> 'cancelled'`))
    .where(and(eq(slots.shopId, shopId), sql`${slots.startAt} >= ${dayStart(date)}`, sql`${slots.startAt} < ${dayEnd(date)}`))
    .orderBy(asc(slots.startAt), asc(slots.bayNo));
}

/** Obsazenost servisu po dnech (pražské datum → rezervováno / volno / blokováno). */
export async function shopHeatmap(shopId: string, from: string, days: number) {
  const { rows } = await db().execute<{ day: string; booked: number; free: number; blocked: number }>(sql`
    SELECT to_char(start_at AT TIME ZONE ${TIME_ZONE}, 'YYYY-MM-DD') AS day,
      count(*) FILTER (WHERE status = 'booked')::int AS booked,
      count(*) FILTER (WHERE status = 'free')::int AS free,
      count(*) FILTER (WHERE status = 'blocked')::int AS blocked
    FROM slots
    WHERE shop_id = ${shopId} AND start_at >= ${dayStart(from)}
      AND start_at < ((${from}::date + ${days}::int)::timestamp AT TIME ZONE ${TIME_ZONE})
    GROUP BY 1`);
  return new Map(rows.map((r) => [r.day, r]));
}

/** Rezervace řidiče (jen jeho). */
export async function driverBookings(driverId: string) {
  return db()
    .select({ booking: bookings, slot: slots, shop: shops })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(shops, eq(shops.id, slots.shopId))
    .where(eq(bookings.driverId, driverId))
    .orderBy(desc(slots.startAt));
}

// --- Admin ---

export async function allShops() {
  return db().select().from(shops).orderBy(asc(shops.approved), asc(shops.name));
}

export async function recentBookings(limit = 50) {
  return db()
    .select({ booking: bookings, slot: slots, shopName: shops.name })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(shops, eq(shops.id, slots.shopId))
    .orderBy(desc(bookings.createdAt))
    .limit(limit);
}

/** Rezervace po týdnech (podle termínu) za posledních 8 a příští 2 týdny + odbavené pro no-show rate. */
export async function weeklyMetrics() {
  const { rows } = await db().execute<{ week: string; total: number; done: number; no_show: number; cancelled: number }>(sql`
    SELECT to_char(date_trunc('week', s.start_at AT TIME ZONE ${TIME_ZONE}), 'YYYY-MM-DD') AS week,
      count(*) FILTER (WHERE b.status <> 'cancelled')::int AS total,
      count(*) FILTER (WHERE b.status = 'done')::int AS done,
      count(*) FILTER (WHERE b.status = 'no_show')::int AS no_show,
      count(*) FILTER (WHERE b.status = 'cancelled')::int AS cancelled
    FROM bookings b JOIN slots s ON s.id = b.slot_id
    WHERE s.start_at >= now() - interval '8 weeks' AND s.start_at < now() + interval '2 weeks'
    GROUP BY 1 ORDER BY 1 DESC`);
  return rows;
}

/** Poslední poptávky z hledání bez volného termínu. */
export async function recentDemands(limit = 30) {
  return db().select().from(demands).orderBy(desc(demands.createdAt)).limit(limit);
}

/** Odpovědi na „Bylo to rychlejší než volat do servisu?“ (palec nahoru / dolů). */
export async function bookingSpeedVotes() {
  const { rows } = await db().execute<{ up: number; down: number }>(sql`
    SELECT count(*) FILTER (WHERE rating = 1)::int AS up, count(*) FILTER (WHERE rating = -1)::int AS down
    FROM feedback WHERE kind = 'rating' AND topic = 'after_booking'`);
  return rows[0] ?? { up: 0, down: 0 };
}
