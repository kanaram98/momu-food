# Working on the Momu code

> Skeleton only. Per CLAUDE.md, real app code waits until the owner says the build phase has started.

## Layout

```
apps/
  api/       NestJS backend                      pnpm --filter @momu/api dev      → http://localhost:3000/v1/health
  student/   Student PWA (React + Vite)          pnpm --filter @momu/student dev  → http://localhost:5173
  admin/     Admin panel (React + Vite)          pnpm --filter @momu/admin dev    → http://localhost:5174
  partner/   Shop app "Momu Partner" (Expo)      pnpm --filter @momu/partner dev  → scan QR in Expo Go
  rider/     Rider app "Momu Rider" (Expo)       pnpm --filter @momu/rider dev
packages/
  shared/    Types, order statuses, bill calculator (used by every app and the API)
  tokens/    Colours and fonts from the prototypes
infra/       Local Postgres (PostGIS) + Redis via Docker Compose
doc-source/, prototype/   Design documents and screen prototypes (unchanged)
```

## First-time setup

1. Node 22.12 or newer (`.nvmrc`).
2. pnpm 10: `npm i -g pnpm@10` (or `npx pnpm@10 …` if you can't install globally).
3. `pnpm install`
4. `cp .env.example .env` (never commit `.env`).
5. Optional, for the database: `pnpm db:up` (needs Docker).

## Everyday commands

| Command | Does |
|---|---|
| `pnpm dev` | Runs API, student and admin together (Expo apps: run them in their own terminal) |
| `pnpm typecheck` / `pnpm test` / `pnpm build` | Same checks CI runs; Turborepo only reruns what changed |
| `pnpm --filter @momu/<app> add <pkg>` | Add a library to one app |

## Rules

- Branch from `main`, open a pull request, get a review from the folder's owner (`.github/CODEOWNERS`).
- Apps may import `@momu/shared` and `@momu/tokens`; apps never import from each other.
- Money is always whole paise (`@momu/shared` → `rupees()`, `formatINR()`).
