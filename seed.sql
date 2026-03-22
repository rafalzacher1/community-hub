-- Demo user for local dev: demo@example.com / password
-- Requires memberships row (separate table).

INSERT OR IGNORE INTO memberships (name) VALUES ('admin');

INSERT OR IGNORE INTO users (email, password, membership_id, firstName, lastName) VALUES (
  'demo@example.com',
  '$2a$10$84zl0fix1L6fuIGL/wNAwOTU4MI16KRrXOjrlS39kRqnCrmPUAuhu',
  (SELECT id FROM memberships WHERE name = 'admin' LIMIT 1),
  'Demo',
  'User'
);
