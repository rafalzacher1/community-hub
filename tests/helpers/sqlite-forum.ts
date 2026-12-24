import { DatabaseSync } from "node:sqlite";
import { sqliteAsD1 } from "./sqlite-d1";

export function openForumSqliteD1(): { sqlite: DatabaseSync; db: D1Database; dispose: () => void } {
	const sqlite = new DatabaseSync(":memory:");
	sqlite.exec(`
    CREATE TABLE members (id INTEGER PRIMARY KEY, email TEXT);
    CREATE TABLE groups (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'members',
      forum_enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE forum_threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER,
      title TEXT NOT NULL,
      author_id INTEGER NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      locked INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      last_post_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE forum_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL,
      author_id INTEGER NOT NULL,
      body_md TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'visible',
      edited_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z',
      updated_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE forum_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      reporter_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      resolved_by INTEGER,
      resolved_at TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE TABLE forum_moderation_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      group_id INTEGER,
      thread_id INTEGER,
      post_id INTEGER,
      report_id INTEGER,
      reason TEXT,
      created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00Z'
    );
    CREATE UNIQUE INDEX idx_forum_reports_open_per_member
      ON forum_reports (post_id, reporter_id) WHERE status = 'open';
  `);
	const db = sqliteAsD1(sqlite);
	return {
		sqlite,
		db,
		dispose: () => sqlite.close(),
	};
}