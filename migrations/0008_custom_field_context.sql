-- Attach group / event targets for custom field defs (member scope keeps context_id NULL).
ALTER TABLE custom_field_defs ADD COLUMN context_id INTEGER;

CREATE INDEX IF NOT EXISTS idx_custom_field_defs_scope_context ON custom_field_defs(scope, context_id);