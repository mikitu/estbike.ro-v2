CREATE TABLE workshop_service_certification_requirements (
  id uuid PRIMARY KEY,
  location_id uuid NOT NULL REFERENCES business_locations(id),
  service_category text NOT NULL,
  manufacturer_id uuid NOT NULL REFERENCES manufacturers(id),
  title varchar(120) NOT NULL CHECK(length(trim(title))>0)
);
CREATE UNIQUE INDEX workshop_service_certification_requirement_scope ON workshop_service_certification_requirements
  (location_id,service_category,manufacturer_id,lower(title));
CREATE INDEX workshop_certification_eligibility ON workshop_certifications(staff_id,manufacturer_id,lower(title))
  WHERE active AND verified_at IS NOT NULL;
