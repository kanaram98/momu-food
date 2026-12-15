# Momu Foods

A low-commission food ordering and delivery service for Achrol village and the Amity and NIMS university area (about 10 km), planned to run alongside Zomato.

**Stage:** building the apps, phase by phase, on a free test site (test data only). Every number marked [Proposal] or [Open] in the documents is still to be decided. What has been built and deployed so far: `CHANGELOG.md`. How to run and deploy the code: `CONTRIBUTING.md`.

| Test site | Address |
|---|---|
| Student app | https://momu-student.onrender.com |
| Shop app | https://momu-partner.onrender.com |
| Rider app (web preview) | https://momu-rider.onrender.com |
| API | https://momu-api-ymfk.onrender.com/v1/health |

## What is here

| Folder or file | What it holds |
|---|---|
| `00 … 09 Momu Foods - *.docx` | The design documents (Word). These are the source of truth for the project. |
| `doc-source/` | The scripts that build the Word documents. Change these, not the Word files. See its README. |
| `prototype/` | Screen prototypes for the apps (see below). |
| `apps/`, `packages/` | The code: API, student, shop, rider and admin apps, and shared code. See `CONTRIBUTING.md`. |
| `CHANGELOG.md` | Every merged pull request and every deploy. |

## The documents

| # | Document |
|---|---|
| 00 | System Overview |
| 01 | Student App (web app) |
| 02 | Shop App (Momu Partner) |
| 03 | Rider App (Momu Rider) |
| 04 | Admin Panel |
| 05 | Database Design |
| 06 | Backend and API |
| 07 | Infrastructure and Deployment |
| 08 | Tools and Services |
| 09 | Testing and Quality |

## Prototype

The screens are built on a Claude design canvas, where they can be opened and tapped through:
https://claude.ai/artifact/25sDY3VUcqGowRVmYQnoHf

`prototype/` keeps a copy of their source files. They need the canvas to run, so open the link above to see them.

| Page on the canvas | Files | Screens |
|---|---|---|
| All apps · first look | `Main`, `Shop`, `Rider`, `Admin` | One screen from each app |
| Shop app (Momu Partner) | `Shop-*.dc.html` | 17 |
| Rider app (Momu Rider) | `Rider-*.dc.html` | 16 |
| Student app | to come | |
| Admin panel | to come | |

The colours (green and yellow) and fonts are a starting look only. The brand is not chosen yet. All shop names, orders and amounts in the screens are samples.
