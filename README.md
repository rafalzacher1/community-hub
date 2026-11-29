# Community Hub (React Router v7 + Cloudflare)

A generic community hub template using React Router v7, Cloudflare Workers, D1 (SQLite), and KV. All bindings are **local by default** (no remote Cloudflare account required for `pnpm run dev`).

## Licence

Community Hub is **source-available, not OSI open source**. You may use, modify, and share the software at no charge under the MIT licence, subject to the Commons Clause: you may not **Sell** the software (including offering paid hosting or paid support where the fee’s value comes mostly from this software). Running it for your own club, members, or organisation is allowed. Full terms are in [`LICENSE`](LICENSE). Third-party dependency licences are summarised in [`docs/dependency-licences.md`](docs/dependency-licences.md).

## Features

- React Router v7 with loaders/actions
- Cloudflare Workers + D1 + KV (local dev with `wrangler dev`)
- Tailwind CSS, Headless UI, Heroicons
- Session auth (cookie + KV), registration, login, dashboard
- Subscription signup with optional Resend email
- GitHub Actions CI: typecheck, unit tests, build, Playwright smoke tests

## Prerequisites

- Node.js 22+
- [pnpm](https://pnpm.io/) 9+ — this repo uses **pnpm only** (`pnpm-lock.yaml`; do not use npm or yarn lockfiles)

## Quick start (local)

```bash
pnpm install
pnpm exec wrangler d1 execute community_hub --local --file=schema.sql
pnpm exec wrangler d1 execute community_hub --local --file=seed.sql   # LOCAL ONLY — never on production
pnpm run dev
```

First admin (optional, local D1):

```bash
node scripts/bootstrap-admin.mjs --email you@example.com --password 'your-secure-password-12+'
```

Open http://localhost:5173 — dashboard screens load data from local D1 after schema/seed (or bootstrap admin for authenticated dashboard routes).

Schema sources: `schema/tables/*.sql` → bundle with `pnpm run db:bundle-schema` → `schema.sql`.

## Remote setup (`pnpm run setup`)

With `wrangler login` or `CLOUDFLARE_API_TOKEN`:

```bash
pnpm run setup
pnpm run setup -- --dry-run   # plan only — no Cloudflare changes
```

| Variable | Purpose |
|----------|---------|
| `CLOUDFLARE_API_TOKEN` | API token instead of interactive login |
| `SETUP_CONFIRM_DEPLOY=yes` | Auto-confirm deploy (free-tier Workers) |
| `SETUP_ADMIN_EMAIL` / `SETUP_ADMIN_PASSWORD` | Non-interactive first admin |
| `SETUP_SESSION_SECRET` | Optional; otherwise a secret is generated |

Setup find-or-creates D1 (`community_hub`), KV (`community-hub-session-kv`), and R2 (`community-hub-assets`), updates `wrangler.jsonc`, applies pending `migrations/*.sql`, stores `SESSION_SECRET` via `wrangler secret put`, confirms before deploy, and bootstraps the first admin (no seeded demo admin). Safe to re-run.

### Optional: subscription emails

Copy `.dev.vars.example` → `.dev.vars` for local `RESEND_API_KEY`. Production: `wrangler secret put RESEND_API_KEY`.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Local dev (local D1 + KV) |
| `pnpm run build` | Production build |
| `pnpm run typecheck` | TypeScript check (zero errors required in CI) |
| `pnpm test` | Vitest: security, auth, registration, setup mocks |
| `pnpm run test:e2e` | Playwright smoke tests |
| `pnpm run setup` | Cloudflare provisioning and deploy |
| `pnpm run deploy` | `pnpm run build && wrangler deploy` |

## Migrations

Numbered files in `migrations/` — see [`migrations/README.md`](migrations/README.md). `pnpm run setup` applies only pending migrations on remote D1.

---

Built with React Router.