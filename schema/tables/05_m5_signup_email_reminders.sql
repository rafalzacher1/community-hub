-- M5 signup auth tokens, dev mail log, renewal reminder dedupe (matches migrations 0006–0007).

CREATE TABLE IF NOT EXISTS auth_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('email_verify', 'password_reset')),
  token_hash TEXT NOT NULL,
  metadata_json TEXT,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_hash ON auth_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_member_kind ON auth_tokens(member_id, kind);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_expires ON auth_tokens(expires_at);

CREATE TABLE IF NOT EXISTS email_send_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_preview TEXT NOT NULL DEFAULT '',
  category TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_email_send_log_created ON email_send_log(created_at);

CREATE TABLE IF NOT EXISTS membership_reminder_sends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  membership_id INTEGER NOT NULL REFERENCES memberships(id) ON DELETE CASCADE,
  rule_key TEXT NOT NULL,
  period_key TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  email_log_id INTEGER REFERENCES email_send_log(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_membership_reminder_sends_unique
  ON membership_reminder_sends (membership_id, rule_key, period_key);

INSERT OR IGNORE INTO email_templates (key, subject, body_md)
VALUES
  (
    'renewal_reminder_30d_before',
    'Your membership renews in 30 days',
    'Hi {{member_name}},

Your {{membership_type}} membership expires on {{expiry_date}}. Renew here: {{renew_link}}

Thanks,
The team'
  ),
  (
    'renewal_reminder_7d_before',
    'Your membership renews in 7 days',
    'Hi {{member_name}},

Your {{membership_type}} membership expires on {{expiry_date}}. Renew here: {{renew_link}}

Thanks,
The team'
  ),
  (
    'renewal_reminder_on_expiry',
    'Your membership expires today',
    'Hi {{member_name}},

Your {{membership_type}} membership expires today ({{expiry_date}}). Renew here: {{renew_link}}

Thanks,
The team'
  ),
  (
    'renewal_reminder_7d_after_lapse',
    'Your membership lapsed — renew anytime',
    'Hi {{member_name}},

Your {{membership_type}} membership lapsed on {{expiry_date}}. You can still renew here: {{renew_link}}

Thanks,
The team'
  );