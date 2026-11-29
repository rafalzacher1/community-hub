-- M7 part 2: RSVP reminders, guest dedupe, per-event reminder offset.

ALTER TABLE events ADD COLUMN reminder_hours_before INTEGER NOT NULL DEFAULT 24;

CREATE TABLE IF NOT EXISTS event_registration_sends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_id INTEGER NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('waitlist_promoted', 'event_reminder')),
  period_key TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  email_log_id INTEGER REFERENCES email_send_log(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_event_registration_sends_unique
  ON event_registration_sends (registration_id, kind, period_key);

CREATE UNIQUE INDEX IF NOT EXISTS idx_event_reg_guest_email
  ON event_registrations (event_id, guest_email)
  WHERE member_id IS NULL AND guest_email IS NOT NULL AND status != 'cancelled';

INSERT OR IGNORE INTO email_templates (key, subject, body_md)
VALUES
  (
    'event_waitlist_promoted',
    'You have a place at {{event_title}}',
    'Good news — a place opened up for {{event_title}} on {{event_starts}}.

{{event_url}}

See you there.'
  ),
  (
    'event_reminder_1d',
    'Reminder: {{event_title}}',
    'This is a reminder for {{event_title}} on {{event_starts}}.

{{event_url}}'
  ),
  (
    'event_guest_rsvp',
    'Confirm your RSVP for {{event_title}}',
    'Thanks for signing up for {{event_title}} on {{event_starts}}.

Confirm your registration: {{confirm_url}}'
  );