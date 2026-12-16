# Working on the Momu code

> Build phase. The API and the shop app work. The rider app has login, setup and Home (R1). The student app has login, the first-time profile, the shop list with search and filters, shop menus, saved addresses on a map (S0, S1), and the cart with cash-on-delivery checkout and the order screen with its delivery code (S2); the admin app is still a skeleton.
>
> Student app map: the free OpenStreetMap map by default. To use Google Maps (with place search), put a key in `apps/student/.env.local` (see `apps/student/.env.example`); the owner must approve the Google Cloud account first.

## Layout

```
apps/
  api/       NestJS backend                      pnpm --filter @momu/api dev      → http://localhost:3000/v1/health
  student/   Student PWA (React + Vite)          pnpm --filter @momu/student dev  → http://localhost:5173
  admin/     Admin panel (React + Vite)          pnpm --filter @momu/admin dev    → http://localhost:5174
  partner/   Shop app "Momu Partner" (React+Vite) pnpm --filter @momu/partner dev → http://localhost:5175
  rider/     Rider app "Momu Rider" (Expo)       pnpm --filter @momu/rider dev (phone) or web (browser preview)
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

## Shared test environment (Render, free)

Both of us can see the running apps here.

| What | Address |
|---|---|
| Shop app | https://momu-partner.onrender.com |
| Student app | https://momu-student.onrender.com |
| Rider app (web preview of the Android app) | https://momu-rider.onrender.com |
| API health check | https://momu-api-ymfk.onrender.com/v1/health |

- Log in with a fake test number: `9000000011` (shop owner), `9000000012` (staff), `9000000021` (another shop), `9000000022` (Raghu Momo Point, the momo shop). The OTP is shown on the screen.
- Rider test numbers (rider app): `9000000031` (R-01) and `9000000032` (R-02) are verified; `9000000033` (R-03) still has documents pending. The student test number is `9000000001`.
- Try an offer: in the rider app go **Available** (the test app pretends you are at Amity Gate 2; switch it off on Home to use your real location). Place a test order (below) and accept it in the shop app: within a few seconds the rider gets a 30-second offer with a sound. The browser plays the sound only after you have tapped somewhere on the page.
- Try a delivery: after accepting, tap **Open order** and follow the big buttons: Arrived at shop, then (after the shop taps Ready) Picked up, Arrived at the pin, and Delivered with the 4-digit code that the test-order command printed. Cash orders need “I got the cash” first. Calls never dial in the test app.
- No student app yet? Place a test order from your PC, then accept it in the shop app within 3 minutes:
  `pnpm --filter @momu/api test-order -- --api https://momu-api-ymfk.onrender.com` (options: `--shop annapurna|chai|momo`, `--to amity|achrol|nims`). It prints the order number and the 4-digit delivery code.
- The API sleeps after 15 minutes with no use, so the first call after that takes about a minute.
- Render deletes the free database after 30 days. To start again, create the database from the Blueprint again; the test data fills itself in.
- **Test only.** Never use a real phone number, real names or real money here: anyone with the link can log in as any number.
- Settings live in `render.yaml`. Change them there, not in the Render dashboard, so they stay in Git.

### How to deploy

All code is merged into `main` only. Each app deploys from its own branch, and a merge into `main` deploys nothing by itself:

| App | Deploy branch | Render service |
|---|---|---|
| API | `deploy/api` | momu-api |
| Shop app | `deploy/partner` | momu-partner |
| Student app | `deploy/student` | momu-student |
| Rider app | `deploy/rider` | momu-rider |

1. Merge the pull request into `main` and wait for the CI tick on `main`.
2. On GitHub, go to **Actions › Deploy › Run workflow**. Pick the app (`rider`, `partner`, `student`, `api` or `all`) and leave **commit** empty for the latest `main`.
3. The action checks that the commit is on `main` and that CI passed on it, then moves that app's deploy branch. Render deploys the app a few minutes later.

- If a change needs new API code, deploy `api` first and wait until it is live, then deploy the app. Choosing `all` moves the API first.
- **Roll back:** run Deploy again and put an older commit of `main` in **commit**.
- Never commit or open a pull request into a `deploy/*` branch. Only the Deploy action moves them.
- Settings in `render.yaml` are read from `main`, so they apply as soon as they are merged, even before the next deploy.

## Change log

`CHANGELOG.md` lists every merged pull request and every deploy. Add a line when you merge or deploy.

## Rules

- Branch from `main`, open a pull request, get a review from the folder's owner (`.github/CODEOWNERS`).
- Apps may import `@momu/shared` and `@momu/tokens`; apps never import from each other.
- Money is always whole paise (`@momu/shared` → `rupees()`, `formatINR()`).
