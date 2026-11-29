-- =============================================================================
-- LOCAL DEVELOPMENT ONLY — DO NOT RUN AGAINST PRODUCTION OR REMOTE D1
-- =============================================================================
-- This file seeds sample membership types for local dev. It does NOT create
-- an admin account or any user with a known password. Create the first admin
-- with: node scripts/bootstrap-admin.mjs
--
-- Apply only to local D1:
--   npx wrangler d1 execute community_hub --local --file=seed.sql
-- =============================================================================

INSERT OR IGNORE INTO memberships (name) VALUES ('Member');
INSERT OR IGNORE INTO memberships (name) VALUES ('admin');