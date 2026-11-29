-- LOCAL ONLY sample data — never run on remote D1 (enforced by scripts/seed-local.mjs)

INSERT OR IGNORE INTO settings (key, value) VALUES ('org_name', 'Demo Community Org');

INSERT OR IGNORE INTO membership_types (
  name, slug, description, period_months, renewal_mode, fixed_renewal_month_day,
  grace_days, requires_approval, is_public, price_minor, currency, sort_order
)
VALUES
  (
    'Community Member',
    'community',
    'Free tier — auto-approved on signup',
    NULL,
    'rolling',
    NULL,
    7,
    0,
    1,
    NULL,
    'GBP',
    0
  ),
  (
    'Prospective Member',
    'prospective',
    'Requires admin approval before activation',
    12,
    'rolling',
    NULL,
    14,
    1,
    1,
    NULL,
    'GBP',
    1
  ),
  (
    'Contributor',
    'contributor',
    'Active contributors',
    12,
    'rolling',
    NULL,
    7,
    0,
    1,
    0,
    'GBP',
    2
  );

INSERT OR IGNORE INTO groups (name, slug, kind, description, visibility, join_policy, forum_enabled)
VALUES
  ('General', 'general', 'interest', 'Open discussion for all members', 'members', 'open', 1),
  ('Events team', 'events-team', 'committee', 'Plans community events', 'members', 'request', 1),
  ('Local chapter', 'local-chapter', 'chapter', 'Regional meetups', 'members', 'open', 1);

-- Password for both sample accounts: SampleLocalPass12 (local dev only; not a site admin)
INSERT OR IGNORE INTO members (email, password_hash, first_name, last_name, site_role, account_status, directory_visibility)
VALUES
  ('alex.demo@example.local', '$2b$12$PhjtS/43H.SrnDnlTYVCXOOpXftR9/E2uN8D22kVxN3Y/F2.GzALS', 'Alex', 'Demo', 'member', 'active', 'members'),
  ('sam.demo@example.local', '$2b$12$PhjtS/43H.SrnDnlTYVCXOOpXftR9/E2uN8D22kVxN3Y/F2.GzALS', 'Sam', 'Demo', 'member', 'active', 'members');

INSERT OR IGNORE INTO memberships (member_id, type_id, status, joined_at, current_period_start)
SELECT m.id, t.id, 'active', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
FROM members m
JOIN membership_types t ON t.slug = 'community'
WHERE m.email = 'alex.demo@example.local';

INSERT OR IGNORE INTO memberships (member_id, type_id, status, joined_at, current_period_start)
SELECT m.id, t.id, 'active', strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
FROM members m
JOIN membership_types t ON t.slug = 'contributor'
WHERE m.email = 'sam.demo@example.local';

INSERT OR IGNORE INTO group_members (group_id, member_id, role, status, joined_at)
SELECT g.id, m.id, 'member', 'active', strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
FROM groups g, members m
WHERE g.slug = 'general' AND m.email IN ('alex.demo@example.local', 'sam.demo@example.local');