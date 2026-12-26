INSERT INTO staff_role_permissions (role_code, permission)
SELECT code, permission FROM staff_roles CROSS JOIN (VALUES
  ('adventure.read'), ('adventure.manage'), ('adventure.publish'), ('adventure.enquiries')
) grants(permission) WHERE code = 'admin' ON CONFLICT DO NOTHING;

CREATE TABLE adventure_organisers (
  id uuid PRIMARY KEY,
  partner_id uuid REFERENCES promotion_partners(id),
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('estbike','guide','club','provider')),
  profile jsonb NOT NULL DEFAULT '{}',
  verified boolean NOT NULL DEFAULT false,
  relationship text NOT NULL DEFAULT 'prospective' CHECK (relationship IN ('prospective','active','inactive')),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  revision integer NOT NULL DEFAULT 1,
  is_demo boolean NOT NULL DEFAULT false
);

CREATE TABLE adventure_content (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('destination','route','experience')),
  slug text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  blocks jsonb NOT NULL DEFAULT '[]',
  details jsonb NOT NULL DEFAULT '{}',
  organiser_id uuid REFERENCES adventure_organisers(id),
  publication text NOT NULL DEFAULT 'draft' CHECK (publication IN ('draft','review','published','archived')),
  featured boolean NOT NULL DEFAULT false,
  seo_title text,
  seo_description text,
  revision integer NOT NULL DEFAULT 1,
  is_demo boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  archived_at timestamptz,
  UNIQUE (kind, slug),
  UNIQUE (id, kind),
  CHECK (kind = 'experience' OR organiser_id IS NULL)
);
CREATE INDEX adventure_content_registry ON adventure_content (kind, publication, updated_at DESC, id);

CREATE TABLE adventure_universes (
  content_id uuid NOT NULL REFERENCES adventure_content(id),
  universe text NOT NULL CHECK (universe IN ('moto','velo','atv-ssv','snow','marine')),
  PRIMARY KEY (content_id, universe)
);
CREATE INDEX adventure_universes_lookup ON adventure_universes (universe, content_id);

CREATE TABLE adventure_disciplines (
  content_id uuid NOT NULL,
  universe text NOT NULL,
  discipline text NOT NULL,
  PRIMARY KEY (content_id, universe, discipline),
  FOREIGN KEY (content_id, universe) REFERENCES adventure_universes(content_id, universe) ON DELETE CASCADE
);

CREATE TABLE adventure_links (
  source_id uuid NOT NULL,
  source_kind text NOT NULL,
  target_id uuid NOT NULL,
  target_kind text NOT NULL,
  role text NOT NULL,
  PRIMARY KEY (source_id, target_id, role),
  FOREIGN KEY (source_id, source_kind) REFERENCES adventure_content(id, kind),
  FOREIGN KEY (target_id, target_kind) REFERENCES adventure_content(id, kind),
  CHECK (source_id <> target_id),
  CHECK ((role = 'destination' AND source_kind IN ('route','experience') AND target_kind = 'destination')
      OR (role = 'route' AND source_kind = 'experience' AND target_kind = 'route')
      OR role = 'related')
);
CREATE INDEX adventure_links_target ON adventure_links (target_id);

CREATE TABLE adventure_supporting_organisers (
  experience_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'experience' CHECK (kind = 'experience'),
  organiser_id uuid NOT NULL REFERENCES adventure_organisers(id),
  PRIMARY KEY (experience_id, organiser_id),
  FOREIGN KEY (experience_id, kind) REFERENCES adventure_content(id, kind)
);

CREATE TABLE adventure_media (
  id uuid PRIMARY KEY,
  content_id uuid NOT NULL REFERENCES adventure_content(id),
  role text NOT NULL CHECK (role IN ('hero','gallery','video','evidence','gpx')),
  object_key text UNIQUE,
  bucket text,
  mime text,
  reference text,
  caption text,
  alt text,
  credit text,
  provenance text NOT NULL,
  rights text NOT NULL CHECK (rights IN ('pending','cleared','restricted')),
  illustrative boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_id, id),
  CHECK ((object_key IS NULL) = (bucket IS NULL)),
  CHECK (num_nonnulls(object_key,reference)=1),
  CHECK (role <> 'evidence' OR NOT illustrative)
);
CREATE UNIQUE INDEX adventure_media_hero ON adventure_media (content_id) WHERE role = 'hero';

CREATE TABLE adventure_route_versions (
  id uuid PRIMARY KEY,
  route_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'route' CHECK (kind = 'route'),
  version_number integer NOT NULL CHECK (version_number > 0),
  gpx_media_id uuid,
  geometry jsonb NOT NULL,
  checksum char(64) NOT NULL,
  source_reference text NOT NULL,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid REFERENCES staff_accounts(id),
  approved_at timestamptz,
  UNIQUE (route_id, version_number),
  UNIQUE (route_id, id),
  FOREIGN KEY (route_id, kind) REFERENCES adventure_content(id, kind),
  FOREIGN KEY (route_id, gpx_media_id) REFERENCES adventure_media(content_id,id),
  CHECK ((approved_by IS NULL) = (approved_at IS NULL))
);

CREATE TABLE adventure_route_verifications (
  id uuid PRIMARY KEY,
  route_id uuid NOT NULL,
  route_version_id uuid NOT NULL,
  result text NOT NULL CHECK (result IN ('permitted','restricted','prohibited','unknown')),
  verification_type text NOT NULL,
  source_name text NOT NULL,
  source_url text,
  reference text,
  evidence_media_id uuid,
  notes text,
  verified_by uuid NOT NULL REFERENCES staff_accounts(id),
  verified_at timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz NOT NULL,
  FOREIGN KEY (route_id, route_version_id) REFERENCES adventure_route_versions(route_id,id),
  FOREIGN KEY (route_id, evidence_media_id) REFERENCES adventure_media(content_id,id),
  UNIQUE (route_id, route_version_id, id),
  CHECK (valid_until > verified_at),
  CHECK (num_nonnulls(source_url, reference, evidence_media_id) > 0)
);
CREATE INDEX adventure_verification_versions ON adventure_route_verifications (route_id, route_version_id, valid_until);

CREATE TABLE adventure_route_restrictions (
  id uuid PRIMARY KEY,
  route_id uuid NOT NULL,
  route_version_id uuid NOT NULL,
  verification_id uuid,
  kind text NOT NULL CHECK (kind IN ('motorised','protected','private','seasonal','temporary','permit','activity')),
  activity text,
  segment_reference text,
  effective_from timestamptz,
  effective_until timestamptz,
  recurring_rule text,
  description text NOT NULL,
  source_reference text NOT NULL,
  FOREIGN KEY (route_id, route_version_id) REFERENCES adventure_route_versions(route_id,id),
  FOREIGN KEY (route_id, route_version_id, verification_id) REFERENCES adventure_route_verifications(route_id,route_version_id,id),
  CHECK (effective_until > effective_from)
);
CREATE INDEX adventure_restriction_version ON adventure_route_restrictions (route_id, route_version_id);

CREATE TABLE adventure_recommendations (
  id uuid PRIMARY KEY,
  content_id uuid NOT NULL REFERENCES adventure_content(id),
  role text NOT NULL CHECK (role IN ('required','recommended','optional','vehicle','service')),
  product_id uuid REFERENCES products(id),
  variant_id uuid REFERENCES product_variants(id),
  category_id uuid REFERENCES product_categories(id),
  vehicle_id uuid REFERENCES vehicles(id),
  configuration_id uuid REFERENCES vehicle_variants(id),
  notes text,
  CHECK (num_nonnulls(product_id,variant_id,category_id,vehicle_id,configuration_id)=1),
  UNIQUE NULLS NOT DISTINCT (content_id,role,product_id,variant_id,category_id,vehicle_id,configuration_id)
);

CREATE TABLE adventure_sessions (
  id uuid PRIMARY KEY,
  experience_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'experience' CHECK (kind = 'experience'),
  location_id uuid REFERENCES business_locations(id),
  organiser_id uuid REFERENCES adventure_organisers(id),
  meeting_point text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  timezone text NOT NULL DEFAULT 'Europe/Bucharest',
  capacity integer NOT NULL CHECK (capacity > 0),
  minimum_participants integer CHECK (minimum_participants BETWEEN 1 AND capacity),
  opens_at timestamptz,
  closes_at timestamptz,
  price_minor integer CHECK (price_minor >= 0),
  currency char(3),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','open','cancelled','completed','postponed')),
  cancellation_reason text,
  revision integer NOT NULL DEFAULT 1,
  created_by uuid NOT NULL REFERENCES staff_accounts(id),
  updated_by uuid NOT NULL REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (experience_id, kind) REFERENCES adventure_content(id,kind),
  UNIQUE (id, experience_id),
  CHECK (opens_at < closes_at),
  CHECK (closes_at <= starts_at),
  CHECK (opens_at < starts_at),
  CHECK ((price_minor IS NULL) = (currency IS NULL))
);
CREATE INDEX adventure_sessions_calendar ON adventure_sessions (starts_at, id);
CREATE INDEX adventure_sessions_experience ON adventure_sessions (experience_id, starts_at);

CREATE TABLE adventure_enquiries (
  id uuid PRIMARY KEY,
  client_key uuid NOT NULL UNIQUE,
  fingerprint char(64) NOT NULL,
  customer_id uuid REFERENCES customers(id),
  website_account_id uuid REFERENCES website_accounts(id),
  content_id uuid REFERENCES adventure_content(id),
  session_id uuid,
  kind text NOT NULL CHECK (kind IN ('interest','information','participation')),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  participant_count integer CHECK (participant_count > 0),
  experience_level text,
  message text,
  consent_reference text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','review','waiting','closed')),
  assigned_to uuid REFERENCES staff_accounts(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  UNIQUE (id, session_id),
  FOREIGN KEY (session_id, content_id) REFERENCES adventure_sessions(id, experience_id),
  CHECK (session_id IS NULL OR content_id IS NOT NULL),
  CHECK (kind <> 'participation' OR (session_id IS NOT NULL AND participant_count IS NOT NULL))
);
CREATE INDEX adventure_enquiry_session ON adventure_enquiries (session_id, status);
CREATE INDEX adventure_enquiry_fingerprint ON adventure_enquiries (fingerprint, created_at DESC);
CREATE INDEX adventure_enquiry_queue ON adventure_enquiries (status, created_at DESC);

CREATE TABLE adventure_enquiry_notes (
  id uuid PRIMARY KEY,
  enquiry_id uuid NOT NULL REFERENCES adventure_enquiries(id),
  actor_id uuid NOT NULL REFERENCES staff_accounts(id),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE adventure_participations (
  id uuid PRIMARY KEY,
  enquiry_id uuid NOT NULL UNIQUE,
  session_id uuid NOT NULL,
  participant_count integer NOT NULL CHECK (participant_count > 0),
  status text NOT NULL CHECK (status IN ('confirmed','cancelled')),
  confirmed_by uuid NOT NULL REFERENCES staff_accounts(id),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  attendance text CHECK (attendance IN ('attended','absent')),
  FOREIGN KEY (enquiry_id,session_id) REFERENCES adventure_enquiries(id,session_id),
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);
CREATE INDEX adventure_participation_capacity ON adventure_participations (session_id) WHERE status = 'confirmed';

CREATE TABLE adventure_intake_limits (
  subject char(64) PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL
);
CREATE INDEX adventure_intake_limits_expiry ON adventure_intake_limits(expires_at);

CREATE VIEW adventure_route_access AS
SELECT c.id, v.id AS version_id, v.approved_at,
  CASE WHEN evidence.prohibited THEN 'prohibited'
       WHEN evidence.restricted OR restriction.active THEN 'restricted'
       WHEN evidence.permitted AND NOT evidence.unknown THEN 'permitted'
       ELSE 'unknown' END AS access,
  CASE WHEN evidence.permitted AND (evidence.prohibited OR evidence.restricted OR evidence.unknown) THEN 'conflicting'
       WHEN evidence.permitted OR evidence.prohibited OR evidence.restricted THEN 'verified'
       ELSE 'pending' END AS verification,
  evidence.expires_at
FROM adventure_content c
LEFT JOIN LATERAL (SELECT * FROM adventure_route_versions
 WHERE route_id=c.id ORDER BY version_number DESC LIMIT 1) v ON true
LEFT JOIN LATERAL (
 SELECT bool_or(result='permitted') AS permitted, bool_or(result='prohibited') AS prohibited,
        bool_or(result='restricted') AS restricted, bool_or(result='unknown') AS unknown,
        min(valid_until) AS expires_at
 FROM adventure_route_verifications WHERE route_version_id=v.id AND valid_until > statement_timestamp()
) evidence ON true
LEFT JOIN LATERAL (
 SELECT EXISTS (SELECT 1 FROM adventure_route_restrictions WHERE route_version_id=v.id
   AND (effective_from IS NULL OR effective_from <= statement_timestamp())
   AND (effective_until IS NULL OR effective_until > statement_timestamp())) AS active
) restriction ON true
WHERE c.kind = 'route';

CREATE VIEW adventure_session_capacity AS
SELECT s.id, coalesce(sum(p.participant_count),0)::int AS confirmed
FROM adventure_sessions s
LEFT JOIN adventure_participations p ON p.session_id=s.id AND p.status='confirmed'
GROUP BY s.id;

CREATE VIEW adventure_public_content AS
SELECT c.* FROM adventure_content c
LEFT JOIN adventure_organisers o ON o.id=c.organiser_id
LEFT JOIN adventure_route_access a ON a.id=c.id
WHERE c.publication='published' AND NOT c.is_demo
  AND (c.kind <> 'route' OR (a.approved_at IS NOT NULL AND a.access='permitted' AND a.verification='verified'))
  AND (c.kind <> 'experience' OR (o.verified AND o.relationship='active' AND NOT o.is_demo));
