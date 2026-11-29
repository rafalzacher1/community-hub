-- M5 renewal reminder dedupe + default templates (incremental).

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