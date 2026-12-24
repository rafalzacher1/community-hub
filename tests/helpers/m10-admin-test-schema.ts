import { DatabaseSync } from "node:sqlite";

export function applyM10AdminTestSchema(sqlite: DatabaseSync): void {
	sqlite.exec(`
    CREATE TABLE members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL DEFAULT 'hash',
      first_name TEXT,
      last_name TEXT,
      bio TEXT,
      photo_key TEXT,
      site_role TEXT NOT NULL DEFAULT 'member',
      account_status TEXT NOT NULL DEFAULT 'active',
      deleted_at TEXT,
      email_verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE membership_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT,
      period_months INTEGER,
      renewal_mode TEXT NOT NULL DEFAULT 'rolling',
      fixed_renewal_month_day TEXT,
      grace_days INTEGER NOT NULL DEFAULT 0,
      requires_approval INTEGER NOT NULL DEFAULT 0,
      is_public INTEGER NOT NULL DEFAULT 1,
      price_minor INTEGER,
      currency TEXT NOT NULL DEFAULT 'GBP',
      sort_order INTEGER NOT NULL DEFAULT 0,
      archived_at TEXT
    );
    CREATE TABLE memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL,
      type_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      joined_at TEXT,
      current_period_start TEXT,
      expires_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE membership_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      membership_id INTEGER NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      reason TEXT NOT NULL,
      actor_id INTEGER,
      at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      archived_at TEXT
    );
    CREATE TABLE group_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER NOT NULL,
      member_id INTEGER NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      status TEXT NOT NULL DEFAULT 'active',
      joined_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      title TEXT NOT NULL
    );
    CREATE TABLE event_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      member_id INTEGER,
      status TEXT NOT NULL,
      registered_at TEXT,
      checked_in_at TEXT
    );
    CREATE TABLE payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER,
      membership_id INTEGER,
      registration_id INTEGER,
      provider TEXT,
      provider_ref TEXT,
      amount_minor INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'GBP',
      status TEXT NOT NULL,
      purpose TEXT,
      stripe_checkout_session_id TEXT,
      receipt_json TEXT,
      refunded_amount_minor INTEGER NOT NULL DEFAULT 0,
      refund_reason TEXT,
      refunded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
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
    CREATE TABLE custom_field_defs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scope TEXT NOT NULL,
      key TEXT NOT NULL,
      label TEXT NOT NULL,
      type TEXT NOT NULL,
      options_json TEXT,
      required INTEGER NOT NULL DEFAULT 0,
      visibility TEXT NOT NULL DEFAULT 'member',
      membership_type_id INTEGER,
      context_id INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      archived_at TEXT
    );
    CREATE TABLE custom_field_values (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      field_id INTEGER NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      value TEXT
    );
    CREATE TABLE audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at TEXT NOT NULL,
      actor_id INTEGER,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id INTEGER,
      before_json TEXT,
      after_json TEXT,
      ip_hash TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE segments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rules_json TEXT NOT NULL DEFAULT '{}',
      created_by INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE email_suppressions (
      email TEXT NOT NULL PRIMARY KEY,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}