ALTER TABLE service_requests ADD COLUMN request_copy_status text
  CHECK (request_copy_status IN ('pending','sending','sent','failed'));
