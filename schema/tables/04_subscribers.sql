-- subscribers: mailing list signups

CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  createdAt TEXT DEFAULT (datetime('now'))
);
