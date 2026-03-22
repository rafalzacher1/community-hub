# Database schema (source of truth)

One SQL file per table under **`tables/`**, in dependency order:

| File | Table |
|------|--------|
| `01_memberships.sql` | `memberships` |
| `02_users.sql` | `users` (+ indexes) |
| `03_pages.sql` | `pages` (+ index) |
| `04_subscribers.sql` | `subscribers` |
| `05_navigation.sql` | `navigation` |
| `06_mail.sql` | `mail` (+ index) |

**Apply to D1 / SQLite** (must run in this order):

```bash
for f in schema/tables/*.sql; do npx wrangler d1 execute community_hub --local --file="$f"; done
```

(Use `--remote` for production; replace `community_hub` with your database name from `wrangler.jsonc`.)

**Bundled file:** The repo root **`schema.sql`** is generated from these fragments so a single `wrangler d1 execute … --file=schema.sql` still works. After editing any file in `schema/tables/`, run:

```bash
pnpm run db:bundle-schema
```
