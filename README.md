# Community Hub

A **source-available** membership community template: React Router v7, Cloudflare Workers, D1, KV, and optional R2. Develop **without a Cloudflare account** using local Wrangler bindings, or provision a remote stack in a few commands.

## Licence

Community Hub is **source-available**, not OSI **open source**. You may use, modify, and share the software at no charge under the MIT licence, subject to the Commons Clause: you may not **Sell** the software (including offering paid hosting or paid support where the fee’s value comes mostly from this software). Running it for your own club, members, or organisation is allowed. Full terms are in [`LICENSE`](LICENSE). Third-party dependency licences are in [`docs/dependency-licences.md`](docs/dependency-licences.md).

## Contributing and security

- [`CONTRIBUTING.md`](CONTRIBUTING.md) — how to contribute
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) — community standards
- [`SECURITY.md`](SECURITY.md) — how to report vulnerabilities

## Features

- React Router v7 loaders and actions
- Workers + D1 + KV (and R2 bindings when provisioned)
- Tailwind CSS, Headless UI, Heroicons
- Session auth, registration, login, member dashboard
- Optional subscription email via Resend (configure secrets yourself)
- GitHub Actions CI: typecheck, unit tests, build, Playwright smoke tests

## Prerequisites

- **Node.js 22+**
- **[pnpm](https://pnpm.io/) 9+** — this repo is **pnpm-only** (`pnpm-lock.yaml`)

## Five-minute path (remote setup)

After cloning, install dependencies, authenticate to Cloudflare, and run setup:

```bash
git clone https://github.com/rafalzacher1/community-hub.git
cd community-hub
pnpm install
npx wrangler login
# or: export CLOUDFLARE_API_TOKEN='...'
pnpm run setup
```

Setup is interactive by default: it confirms before deploying to Workers (free tier). For a plan with no changes, use `pnpm run setup -- --dry-run`.

**Detailed steps, token scopes, troubleshooting, and re-runs:** [`docs/setup.md`](docs/setup.md).

### Minimum API token permissions

If you use `CLOUDFLARE_API_TOKEN` instead of `wrangler login`, create a **custom token** with at least these permissions on your account (or the relevant zone/account):

| Permission | Why |
|------------|-----|
| **Account** → **D1** → Edit | Create or reuse the D1 database and run remote migrations |
| **Account** → **Workers KV Storage** → Edit | Create or reuse the session KV namespace |
| **Account** → **Workers R2 Storage** → Edit | Create or reuse the assets bucket (when used) |
| **Account** → **Workers Scripts** → Edit | Deploy the Worker and set secrets |
| **Account** → **Account Settings** → Read | Resolve account context for Wrangler |

Create or edit tokens in the [Cloudflare API Tokens dashboard](https://dash.cloudflare.com/profile/api-tokens). See also [Create API tokens](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) in the Cloudflare docs.

### What `pnpm run setup` does (short)

| Automates | Does not automate |
|-----------|-------------------|
| Find-or-create D1, KV, and R2; writes IDs into `wrangler.jsonc` | Demo or seeded admin user (there is **no** demo admin) |
| Apply pending SQL in `migrations/` to **remote** D1 | Local schema/seed (`pnpm run dev` path below) |
| Store `SESSION_SECRET` on the Worker | `RESEND_API_KEY` or other optional secrets |
| Optional build + deploy after your confirmation | Custom domains, billing upgrades, or non–free-tier add-ons |
| Bootstrap **first admin** (prompt or env vars) | Running production seed data |

Setup is **safe to re-run**: existing resources are reused; only pending migrations are applied. If the token is missing a permission, the CLI reports a **`MissingScopeError`** naming the scope — see [`docs/setup.md`](docs/setup.md).

**First admin:** created during setup (email/password prompts, or `SETUP_ADMIN_EMAIL` / `SETUP_ADMIN_PASSWORD`). For **local-only** D1, use [`scripts/bootstrap-admin.mjs`](scripts/bootstrap-admin.mjs) instead.

## Local development (no Cloudflare account)

You do not need `wrangler login`, an API token, or `pnpm run setup` to develop locally:

```bash
pnpm install
pnpm exec wrangler d1 execute community_hub --local --file=schema.sql
pnpm exec wrangler d1 execute community_hub --local --file=seed.sql   # LOCAL ONLY — never on production
pnpm run dev
```

Open http://localhost:5173. Optional local admin:

```bash
node scripts/bootstrap-admin.mjs --email you@example.com --password 'your-secure-password-12+'
```

Schema sources: `schema/tables/*.sql` → `pnpm run db:bundle-schema` → `schema.sql`.

## Customising the brand

All demo marketing copy, logos, footer links, and social URLs live in **one file**: [`app/config/site.ts`](app/config/site.ts). The home page, about page, header, footer, and registration titles read from this config. Social icons are hidden when `footer.social` is empty.

**Reference:** [`docs/configuration.md`](docs/configuration.md).

## Documentation

| Doc | Contents |
|-----|----------|
| [`docs/setup.md`](docs/setup.md) | Setup, re-runs, `--dry-run`, tokens, `MissingScopeError`, admin bootstrap |
| [`docs/configuration.md`](docs/configuration.md) | `site.ts` fields and branding |
| [`docs/dependency-licences.md`](docs/dependency-licences.md) | Dependency licence summary |
| [`migrations/README.md`](migrations/README.md) | SQL migration conventions |

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Local dev (local D1 + KV) |
| `pnpm run build` | Production build |
| `pnpm run typecheck` | TypeScript (required clean in CI) |
| `pnpm test` | Vitest (security, setup, branding) |
| `pnpm run test:e2e` | Playwright smoke tests |
| `pnpm run setup` | Cloudflare provisioning and optional deploy |
| `pnpm run deploy` | `pnpm run build && wrangler deploy` |
| `pnpm run db:bundle-schema` | Bundle `schema/tables` → `schema.sql` |

## Optional: subscription emails

Copy `.dev.vars.example` → `.dev.vars` for local `RESEND_API_KEY`. Production: `wrangler secret put RESEND_API_KEY`.

---

Built with React Router.