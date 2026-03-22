-- mail: outbound mail campaigns (columnar storage)

CREATE TABLE IF NOT EXISTS mail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  subject TEXT NOT NULL DEFAULT '',
  bodyType TEXT NOT NULL DEFAULT 'plain',
  bodyPlain TEXT NOT NULL DEFAULT '',
  bodyHtml TEXT NOT NULL DEFAULT '',
  recipientTypes TEXT NOT NULL DEFAULT '[]',
  scheduleMode TEXT NOT NULL DEFAULT 'now',
  scheduledAt TEXT,
  scheduleInterval TEXT NOT NULL DEFAULT 'daily',
  recurringTime TEXT NOT NULL DEFAULT '09:00',
  createdAt TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_mail_slug ON mail(slug);
