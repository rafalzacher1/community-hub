-- Per–membership-type registration field definitions (JSON array) and user profile extras (JSON object).

ALTER TABLE memberships ADD COLUMN registration_fields TEXT DEFAULT '[]';
ALTER TABLE users ADD COLUMN profile_extra TEXT DEFAULT '{}';
