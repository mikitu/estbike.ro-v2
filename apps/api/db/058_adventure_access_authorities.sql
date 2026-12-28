CREATE TABLE adventure_route_access_authorities (
  route_id uuid PRIMARY KEY REFERENCES adventure_content(id),
  institution text NOT NULL,
  phone text NOT NULL,
  website text NOT NULL
);

INSERT INTO adventure_route_access_authorities (route_id,institution,phone,website)
SELECT id,'Direcția Tehnică a Consiliului Județean Dâmbovița','0245 207 624','https://app.cjd.ro/buletine-informative'
FROM adventure_content
WHERE id='1bf13f32-3742-5a54-873d-bc335cf2c30d' AND kind='route' AND NOT is_demo;

ALTER TABLE adventure_route_verifications
  ALTER COLUMN route_version_id DROP NOT NULL,
  ADD FOREIGN KEY (route_id) REFERENCES adventure_content(id),
  ADD COLUMN route_revision integer,
  ADD COLUMN confirmed_at date,
  ADD COLUMN authority_contact text,
  ADD COLUMN segment_reference text,
  ADD COLUMN public_conditions text,
  ADD CHECK ((route_version_id IS NULL) = (route_revision IS NOT NULL));
CREATE OR REPLACE VIEW adventure_route_access AS
SELECT c.id, v.id AS version_id, v.approved_at,
  CASE WHEN v.activity IS DISTINCT FROM c.details->>'activity' THEN 'unknown'
       WHEN evidence.prohibited THEN 'prohibited'
       WHEN evidence.restricted OR restriction.active THEN 'restricted'
       WHEN evidence.permitted AND NOT evidence.unknown THEN 'permitted'
       ELSE 'unknown' END AS access,
  CASE WHEN v.activity IS DISTINCT FROM c.details->>'activity' THEN 'pending'
       WHEN evidence.permitted AND (evidence.prohibited OR evidence.restricted OR evidence.unknown) THEN 'conflicting'
       WHEN evidence.permitted OR evidence.prohibited OR evidence.restricted THEN 'verified'
       ELSE 'pending' END AS verification,
  evidence.expires_at,
  v.activity IS NOT DISTINCT FROM c.details->>'activity' AS activity_matches
FROM adventure_content c
LEFT JOIN LATERAL (SELECT * FROM adventure_route_versions
 WHERE route_id=c.id ORDER BY version_number DESC LIMIT 1) v ON true
LEFT JOIN LATERAL (
 SELECT bool_or(result='permitted' AND segment_reference IS NULL) AS permitted, bool_or(result='prohibited') AS prohibited,
        bool_or(result='restricted') AS restricted, bool_or(result='unknown') AS unknown,
        min(valid_until) AS expires_at
 FROM adventure_route_verifications
 WHERE route_version_id=v.id AND valid_until > statement_timestamp() AND withdrawn_at IS NULL
) evidence ON true
LEFT JOIN LATERAL (
 SELECT EXISTS (SELECT 1 FROM adventure_route_restrictions WHERE route_version_id=v.id
   AND (effective_from IS NULL OR effective_from <= statement_timestamp())
   AND (effective_until IS NULL OR effective_until > statement_timestamp())) AS active
) restriction ON true
WHERE c.kind = 'route';
