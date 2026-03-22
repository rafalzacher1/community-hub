-- Schema compatible with SQLite and Cloudflare D1 (same SQL works in both)

-- Source of truth: schema/tables/*.sql — run: pnpm run db:bundle-schema

-- >>> 01_memberships.sql <<<
-- memberships: distinct types / roles (users reference via membership_id)

CREATE TABLE IF NOT EXISTS memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  permissions TEXT,
  registration_fields TEXT DEFAULT '[]',
  createdAt TEXT DEFAULT (datetime('now'))
);


-- >>> 02_users.sql <<<
-- users: accounts; membership_id → memberships(id)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  membership_id INTEGER REFERENCES memberships(id),
  firstName TEXT,
  lastName TEXT,
  about TEXT,
  photo TEXT,
  studentEmail TEXT,
  country TEXT,
  city TEXT,
  dob TEXT,
  spaceWord TEXT,
  website TEXT,
  facebook TEXT,
  twitterX TEXT,
  instagram TEXT,
  linkedin TEXT,
  comments TEXT,
  profile_extra TEXT DEFAULT '{}',
  status TEXT DEFAULT 'active',
  createdAt TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_membership_id ON users(membership_id);


-- >>> 03_pages.sql <<<
-- pages: CMS pages

CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  status TEXT DEFAULT 'active',
  createdAt TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pages_slug ON pages(slug);


-- >>> 04_subscribers.sql <<<
-- subscribers: mailing list signups

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  createdAt TEXT DEFAULT (datetime('now'))
);


-- >>> 05_navigation.sql <<<
-- navigation: saved nav configuration

CREATE TABLE IF NOT EXISTS navigation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  selectedLinks TEXT,
  createdAt TEXT DEFAULT (datetime('now'))
);


-- >>> 06_mail.sql <<<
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


