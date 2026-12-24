-- M9 part 1: preference tokens (newsletter confirm + marketing unsubscribe), email template.

CREATE TABLE IF NOT EXISTS preference_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('newsletter_confirm', 'marketing_unsubscribe')),
  token_hash TEXT NOT NULL,
  member_id INTEGER REFERENCES members(id) ON DELETE CASCADE,
  subscriber_id INTEGER REFERENCES subscribers(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_preference_tokens_hash ON preference_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_preference_tokens_email ON preference_tokens(email);

INSERT OR IGNORE INTO email_templates (key, subject, body_md, created_at, updated_at)
VALUES (
  'newsletter_confirm',
  'Confirm your newsletter subscription',
  'Thanks for signing up. Open this link to confirm you want marketing emails from us:

{{confirm_url}}

If you did not request this, you can ignore this email.',
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
);