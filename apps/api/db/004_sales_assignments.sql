CREATE TABLE IF NOT EXISTS sales_assignments (
  request_id uuid PRIMARY KEY,
  staff_id uuid NOT NULL,
  FOREIGN KEY (request_id) REFERENCES requests(id),
  FOREIGN KEY (staff_id) REFERENCES staff_accounts(id)
);

CREATE TABLE IF NOT EXISTS sales_assignment_history (
  request_id uuid NOT NULL,
  version INT NOT NULL,
  previous_staff_id uuid,
  staff_id uuid NOT NULL,
  changed_by uuid NOT NULL,
  changed_at timestamptz(3) NOT NULL,
  PRIMARY KEY (request_id, version),
  FOREIGN KEY (request_id, version) REFERENCES request_status_history(request_id, version),
  FOREIGN KEY (previous_staff_id) REFERENCES staff_accounts(id),
  FOREIGN KEY (staff_id) REFERENCES staff_accounts(id),
  FOREIGN KEY (changed_by) REFERENCES staff_accounts(id)
);
