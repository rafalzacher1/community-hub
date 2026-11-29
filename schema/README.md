# Database schema (M4 source of truth)

SQL fragments under **`tables/`**, applied in filename order:

| File | Contents |
|------|----------|
| `01_core.sql` | `settings`, `members`, `membership_types`, `memberships`, history, custom fields |
| `02_groups_events.sql` | Groups, events, registrations, calendar tokens |
| `03_forum_comms.sql` | Forum, `campaigns` (replaces `mail`), subscribers, comms |
| `04_admin_pages.sql` | Payments, audit, privacy, `pages`, `navigation`, `schema_migrations` |

**Bundled file:** Run `pnpm run db:bundle-schema` after edits to regenerate root **`schema.sql`**.

```bash
pnpm exec wrangler d1 execute community_hub --local --file=schema.sql
```

**Local sample data (opt-in, never remote):** `COMMUNITY_HUB_SEED_LOCAL=yes pnpm run seed:local`

**Remote upgrades:** `pnpm run setup` applies pending `migrations/*.sql`, including `0005_m4_data_model.sql` for databases still on the legacy tables.