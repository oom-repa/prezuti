// Číselníky a čistá logika přezouvání (bez DB, testuje se v tests/).

export type Role = "driver" | "shop" | "admin";
export type SlotStatus = "free" | "booked" | "blocked";
export type BookingStatus = "booked" | "arrived" | "done" | "no_show" | "cancelled";
export type ServiceMode = "shop" | "mobile";

export const SERVICE_TYPES = ["rims", "tires", "balancing", "storage"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];
export const SERVICE_LABELS: Record<ServiceType, string> = {
  rims: "Přezutí komplet na discích",
  tires: "Přezutí s přehozením gum",
  balancing: "Vyvážení",
  storage: "Uskladnění",
};

export const VEHICLE_CLASSES = ["car", "suv", "van"] as const;
export type VehicleClass = (typeof VEHICLE_CLASSES)[number];
export const VEHICLE_LABELS: Record<VehicleClass, string> = { car: "Osobní", suv: "SUV", van: "Dodávka" };

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  booked: "Rezervováno",
  arrived: "Přijato",
  done: "Hotovo",
  no_show: "Nedorazil",
  cancelled: "Zrušeno",
};

export const SLOT_LENGTHS = [30, 45, 60] as const;

/** Časové pásmo, ve kterém servisy vypisují sloty a řidiči je vidí. */
export const TIME_ZONE = "Europe/Prague";

export type PriceList = { type: ServiceType; vehicleClass: VehicleClass; price: number }[];

export function priceOf(list: PriceList, type: ServiceType, vehicle: VehicleClass) {
  return list.find((p) => p.type === type && p.vehicleClass === vehicle)?.price;
}

/**
 * Služby a cena rezervace. Pneu na discích → přezutí komplet, jinak přehození gum;
 * vyvážení a uskladnění volitelně; u mobilní služby příplatek. Nenabízené položky se vynechají.
 */
export function quote(
  list: PriceList,
  input: { vehicle: VehicleClass; onRims: boolean; balancing: boolean; storage: boolean; mobileFee: number },
) {
  const wanted: ServiceType[] = [input.onRims ? "rims" : "tires"];
  if (input.balancing) wanted.push("balancing");
  if (input.storage) wanted.push("storage");
  const services = wanted.filter((t) => priceOf(list, t, input.vehicle) !== undefined);
  const price = services.reduce((sum, t) => sum + priceOf(list, t, input.vehicle)!, 0) + input.mobileFee;
  return { services, price };
}

/**
 * Sloty k hromadnému vygenerování: místní časy „YYYY-MM-DD HH:MM“ × stání.
 * Poslední slot musí skončit nejpozději v čase `to`. Víkendy volitelně.
 */
export function slotPlan(input: {
  dateFrom: string;
  dateTo: string;
  timeFrom: string;
  timeTo: string;
  length: number;
  bays: number;
  weekends: boolean;
}) {
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const result: { local: string; bay: number }[] = [];
  const end = new Date(`${input.dateTo}T00:00:00Z`);
  for (let day = new Date(`${input.dateFrom}T00:00:00Z`); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    const weekday = day.getUTCDay();
    if (!input.weekends && (weekday === 0 || weekday === 6)) continue;
    const date = day.toISOString().slice(0, 10);
    for (let m = minutes(input.timeFrom); m + input.length <= minutes(input.timeTo); m += input.length) {
      for (let bay = 1; bay <= input.bays; bay++) result.push({ local: `${date} ${hhmm(m)}`, bay });
    }
  }
  return result;
}

/** Smí řidič rezervaci ještě zrušit? Nejpozději `cancelHours` hodin před začátkem. */
export function canCancel(status: BookingStatus, startAt: Date, cancelHours: number, now = new Date()) {
  return status === "booked" && startAt.getTime() - now.getTime() >= cancelHours * 3_600_000;
}

/** Obsazenost dne 0–1 (blokované sloty se nepočítají), null když den nemá sloty. */
export function occupancy(day: { booked: number; free: number }) {
  const total = day.booked + day.free;
  return total === 0 ? null : day.booked / total;
}

/** Barva buňky heatmapy podle obsazenosti. */
export function heatClass(value: number | null) {
  if (value === null) return "bg-slate-100 text-slate-400";
  if (value >= 0.9) return "bg-red-600 text-white";
  if (value >= 0.6) return "bg-orange-400 text-white";
  if (value >= 0.3) return "bg-amber-200";
  return "bg-emerald-100";
}

/** No-show rate z odbavených rezervací (hotovo + nedorazil), null bez dat. */
export function noShowRate(done: number, noShow: number) {
  return done + noShow === 0 ? null : noShow / (done + noShow);
}

/** SPZ velkými písmeny bez mezer navíc. */
export const normalizePlate = (plate: string) => plate.toUpperCase().replace(/\s+/g, " ").trim();

/** Dnešní datum v pražském čase (YYYY-MM-DD), případně posunuté o `days`. */
export function pragueDate(days = 0, now = new Date()) {
  const d = new Date(now.getTime() + days * 86_400_000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format(d);
}

/** Dny kalendáře (YYYY-MM-DD) od pondělí týdne, ve kterém je `date`, celkem `weeks` týdnů. */
export function calendarWeeks(date: string, weeks: number) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(day);
    d.setUTCDate(day.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

/** Posun data YYYY-MM-DD o `days` dní. */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const formatTime = (d: Date) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" }).format(d);

export const formatDateTime = (d: Date) =>
  new Intl.DateTimeFormat("cs-CZ", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);

export const formatShortDate = (d: Date) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "numeric" }).format(d);

export const formatDay = (date: string) =>
  new Intl.DateTimeFormat("cs-CZ", { timeZone: "UTC", weekday: "short", day: "numeric", month: "numeric" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export const formatPrice = (czk: number) => `${czk.toLocaleString("cs-CZ")} Kč`;
