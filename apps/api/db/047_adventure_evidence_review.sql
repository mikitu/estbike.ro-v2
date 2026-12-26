ALTER TABLE adventure_route_verifications
  ADD COLUMN withdrawn_at timestamptz,
  ADD COLUMN withdrawn_by uuid REFERENCES staff_accounts(id),
  ADD COLUMN withdrawal_reason text,
  ADD CHECK (num_nonnulls(withdrawn_at, withdrawn_by, withdrawal_reason) IN (0,3));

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
 SELECT bool_or(result='permitted') AS permitted, bool_or(result='prohibited') AS prohibited,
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
