import { boolean, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { BookingStatus, Role, ServiceMode, ServiceType, SlotStatus, VehicleClass } from "./tires.ts";

// Zrcadlí migrations/*.sql – tabulky se zakládají migracemi, ne Drizzlem.

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  email: text("email").notNull(),
  role: text("role").$type<Role>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const shops = pgTable("shops", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  district: text("district").notNull(),
  openingHours: text("opening_hours").notNull(),
  phone: text("phone").notNull(),
  bays: integer("bays").notNull(),
  mobileService: boolean("mobile_service").notNull(),
  mobileArea: text("mobile_area").notNull(),
  mobileFee: integer("mobile_fee").notNull(),
  cancelHours: integer("cancel_hours").notNull(),
  approved: boolean("approved").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export type Shop = typeof shops.$inferSelect;

export const shopServices = pgTable(
  "shop_services",
  {
    shopId: uuid("shop_id").notNull(),
    type: text("type").$type<ServiceType>().notNull(),
    vehicleClass: text("vehicle_class").$type<VehicleClass>().notNull(),
    price: integer("price").notNull(),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.type, t.vehicleClass] })],
);

export const slots = pgTable("slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id").notNull(),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  duration: integer("duration").notNull(),
  bayNo: integer("bay_no").notNull(),
  status: text("status").$type<SlotStatus>().notNull(),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  slotId: uuid("slot_id").notNull(),
  driverId: text("driver_id").notNull(),
  serviceType: text("service_type").$type<ServiceMode>().notNull(),
  vehicleClass: text("vehicle_class").$type<VehicleClass>().notNull(),
  services: text("services").array().$type<ServiceType[]>().notNull(),
  price: integer("price").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  plate: text("plate").notNull(),
  onRims: boolean("on_rims").notNull(),
  storedTires: boolean("stored_tires").notNull(),
  storageNo: text("storage_no").notNull(),
  address: text("address"),
  note: text("note").notNull(),
  status: text("status").$type<BookingStatus>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
