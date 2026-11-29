import bcrypt from "bcryptjs";

export const MIN_PASSWORD_LENGTH = 12;
export const BCRYPT_ROUNDS = 12;

export function sqlEscape(value) {
  return value.replace(/'/g, "''");
}

export async function hashAdminPassword(password) {
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** SQL that creates admin membership and user if no admin exists yet. */
export function buildBootstrapAdminSql(email, passwordHash) {
  return `
INSERT OR IGNORE INTO memberships (name) VALUES ('admin');
INSERT INTO users (email, password, membership_id, firstName, lastName, status)
SELECT
  '${sqlEscape(email)}',
  '${sqlEscape(passwordHash)}',
  (SELECT id FROM memberships WHERE lower(name) = 'admin' LIMIT 1),
  'Admin',
  'User',
  'active'
WHERE NOT EXISTS (
  SELECT 1 FROM users u
  JOIN memberships m ON m.id = u.membership_id
  WHERE lower(m.name) = 'admin'
);
`.trim();
}