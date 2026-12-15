// Výchozí ukázková data (dřív seed.sql): 3 servisy s ceníky, sloty na 14 dní od dneška, 5 rezervací zítra a pozítří.
// Používá ho build (scripts/seed.mjs) i tlačítko „Přegenerovat demo data“ (lib/demo-reset.mjs). Je v modulu,
// ne v souboru .sql, aby se dostal i do serverového bundlu na Vercelu. Jména jsou vymyšlená, bez slov jako „test“.

export const SEED_SQL = `
-- Fiktivní demo data: 3 servisy s ceníky, sloty na 14 dní (2 stání, Po–Pá 8–17, So 8–12), 5 rezervací.
-- Majitelé servisů a řidiči jsou smyšlená id (nejde se za ně přihlásit). Spouští scripts/seed.mjs při každém
-- produkčním buildu, proto je idempotentní: doplní jen to, co chybí.

INSERT INTO shops (id, user_id, name, address, city, district, opening_hours, phone, bays,
                   mobile_service, mobile_area, mobile_fee, cancel_hours, approved) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'seed-shop-1', 'Pneu Smíchov', 'Nádražní 12', 'Praha', 'Praha 5',
   'Po–Pá 8–17, So 8–12', '+420 600 000 101', 2, true, 'Praha 5, Praha 13', 490, 24, true),
  ('a0000000-0000-4000-8000-000000000002', 'seed-shop-2', 'Gumárna Žižkov', 'Koněvova 88', 'Praha', 'Praha 3',
   'Po–Pá 8–17, So 8–12', '+420 600 000 102', 2, false, '', 0, 12, true),
  ('a0000000-0000-4000-8000-000000000003', 'seed-shop-3', 'Kola Brno-střed', 'Vídeňská 40', 'Brno', 'Brno-střed',
   'Po–Pá 8–17, So 8–12', '+420 600 000 103', 2, true, 'Brno-město', 390, 24, true)
ON CONFLICT DO NOTHING;

INSERT INTO shop_services (shop_id, type, vehicle_class, price)
SELECT s.id, p.type, p.vehicle_class, p.price + s.extra
FROM (VALUES ('a0000000-0000-4000-8000-000000000001'::uuid, 0),
             ('a0000000-0000-4000-8000-000000000002'::uuid, -50),
             ('a0000000-0000-4000-8000-000000000003'::uuid, -100)) AS s(id, extra),
     (VALUES ('rims', 'car', 600), ('rims', 'suv', 800), ('rims', 'van', 950),
             ('tires', 'car', 1000), ('tires', 'suv', 1300), ('tires', 'van', 1500),
             ('balancing', 'car', 400), ('balancing', 'suv', 500), ('balancing', 'van', 600),
             ('storage', 'car', 800), ('storage', 'suv', 1000), ('storage', 'van', 1100)) AS p(type, vehicle_class, price)
ON CONFLICT DO NOTHING;

INSERT INTO slots (shop_id, start_at, duration, bay_no)
SELECT s.id, ((d + make_interval(hours => h)) AT TIME ZONE 'Europe/Prague'), 60, b
FROM (VALUES ('a0000000-0000-4000-8000-000000000001'::uuid), ('a0000000-0000-4000-8000-000000000002'::uuid),
             ('a0000000-0000-4000-8000-000000000003'::uuid)) AS s(id),
     -- d je date (ne timestamptz), takže d + hodiny = místní čas nezávisle na časové zóně spojení
     LATERAL (SELECT (now() AT TIME ZONE 'Europe/Prague')::date + i AS d FROM generate_series(0, 13) AS i) AS days,
     generate_series(8, 16) AS h,
     generate_series(1, 2) AS b
WHERE extract(isodow FROM d) < 6 OR (extract(isodow FROM d) = 6 AND h < 12)
ON CONFLICT DO NOTHING;

-- 5 rezervací zítra a pozítří (zabere sloty na stání 1); jen když ze seedu žádná nadcházející není.
WITH picked AS (
  SELECT s.id, row_number() OVER (ORDER BY s.start_at, s.shop_id) AS n
  FROM slots s
  WHERE s.bay_no = 1 AND s.status = 'free'
    AND (s.start_at AT TIME ZONE 'Europe/Prague')::date BETWEEN (now() AT TIME ZONE 'Europe/Prague')::date + 1
                                                            AND (now() AT TIME ZONE 'Europe/Prague')::date + 2
    AND extract(hour FROM s.start_at AT TIME ZONE 'Europe/Prague') IN (9, 11, 13)
    AND NOT EXISTS (
      SELECT 1 FROM bookings b JOIN slots bs ON bs.id = b.slot_id
      WHERE b.driver_id LIKE 'seed-driver-%' AND b.status <> 'cancelled'
        AND bs.start_at >= ((now() AT TIME ZONE 'Europe/Prague')::date + 1) AT TIME ZONE 'Europe/Prague')
), demo (n, driver, plate, name, phone, vehicle, on_rims, services, price) AS (
  VALUES (1, 'seed-driver-1', '1AB 2345', 'Jan Novák', '+420 700 000 001', 'car', true, ARRAY['rims'], 600),
         (2, 'seed-driver-2', '2BC 3456', 'Eva Ukázková', '+420 700 000 002', 'suv', false, ARRAY['tires', 'balancing'], 1700),
         (3, 'seed-driver-3', '3CD 4567', 'Petr Smyšlený', '+420 700 000 003', 'van', true, ARRAY['rims'], 900),
         (4, 'seed-driver-4', '4DE 5678', 'Lucie Vzorová', '+420 700 000 004', 'car', true, ARRAY['rims', 'storage'], 1300),
         (5, 'seed-driver-5', '5EF 6789', 'Karel Dvořák', '+420 700 000 005', 'car', false, ARRAY['tires'], 900)
), inserted AS (
  INSERT INTO bookings (slot_id, driver_id, service_type, vehicle_class, services, price, name, phone, plate, on_rims)
  SELECT p.id, d.driver, 'shop', d.vehicle, d.services, d.price, d.name, d.phone, d.plate, d.on_rims
  FROM picked p JOIN demo d ON d.n = p.n
  RETURNING slot_id
)
UPDATE slots SET status = 'booked' WHERE id IN (SELECT slot_id FROM inserted);
`;
