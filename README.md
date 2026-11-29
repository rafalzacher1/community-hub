# Community Hub (React Router v7 + Cloudflare)

A generic community hub template using React Router v7, Cloudflare Workers, D1 (SQLite), and KV. All bindings are **local by default** (no remote Cloudflare resources required to run). Fork and customize for your own community.

## Licence

Community Hub is **source-available, not OSI open source**. You may use, modify, and share the software at no charge under the MIT licence, subject to the Commons Clause: you may not **Sell** the software (including offering paid hosting or paid support where the fee’s value comes mostly from this software). Running it for your own club, members, or organisation is allowed. Full terms are in [`LICENSE`](LICENSE). Third-party dependency licences are summarised in [`docs/dependency-licences.md`](docs/dependency-licences.md).

## Features

- React Router v7 with loaders/actions
- Cloudflare Workers + D1 + KV (local dev with `wrangler dev`)
- Tailwind CSS, Headless UI, Heroicons
- Session auth (cookie + KV), registration, login, dashboard
- Subscription signup with optional Resend email

## Getting Started

### Install

```bash
npm install
```

### Local development (local D1 + KV)

```bash
npm run dev
```

Uses local D1 and KV. **First time:** create tables and optional local seed (membership types only — no admin account):

```bash
npx wrangler d1 execute community_hub --local --file=schema.sql
npx wrangler d1 execute community_hub --local --file=seed.sql   # LOCAL ONLY — never use on production
```

**First admin user (one-time):** after schema is applied, bootstrap an admin (password min 12 characters):

```bash
node scripts/bootstrap-admin.mjs --email you@example.com --password 'your-secure-password'
# remote D1:
node scripts/bootstrap-admin.mjs --remote --email you@example.com --password 'your-secure-password'
```

Table definitions live in **`schema/tables/`** (one `.sql` file per table). The root **`schema.sql`** is a bundle of those files; after editing `schema/tables/*.sql`, run `pnpm run db:bundle-schema` (or `npm run db:bundle-schema`) to regenerate it. See **`schema/README.md`** for apply order and per-file execution.

Without this, dashboard pages (Mail, Users, Pages) will load but show empty data.

### Optional: subscription emails

Copy `.dev.vars.example` to `.dev.vars` and set `RESEND_API_KEY` for local dev. For production, use `wrangler secret put RESEND_API_KEY` (do not commit secrets). Without a key, subscribe still works but no email is sent.

### Tests

```bash
npm test
```

### Build

```bash
npm run build
```

### Deploy

```bash
npm run deploy
```

Configure remote D1/KV in Cloudflare and run migrations (e.g. `wrangler d1 execute community_hub --remote --file=schema.sql`) before first deploy. Create the remote D1 database and SESSION_KV namespace in the dashboard first, then set `database_id` and KV namespace ids in `wrangler.jsonc` (placeholders are committed; replace with your ids). Run `scripts/bootstrap-admin.mjs --remote` once for the first admin — do not run `seed.sql` on production.

## Previewing the Production Build

Preview the production build locally:

```bash
npm run preview
```

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

Deployment is done using the Wrangler CLI.

To build and deploy directly to production:

```sh
npm run deploy
```

To deploy a preview URL:

```sh
npx wrangler versions upload
```

You can then promote a version to production after verification or roll it out progressively.

```sh
npx wrangler versions deploy
```

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

---

Built with ❤️ using React Router.
