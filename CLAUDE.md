# Momu Foods: project rules for Claude Code

Momu Foods is a low-commission food ordering and delivery service for Achrol village (pin 303002, near Jaipur) and the Amity and NIMS universities (pin 303121), inside about 10 km. It runs **alongside Zomato, not against it**: riders take Momu orders on the same trips as their Zomato orders, and shops move over when they see the lower fees. Zomato is only the model for how it works. Never use Zomato's name, logo or look in the product.

Scale: pilot about 500 students, 50 shops, 20 riders; full size up to 10,000 students, 500 shops, 100 riders. Two people work on this repo, each with their own Claude Code. The repo owner (kanaram98) makes the business decisions.

## Stage and hard rules

- **Build phase** (started 12 Dec 2026). Code follows the documents; how to run, test and deploy it is in `CONTRIBUTING.md`. Who reviews which folder is in `.github/CODEOWNERS` (owner: rider, admin, deploy settings; the other person: shop, student, API).
- **Change log.** After a pull request is merged or an app is deployed, add a line to `CHANGELOG.md`.
- **Deploys.** All code merges into `main`; each app deploys from its own `deploy/*` branch, moved only by the GitHub "Deploy" action. Never commit to a `deploy/*` branch.
- **No spending.** Do not buy, subscribe to or sign up for anything (servers, domains, SMS, maps, payment accounts, paid APIs) without the owner's clear OK, each time.
- **Phase by phase.** Each phase ends with the owner's review and approval before the next one starts.
- **Decisions are the owner's.** Don't present a proposal as decided. When a decision is made, write it into the docs.

## The documents are the source of truth

- The Word files `00` to `09` in the top folder are the source of truth. Read the matching document before answering a question or proposing a change.
- Labels inside them: **[Approved]** = decided by the owner; **[Proposal]** = suggested, not decided; **[Open]** = question still to answer. Keep these labels accurate.
- **Never edit the .docx files by hand.** They are built from the scripts in `doc-source/`. Change the scripts, then rebuild (see `doc-source/README.md`: `npm install` once, then `npm run build`; then update each file's contents list in Word).
- Each document has its own version (Draft 0.x) and a change note; raise the version when you change a document.
- To read a document quickly: read its script in `doc-source/` (`docs.js` for 00–04, `features.js` for the feature lists in 01–04, `db05.js` for 05, `techdocs.js` for 06–09).

## Key decisions so far [Approved]

- Four apps: Student app (web app/PWA), Shop app "Momu Partner" (Android APK, installed by hand), Rider app "Momu Rider" (Android APK, installed by hand), Admin panel (web). No Play Store.
- Backend: PostgreSQL + NestJS (modular monolith, not microservices). Firebase only for push alerts.
- Delivery address: the student's own typed address + map pin. **No hostel list.** Riders are not allowed inside the universities or the hospital.
- Order and fairness rules (cancel window, cash-on-delivery limits, 4-digit delivery code + GPS check, packing photo at Ready, complaint photo within 30 minutes, rider cash netting, who-pays table): see 00 System Overview and the app documents.
- Money numbers (commission, fees, rider pay) are still **[Proposal]** until the owner fixes them.

## Still to write on paper

10 Business Rules and Permissions, 11 Messages (alert and error texts, Hindi and English), 12 Screen design, 13 Decisions Register (all open questions and decisions in one place).

## Prototype screens (`prototype/`)

- The screens were made on a Claude design canvas owned by the repo owner's claude.ai account. The `.dc.html` files need that canvas to run, so they do not open as normal web pages yet.
- Done: shop app (17 screens), rider app (16), and one first-look screen per app. Still to do: student app, admin panel.
- The green and yellow colours and the fonts are a starting look only; the brand is not chosen. All names, orders and amounts are samples.
- Screen content must follow the documents (feature IDs S-, P-, R-, A- in 01–04). Keep money examples consistent with the bill formula in the docs.

## Working together

- Work on your own branch and merge through a pull request; don't push straight to `main`.
- Pull before you start. Two people changing the same script at once will conflict; say who is working on which document.
- Never commit passwords, API keys, `.env` files or personal data (phone numbers, Aadhaar, bank details). Use clearly fake samples.
