# D1 / SQLite migrations

Numbered migrations (`0001_*.sql`, `0002_*.sql`, …) are applied in order by `pnpm run setup` on remote D1. Applied files are recorded in `schema_migrations` (see `0004_schema_migrations_table.sql`).

| File | Purpose |
|------|---------|
| `0001_add_user_status.sql` | Legacy: adds `users.status` on old databases |
| `0002_memberships_and_mail_columns.sql` | **Legacy only** — old `users.membership` / `mail.data` shape |
| `0003_registration_fields.sql` | Legacy column additions where needed |
| `0004_schema_migrations_table.sql` | Migration tracking table |
| `0005_m4_data_model.sql` | M4 signed-off schema (drops legacy `users` / `mail` / old `memberships`, creates full model) |

**New databases:** `pnpm run setup` applies `schema.sql` first, then skips `0001`–`0003` on that fresh baseline and applies any newer migrations.

**Local dev:** `pnpm exec wrangler d1 execute community_hub --local --file=schema.sql` (same as before).
