CREATE TABLE workshop_team_assignments (
  location_id uuid NOT NULL REFERENCES business_locations(id),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  active boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  PRIMARY KEY (location_id,staff_id)
);

CREATE TABLE workshop_orders (
  id uuid PRIMARY KEY,
  appointment_id uuid NOT NULL UNIQUE REFERENCES service_requests(request_id),
  location_id uuid NOT NULL REFERENCES business_locations(id),
  technician_id uuid,
  summary varchar(2000) NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','completed','cancelled')),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  finished_at timestamptz(3),
  FOREIGN KEY (location_id,technician_id) REFERENCES workshop_team_assignments(location_id,staff_id)
);
CREATE INDEX workshop_orders_history_idx ON workshop_orders(status,finished_at DESC,id);

CREATE TABLE commercial_offers (
  id uuid PRIMARY KEY,
  enquiry_id uuid NOT NULL REFERENCES quote_requests(request_id),
  listing_id uuid NOT NULL REFERENCES vehicle_listings(id),
  terms varchar(2000) NOT NULL,
  currency text NOT NULL CHECK (currency IN ('RON','EUR')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  valid_until date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','accepted','withdrawn')),
  acceptance_reference varchar(120),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  CHECK ((status='accepted')=(acceptance_reference IS NOT NULL))
);
CREATE INDEX commercial_offer_enquiry_idx ON commercial_offers(enquiry_id,created_at DESC,id);
