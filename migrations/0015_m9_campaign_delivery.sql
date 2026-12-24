-- M9 part 2: marketing campaign delivery, suppressions, webhook idempotency

ALTER TABLE campaigns ADD COLUMN send_confirmed_recipient_count INTEGER;
ALTER TABLE campaigns ADD COLUMN send_confirmed_at TEXT;

ALTER TABLE deliveries ADD COLUMN last_error TEXT;

CREATE TABLE IF NOT EXISTS email_suppressions (
  email TEXT NOT NULL PRIMARY KEY,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS email_webhook_events (
  event_id TEXT NOT NULL PRIMARY KEY,
  processed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_deliveries_campaign_member
  ON deliveries(campaign_id, member_id)
  WHERE member_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_deliveries_campaign_subscriber
  ON deliveries(campaign_id, subscriber_id)
  WHERE subscriber_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_deliveries_campaign_status
  ON deliveries(campaign_id, status);