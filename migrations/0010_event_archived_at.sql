-- M7: optional event archive timestamp (cancel uses status).

ALTER TABLE events ADD COLUMN archived_at TEXT;