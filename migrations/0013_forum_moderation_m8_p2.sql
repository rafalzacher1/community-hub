-- M8 forum part 2: moderation log + one open report per member per post.

CREATE TABLE IF NOT EXISTS forum_moderation_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER NOT NULL REFERENCES members(id),
  action TEXT NOT NULL,
  group_id INTEGER REFERENCES groups(id) ON DELETE SET NULL,
  thread_id INTEGER REFERENCES forum_threads(id) ON DELETE SET NULL,
  post_id INTEGER REFERENCES forum_posts(id) ON DELETE SET NULL,
  report_id INTEGER REFERENCES forum_reports(id) ON DELETE SET NULL,
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_forum_moderation_log_group
  ON forum_moderation_log (group_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_forum_reports_open_per_member
  ON forum_reports (post_id, reporter_id)
  WHERE status = 'open';