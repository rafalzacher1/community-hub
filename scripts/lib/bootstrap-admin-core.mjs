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

/** SQL that creates a site_admin member if none exists (no demo admin, no admin membership type). */
export function buildBootstrapAdminSql(email, passwordHash) {
  return `
INSERT INTO members (email, password_hash, first_name, last_name, site_role, account_status, created_at, updated_at)
SELECT
  '${sqlEscape(email)}',
  '${sqlEscape(passwordHash)}',
  'Admin',
  'User',
  'site_admin',
  'active',
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
WHERE NOT EXISTS (
  SELECT 1 FROM members
  WHERE site_role = 'site_admin' AND deleted_at IS NULL
);
`.trim();
}