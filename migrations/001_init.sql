-- Přezutí: servisy, ceníky, sloty, rezervace.
-- Uživatelé žijí v neon_auth (Neon Auth); tady jen jejich id jako text.
-- Oprávnění („RLS“ ze zadání) hlídá server: lib/access.ts, app/actions.ts, lib/queries.ts.

CREATE EXTENSION IF NOT EXISTS unaccent;

-- Role přihlášeného uživatele. Řidič vzniká sám při první návštěvě, servis vyplněním profilu
-- servisu, admina nastaví scripts/make-admin.mjs.
CREATE TABLE profiles (
  user_id text PRIMARY KEY,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'driver' CHECK (role IN ('driver', 'shop', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL UNIQUE,
  name text NOT NULL,
  address text NOT NULL,
  city text NOT NULL,
  district text NOT NULL DEFAULT '',
  opening_hours text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  bays integer NOT NULL DEFAULT 1 CHECK (bays > 0),            -- počet stání
  mobile_service boolean NOT NULL DEFAULT false,
  mobile_area text NOT NULL DEFAULT '',
  mobile_fee integer NOT NULL DEFAULT 0 CHECK (mobile_fee >= 0),
  cancel_hours integer NOT NULL DEFAULT 24 CHECK (cancel_hours >= 0), -- zrušení nejpozději X hodin předem
  approved boolean NOT NULL DEFAULT false,                      -- do schválení adminem není ve vyhledávání
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Ceník: služba × třída vozu. Chybějící řádek = servis službu pro danou třídu nenabízí.
CREATE TABLE shop_services (
  shop_id uuid NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('rims', 'tires', 'balancing', 'storage')),
  vehicle_class text NOT NULL CHECK (vehicle_class IN ('car', 'suv', 'van')),
  price integer NOT NULL CHECK (price >= 0),
  PRIMARY KEY (shop_id, type, vehicle_class)
);

CREATE TABLE slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES shops (id) ON DELETE CASCADE,
  start_at timestamptz NOT NULL,
  duration integer NOT NULL CHECK (duration IN (30, 45, 60)), -- minuty
  bay_no integer NOT NULL CHECK (bay_no > 0),
  status text NOT NULL DEFAULT 'free' CHECK (status IN ('free', 'booked', 'blocked')),
  UNIQUE (shop_id, start_at, bay_no)
);
CREATE INDEX slots_free ON slots (start_at) WHERE status = 'free';

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id uuid NOT NULL REFERENCES slots (id) ON DELETE CASCADE,
  driver_id text NOT NULL,
  service_type text NOT NULL CHECK (service_type IN ('shop', 'mobile')), -- v servisu / mobilní
  vehicle_class text NOT NULL CHECK (vehicle_class IN ('car', 'suv', 'van')),
  services text[] NOT NULL,            -- rims | tires (+ balancing, storage)
  price integer NOT NULL,              -- celkem vč. příplatku za mobilní službu, platí se na místě
  name text NOT NULL,
  phone text NOT NULL,
  plate text NOT NULL,
  on_rims boolean NOT NULL,
  stored_tires boolean NOT NULL DEFAULT false,
  storage_no text NOT NULL DEFAULT '',
  address text,                        -- jen mobilní služba
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'arrived', 'done', 'no_show', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Pojistka v databázi: slot má nejvýš jednu platnou rezervaci.
CREATE UNIQUE INDEX bookings_one_per_slot ON bookings (slot_id) WHERE status <> 'cancelled';
CREATE INDEX bookings_driver ON bookings (driver_id);
