# D1 / SQLite migrations

- **`0001_add_user_status.sql`** — adds `users.status` on older databases.
- **`0002_memberships_and_mail_columns.sql`** — **legacy only**: migrates from `users.membership` (TEXT) + `mail.data` (JSON blob) to the normalized `memberships` table and `mail` columns.

**New databases:** apply the latest `schema.sql` at the repo root (bundled from `schema/tables/*.sql`; includes `memberships`, `users.membership_id`, and normalized `mail`). Do **not** run `0002` on a database created from the current schema (it will fail because `users.membership` / `mail.data` no longer exist).

**Existing databases** still on the old shape: run `0002` once (after `0001` if needed), then use the new app code.
