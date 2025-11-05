-- Parking lot schema (Postgres)

CREATE TYPE vehicle_size AS ENUM ('MOTORCYCLE','CAR','BUS');

CREATE TYPE spot_status AS ENUM ('AVAILABLE','OCCUPIED','RESERVED','OUT_OF_SERVICE');

CREATE TABLE parking_lot (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT
);

CREATE TABLE floor (
  id SERIAL PRIMARY KEY,
  parking_lot_id INT REFERENCES parking_lot(id) ON DELETE CASCADE,
  level INT NOT NULL
);

-- Add coordinates for distance-based allocation: (x,y) per spot
CREATE TABLE parking_spot (
  id BIGSERIAL PRIMARY KEY,
  floor_id INT REFERENCES floor(id) ON DELETE CASCADE,
  spot_code TEXT NOT NULL UNIQUE, -- e.g., F1-001
  size vehicle_size NOT NULL,
  status spot_status NOT NULL DEFAULT 'AVAILABLE',
  x_coord DOUBLE PRECISION NOT NULL DEFAULT 0, -- for distance calculation (meters)
  y_coord DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE vehicle (
  id BIGSERIAL PRIMARY KEY,
  license_plate TEXT NOT NULL UNIQUE,
  type vehicle_size NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TYPE tx_status AS ENUM ('ACTIVE','EXITED','CANCELLED');

CREATE TABLE parking_transaction (
  id BIGSERIAL PRIMARY KEY,
  ticket_code TEXT NOT NULL UNIQUE,
  vehicle_id BIGINT REFERENCES vehicle(id),
  spot_id BIGINT REFERENCES parking_spot(id),
  entry_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  exit_time TIMESTAMP WITH TIME ZONE,
  status tx_status NOT NULL DEFAULT 'ACTIVE',
  fee_rupees NUMERIC(10,2),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE rate_plan (
  id SERIAL PRIMARY KEY,
  vehicle_type vehicle_size NOT NULL UNIQUE,
  base_minutes INT NOT NULL DEFAULT 0,
  -- store monetary values in rupees with two decimals
  base_fee_rupees NUMERIC(10,2) NOT NULL DEFAULT 0,
  per_hour_rupees NUMERIC(10,2) NOT NULL,
  max_daily_rupees NUMERIC(10,2)
);

-- Indexes (recommended)
CREATE INDEX idx_parking_spot_status_size ON parking_spot(status, size);
CREATE INDEX idx_parking_transaction_status_ticket ON parking_transaction(status, ticket_code);
CREATE INDEX idx_vehicle_license ON vehicle(license_plate);

-- Sample rate plans (example values in rupees)
INSERT INTO rate_plan (vehicle_type, base_minutes, base_fee_rupees, per_hour_rupees, max_daily_rupees)
VALUES
  ('MOTORCYCLE', 15, 0.00, 1.00, 10.00), -- first 15 minutes free, then ₹1/hr, max ₹10/day
  ('CAR', 30, 0.50, 2.00, 20.00),        -- 30 minutes base fee ₹0.50, then ₹2/hr
  ('BUS', 0, 5.00, 8.00, 80.00);         -- buses charged from entry, ₹5 base, ₹8/hr

-- Note: monetary values stored in rupees (NUMERIC(10,2)). Fee calculation example:
-- charge = base_fee_rupees + ceil(max(0, duration_minutes - base_minutes) / 60) * per_hour_rupees
-- apply max_daily_rupees cap if configured.
