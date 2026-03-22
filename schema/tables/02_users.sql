-- users: accounts; membership_id → memberships(id)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  membership_id INTEGER REFERENCES memberships(id),
  firstName TEXT,
  lastName TEXT,
  about TEXT,
  photo TEXT,
  studentEmail TEXT,
  country TEXT,
  city TEXT,
  dob TEXT,
  spaceWord TEXT,
  website TEXT,
  facebook TEXT,
  twitterX TEXT,
  instagram TEXT,
  linkedin TEXT,
  comments TEXT,
  profile_extra TEXT DEFAULT '{}',
  status TEXT DEFAULT 'active',
  createdAt TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_membership_id ON users(membership_id);
