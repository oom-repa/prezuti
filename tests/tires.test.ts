import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, calendarWeeks, canCancel, noShowRate, normalizePlate, occupancy, quote, slotPlan, type PriceList } from "../lib/tires.ts";

const prices: PriceList = [
  { type: "rims", vehicleClass: "car", price: 600 },
  { type: "tires", vehicleClass: "car", price: 900 },
  { type: "balancing", vehicleClass: "car", price: 300 },
  { type: "rims", vehicleClass: "suv", price: 800 },
];

test("cena: disky vs. přehození gum, příplatky, nenabízené položky se vynechají", () => {
  assert.deepEqual(quote(prices, { vehicle: "car", onRims: true, balancing: false, storage: false, mobileFee: 0 }), {
    services: ["rims"],
    price: 600,
  });
  assert.deepEqual(quote(prices, { vehicle: "car", onRims: false, balancing: true, storage: true, mobileFee: 400 }), {
    services: ["tires", "balancing"],
    price: 1600,
  });
  assert.equal(quote(prices, { vehicle: "suv", onRims: true, balancing: true, storage: false, mobileFee: 0 }).price, 800);
});

test("sloty na 2 týdny se 2 stáními, bez víkendů", () => {
  const plan = slotPlan({
    dateFrom: "2026-12-07", // pondělí
    dateTo: "2026-12-20",
    timeFrom: "08:00",
    timeTo: "17:00",
    length: 60,
    bays: 2,
    weekends: false,
  });
  assert.equal(plan.length, 10 * 9 * 2);
  assert.deepEqual(plan[0], { local: "2026-12-07 08:00", bay: 1 });
  assert.deepEqual(plan.at(-1), { local: "2026-12-18 16:00", bay: 2 });
});

test("délka 45 min: poslední slot končí nejpozději v zavírací čas", () => {
  const plan = slotPlan({ dateFrom: "2026-12-12", dateTo: "2026-12-12", timeFrom: "08:00", timeTo: "10:00", length: 45, bays: 1, weekends: true });
  assert.deepEqual(plan.map((s) => s.local), ["2026-12-12 08:00", "2026-12-12 08:45"]);
});

test("zrušení jen do X hodin předem", () => {
  const now = new Date("2026-12-10T08:00:00Z");
  assert.equal(canCancel("booked", new Date("2026-12-11T09:00:00Z"), 24, now), true);
  assert.equal(canCancel("booked", new Date("2026-12-11T07:00:00Z"), 24, now), false);
  assert.equal(canCancel("done", new Date("2026-12-20T07:00:00Z"), 24, now), false);
});

test("obsazenost, no-show, SPZ", () => {
  assert.equal(occupancy({ booked: 3, free: 1 }), 0.75);
  assert.equal(occupancy({ booked: 0, free: 0 }), null);
  assert.equal(noShowRate(9, 1), 0.1);
  assert.equal(normalizePlate(" 1ab  2345 "), "1AB 2345");
});

test("kalendář heatmapy začíná pondělím", () => {
  const days = calendarWeeks("2026-12-10", 2); // čtvrtek
  assert.equal(days[0], "2026-12-07");
  assert.equal(days.length, 14);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});
