-- Add status column for suspend/unsuspend. Run on existing DBs that don't have it.
-- New installs get it from schema.sql.
ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'active';
