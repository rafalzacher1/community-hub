-- M12: Stripe Checkout payments (test mode), idempotent webhooks, refunds & receipts.

ALTER TABLE payments ADD COLUMN purpose TEXT;
ALTER TABLE payments ADD COLUMN stripe_checkout_session_id TEXT;
ALTER TABLE payments ADD COLUMN receipt_json TEXT;
ALTER TABLE payments ADD COLUMN refunded_amount_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payments ADD COLUMN refund_reason TEXT;
ALTER TABLE payments ADD COLUMN refunded_at TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_stripe_checkout_session
  ON payments(stripe_checkout_session_id)
  WHERE stripe_checkout_session_id IS NOT NULL;

ALTER TABLE payment_events ADD COLUMN stripe_event_id TEXT;
ALTER TABLE payment_events ADD COLUMN event_type TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_events_stripe_event_id
  ON payment_events(stripe_event_id)
  WHERE stripe_event_id IS NOT NULL;

INSERT OR IGNORE INTO email_templates (key, subject, body_md, created_at, updated_at)
VALUES (
  'payment_receipt',
  'Payment receipt — {{amount}}',
  'Thank you for your payment.

Amount: {{amount}}
Description: {{description}}
Reference: {{payment_id}}

This is your receipt for bookkeeping purposes.',
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
);