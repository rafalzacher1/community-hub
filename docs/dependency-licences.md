# Dependency licence report

This report lists every **production** npm dependency (including transitive packages) and its SPDX licence identifier. It was generated with:

```bash
pnpm licenses list --prod
```

**Date:** 2026-11-29  
**Tool:** pnpm 10.x (`licenses list --prod`)

## Direct dependencies (`package.json`)

| Package | Version (lockfile) | Licence |
| --- | --- | --- |
| `@headlessui/react` | 2.2.9 | MIT |
| `@heroicons/react` | 2.2.0 | MIT |
| `bcryptjs` | 3.0.3 | BSD-3-Clause |
| `isbot` | 5.1.36 | Unlicense |
| `react` | 19.2.4 | MIT |
| `react-dom` | 19.2.4 | MIT |
| `react-router` | 7.13.1 | MIT |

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

Licences flagged as **copyleft** or commonly incompatible with permissive redistribution (GPL, AGPL, LGPL-only strong copyleft, etc.): **none**.

All listed production dependencies use permissive licences (MIT, Apache-2.0, BSD-3-Clause, 0BSD, or Unlicense). They do not impose copyleft obligations on Community Hub when distributed under the project licence in `LICENSE`.

## Regenerating

After changing dependencies, run `pnpm install` and `pnpm licenses list --prod`, then update the tables above.