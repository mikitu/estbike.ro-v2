ALTER TABLE business_locations
  ADD COLUMN address varchar(240),
  ADD COLUMN service_booking_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision > 0);
