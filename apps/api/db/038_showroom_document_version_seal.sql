ALTER TABLE showroom_assets ADD COLUMN publication_sealed boolean NOT NULL DEFAULT false;

UPDATE showroom_assets a
SET publication_sealed=true
WHERE a.kind='document' AND (
  a.publication_state='published' OR a.superseded_at IS NOT NULL OR EXISTS (
    SELECT 1 FROM audit_events e
    WHERE e.resource_id=a.id::text AND e.action='showroom.document.published'
  )
);
