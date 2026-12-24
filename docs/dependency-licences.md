# Dependency licence report

This report lists every **production** npm dependency (including transitive packages) and its SPDX licence identifier. Regenerate with:

```bash
pnpm licenses list --prod
```

**Date:** 2026-12-24  
**Tool:** pnpm 9.15.9 (`licenses list --prod`)

Community Hub itself is **source-available** (MIT + Commons Clause), not OSI open source. See [`LICENSE`](../LICENSE).

## Direct dependencies (`package.json`)

| Package | Licence |
| --- | --- |
| `@headlessui/react` | MIT |
| `@heroicons/react` | MIT |
| `bcryptjs` | BSD-3-Clause |
| `isbot` | Unlicense |
| `react` | MIT |
| `react-dom` | MIT |
| `react-router` | MIT |

## All production dependencies (transitive)

| Package | Licence |
| --- | --- |
| `@floating-ui/core` | MIT |
| `@floating-ui/dom` | MIT |
| `@floating-ui/react` | MIT |
| `@floating-ui/react-dom` | MIT |
| `@floating-ui/utils` | MIT |
| `@headlessui/react` | MIT |
| `@heroicons/react` | MIT |
| `@react-aria/focus` | Apache-2.0 |
| `@react-aria/interactions` | Apache-2.0 |
| `@react-aria/ssr` | Apache-2.0 |
| `@react-aria/utils` | Apache-2.0 |
| `@react-stately/flags` | Apache-2.0 |
| `@react-stately/utils` | Apache-2.0 |
| `@react-types/shared` | Apache-2.0 |
| `@swc/helpers` | Apache-2.0 |
| `@tanstack/react-virtual` | MIT |
| `@tanstack/virtual-core` | MIT |
| `bcryptjs` | BSD-3-Clause |
| `clsx` | MIT |
| `cookie` | MIT |
| `isbot` | Unlicense |
| `react` | MIT |
| `react-dom` | MIT |
| `react-router` | MIT |
| `scheduler` | MIT |
| `set-cookie-parser` | MIT |
| `tabbable` | MIT |
| `tslib` | 0BSD |
| `use-sync-external-store` | MIT |

## Copyleft / conflict check

Strong copyleft (GPL/AGPL) in **production** dependencies: **none** identified.

## Dependency audit

Run periodically:

```bash
pnpm audit
```

As of 2026-12-24, `pnpm audit --audit-level=high` reports issues primarily in **dev** tooling (Wrangler/Vite chain). Production runtime dependencies above are permissive licences; track upstream advisories for `react-router` and apply lockfile updates when patches are available.