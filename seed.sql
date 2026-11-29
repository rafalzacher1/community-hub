-- =============================================================================
-- LOCAL DEVELOPMENT ONLY — DO NOT RUN AGAINST PRODUCTION OR REMOTE D1
-- =============================================================================
-- Legacy stub: this file intentionally does not insert members or admin accounts.
-- For sample organisation data (membership types, groups, demo members), run:
--
--   COMMUNITY_HUB_SEED_LOCAL=yes pnpm run seed:local
--
-- First site admin (local or remote):
--   node scripts/bootstrap-admin.mjs --email you@example.com --password 'your-secure-password-12+'
--
-- Apply baseline schema to local D1:
--   pnpm exec wrangler d1 execute community_hub --local --file=schema.sql
-- =============================================================================

SELECT 1;