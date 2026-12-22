"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isDemoProfile, requireAdmin, requireProfile, requireShop } from "@/lib/access";
import { db } from "@/lib/db";
import { ensureDemoShop, isDemoShop } from "@/lib/demo-data";
import { resetDemoData } from "@/lib/demo-reset.mjs";
import { DEMO_USERS } from "@/lib/demo-users.mjs";
import { ensureDemoUsers } from "@/lib/demo-users-db.mjs";
import { demandText, KIND_LABELS } from "@/lib/feedback";
import { createFeedbackIssue, feedbackContext } from "@/lib/feedback-server";
import { priceLists } from "@/lib/queries";
import { bookings, demands, profiles, shopServices, shops, slots } from "@/lib/schema";
import {
  canCancel,
  normalizePlate,
  quote,
  SERVICE_TYPES,
  SLOT_LENGTHS,
  slotPlan,
  TIME_ZONE,
  VEHICLE_CLASSES,
  type BookingStatus,
  type VehicleClass,
} from "@/lib/tires";
import { takeFeedbackSlot } from "@/lib/feedback-limit";

// Všechny zápisy. Každá akce si ověří přihlášení a vlastnictví (v zadání „RLS“).

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const int = (form: FormData, key: string, fallback = 0) => Math.max(0, Math.round(Number(text(form, key)) || fallback));
const checked = (form: FormData, key: string) => form.get(key) === "on";

// --- Servis ---

/** Založení nebo úprava profilu servisu a ceníku. Nový servis čeká na schválení adminem. */
export async function saveShop(form: FormData) {
  const profile = await requireProfile();
  // Demo účty mají pevnou roli: servis z demo řidiče ani provozovatele nevznikne.
  if (isDemoProfile(profile) && profile.role !== "shop") throw new Error("Demo účet nemůže změnit roli");
  const values = {
    name: text(form, "name"),
    address: text(form, "address"),
    city: text(form, "city"),
    district: text(form, "district"),
    openingHours: text(form, "openingHours"),
    phone: text(form, "phone"),
    bays: Math.max(1, int(form, "bays", 1)),
    mobileService: checked(form, "mobileService"),
    mobileArea: text(form, "mobileArea"),
    mobileFee: int(form, "mobileFee"),
    cancelHours: int(form, "cancelHours", 24),
  };
  const prices = SERVICE_TYPES.flatMap((type) =>
    VEHICLE_CLASSES.map((vehicleClass) => ({ type, vehicleClass, raw: text(form, `price-${type}-${vehicleClass}`) })),
  ).filter((p) => p.raw !== "");

  await db().transaction(async (tx) => {
    const [shop] = await tx
      .insert(shops)
      .values({ userId: profile.userId, approved: false, ...values })
      .onConflictDoUpdate({ target: shops.userId, set: values })
      .returning({ id: shops.id });
    await tx.delete(shopServices).where(eq(shopServices.shopId, shop.id));
    if (prices.length) {
      await tx
        .insert(shopServices)
        .values(prices.map((p) => ({ shopId: shop.id, type: p.type, vehicleClass: p.vehicleClass, price: Math.round(Number(p.raw)) || 0 })));
    }
    if (profile.role === "driver") await tx.update(profiles).set({ role: "shop" }).where(eq(profiles.userId, profile.userId));
  });
  revalidatePath("/", "layout");
  redirect("/servis");
}

/** Hromadné vygenerování slotů; existující sloty (stejný čas a stání) zůstanou beze změny. */
export async function generateSlots(form: FormData) {
  const shop = await requireShop();
  const length = Number(text(form, "length"));
  const plan = slotPlan({
    dateFrom: text(form, "dateFrom"),
    dateTo: text(form, "dateTo"),
    timeFrom: text(form, "timeFrom"),
    timeTo: text(form, "timeTo"),
    length: SLOT_LENGTHS.includes(length as 30) ? length : 60,
    bays: Math.min(20, Math.max(1, int(form, "bays", shop.bays))),
    weekends: checked(form, "weekends"),
  });
  if (plan.length) {
    await db().execute(sql`
      INSERT INTO slots (shop_id, start_at, duration, bay_no)
      SELECT ${shop.id}, (x.local::timestamp AT TIME ZONE ${TIME_ZONE}), ${length}, x.bay
      FROM jsonb_to_recordset(${JSON.stringify(plan)}::jsonb) AS x(local text, bay int)
      ON CONFLICT (shop_id, start_at, bay_no) DO NOTHING`);
  }
  revalidatePath("/servis", "layout");
  redirect(`/servis?vygenerovano=${plan.length}`);
}

/** Ruční blokace / odblokování volného slotu. */
export async function toggleBlock(slotId: string) {
  const shop = await requireShop();
  await db().execute(sql`
    UPDATE slots SET status = CASE status WHEN 'free' THEN 'blocked' ELSE 'free' END
    WHERE id = ${slotId} AND shop_id = ${shop.id} AND status IN ('free', 'blocked')`);
  revalidatePath("/servis", "layout");
}

/** Odbavení fronty: přijato → hotovo / nedorazil. */
export async function setBookingStatus(bookingId: string, status: Extract<BookingStatus, "arrived" | "done" | "no_show">) {
  const shop = await requireShop();
  if (!["arrived", "done", "no_show"].includes(status)) throw new Error("Neplatný stav");
  await db().execute(sql`
    UPDATE bookings b SET status = ${status}
    FROM slots s
    WHERE b.id = ${bookingId} AND s.id = b.slot_id AND s.shop_id = ${shop.id} AND b.status <> 'cancelled'`);
  revalidatePath("/servis", "layout");
}

// --- Řidič ---

/**
 * Rezervace: v jedné transakci zabere první volné stání v daném čase
 * (UPDATE … WHERE status = 'free' s FOR UPDATE SKIP LOCKED), takže dva současní řidiči
 * nedostanou totéž stání. Unikátní index na platnou rezervaci slotu je pojistka v databázi.
 */
export async function createBooking(form: FormData) {
  const profile = await requireProfile();
  const shopId = text(form, "shopId");
  const start = new Date(text(form, "start"));
  const mode = text(form, "mode") === "mobile" ? "mobile" : "shop";
  const vehicle = (VEHICLE_CLASSES.includes(text(form, "vehicle") as VehicleClass) ? text(form, "vehicle") : "car") as VehicleClass;
  const [shop] = await db().select().from(shops).where(and(eq(shops.id, shopId), eq(shops.approved, true)));
  if (!shop || (mode === "mobile" && !shop.mobileService)) throw new Error("Servis nenalezen");

  const onRims = text(form, "onRims") === "yes";
  const { services, price } = quote((await priceLists([shop.id])).get(shop.id) ?? [], {
    vehicle,
    onRims,
    balancing: checked(form, "balancing"),
    storage: checked(form, "storage"),
    mobileFee: mode === "mobile" ? shop.mobileFee : 0,
  });

  const bookingId = await db().transaction(async (tx) => {
    const { rows } = await tx.execute<{ id: string }>(sql`
      UPDATE slots SET status = 'booked'
      WHERE status = 'free' AND id = (
        SELECT id FROM slots
        WHERE shop_id = ${shop.id} AND start_at = ${start.toISOString()}::timestamptz AND status = 'free' AND start_at > now()
        ORDER BY bay_no LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id`);
    if (!rows.length) return null;
    const storedTires = checked(form, "storedTires");
    const [booking] = await tx
      .insert(bookings)
      .values({
        slotId: rows[0].id,
        driverId: profile.userId,
        serviceType: mode,
        vehicleClass: vehicle,
        services,
        price,
        name: text(form, "name"),
        phone: text(form, "phone"),
        plate: normalizePlate(text(form, "plate")),
        onRims,
        storedTires,
        storageNo: storedTires ? text(form, "storageNo") : "",
        address: mode === "mobile" ? text(form, "address") : null,
        note: text(form, "note"),
        status: "booked",
      })
      .returning({ id: bookings.id });
    return booking.id;
  });

  if (!bookingId) {
    const back = new URLSearchParams({ shop: shop.id, start: start.toISOString(), mode, vehicle, error: "taken" });
    redirect(`/rezervace/nova?${back}`);
  }
  revalidatePath("/moje");
  redirect(`/moje?ok=${bookingId}`);
}

/** Zrušení řidičem nejpozději X hodin předem (X nastavuje servis); slot se uvolní. */
export async function cancelBooking(bookingId: string) {
  const profile = await requireProfile();
  const [row] = await db()
    .select({ booking: bookings, startAt: slots.startAt, cancelHours: shops.cancelHours })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(shops, eq(shops.id, slots.shopId))
    .where(and(eq(bookings.id, bookingId), eq(bookings.driverId, profile.userId)));
  if (!row || !canCancel(row.booking.status, row.startAt, row.cancelHours)) throw new Error("Rezervaci už nelze zrušit");
  await db().transaction(async (tx) => {
    await tx.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, bookingId));
    await tx.update(slots).set({ status: "free" }).where(eq(slots.id, row.booking.slotId));
  });
  revalidatePath("/moje");
}

// --- Poptávka (i bez přihlášení) ---

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Hledání bez volného termínu: „Kdy a kde potřebujete přezout?“ se uloží jako poptávka
 * a s FEEDBACK_GITHUB_TOKEN i jako issue v soukromém repu zpětné vazby (bez kontaktu).
 */
export async function saveDemand(form: FormData) {
  const ctx = await feedbackContext();
  const mode = text(form, "mode") === "mobile" ? "mobile" : "shop";
  const vehicle = (VEHICLE_CLASSES.includes(text(form, "vehicle") as VehicleClass) ? text(form, "vehicle") : "car") as VehicleClass;
  const from = text(form, "from");
  const to = text(form, "to");
  const values = {
    place: text(form, "place").slice(0, 200),
    wantedWhen: text(form, "when").slice(0, 200),
    serviceType: mode,
    vehicleClass: vehicle,
    dateFrom: isDate(from) ? from : null,
    dateTo: isDate(to) ? to : null,
    contact: text(form, "contact").slice(0, 200),
    note: text(form, "note").slice(0, 2000),
    ref: ctx.ref,
    userId: ctx.userId,
  } as const;
  const back = new URLSearchParams({ q: text(form, "q"), from, to, mode, vehicle });
  if (await takeFeedbackSlot(db(), await headers(), ctx.userId)) redirect(`/?${back}&poptavka=limit`);
  const [saved] = await db().insert(demands).values(values).returning({ id: demands.id });

  const body = [
    demandText({ place: values.place, when: values.wantedWhen, mode, vehicle, note: values.note, search: `${from} – ${to}` }),
    "",
    "---",
    `Účet: ${ctx.userEmail ?? "nepřihlášený"}${ctx.role ? ` (${ctx.role})` : ""} · Odkaz od: ${ctx.ref ?? "–"} · Verze: ${ctx.appVersion}`,
  ].join("\n");
  const issueUrl = await createFeedbackIssue(`[${KIND_LABELS.demand}] ${values.place || "?"}, ${values.wantedWhen || "?"}`.slice(0, 200), body);
  if (issueUrl) await db().update(demands).set({ githubIssueUrl: issueUrl }).where(eq(demands.id, saved.id));

  redirect(`/?${back}&poptavka=1`);
}

// --- Admin ---

export async function setShopApproved(shopId: string, approved: boolean) {
  const admin = await requireAdmin();
  // Demo provozovatel je veřejný: smí schvalovat/pozastavovat jen servisy ze seedu a demo účtů.
  if (isDemoProfile(admin) && !(await isDemoShop(shopId))) throw new Error("Demo účet smí měnit jen ukázková data");
  await db().update(shops).set({ approved }).where(eq(shops.id, shopId));
  revalidatePath("/admin");
}

/**
 * „Přegenerovat demo data“: smaže ukázková data (servisy ze seedu a demo účtů, rezervace fiktivních a demo řidičů)
 * a nahraje výchozí sadu s daty od dneška, pak srovná demo účty všech rolí a demo servisu připraví dnešní frontu.
 * Smí každý provozovatel, i demo (mění jen ukázková data). Skutečné servisy, zpětnou vazbu a poptávky nechá být.
 */
export async function resetDemo(form: FormData) {
  await requireAdmin();
  const connectionString = process.env.DATABASE_URL!;
  await resetDemoData({ connectionString });
  let accounts = "ok";
  const password = process.env.DEMO_PASSWORD;
  if (!password) {
    accounts = "bez-hesla";
  } else {
    const users = await ensureDemoUsers({ connectionString, password });
    const shopUser = users.find((u) => DEMO_USERS.find((d) => d.login === u.login)?.role === "shop");
    if (shopUser) await ensureDemoShop(shopUser.userId);
  }
  revalidatePath("/", "layout");
  const back = text(form, "back") === "/o-demu" ? "/o-demu" : "/admin";
  redirect(`${back}?pregenerovano=${accounts}`);
}
