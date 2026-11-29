# Site configuration (`app/config/site.ts`)

Community Hub keeps **demo branding and marketing copy** in a single TypeScript file. The public home page, about page, header, footer, registration headings, and FAQ content import `siteConfig` from this module—there is no separate CMS for this milestone.

**Licence reminder:** the project is **source-available** (MIT + Commons Clause), not OSI open source. Customising copy does not change licence terms in [`LICENSE`](../LICENSE).

## Quick start

1. Open [`app/config/site.ts`](../app/config/site.ts).
2. Change `name`, `tagline`, and `metaDescription` for your organisation.
3. Point `logos.header` and `logos.footer` at your assets under `public/`.
4. Edit `hero`, `features`, `faqs`, `about`, and `footer` to match your messaging.
5. Run `pnpm run dev` and verify home, about, register, header, and footer.

Registration and profile **forms** use only core fields in this milestone (name, email, password, membership type). Extra profile questions return in a later milestone as optional custom fields; legacy database columns may still exist but are not shown in the UI.

## Structure overview

```text
siteConfig
├── name, tagline, metaDescription
├── logos (header, footer, alt text)
├── colors (Tailwind class strings for CTAs)
├── hero (image paths, announcement, title, CTAs)
├── featuresSection + features[]
├── membershipTiers[]
├── faqs[]
├── about (headline, intro, stats, team)
├── registration (title, intro)
└── footer (blurb, linkGroups, social[], address?, copyright)
```

Exported types: `SiteLink`, `SiteLinkGroup`, `SiteSocial`, `SiteConfig`.

## Fields reference

### Identity and SEO

| Field | Used on |
|-------|---------|
| `name` | Header, titles, footer context |
| `tagline` | Meta and marketing contexts |
| `metaDescription` | Page metadata where wired |

### Logos

| Field | Notes |
|-------|--------|
| `logos.header` | Path under `public/` (e.g. `/img/common/white_logo.png`) |
| `logos.headerAlt` | Accessible alt text |
| `logos.footer` | Often same as header; can differ |

Replace files in `public/img/` and update paths. Prefer WebP or PNG; keep hero assets reasonably small (the template ships `hero.webp` instead of a large GIF).

### Colors

`colors.primaryCta`, `colors.secondaryCta`, and `colors.accentRing` are **Tailwind utility class strings** used by marketing components. Adjust classes to match your palette (for example change `indigo-600` to your brand colour).

### Hero

| Field | Purpose |
|-------|---------|
| `hero.image` | Main hero image path |
| `hero.imageFallback` | Optional fallback (e.g. JPEG) |
| `hero.announcement` | Top banner text + link |
| `hero.title`, `hero.subtitle` | Headline block |
| `hero.primaryCta`, `hero.secondaryCta` | Button labels and `href`s |

### Features and tiers

- `featuresSection` — section heading and description on the home page.
- `features` — icon grid items (`name`, `description`).
- `membershipTiers` — pricing-style cards; `planSlug` must align with membership types you configure in the admin dashboard for registration to work end-to-end.

### FAQs and about

- `faqs` — question/answer list on the home page.
- `about` — dedicated about page: `headline`, `intro`, `stats`, and `team` (name, role, `imageUrl`).

### Registration copy

`registration.title` and `registration.intro` appear on the public registration page. Field **labels** for the form come from routes/components; only marketing copy lives here.

### Footer

| Field | Behavior |
|-------|----------|
| `footer.blurb` | Short text above link columns |
| `footer.linkGroups` | Titled groups of `{ name, href }` links |
| `footer.social` | Array of `{ name, href, icon }` where `icon` is `github`, `x`, or `linkedin` |
| `footer.address` | Optional `string[]` lines (omit or leave undefined to hide) |
| `footer.copyright` | Legal/footer line |

**Default:** `footer.social` is an **empty array**. No social icons are rendered until you add entries—avoid placeholder URLs in production forks.

## What is not in `site.ts`

- **Dashboard admin content** (dynamic pages, mail, users) — stored in D1, managed in the app.
- **Auth, sessions, API routes** — application code, not branding config.
- **Environment secrets** — `SESSION_SECRET`, `RESEND_API_KEY`, etc. (Wrangler secrets / `.dev.vars`).
- **Cloudflare resource names** — `wrangler.jsonc` and `pnpm run setup` (see [`setup.md`](setup.md)).

## Testing branding changes

- `pnpm test` includes branding tests that assert charity-specific strings do not reappear in config defaults.
- `pnpm run test:e2e` smoke-tests public routes after you change copy.
- After large content changes, run `pnpm run typecheck` if you edit types or add fields to `siteConfig` (keep the exported `as const` object consistent).

## Related docs

- [README](../README.md) — five-minute path and local dev
- [Setup](setup.md) — Cloudflare provisioning
- [Dependency licences](dependency-licences.md)