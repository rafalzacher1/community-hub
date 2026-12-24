-- M8 forum part 1: site forum setting, notification dedupe, defaults, templates.

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('site_forum_enabled', '0'),
  ('forum_posts_per_hour', '30'),
  ('forum_new_member_posts_per_day', '10'),
  ('forum_new_member_days', '7'),
  ('forum_max_links_per_post', '5');

CREATE TABLE IF NOT EXISTS forum_reply_notification_sends (
  post_id INTEGER NOT NULL REFERENCES forum_posts(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  email_log_id INTEGER REFERENCES email_send_log(id) ON DELETE SET NULL,
  PRIMARY KEY (post_id, member_id)
);

INSERT OR IGNORE INTO email_templates (key, subject, body_md)
VALUES (
  'forum_thread_reply',
  'New reply in {{thread_title}}',
  'There is a new reply in the thread "{{thread_title}}" by {{author_name}}.

{{excerpt}}

View the discussion: {{thread_url}}'
);