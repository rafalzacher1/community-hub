-- memberships: distinct types / roles (users reference via membership_id)

CREATE TABLE IF NOT EXISTS memberships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  permissions TEXT,
  registration_fields TEXT DEFAULT '[]',
  createdAt TEXT DEFAULT (datetime('now'))
);
