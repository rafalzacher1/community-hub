import { DatabaseSync } from "node:sqlite";

/** Minimal D1Database adapter over Node's sqlite for integration tests. */
export function sqliteAsD1(sqlite: DatabaseSync): D1Database {
	return {
		prepare(sql: string) {
			const binds: unknown[] = [];
			const stmt = sqlite.prepare(sql);
			const api = {
				bind(...args: unknown[]) {
					binds.length = 0;
					binds.push(...args);
					return api;
				},
				async run() {
					const r = binds.length ? stmt.run(...binds) : stmt.run();
					return {
						meta: {
							changes: r.changes,
							last_row_id: r.lastInsertRowid,
						},
					};
				},
				async first<T>() {
					return (binds.length ? stmt.get(...binds) : stmt.get()) as T | null;
				},
				async all<T>() {
					const results = (binds.length ? stmt.all(...binds) : stmt.all()) as T[];
					return { results };
				},
			};
			return api;
		},
		async batch<T>(statements: Array<{ run: () => Promise<{ meta: { changes: number; last_row_id: number } }> }>) {
			sqlite.exec("BEGIN IMMEDIATE");
			try {
				const out: T[] = [];
				for (const s of statements) {
					out.push((await s.run()) as T);
				}
				sqlite.exec("COMMIT");
				return out;
			} catch (e) {
				try {
					sqlite.exec("ROLLBACK");
				} catch {
					/* ignore */
				}
				throw e;
			}
		},
	} as unknown as D1Database;
}

export function applyEventRsvpTestSchema(sqlite: DatabaseSync): void {
	sqlite.exec(`
    CREATE TABLE members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT
    );
    CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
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
      status TEXT NOT NULL DEFAULT 'going',
      waitlist_position INTEGER,
      checkin_token TEXT,
      registered_at TEXT,
      checked_in_at TEXT,
      checked_in_by INTEGER,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      UNIQUE (event_id, member_id)
    );
    CREATE TABLE calendar_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL UNIQUE,
      token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE email_templates (
      key TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      body_md TEXT NOT NULL
    );
    CREATE TABLE email_send_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE event_registration_sends (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      period_key TEXT NOT NULL,
      sent_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      email_log_id INTEGER,
      UNIQUE (registration_id, kind, period_key)
    );
  `);
}