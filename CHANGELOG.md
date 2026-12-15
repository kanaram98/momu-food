# Change log

What was merged into `main` and what was deployed to the free Render test site. Newest first. Add a line when you merge a pull request or run the Deploy action.

## Deploys

| Date | Commit of main | Apps | Notes |
|---|---|---|---|
| 14 Dec 2026 | 070ef10 | api, then rider | Rider R2 + R3 + redesign. The API brought two database changes (order offers, delivery steps); checked live with a full fake order: student → shop → rider → delivered. |
| 14 Dec 2026 | 95feb80 | api, partner, rider | First run of the Deploy action. Brings the API up to the student work (S0 to S2) and the rider app up to R1. |
| 13–14 Dec 2026 | each merge | all | Before #10, every merge into `main` deployed by itself. The student app (#17, 80480a7) still does, until its own `deploy/student` branch is merged. |

## Merged into main

### 14 Dec 2026 (pushed straight to main by the owner, no pull request)

| Commit | By | What |
|---|---|---|
| 070ef10 | kanaram98 | Rider app redesign: OpenStreetMap map, icons, slide-to-confirm, step bar. |
| 5a84dec | kanaram98 | Rider R3: delivery steps from shop to student (GPS checks, delivery code, not reachable, give back). |
| 9e7f793 | kanaram98 | Rider R2: order offers to the best free rider, "Heading to", offer sound. |

## Merged pull requests

### 14 Dec 2026

| PR | By | What |
|---|---|---|
| #10 | kanaram98 | Each app deploys from its own branch (`deploy/api`, `deploy/partner`, `deploy/rider`) through the GitHub Deploy action; all code stays in `main`. |
| #11 | kanaram98 | CODEOWNERS: rider, admin and deploy settings → kanaram98; shop, student and API → Vimleshkumari. |
| #17 | Vimleshkumari | Student app on the free Render test site (momu-student). |
| #16 | Vimleshkumari | Student S2: cart and cash-on-delivery checkout. |
| #15 | Vimleshkumari | Student S1d: add and edit addresses on a map, place search, Google Maps option. |
| #14 | Vimleshkumari | Student S1b + S1c: search and filters, first-time profile with consents. |
| #13 | Vimleshkumari | Student S1a: shop list and menu page with delivery time. |
| #12 | Vimleshkumari | Student S0: saved addresses, service zone, student app login and layout. |
| #9 | kanaram98 | Rider R1 onto `main` (#8 had been merged into the R0 branch by mistake). |
| #8 | kanaram98 | Rider R1: login, setup, Home (Available/Busy/Offline), Profile, Help/SOS. |
| #7 | kanaram98 | Rider R0: riders table, map points, rider pay rule, rider login, test orders. |

### 13 Dec 2026

| PR | By | What |
|---|---|---|
| #6 | kanaram98 | Test site: point the shop website at the real API address. |
| #5 | kanaram98 | Test site on Render: shop website and API in one place. |
| #4 | Vimleshkumari | Render test deploy: free database and Redis, set up automatically. |
| #3 | Vimleshkumari | Shop app (React), shop backend, free test deployment. |

### 12 Dec 2026

| PR | By | What |
|---|---|---|
| #2 | Vimleshkumari | Database, and the API that gives shop data. |
| #1 | Vimleshkumari | Monorepo skeleton. |

### 11 Dec 2026

- Design documents 00 to 09, their build scripts, the app screen prototypes and CLAUDE.md (before pull requests were used).
