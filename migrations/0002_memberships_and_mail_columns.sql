-- One-time upgrade from legacy schema:
--   users.membership TEXT + mail.data JSON blob
-- Run on existing D1/SQLite DBs only (not needed if you recreated DB from schema.sql).

-- 1) Memberships table + link users
CREATE TABLE IF NOT EXISTS memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  permissions TEXT,
  createdAt TEXT DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO memberships (name)
SELECT DISTINCT TRIM(membership) AS name FROM users
WHERE membership IS NOT NULL AND TRIM(membership) != '';

ALTER TABLE users ADD COLUMN membership_id INTEGER REFERENCES memberships(id);

UPDATE users
SET membership_id = (SELECT id FROM memberships WHERE memberships.name = users.membership)
WHERE membership IS NOT NULL AND membership != '';

-- SQLite 3.35+: drop legacy text column
ALTER TABLE users DROP COLUMN membership;

-- 2) Mail: normalized columns (from JSON data blob)
CREATE TABLE IF NOT EXISTS mail_new (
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

INSERT INTO mail_new (
  id, slug, title, status, subject, bodyType, bodyPlain, bodyHtml,
  recipientTypes, scheduleMode, scheduledAt, scheduleInterval, recurringTime, createdAt
)
SELECT
  m.id,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.slug')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.slug'))
    ELSE printf('mail-%d', m.id)
  END,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.title')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.title'))
    ELSE 'Untitled'
  END,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.status')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.status'))
    ELSE 'active'
  END,
  CASE WHEN json_valid(m.data) THEN COALESCE(json_extract(m.data, '$.subject'), '') ELSE '' END,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.bodyType')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.bodyType'))
    ELSE 'plain'
  END,
  CASE WHEN json_valid(m.data) THEN COALESCE(json_extract(m.data, '$.bodyPlain'), '') ELSE '' END,
  CASE WHEN json_valid(m.data) THEN COALESCE(json_extract(m.data, '$.bodyHtml'), '') ELSE '' END,
  CASE
    WHEN json_valid(m.data) THEN COALESCE(json_extract(m.data, '$.recipientTypes'), '[]')
    ELSE '[]'
  END,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.scheduleMode')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.scheduleMode'))
    ELSE 'now'
  END,
  CASE WHEN json_valid(m.data) THEN json_extract(m.data, '$.scheduledAt') ELSE NULL END,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.interval')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.interval'))
    ELSE 'daily'
  END,
  CASE
    WHEN json_valid(m.data) AND NULLIF(TRIM(json_extract(m.data, '$.recurringTime')), '') IS NOT NULL
    THEN TRIM(json_extract(m.data, '$.recurringTime'))
    ELSE '09:00'
  END,
  m.createdAt
FROM mail m;

DROP TABLE mail;

ALTER TABLE mail_new RENAME TO mail;

CREATE INDEX IF NOT EXISTS idx_mail_slug ON mail(slug);
