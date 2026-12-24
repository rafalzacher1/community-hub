# D1 backup, restore, and drills

Community Hub stores authoritative data in **Cloudflare D1** (relational) and optional **R2** (member photos and static uploads). This guide is **free-tier aware**: prefer exports and Time Travel over paid add-ons unless you already use them.

## What to back up

| Store | Contents | Priority |
| --- | --- | --- |
| **D1** (`community_hub`) | Members, memberships, events, forum, payments metadata, audit log, CMS | Critical |
| **R2** (`ASSETS` binding) | Profile photos and uploaded media | High if you use photos |
| **KV** (`SESSION_KV`) | Sessions | Ephemeral — usually not restored |
| **Worker secrets** | `SESSION_SECRET`, `AUTH_TOKEN_PEPPER`, Stripe/Resend keys | Document rotation procedure; never commit values |

## D1 Time Travel (point-in-time)

On supported D1 plans, **Time Travel** lets you recover a database to a recent timestamp after mistaken writes.

1. In the Cloudflare dashboard, open **Workers & Pages → D1 → your database**.
2. Use **Time Travel** (if enabled for your account/plan) and pick a recovery timestamp **before** the incident.
3. Confirm recovery in a **staging** database first when possible.

Free-tier accounts may have limited or no Time Travel — treat **regular exports** as your primary backup.

## Export (recommended on all tiers)

Export SQL from **remote** D1 with Wrangler:

```bash
pnpm exec wrangler d1 export community_hub --remote --output=backups/community-hub-$(date -u +%Y%m%dT%H%M%SZ).sql
```

Store the file offline (encrypted volume or object storage). Exports can be large; compress with `gzip`.

### Local / dev copy

```bash
pnpm exec wrangler d1 export community_hub --local --output=backups/local-$(date -u +%Y%m%d).sql
```

## Restore procedures

**Never restore over production without a maintenance window and a fresh export of the current state.**

### Restore into a new D1 database (safest)

1. Create a new D1 database in the Cloudflare dashboard (or via setup tooling).
2. Apply bundled schema if the export is data-only, or use a full export that includes DDL.
3. Import:

```bash
pnpm exec wrangler d1 execute NEW_DB_NAME --remote --file=backups/your-export.sql
```

4. Point `wrangler.jsonc` `database_id` at the new database (or swap bindings in the dashboard).
5. Deploy the Worker and smoke-test login, one event, and one payment row (test mode).

### Restore over existing (destructive)

Only when you accept total replacement of current data:

```bash
pnpm exec wrangler d1 execute community_hub --remote --file=backups/your-export.sql
```

Re-run pending migrations if your export predates `migrations/`:

```bash
pnpm run setup   # reapplies only pending migrations on remote
```

## R2 assets

1. List objects in the `ASSETS` bucket via dashboard or `wrangler r2 object list`.
2. Periodically mirror to another bucket or offline storage (e.g. `rclone` with an API token scoped to R2).
3. On restore, re-upload missing keys or sync from your mirror. Member rows reference photos via `members.photo_key` — keep keys stable when possible.

## Restore drill checklist (quarterly suggested)

- [ ] Take a fresh **remote D1 export** and verify the file is non-empty and dated.
- [ ] Import into a **throwaway D1 database** (or local `--local` execute).
- [ ] Run `pnpm test` against local schema; spot-check member count and latest event row.
- [ ] Confirm **no secrets** are inside export files before storing them.
- [ ] Document who performed the drill and the recovery time objective you observed.
- [ ] Optional: verify one CMS page and one forum thread render after import.

## Related docs

- [`docs/setup.md`](setup.md) — provisioning and migrations
- [`docs/releases/v0.1.0.md`](releases/v0.1.0.md) — release notes and manual gates