ALTER TABLE adventure_media
  ADD COLUMN license_url text CHECK (license_url ~ '^https://'),
  ADD COLUMN detached_at timestamptz;

DROP INDEX adventure_media_hero;
CREATE UNIQUE INDEX adventure_media_hero ON adventure_media (content_id)
  WHERE role='hero' AND detached_at IS NULL;

-- Destination notification consent is a dedicated purpose in the existing intake ledger.
ALTER TABLE adventure_enquiries ADD CONSTRAINT adventure_destination_notification_scope CHECK (
  consent_reference <> 'adventure-destination-notification-v1'
  OR (content_id IS NOT NULL AND session_id IS NULL AND kind = 'interest')
);

CREATE UNIQUE INDEX adventure_destination_notification_email
  ON adventure_enquiries (content_id, lower(email))
  WHERE consent_reference = 'adventure-destination-notification-v1';

CREATE TABLE adventure_destination_verifications (
  destination_id uuid NOT NULL,
  destination_kind text NOT NULL DEFAULT 'destination' CHECK (destination_kind = 'destination'),
  content_revision integer NOT NULL CHECK (content_revision > 0),
  status text CHECK (status IN ('pending','verified','needs_review')),
  verified_on date,
  notes text,
  recorded_by uuid NOT NULL REFERENCES staff_accounts(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (destination_id, content_revision),
  FOREIGN KEY (destination_id, destination_kind) REFERENCES adventure_content(id,kind),
  CHECK (status IS DISTINCT FROM 'verified' OR verified_on IS NOT NULL)
);
