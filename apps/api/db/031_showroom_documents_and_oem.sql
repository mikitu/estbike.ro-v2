ALTER TABLE showroom_assets
  DROP CONSTRAINT showroom_asset_owner,
  ALTER COLUMN bucket DROP NOT NULL,
  ALTER COLUMN bytes DROP NOT NULL,
  ADD COLUMN external_url varchar(1500),
  ADD COLUMN reference varchar(120),
  ADD COLUMN description text,
  ADD COLUMN language varchar(20),
  ADD COLUMN original_date date,
  ADD COLUMN version_label varchar(80),
  ADD COLUMN provenance varchar(400),
  ADD COLUMN rights_reference varchar(250),
  ADD COLUMN publication_state text CHECK (publication_state IN ('draft','review','published','archived')),
  ADD COLUMN revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  ADD COLUMN updated_at timestamptz(3),
  ADD CONSTRAINT showroom_asset_owner CHECK (num_nonnulls(manufacturer_id,vehicle_id,variant_id)=1 OR
    (kind='document' AND num_nonnulls(manufacturer_id,vehicle_id,variant_id)=0));

INSERT INTO showroom_assets(id,variant_id,kind,title,filename,mime,visibility,document_type,external_url,reference,provenance,
 created_by,created_at,completed_at,publication_state,archived_at)
SELECT id,vehicle_variant_id,'document',title,title,'text/uri-list','internal',kind,url,evidence,evidence,
 created_by,created_at,created_at,CASE WHEN active THEN 'draft' ELSE 'archived' END,CASE WHEN NOT active THEN created_at END
FROM showroom_references WHERE kind<>'oem';

CREATE TABLE showroom_document_applicability (
  id uuid PRIMARY KEY,
  document_id uuid NOT NULL REFERENCES showroom_assets(id),
  manufacturer_id uuid REFERENCES manufacturers(id),
  vehicle_id uuid REFERENCES vehicles(id),
  variant_id uuid REFERENCES vehicle_variants(id),
  product_variant_id uuid REFERENCES product_variants(id),
  generation_id uuid,
  model_year smallint,
  note varchar(250) NOT NULL,
  CHECK (num_nonnulls(manufacturer_id,vehicle_id,variant_id,product_variant_id)=1),
  CHECK (vehicle_id IS NOT NULL OR (generation_id IS NULL AND model_year IS NULL)),
  FOREIGN KEY (generation_id,vehicle_id) REFERENCES vehicle_generations(id,vehicle_id),
  FOREIGN KEY (vehicle_id,model_year) REFERENCES vehicle_model_years(vehicle_id,model_year)
);
CREATE UNIQUE INDEX showroom_document_unique_scope ON showroom_document_applicability
 (document_id,coalesce(manufacturer_id,'00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(vehicle_id,'00000000-0000-0000-0000-000000000000'::uuid),coalesce(variant_id,'00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(product_variant_id,'00000000-0000-0000-0000-000000000000'::uuid),coalesce(generation_id,'00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(model_year,0));
CREATE INDEX showroom_document_model ON showroom_document_applicability(vehicle_id,document_id);
CREATE INDEX showroom_document_mfr ON showroom_document_applicability(manufacturer_id,document_id);
CREATE INDEX showroom_document_variant ON showroom_document_applicability(variant_id,document_id);

ALTER TABLE showroom_references
  ADD COLUMN oem_status text CHECK (oem_status IN ('draft','review','verified','conflict','rejected','archived')),
  ADD COLUMN oem_reference varchar(120),
  ADD COLUMN oem_verdict text CHECK (oem_verdict IN ('compatible','incompatible','unknown')),
  ADD COLUMN oem_conditions text,
  ADD COLUMN evidence_document_id uuid REFERENCES showroom_assets(id),
  ADD COLUMN source_type varchar(60),
  ADD COLUMN evidence_locator varchar(250),
  ADD COLUMN oem_reason varchar(400),
  ADD COLUMN reviewed_by uuid REFERENCES staff_accounts(id),
  ADD COLUMN reviewed_at timestamptz(3),
  ADD COLUMN compatibility_rule_id uuid REFERENCES compatibility_assertions(id),
  ADD COLUMN updated_at timestamptz(3),
  ADD COLUMN supersedes_id uuid REFERENCES showroom_references(id);

CREATE UNIQUE INDEX showroom_oem_canonical_pair ON showroom_references(vehicle_variant_id,product_variant_id,lower(oem_reference),oem_verdict)
  WHERE kind='oem' AND oem_status IN ('draft','review','verified','conflict');
CREATE TABLE showroom_import_jobs (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('oem','documents')),
  source varchar(120) NOT NULL,
  items jsonb NOT NULL,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
  applied_at timestamptz(3),
  result jsonb
);
ALTER TABLE showroom_assets ADD COLUMN pending_upload_id uuid, ADD COLUMN pending_upload_at timestamptz(3);
CREATE INDEX showroom_assets_documents ON showroom_assets(created_at DESC,id) WHERE kind='document';
