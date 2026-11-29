# Setup guide

This document covers **`pnpm run setup`**: Cloudflare authentication, API tokens, what the command automates, re-runs, dry runs, first admin creation, and common failures (including **`MissingScopeError`**).

For the short version, see the [README](../README.md#five-minute-path-remote-setup).

## Prerequisites

- Node.js 22+ and pnpm 9+ (`pnpm install` in the repo root)
- A Cloudflare account (free tier is enough for the default Worker)
- Either interactive login or an API token (see below)

## Authentication

### `wrangler login`

```bash
npx wrangler login
```

Opens a browser flow and stores credentials for the Wrangler CLI. Use this for interactive setup on your machine.

### `CLOUDFLARE_API_TOKEN`

For CI or non-interactive use:

```bash
export CLOUDFLARE_API_TOKEN='your-token'
pnpm run setup
```

The setup script prefers the token when it is set and skips `wrangler whoami` failures only when credentials are missing (it then throws **`SetupAuthError`**).

## API token permissions

Create a **custom token** in the [API Tokens dashboard](https://dash.cloudflare.com/profile/api-tokens). Grant **Account**-scoped permissions:

| Scope name (UI) | Minimum level |
|-----------------|---------------|
| D1 | Edit |
| Workers KV Storage | Edit |
| Workers R2 Storage | Edit |
| Workers Scripts | Edit |
| Account Settings | Read |

Include the account (and zone if Wrangler prompts for one) that will host the Worker.

Cloudflare’s guide: [Create API tokens](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/).

If a call fails because the token lacks permission, setup maps common Wrangler errors to **`MissingScopeError`**, which names the missing scope (for example `D1 Edit`) and points you back to the token dashboard.

### Fixing `MissingScopeError`

1. Read the error line: `Missing Cloudflare API token scope: <scope>`.
2. Edit the token in [API Tokens](https://dash.cloudflare.com/profile/api-tokens) and add the listed permission.
3. Re-export `CLOUDFLARE_API_TOKEN` if you rotated the token.
4. Run `pnpm run setup` again (safe to re-run).

Example (from tests):

```text
MissingScopeError: Missing Cloudflare API token scope: D1 Edit. …
```

## Running setup

```bash
pnpm run setup
```

Typical live run:

1. Verify credentials (`wrangler login` or API token).
2. **Find or create** D1 (`community_hub`), KV (`community-hub-session-kv`), R2 (`community-hub-assets`).
3. Update **`wrangler.jsonc`** with binding IDs when resources are created or discovered.
4. Apply **pending** files in `migrations/` to **remote** D1 (tracked in the migrations table).
5. Generate or use `SETUP_SESSION_SECRET`, then `wrangler secret put SESSION_SECRET`.
6. Ask whether to **deploy** now (free-tier Worker). Skip with `n` if you only want resources.
7. **Bootstrap the first admin** (prompt for email/password, or use env vars).

Setup does **not**:

- Insert a demo admin or rely on charity seed data on production.
- Apply `seed.sql` to remote D1.
- Set optional secrets (`RESEND_API_KEY`, etc.) — use `wrangler secret put` yourself.
- Configure custom domains or paid products.

There is **no demo admin** in remote setup; the first admin is created in step 7 or via [`scripts/bootstrap-admin.mjs`](../scripts/bootstrap-admin.mjs) against local D1.

### Non-interactive setup

```bash
export SETUP_CONFIRM_DEPLOY=yes
export SETUP_ADMIN_EMAIL=admin@example.com
export SETUP_ADMIN_PASSWORD='your-secure-password-12+'
# optional: SETUP_SESSION_SECRET=...
pnpm run setup
```

Deploy still requires `SETUP_CONFIRM_DEPLOY=yes` to bypass the confirmation prompt.

## Dry run

Plan without mutating Cloudflare or secrets:

```bash
pnpm run setup -- --dry-run
```

Dry run prints `[plan]` lines for each step, does **not** call mutating Wrangler commands, does **not** deploy (even if confirm env vars are set), and ends with:

```text
Dry run complete. No resources were created or modified.
```

Use dry run to validate credentials and see what a full run would do.

## Re-running setup

Setup is **idempotent**:

- Existing D1/KV/R2 with the expected names are **reused** (no duplicate create).
- Only **new** migration files not recorded in D1 are executed.
- Admin bootstrap uses SQL that **skips** if an admin already exists (see setup logs).
- `wrangler.jsonc` is updated when IDs are missing or changed.

You can re-run after fixing token scopes, after adding migrations, or before deploy if you previously skipped deployment.

## First admin account

| Context | How |
|---------|-----|
| **Remote** (after setup) | Prompted during `pnpm run setup`, or `SETUP_ADMIN_EMAIL` + `SETUP_ADMIN_PASSWORD` |
| **Local D1 only** | `node scripts/bootstrap-admin.mjs --email ... --password '...'` (min 12 characters) |

Admin passwords are hashed with bcrypt (cost 12). Registration uses the same minimum password length.

## Local development without Cloudflare

No login, token, or `pnpm run setup` required:

```bash
pnpm exec wrangler d1 execute community_hub --local --file=schema.sql
pnpm exec wrangler d1 execute community_hub --local --file=seed.sql   # LOCAL ONLY
pnpm run dev
```

`pnpm run dev` uses local D1 and KV emulations. This path never touches your Cloudflare account.

## Deploy only (manual)

If setup created resources but you declined deploy:

```bash
pnpm run build
pnpm run deploy
# or: wrangler deploy
```

Ensure `wrangler.jsonc` contains the correct binding IDs from setup.

## Troubleshooting

| Symptom | What to try |
|---------|-------------|
| `SetupAuthError` | Run `wrangler login` or set `CLOUDFLARE_API_TOKEN` |
| `MissingScopeError` | Add the named permission on your API token |
| `SetupAbortedError` (deploy skipped) | Re-run setup and answer `y` to deploy, or deploy manually |
| Migrations fail on remote D1 | Check D1 binding name matches `community_hub`; inspect Wrangler output |
| No admin on production | Re-run setup admin step or use remote D1 execute with bootstrap SQL (advanced) |

For branding and copy, see [`configuration.md`](configuration.md). For migrations layout, see [`../migrations/README.md`](../migrations/README.md).