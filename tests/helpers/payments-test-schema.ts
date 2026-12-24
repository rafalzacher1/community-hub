import { DatabaseSync } from "node:sqlite";

export function applyPaymentsTestSchema(sqlite: DatabaseSync): void {
	sqlite.exec(`
    CREATE TABLE members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL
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
      approved_by INTEGER,
      approved_at TEXT,
      suspended_reason TEXT,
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
      created_at TEXT NOT NULL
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
      status TEXT NOT NULL DEFAULT 'pending',
      purpose TEXT,
      stripe_checkout_session_id TEXT,
      receipt_json TEXT,
      refunded_amount_minor INTEGER NOT NULL DEFAULT 0,
      refund_reason TEXT,
      refunded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_id INTEGER NOT NULL,
      payload TEXT NOT NULL,
      stripe_event_id TEXT UNIQUE,
      event_type TEXT,
      received_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE event_access (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      membership_type_id INTEGER NOT NULL
    );
    CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      location TEXT,
      online_url TEXT,
      capacity INTEGER,
      waitlist_enabled INTEGER NOT NULL DEFAULT 0,
      allow_guests INTEGER NOT NULL DEFAULT 0,
      reminder_hours_before INTEGER NOT NULL DEFAULT 24,
      visibility TEXT NOT NULL DEFAULT 'public',
      group_id INTEGER,
      registration_opens_at TEXT,
      registration_closes_at TEXT,
      status TEXT NOT NULL DEFAULT 'published',
      archived_at TEXT,
      created_by INTEGER,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE ticket_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      capacity INTEGER,
      member_only INTEGER NOT NULL DEFAULT 1,
      price_minor INTEGER,
      currency TEXT NOT NULL DEFAULT 'GBP',
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE event_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_id INTEGER NOT NULL,
      member_id INTEGER,
      guest_name TEXT,
      guest_email TEXT,
      ticket_type_id INTEGER,
      status TEXT NOT NULL,
      waitlist_position INTEGER,
      registered_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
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
  `);
}