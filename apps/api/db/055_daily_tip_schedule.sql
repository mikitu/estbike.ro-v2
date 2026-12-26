ALTER TABLE adventure_daily_tips
  ADD COLUMN scheduled_for date,
  ADD CHECK (scheduled_for IS NULL OR published_version IS NOT NULL);

CREATE UNIQUE INDEX adventure_daily_tips_scheduled_day
  ON adventure_daily_tips (scheduled_for)
  WHERE scheduled_for IS NOT NULL AND withdrawn_at IS NULL;
