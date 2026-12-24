import { DatabaseSync } from "node:sqlite";

export function applyCommsTestSchema(sqlite: DatabaseSync): void {
	sqlite.exec(`
    CREATE TABLE members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL,
      type_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      ended_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE group_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL,
      group_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      role TEXT NOT NULL DEFAULT 'member'
    );
    CREATE TABLE consents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL,
      purpose TEXT NOT NULL,
      granted INTEGER NOT NULL,
      source TEXT,
      policy_version TEXT,
      at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      confirmed_at TEXT,
      unsubscribed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE preference_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      member_id INTEGER,
      subscriber_id INTEGER,
      email TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body_md TEXT NOT NULL,
      audience_json TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      published_at TEXT,
      expires_at TEXT,
      created_by INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE custom_field_values (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      field_id INTEGER NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      value TEXT
    );
    CREATE TABLE email_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      subject TEXT NOT NULL,
      body_md TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE email_send_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      to_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      body_preview TEXT NOT NULL DEFAULT '',
      category TEXT
    );
  `);
}