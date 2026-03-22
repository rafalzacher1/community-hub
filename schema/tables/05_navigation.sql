-- navigation: saved nav configuration

CREATE TABLE IF NOT EXISTS navigation (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  selectedLinks TEXT,
  createdAt TEXT DEFAULT (datetime('now'))
);
