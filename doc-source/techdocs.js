const path = require('path');
const { P, H1, H2, H3, B, T, CODE, NOTE, build } = require('./lib');
const OUT = process.env.OUT || 'C:/Users/kanaram/OneDrive/Desktop/Momu-food';

const STACK_NOTE = NOTE('**Stack [Approved] on 11 December 2026:** PostgreSQL + Node.js/NestJS for the backend, with Firebase Cloud Messaging only for push alerts.');

// ───────────────────────── 05 DATABASE ─────────────────────────
const db = [
  H1('1. About this document'),
  P('This document designs the Momu Foods database: every table, its main columns, how tables connect, the money ledger, indexes, data that lives in Redis, and how long data is kept. Developers build from it in Phase 1; the owner can read sections 2, 6 and 9 to understand where the data and money records live.'),
  STACK_NOTE,

  H1('2. Main choices'),
  ...T(['Topic', 'Choice', 'Why'], [
    ['Database', 'PostgreSQL 16 with the PostGIS extension', 'Exact money records, strong transactions, reports, and distance search ("riders within 3 km")'],
    ['Fast/live data', 'Redis 7', 'OTP codes, rider live positions, menu cache, job queue, rate limits'],
    ['IDs', 'UUID v7 (sortable by time) for all tables; plus a short order number for people, e.g. MF-2612-0042', 'Safe to expose; no guessing of other records'],
    ['Money', 'Stored as whole **paise** in BIGINT (₹250.50 = 25050)', 'No rounding errors, ever'],
    ['Time', 'TIMESTAMPTZ stored in UTC, shown in IST', 'One clock for everything'],
    ['Locations', 'PostGIS geography(Point) in latitude/longitude', 'Accurate distances in metres'],
    ['Changes to tables', 'Versioned migrations (Prisma Migrate) checked into Git', 'Same database shape on every PC and server'],
    ['Deletes', 'Soft delete (status = removed) for people, shops, items; money rows are never deleted', 'History and audits stay complete'],
  ], [2, 4, 4]),

  H1('3. Picture of the main tables'),
  ...CODE([
    '  users ──┬── student_profiles ── addresses ── hostels ── zones',
    '          ├── riders ── rider_locations, rider_daily_settlements',
    '          ├── shop_staff ── shops ──┬── shop_hours',
    '          │                         ├── menu_categories ── menu_items ── option groups/options',
    '          │                         └── shop_payout_accounts',
    '          └── devices, sessions',
    '',
    '  orders ──┬── order_items',
    '   (student,├── order_events      (full timeline)',
    '    shop,   ├── order_photos      (packing, gate, complaint)',
    '    rider)  ├── dispatch_offers   (which rider was asked, answer)',
    '            ├── delivery_checks   (OTP + GPS result)',
    '            ├── call_logs',
    '            ├── payments ── refunds',
    '            └── complaints',
    '',
    '  ledger_accounts ── ledger_entries ── ledger_transactions ── payouts',
    '  settings, trust_events, notifications, audit_log, payment_webhooks',
  ]),

  H1('4. Tables'),
  P('Every table also has **id** (UUID v7), **created_at** and, where rows change, **updated_at**. Only the important columns are listed; small details are settled during Phase 1.'),

  H2('4.1 People and login'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['users', 'phone (unique), name, role (student / shop_owner / shop_staff / rider / admin / support), status (active / paused / blocked / removed), language', 'One row per person. One phone = one account.'],
    ['sessions', 'user_id, device_id, refresh_token_hash, expires_at, revoked_at', 'Login sessions; refresh tokens stored only as a hash'],
    ['devices', 'user_id, device_key, platform (pwa / android), fcm_token, app_version, last_seen_at', 'Push alerts; one-account-per-device rule; forced updates'],
    ['student_profiles', 'user_id (PK), trust_score, cod_allowed, delivered_orders, refusals, complaints_30d, refund_paise_this_month', 'Numbers used by the COD and refund rules'],
    ['admin_mfa', 'user_id, totp_secret (encrypted), enabled_at', 'Second login check for the admin'],
  ], [2, 5, 3]),

  H2('4.2 Places'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['zones', 'name, center (Point), radius_m, active', 'The 10 km service area; more zones later'],
    ['hostels', 'zone_id, name, area (Amity / NIMS / Achrol / other), location (Point), gate_note, active', 'The hostel pick-list; admin maintains it'],
    ['addresses', 'user_id, kind (hostel / other), hostel_id, room_no, label, location (Point), note, is_default', 'Village users use kind = other with a map pin'],
  ], [2, 5, 3]),

  H2('4.3 Shops and menus'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['shops', 'name, phone, address_text, location (Point), zone_id, fssai_no, gst_no, commission_bp (basis points, 1000 = 10%), avg_prep_min, status (pending / active / paused / removed), is_open, busy_until, max_open_orders, trust_score, photo_key', 'Commission is per shop'],
    ['shop_staff', 'shop_id, user_id, role (owner / staff)', 'Who gets the order alert'],
    ['shop_hours', 'shop_id, weekday, opens_at, closes_at', 'More than one slot per day allowed'],
    ['shop_payout_accounts', 'shop_id, upi_id, account_name, bank_ifsc, account_no (encrypted), verified_at', 'Shown in full only to the admin'],
    ['menu_categories', 'shop_id, name, sort', ''],
    ['menu_items', 'shop_id, category_id, name, description, price_paise, is_veg, photo_key, in_stock, active, sort', 'in_stock is the shop\'s quick on/off switch'],
    ['item_option_groups', 'item_id, name (e.g. Size), min_select, max_select', 'Half/full, add-ons'],
    ['item_options', 'group_id, name, extra_paise, active', ''],
  ], [2, 5, 3]),

  H2('4.4 Riders'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['riders', 'user_id (PK), state (offline / available / busy), paused, bike_no, dl_no, aadhaar_last4, kyc_status, upi_id, emergency_phone, heading_area, cash_limit_paise, trust_score', 'Live state is mirrored in Redis'],
    ['rider_locations', 'rider_id, order_id, location (Point), accuracy_m, recorded_at', 'Split by day (partitions); kept 30 days'],
    ['documents', 'owner_type (shop / rider), owner_id, kind (dl / aadhaar / fssai / photo / agreement), file_key, verified_by, verified_at', 'Files in private storage; only admin can open'],
  ], [2, 5, 3]),

  H2('4.5 Orders'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['orders', 'order_no, student_id, shop_id, rider_id, status, payment_method (cod / online), payment_status, drop snapshot (hostel_id, room_no, location, note), distance_m, prep_min, promised_at, idempotency_key (unique), delivery_otp_hash, cancel_reason, cancelled_by, and a timestamp per step (placed_at, accepted_at, ready_at, picked_at, delivered_at, cancelled_at)', 'Prices and fees are copied onto the order (see 4.6) so later setting changes never alter old orders'],
    ['order_items', 'order_id, menu_item_id, name (copy), unit_paise (copy), qty, options (JSON copy), line_paise, removed (out of stock)', ''],
    ['order_events', 'order_id, from_status, to_status, actor_type, actor_id, data (JSON)', 'Full timeline for tracking and disputes'],
    ['order_photos', 'order_id, kind (packing / gate / complaint), file_key, uploaded_by, delete_after', 'Deleted automatically after about 60 days'],
    ['dispatch_offers', 'order_id, rider_id, offered_at, expires_at, response (accepted / skipped / timeout), route_match, batched', 'Fairness and dispatch reports'],
    ['delivery_checks', 'order_id, otp_ok, gps_distance_m, location (Point), checked_at', 'Delivery proof'],
    ['call_logs', 'order_id, from_user, to_user, called_at', 'Pilot: "call pressed" only'],
  ], [2, 6, 3]),

  H2('4.6 Bill amounts saved on each order'),
  ...T(['Column', 'Meaning'], [
    ['items_paise, packaging_paise', 'Food and packaging'],
    ['gst_food_paise', '5% GST on food and packaging (paid by Momu as the e-commerce operator)'],
    ['delivery_fee_paise, delivery_gst_paise', 'Delivery fee and 18% GST on it'],
    ['platform_fee_paise, platform_gst_paise', 'Platform fee and 18% GST on it'],
    ['dues_paise, credit_used_paise, discount_paise', 'Old fees added, Momu credit used, offers'],
    ['grand_total_paise', 'What the student pays'],
    ['commission_bp, commission_paise, gst_on_commission_paise', 'Shop\'s commission rate (copied), amount, GST on it'],
    ['rider_pay_paise', 'Rider pay for this order (copied from the rate card)'],
  ], [2, 4]),

  H2('4.7 Payments'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['payments', 'order_id, gateway, gateway_order_id (unique), gateway_payment_id (unique), amount_paise, method (upi / card / netbanking), status (created / paid / failed), raw (JSON)', 'One order can have a failed then a successful attempt'],
    ['refunds', 'order_id, payment_id, amount_paise, destination (credit / bank), reason, gateway_refund_id, status, created_by', ''],
    ['payment_webhooks', 'gateway_event_id (unique), type, payload (JSON), processed_at', 'The same gateway message is never processed twice'],
  ], [2, 5, 3]),

  H2('4.8 Trust, complaints, settings and records'),
  ...T(['Table', 'Main columns', 'Notes'], [
    ['complaints', 'order_id, raised_by, type (missing / wrong / spilled / late / not_received / other), text, status (open / auto_approved / auto_rejected / approved / rejected), fault (shop / rider / student / momu / unclear), refund_id, decided_by, decided_at', ''],
    ['trust_events', 'subject_type, subject_id, kind (delivered / refusal / fake_claim / reject / late …), points, order_id', 'Trust score = sum of recent points'],
    ['settings', 'key, value (JSON), updated_by, updated_at', 'Fees, rates, limits, hours; history kept in audit_log'],
    ['notifications', 'user_id, type, title, body, data (JSON), sent_at, read_at', ''],
    ['audit_log', 'actor_id, action, entity, entity_id, before (JSON), after (JSON), ip', 'Every admin action; never deleted'],
  ], [2, 5, 3]),

  H1('5. Order status values'),
  ...T(['Status', 'Set by', 'Can move to'], [
    ['placed', 'Student', 'accepted, rejected, cancelled (student, before acceptance), expired (3 min, no answer)'],
    ['accepted', 'Shop', 'ready, cancelled (student: COD fee or no refund for online; or admin)'],
    ['ready', 'Shop (packing photo required)', 'picked_up, cancelled (student, same penalty; or admin)'],
    ['picked_up', 'Rider', 'delivered, undelivered'],
    ['delivered', 'Rider (OTP + GPS)', 'final (complaints are separate)'],
    ['undelivered', 'Rider (after 10 min, gate photo)', 'final'],
    ['rejected / cancelled / expired', 'Shop / student / admin / system', 'final'],
  ], [2, 3, 5]),
  P('Rider assignment runs alongside "accepted" (it is not a separate order status); it is stored in rider_id and dispatch_offers. The database refuses any jump not in this table.'),

  H1('6. The money ledger'),
  P('Every rupee is recorded twice: once as money leaving one account and once as money arriving in another. A transaction is saved only if its entries add up to exactly zero; a database check enforces this.'),
  ...T(['Table', 'Main columns'], [
    ['ledger_accounts', 'owner_type (student / shop / rider / momu / gst / gateway / cash), owner_id, kind (credit_wallet / dues / payable / earnings / cash_held / revenue / expense / gst_payable / clearing); one row per owner and kind'],
    ['ledger_transactions', 'type (order_settlement / refund / cancel_fee / fine / payout / rider_dues_paid / gateway_fee / adjustment / reversal), order_id, reference, note, created_by'],
    ['ledger_entries', 'transaction_id, account_id, amount_paise (+ or –). Never updated or deleted.'],
    ['account_balances', 'account_id, balance_paise, updated_at. Updated in the same database transaction as the entries, for fast reads'],
    ['payouts', 'payee_type (shop / rider), payee_id, amount_paise, period_from, period_to, status (pending / paid / failed), method (manual_upi / api), utr_ref, paid_at, paid_by'],
    ['rider_daily_settlements', 'rider_id, date, earnings_paise, cash_collected_paise, fines_paise, net_paise, direction (momu_pays / rider_pays), status'],
  ], [2, 6]),
  H2('6.1 Example: entries for one delivered ₹250 order, paid online [Proposal amounts]'),
  ...T(['Account', 'Amount', 'Why'], [
    ['Gateway clearing (Momu)', '– ₹307.75', 'Money received from the student through the gateway'],
    ['Shop payable', '+ ₹235.50', 'Food ₹250 + packaging ₹15 – commission ₹25 – GST on commission ₹4.50'],
    ['GST payable', '+ ₹22.25', '5% on food and packaging ₹13.25 + 18% on delivery ₹3.60 + 18% on platform fee ₹0.90 + 18% on commission ₹4.50'],
    ['Rider earnings', '+ ₹30.00', 'Rider pay'],
    ['Momu revenue', '+ ₹20.00', 'Commission ₹25 + delivery fee ₹20 + platform fee ₹5 – rider pay ₹30'],
    ['**Total**', '**₹0.00**', 'Always zero'],
  ], [2, 1, 5]),
  P('The gateway\'s fee (about 2%, around ₹6) is a separate "gateway_fee" transaction (Momu expense). For a COD order, the first line is **Rider cash held** instead of gateway clearing; the nightly rider settlement then nets cash against earnings.'),

  H1('7. Indexes (for speed)'),
  ...B([
    'orders (shop_id, status), (student_id, placed_at desc), (rider_id, status), (status, placed_at)',
    'shops: map index (GIST) on location; menu_items (shop_id, active, sort)',
    'riders: map index on last known location (live search uses Redis)',
    'ledger_entries (account_id, created_at); ledger_transactions (order_id)',
    'payments: unique gateway_order_id and gateway_payment_id; payment_webhooks unique gateway_event_id',
    'users unique phone; devices (user_id); order_events (order_id, created_at)',
  ]),

  H1('8. Data kept in Redis'),
  ...T(['Key', 'Holds', 'Lifetime'], [
    ['otp:{phone}', 'Hashed OTP, tries left', '5 minutes'],
    ['riders:geo', 'Live position of every available rider (for "nearest rider" search)', 'Live'],
    ['rider:{id}:state', 'Available / busy, heading area, current orders, cash held', 'Live'],
    ['menu:{shopId}', 'Cached menu for fast browsing', 'Until the shop edits the menu'],
    ['offer:{orderId}', 'Current rider offer and its deadline', '30 seconds'],
    ['rate:{user or ip}', 'Request counters for rate limits', '1 minute'],
    ['bull:*', 'Background job queue', 'Until the job finishes'],
  ], [2, 5, 2]),
  P('Redis holds nothing that cannot be rebuilt: if it is lost, positions refresh within seconds and menus reload from PostgreSQL.'),

  H1('9. How long data is kept'),
  ...T(['Data', 'Kept for'], [
    ['Orders, payments, ledger, payouts, GST data', 'At least 6 years (GST law: 72 months after the annual return due date). Confirm with the CA.'],
    ['Rider GPS points', '30 days'],
    ['Proof photos (packing, gate, complaint)', 'About 60 days'],
    ['OTP codes', '5 minutes'],
    ['Audit log', 'Permanently'],
    ['Deleted student accounts', 'Personal details removed; order and money records kept (anonymised) for the legal period'],
  ], [2, 3]),

  H1('10. Expected size'),
  ...T(['Item', 'Pilot (about 80 orders/day)', 'Full scale (about 1,000 orders/day)'], [
    ['Orders per year', 'about 30,000', 'about 365,000'],
    ['Ledger entries per year', 'about 300,000', 'about 3.6 million'],
    ['GPS points kept (30 days)', 'about 1 million', 'about 8 million'],
    ['Database size after a year', 'under 1 GB', 'about 3–5 GB'],
  ], [2, 3, 3]),
  P('These sizes are small for PostgreSQL; a 4 GB server handles them comfortably.'),
];

// ───────────────────────── 06 BACKEND & API ─────────────────────────
const api = [
  H1('1. About this document'),
  P('This document designs the Momu backend: how the code is organised, how login works, the list of API calls each app makes, live events, background jobs, the rider dispatch logic, bill and ledger calculations, and the security rules.'),
  STACK_NOTE,

  H1('2. Code organisation'),
  P('All code lives in **one Git repository** (a "monorepo") so the apps and the server share types and the bill calculation.'),
  ...CODE([
    'momu-foods/',
    '  apps/',
    '    api/          NestJS backend (REST + WebSocket + background workers)',
    '    student/      Student PWA (React + Vite)',
    '    admin/        Admin panel (React + Vite)',
    '    partner/      Shop app (React Native, Expo)',
    '    rider/        Rider app (React Native, Expo)',
    '  packages/',
    '    shared/       Types, validation rules (Zod), bill calculator, status rules',
    '    ui/           Shared colours, icons, small components',
    '  infra/          Docker Compose, server setup, backup scripts',
    '  docs/           These design documents',
  ]),
  ...T(['Tool', 'Use'], [
    ['pnpm workspaces + Turborepo', 'Install once, build and test all apps together'],
    ['NestJS', 'Backend framework: one folder per module (orders, dispatch, ledger …)'],
    ['Prisma', 'Database access and migrations (raw SQL for PostGIS distance queries)'],
    ['Zod', 'Checks every request body; the same rules are used in the apps'],
    ['Socket.IO', 'Live updates (order status, offers, rider position)'],
    ['BullMQ', 'Background jobs and timers on Redis'],
    ['Pino', 'Fast structured logs'],
  ], [2, 5]),

  H1('3. Backend modules'),
  ...T(['Module', 'Owns', 'Talks to'], [
    ['auth', 'OTP, tokens, sessions, devices, admin second check', 'users, Redis, SMS provider'],
    ['users', 'Profiles, addresses, no-entry places, trust score', 'auth, orders'],
    ['shops', 'Shops, hours, Busy mode, menus, menu cache', 'files, Redis'],
    ['orders', 'Quote (bill), place, cancel, status changes, item removal', 'shops, payments, dispatch, ledger, notify'],
    ['dispatch', 'Choosing riders, offers, batching, fallback to shop delivery', 'riders, Redis, notify'],
    ['riders', 'State, heading area, locations, cash limit', 'Redis, ledger'],
    ['delivery', 'OTP check, GPS check, unreachable flow, call log', 'orders, riders'],
    ['payments', 'Gateway orders, webhooks, refunds, nightly match-up', 'gateway, ledger'],
    ['ledger', 'Accounts, double entries, balances, settlements, payouts', 'database only'],
    ['complaints', 'Complaints, evidence, auto rules, decisions', 'orders, ledger, users'],
    ['notify', 'Push (FCM), WebSocket events, SMS', 'outside services'],
    ['files', 'Signed upload/view links, photo clean-up', 'storage (R2 / disk)'],
    ['reports', 'Dashboards, GST and payout reports, Excel export', 'database (read-only)'],
    ['settings', 'Fees, rates, limits, hours, zone', 'cache; audit log'],
  ], [2, 5, 3]),

  H1('4. Login and access'),
  ...T(['Step', 'What happens'], [
    ['1', 'App sends the phone number. Server makes a 6-digit OTP (during building it is shown on screen; later sent by SMS). Limit: 3 requests per 10 minutes per phone.'],
    ['2', 'App sends the OTP. 5 wrong tries lock that phone for 15 minutes.'],
    ['3', 'Server returns an access token (valid 15 minutes) and a refresh token (valid 30 days, replaced on every use, stored only as a hash).'],
    ['4', 'Every request carries the access token. A role check allows only that role\'s API calls (student, shop, rider, admin).'],
    ['5', 'Admin also enters a code from an authenticator app (free, e.g. Google Authenticator).'],
  ], [1, 9]),

  H1('5. API rules'),
  ...B([
    'REST with JSON over HTTPS, all under **/v1**.',
    'Money always in paise (whole numbers); times in ISO format, UTC.',
    'Placing an order or a payment needs an **Idempotency-Key** header, so a double tap or a weak-network retry never creates two orders.',
    'Lists use cursor pages (e.g. 20 orders at a time).',
    'Errors look the same everywhere: { code: "SHOP_CLOSED", message: "…" }.',
    'Rate limits per user and per IP (e.g. 60 requests a minute normally; tighter for OTP).',
  ]),

  H1('6. API list'),
  H2('6.1 Shared'),
  ...T(['Call', 'Purpose'], [
    ['POST /v1/auth/otp', 'Send OTP to a phone'],
    ['POST /v1/auth/verify', 'Check OTP, get tokens'],
    ['POST /v1/auth/refresh · POST /v1/auth/logout', 'New tokens · end session'],
    ['PUT /v1/devices', 'Save push token and app version'],
    ['GET /v1/app/config', 'Minimum app version, feature switches, support phone'],
    ['POST /v1/uploads/sign', 'Get a one-time photo upload link'],
  ], [3, 4]),
  H2('6.2 Student app'),
  ...T(['Call', 'Purpose'], [
    ['GET /v1/places/check?lat=&lng=', 'Is this pin inside the service zone? Inside a no-entry campus or hospital? Nearest gate to suggest'],
    ['GET · PUT /v1/me · /v1/me/addresses', 'Profile and saved places'],
    ['GET /v1/shops?addressId=', 'Open shops near the address, with delivery time and Busy tags'],
    ['GET /v1/shops/{id}/menu', 'Menu (served from cache)'],
    ['GET /v1/search?q=', 'Shops and dishes'],
    ['POST /v1/cart/quote', 'Full bill for a cart; also says if COD is allowed and if a rider is likely free'],
    ['POST /v1/orders', 'Place the order (COD or start online payment)'],
    ['POST /v1/orders/{id}/pay', 'Create the gateway payment for an online order'],
    ['GET /v1/orders · GET /v1/orders/{id}', 'Order list · one order with live status and delivery OTP'],
    ['POST /v1/orders/{id}/cancel', 'Cancel: free before the shop accepts; after that the cancel rules apply (COD fee or no refund); not allowed once picked up'],
    ['POST /v1/orders/{id}/item-change', 'Approve or refuse a removed item'],
    ['POST /v1/orders/{id}/complaints', 'Complaint with photo'],
    ['GET /v1/me/wallet', 'Momu credit, dues and history'],
    ['POST /v1/webhooks/payment', 'Called by the payment gateway (signature checked)'],
  ], [3, 4]),
  H2('6.3 Shop app'),
  ...T(['Call', 'Purpose'], [
    ['GET /v1/partner/orders?status=', 'Orders board'],
    ['POST /v1/partner/orders/{id}/accept', 'Accept with prep time'],
    ['POST /v1/partner/orders/{id}/reject', 'Reject with reason'],
    ['POST /v1/partner/orders/{id}/remove-item', 'Out-of-stock item; asks the student'],
    ['POST /v1/partner/orders/{id}/ready', 'Ready, with packing photo key'],
    ['POST /v1/partner/orders/{id}/self-deliver', 'Shop delivers itself (no rider found)'],
    ['PUT /v1/partner/shop/status', 'Open / closed / Busy minutes / maximum open orders'],
    ['GET · POST · PUT · DELETE /v1/partner/menu/…', 'Categories, items, options, stock on/off'],
    ['GET /v1/partner/earnings · /payouts · /savings', 'Money screens and the Momu-vs-Zomato card'],
    ['GET · POST /v1/partner/complaints', 'See complaints and reply'],
  ], [3, 4]),
  H2('6.4 Rider app'),
  ...T(['Call', 'Purpose'], [
    ['PUT /v1/rider/state', 'Available / busy / offline'],
    ['PUT /v1/rider/heading', 'Set "Heading to" area (or clear it)'],
    ['POST /v1/rider/locations', 'Send a batch of GPS points'],
    ['POST /v1/rider/offers/{id}/accept · /skip', 'Answer an order offer'],
    ['POST /v1/rider/orders/{id}/arrived-shop · /picked-up · /arrived-drop', 'Delivery steps'],
    ['POST /v1/rider/orders/{id}/deliver', 'Delivery OTP + GPS position'],
    ['POST /v1/rider/orders/{id}/unreachable', 'After the 10-minute wait, with gate photo key'],
    ['POST /v1/rider/orders/{id}/call', 'Log a call to the student'],
    ['GET /v1/rider/earnings?date= · /settlements', 'Earnings and daily netting'],
    ['POST /v1/rider/dues/paid', 'Rider says dues were paid (UPI reference); admin confirms'],
  ], [3, 4]),
  H2('6.5 Admin panel'),
  ...T(['Call', 'Purpose'], [
    ['GET /v1/admin/dashboard', 'Today\'s numbers and alerts'],
    ['GET /v1/admin/orders/live', 'All active orders'],
    ['POST /v1/admin/orders/{id}/assign · /cancel · /refund', 'Manual actions'],
    ['… /v1/admin/shops · /riders · /students', 'Add, edit, pause, documents, trust score, COD switch'],
    ['GET · POST /v1/admin/complaints/{id}/decide', 'Evidence and decision (who pays)'],
    ['GET /v1/admin/payouts?date= · POST /v1/admin/payouts/{id}/mark-paid', 'Daily payout list'],
    ['POST /v1/admin/rider-dues/{id}/confirm', 'Confirm a rider\'s UPI payment'],
    ['GET /v1/admin/ledger/… · /reports/… (Excel export)', 'Accounts, GST and sales reports'],
    ['GET · PUT /v1/admin/settings', 'Fees, rates, limits, hours, zone, no-entry places'],
    ['GET /v1/admin/audit', 'Audit log'],
  ], [3, 4]),

  H1('7. Live events (WebSocket)'),
  ...T(['Event', 'Goes to', 'When'], [
    ['order.new', 'Shop (and push alert)', 'Student places an order'],
    ['order.status', 'Student, shop, rider, admin', 'Any status change'],
    ['order.item_change', 'Student', 'Shop removed an item'],
    ['offer.new · offer.withdrawn', 'Rider (and push alert)', 'Dispatch offers or takes back an order'],
    ['rider.location', 'Student and admin watching that order', 'Every 5–10 seconds during delivery'],
    ['admin.alert', 'Admin', 'Shop not answering, no rider, late order, ledger mismatch'],
  ], [2, 3, 3]),
  P('Phones that are asleep or have the app closed get the same news as a **push notification** (FCM). The shop alert uses a high-priority message, a full-screen alert and an alarm-style sound channel on Android.'),

  H1('8. Background jobs and timers'),
  ...T(['Job', 'When', 'Does'], [
    ['shop-accept-timeout', '3 min after placing', 'Expire the order, full refund, tell student'],
    ['offer-timeout', '30 s after each offer', 'Offer to the next rider'],
    ['no-rider-fallback', '5 min without a rider', 'Ask shop to self-deliver; alert admin'],
    ['unreachable-timer', '10 min after "arrived"', 'Allow the "undelivered" step'],
    ['late-credit', 'When delivered 30+ min late', 'Give Momu credit'],
    ['payment-check', 'Every 5 minutes', 'Ask the gateway about unfinished payments; fix or refund'],
    ['nightly-close', '02:00 IST', 'Rider netting, shop balances, payout list, trust scores'],
    ['nightly-reconcile', '03:00 IST', 'Ledger must balance; match gateway report; alert on any difference'],
    ['cleanup', '04:00 IST', 'Delete old photos and GPS points'],
  ], [2, 2, 5]),

  H1('9. Rider dispatch logic'),
  ...T(['Step', 'Rule'], [
    ['1. Candidates', 'Riders who are available, not paused, within 3 km of the shop (Redis distance search); for COD, cash held below the limit'],
    ['2. Score', 'Distance to the shop, plus a bonus if the rider\'s "Heading to" matches the drop area, plus a bonus if the rider already carries an order with a drop point within about 150 m or on the same route (batching), minus a little for riders who got many offers recently (fairness)'],
    ['3. Offer', 'Best rider first, 30 seconds each; one rider at a time so two riders never get the same order'],
    ['4. Timing', 'Start when the shop accepts, so the rider arrives about when the food is ready'],
    ['5. Fallback', 'No rider in 5 minutes: shop can self-deliver; admin can assign by hand'],
  ], [1, 5]),

  H1('10. Bill calculation'),
  P('One function in packages/shared calculates the bill. The app uses it to show the bill; the server runs the **same** function again and its result is final (the app\'s numbers are never trusted).'),
  ...T(['Line', 'Formula [Proposal values]'], [
    ['Items', 'Sum of (price + option extras) × quantity'],
    ['Packaging', 'Set per shop or per item'],
    ['GST on food', '5% of (items + packaging)'],
    ['Delivery fee', 'By distance slab (e.g. ₹15 up to 2 km, ₹20 up to 5 km, ₹25 beyond), then 18% GST'],
    ['Platform fee', 'e.g. ₹5, then 18% GST'],
    ['Dues and credit', 'Add unpaid fees; subtract Momu credit (never below zero)'],
    ['Rounding', 'Each line to the paisa; total to the rupee (difference recorded)'],
  ], [2, 5]),

  H1('11. Security rules'),
  ...B([
    'HTTPS only; security headers (Helmet); CORS allows only Momu\'s own apps.',
    'Every request body checked by Zod; database access through Prisma (no hand-built SQL from user input).',
    'Role checks on every call; a shop sees only its own orders, a rider only offered or assigned orders.',
    'Phone numbers returned only during an active order.',
    'Photo links are signed and expire within minutes; documents live in a private bucket.',
    'Payment gateway messages are accepted only with a valid signature and processed once.',
    'Secrets (database password, gateway keys) only in server environment files, never in Git or in the apps.',
    'Bank numbers and the admin\'s authenticator secret are encrypted in the database; only Aadhaar\'s last 4 digits are stored as text.',
    'Every admin action goes to the audit log.',
  ]),

  H1('12. Logs and errors'),
  ...B([
    'Each request gets an ID that appears in every log line and in error reports.',
    'Logs in JSON (Pino), kept 14 days on the server.',
    'Crashes and errors go to Sentry (free plan) with the request ID.',
    'GET /health reports database, Redis and queue status for uptime checks.',
  ]),
];

// ───────────────────────── 07 INFRASTRUCTURE ─────────────────────────
const infra = [
  H1('1. About this document'),
  P('This document explains where Momu runs: the owner\'s PC while building, one server for the pilot, and the crash-proof setup for full scale. It also covers deployment, app distribution, backups, monitoring and recovery.'),
  STACK_NOTE,
  NOTE('**[Approved] No-purchase rule:** until Phase 8, everything in section 3 runs on the owner\'s PC and phone for free. Sections 4 and 5 are plans only; nothing is bought until the owner says so.'),

  H1('2. Environments'),
  ...T(['Environment', 'Where', 'Used for', 'From phase'], [
    ['Local', 'Owner\'s Windows PC + phones on home Wi-Fi', 'Building and testing', '1'],
    ['Pilot (production)', 'One cloud server', 'Real orders with about 50 shops and 20 riders', '8'],
    ['Staging', 'Same server, separate database', 'Trying new versions before release', '8'],
    ['Production (full)', 'Several servers + managed database', 'Full scale', 'When growth needs it'],
  ], [2, 3, 4, 1]),

  H1('3. Local setup (free)'),
  ...T(['Item', 'Detail'], [
    ['Node.js 22 LTS + pnpm', 'Runs the backend and builds the apps'],
    ['Docker Desktop', 'Runs PostgreSQL + PostGIS and Redis in containers (free for personal and small-business use). Alternative: install PostgreSQL and Memurai/Redis directly on Windows.'],
    ['VS Code + Git', 'Editing and version history'],
    ['Phones', 'Shop and rider apps through Expo Go or a development build; student PWA in the phone browser'],
    ['Reaching the PC from phones', 'Same Wi-Fi, PC\'s local IP address'],
    ['HTTPS for phone testing', 'PWA install, GPS and push need HTTPS on phones; a free Cloudflare quick tunnel gives a temporary https link without an account'],
    ['OTP', 'Shown on screen (no SMS)'],
    ['Payments', 'Cash on delivery; gateway test mode later (free account, only with the owner\'s OK)'],
    ['Photos', 'Saved to a folder on the PC'],
    ['Maps', 'OpenStreetMap tiles (fine for low-volume testing)'],
  ], [2, 5]),
  ...CODE([
    'Start everything locally (Phase 1 onward):',
    '  docker compose up -d        # PostgreSQL + PostGIS, Redis',
    '  pnpm install',
    '  pnpm db:migrate && pnpm db:seed   # tables + 5 sample Achrol shops',
    '  pnpm dev                    # API, student PWA, admin; Expo for the Android apps',
  ]),

  H1('4. Pilot server [Proposal, buy only in Phase 8]'),
  ...T(['Item', 'Plan'], [
    ['Server', '1 virtual server, 2 cores / 4 GB RAM, Ubuntu 24.04 LTS, in Mumbai or Bangalore'],
    ['Running on it (Docker Compose)', 'Caddy (web server, automatic HTTPS), API (2 processes), worker (background jobs), PostgreSQL 16 + PostGIS, Redis 7'],
    ['In front', 'Cloudflare (free): DNS, SSL, attack protection, caching'],
    ['Student PWA and admin panel', 'Static files on Cloudflare Pages (free); they put no load on the server'],
    ['Photos', 'Cloudflare R2 (10 GB free) with CDN'],
    ['Backups', 'Database dump every night + continuous change log (WAL) to R2, so data can be restored to any minute; weekly server snapshot'],
    ['Cost', 'about ₹2,500–3,500 a month'],
  ], [2, 5]),
  ...CODE([
    '  Phones ──HTTPS──> Cloudflare ──> [ Server: Caddy -> API x2 + Worker ]',
    '                        │                     │         │',
    '                        │               PostgreSQL    Redis',
    '                        │                     │',
    '                   Pages (PWA, admin)    backups -> R2',
    '                   R2 (photos)',
  ]),

  H1('5. Full-scale setup [Proposal]'),
  ...T(['Item', 'Plan'], [
    ['App servers', '2 or more (2 cores / 4 GB each) behind a load balancer; more added automatically at peak'],
    ['Database', 'Managed PostgreSQL with automatic backups, restore to any minute, standby copy'],
    ['Redis', 'Managed Redis'],
    ['Background jobs', 'Separate worker process (can move to its own server)'],
    ['Cost', 'about ₹9,000–13,000 a month'],
    ['When to move', 'More than 2,000–3,000 students, or server above 60% busy at dinner for a week'],
  ], [2, 5]),
  P('Because the app is built in containers from day one, moving from the pilot to this setup is a configuration change, not a rewrite.'),

  H1('6. Releasing new versions'),
  H2('6.1 Backend'),
  ...T(['Step', 'What happens'], [
    ['1', 'Code pushed to GitHub (private repository)'],
    ['2', 'GitHub Actions runs checks: type check, lint, tests'],
    ['3', 'Builds a Docker image and stores it (GitHub Container Registry)'],
    ['4', 'Database migrations run first (only additive changes in a release)'],
    ['5', 'Server pulls the new image and restarts processes one at a time (no downtime)'],
    ['6', 'Health check; if it fails, the previous image is restored automatically'],
  ], [1, 6]),
  H2('6.2 Student PWA and admin'),
  P('Built and published to Cloudflare Pages on every release. Students get the new version the next time they open the app.'),
  H2('6.3 Shop and rider apps (no Play Store)'),
  ...B([
    'APK built with Expo EAS Build (free plan) or on the PC with Android Studio.',
    'Signed with **Momu\'s own signing key**. This key must be kept safe with two backups: if it is lost, every phone must uninstall and reinstall the app.',
    'APK offered from a download page (later momufoods.in/app) with a QR code.',
    'Small changes reach phones over the internet (Expo Updates) without reinstalling.',
    'Big changes: GET /v1/app/config returns a minimum version; older apps show "Please update" with the download link.',
    'Check before launch: Google\'s planned "verified developer" rule for apps installed outside the Play Store.',
  ]),

  H1('7. Domain and addresses [Phase 8]'),
  ...T(['Address', 'Serves'], [
    ['momufoods.in (or similar, to be checked)', 'Simple home page and app downloads'],
    ['app.momufoods.in', 'Student PWA'],
    ['api.momufoods.in', 'Backend API and WebSocket'],
    ['admin.momufoods.in', 'Admin panel'],
    ['files.momufoods.in', 'Photos through the CDN'],
  ], [2, 3]),

  H1('8. Monitoring and alerts'),
  ...T(['What', 'Tool (free plan)', 'Alert'], [
    ['Is the app up?', 'UptimeRobot checks /health', 'Phone alert within about 5 minutes'],
    ['Errors and crashes (server and apps)', 'Sentry', 'Email or phone for new errors'],
    ['Server load, memory, disk', 'Grafana Cloud or Netdata', 'Above 80% for 10 minutes'],
    ['Business alerts', 'Momu itself', 'Shop not answering, no rider, ledger mismatch (admin panel + push)'],
    ['Backups', 'Backup script', 'Alert if a nightly backup fails'],
  ], [2, 2, 3]),

  H1('9. Backup and recovery'),
  ...T(['', 'Pilot', 'Full scale'], [
    ['Most data that can be lost', 'about 5 minutes (continuous change log)', 'about 1 minute'],
    ['Time to be back online', '30–60 minutes (new server from snapshot + restore)', 'Minutes (standby database, second app server)'],
    ['Backup copies', '14 daily + 8 weekly, in R2 (another company from the server provider)', 'Provider backups + R2 copy'],
    ['Restore practice', 'Once a month, restore to a test database to prove backups work', 'Same'],
  ], [2, 3, 3]),

  H1('10. Server security'),
  ...B([
    'Login to the server with SSH keys only; passwords switched off.',
    'Firewall: only web traffic (through Cloudflare) and SSH from known addresses.',
    'Automatic security updates for Ubuntu.',
    'Database and Redis not reachable from the internet.',
    'Secrets in an environment file on the server, readable only by the app; never in Git.',
    'Separate database users: the app user cannot drop tables; reports use a read-only user.',
  ]),

  H1('11. Running costs by phase'),
  ...T(['Phase', 'Monthly', 'Notes'], [
    ['Phases 1–7 (building)', '₹0', 'Owner\'s PC and phones, free tools'],
    ['Pilot', 'about ₹4,000–7,000', 'Server ₹2,500–3,500, SMS, CA; most tools on free plans'],
    ['Full scale', 'about ₹15,000–25,000', 'Crash-proof servers, more SMS, CA'],
  ], [2, 2, 4]),
  P('Plus about 2% gateway fee on online payments, and the one-time costs listed in document 08.'),
];

// ───────────────────────── 08 TOOLS & SERVICES ─────────────────────────
const tools = [
  H1('1. About this document'),
  P('This is the register of every tool, library and outside service Momu uses: what it is for, when it is needed, what it costs, and whether an account is needed. **Status today: no accounts made, nothing bought.** The owner approves each signup and purchase.'),

  H1('2. Development tools (all free)'),
  ...T(['Tool', 'Used for', 'Account?'], [
    ['VS Code', 'Writing code', 'No'],
    ['Claude Code', 'AI help with design and building', 'Owner already has it'],
    ['Node.js 22 LTS, pnpm', 'Running and building JavaScript/TypeScript', 'No'],
    ['Git + GitHub (private repository)', 'Code history, backup, automatic checks', 'Free GitHub account (owner\'s OK)'],
    ['Docker Desktop', 'Local PostgreSQL and Redis', 'No (free for personal and small business)'],
    ['Android Studio', 'Android emulator, building APKs on the PC', 'No'],
    ['Expo Go app', 'Running the shop and rider apps on a phone while building', 'No'],
    ['DBeaver or pgAdmin', 'Looking at the database', 'No'],
    ['Bruno', 'Testing API calls by hand', 'No'],
    ['Figma (free plan)', 'Screen designs', 'Free account'],
  ], [2, 4, 2]),

  H1('3. Main libraries (open source, free)'),
  ...T(['Area', 'Libraries'], [
    ['Backend', 'NestJS, Prisma, Socket.IO, BullMQ, Zod, Pino, Helmet'],
    ['Student PWA and admin', 'React, Vite, React Router, TanStack Query, Workbox (offline and install), MapLibre or Leaflet (maps)'],
    ['Shop and rider apps', 'React Native, Expo, Expo Router, expo-location (background GPS), expo-notifications, expo-camera, expo-updates'],
    ['Shared', 'TypeScript, Zod, date-fns'],
    ['Testing', 'Vitest, Supertest, Playwright, k6 (load tests)'],
    ['Monorepo', 'pnpm workspaces, Turborepo, ESLint, Prettier'],
  ], [2, 6]),

  H1('4. Outside services'),
  ...T(['Service', 'Used for', 'Needed from', 'Cost', 'Status'], [
    ['Payment gateway (Razorpay or Cashfree)', 'UPI/card payments, refunds; later split payments and payouts', 'Phase 5 (test mode) / 8 (live)', 'No monthly fee; about 2% per payment; payouts about ₹2–5 each', 'Not signed up'],
    ['SMS OTP (MSG91 or 2Factor)', 'Login codes', 'Phase 8', 'about ₹0.15–0.30 per SMS', 'Not signed up'],
    ['DLT registration', 'Required by law for business SMS in India', 'Phase 8', 'One-time, free to about ₹6,000 by operator', 'Not done'],
    ['Firebase Cloud Messaging', 'Push alerts', 'Phase 3', 'Free', 'Not set up'],
    ['Cloudflare (DNS, SSL, Pages, R2)', 'Security, hosting PWA/admin, photo storage', 'Phase 8 (quick tunnels free earlier)', 'Free at our size', 'Not signed up'],
    ['Cloud server (DigitalOcean / AWS / similar)', 'Backend and database', 'Phase 8', 'Pilot ₹2,500–3,500/month', 'Not bought'],
    ['Domain name', 'momufoods.in or similar', 'Phase 8', 'about ₹800–1,500/year', 'Not bought'],
    ['Maps (Ola Maps / MapTiler; OpenStreetMap)', 'Showing maps', 'Phase 2', 'Free plans', 'Not signed up'],
    ['Expo EAS', 'Building APKs, over-the-air updates', 'Phase 3', 'Free plan', 'Not signed up'],
    ['Sentry', 'Error reports', 'Phase 7', 'Free plan', 'Not signed up'],
    ['UptimeRobot', 'Uptime alerts', 'Phase 8', 'Free plan', 'Not signed up'],
    ['Grafana Cloud', 'Server graphs', 'Phase 8', 'Free plan', 'Not signed up'],
    ['Zoho Mail', 'support@ email address', 'Phase 8', 'Free up to 5 users', 'Not signed up'],
    ['Brevo or Resend', 'Emails (payout statements)', 'Phase 8', 'Free plan', 'Not signed up'],
    ['WhatsApp Business API', 'Order updates on WhatsApp', 'Later', 'about ₹0.15–0.80 per message', 'Not needed yet'],
    ['Masked calling (Exotel / Knowlarity)', 'Hidden-number calls', 'Later', 'Per minute', 'Not needed yet'],
  ], [3, 3, 2, 3, 2]),

  H1('5. Business and legal items'),
  ...T(['Item', 'Why', 'Approx. cost', 'When'], [
    ['Business entity (proprietorship to start)', 'Legal identity, bank account', 'Low; LLP/Pvt Ltd ₹7,000–15,000', 'Before Phase 8'],
    ['Current bank account', 'Business money kept separate', 'Free to small minimum balance', 'Before Phase 8'],
    ['GST registration + CA', '5% GST on food via app, 18% on fees', 'Free registration; CA ₹1,000–3,000/month', 'Before Phase 8'],
    ['FSSAI central licence (e-commerce food business)', 'Required for online food platforms', 'about ₹7,500/year (confirm with CA)', 'Before Phase 8'],
    ['Shop & Establishment (Rajasthan)', 'Local business licence', 'Small fee', 'Before Phase 8'],
    ['Udyam (MSME)', 'Benefits, cheaper trademark', 'Free', 'Any time'],
    ['Trademark "Momu Foods"', 'Protect the name', '₹4,500 per class with Udyam', 'Soon after naming'],
    ['Terms, privacy policy, shop and rider agreements', 'DPDP Act 2023; protection in disputes', 'One-time lawyer fee or checked templates', 'Before Phase 8'],
    ['Rider accident insurance', 'Protect riders and the business', 'about ₹500–1,500 per rider per year', 'Before Phase 8'],
    ['Google developer verification (apps outside Play Store)', 'Planned Google rule for installing apps', 'Check when due', 'Before launch'],
  ], [3, 3, 3, 2]),

  H1('6. How each service connects'),
  ...T(['Service', 'What the server stores', 'Test mode while building'], [
    ['Payment gateway', 'Key ID + secret, webhook secret (server only)', 'Gateway test mode: fake payments, no money'],
    ['SMS OTP', 'API key, approved DLT template ID', 'OTP shown on screen instead'],
    ['FCM', 'Service account file (server), app config file (apps)', 'Free; works the same'],
    ['Cloudflare R2', 'Access key + secret, bucket names', 'Photos saved on the PC disk'],
    ['Maps', 'Tile key (if a provider is used)', 'OpenStreetMap tiles'],
    ['Sentry', 'Project key (DSN)', 'Switched off locally'],
  ], [2, 4, 4]),
  P('All keys live in environment files on the server, never in the code or the apps. Each key can be changed without changing code.'),

  H1('7. One-time and monthly total'),
  ...T(['', 'Amount (approx.)'], [
    ['While building (Phases 1–7)', '₹0'],
    ['One-time before pilot', '₹20,000–40,000 (licences, legal, trademark, registrations)'],
    ['Per rider, one-time', '₹1,500–3,000 (T-shirt, bag, insurance)'],
    ['Monthly, pilot', '₹4,000–7,000 + about 2% on online payments'],
    ['Monthly, full scale', '₹15,000–25,000 + about 2% on online payments'],
  ], [2, 4]),
];

// ───────────────────────── 09 TESTING & QUALITY ─────────────────────────
const testing = [
  H1('1. About this document'),
  P('This document explains how Momu is tested before anyone relies on it: automatic tests, tests on real phones, load tests, trials with real shops and riders, and the checklist before each release.'),

  H1('2. Quality targets'),
  ...T(['Target', 'Pilot', 'Full scale'], [
    ['App available (uptime)', '99.5% (about 3.5 hours down a month at most)', '99.9% (about 45 minutes a month)'],
    ['API response time (95% of calls)', 'under 300 ms', 'under 300 ms'],
    ['Placing an order', 'under 2 seconds', 'under 2 seconds'],
    ['New-order alert reaches the shop', 'under 5 seconds', 'under 5 seconds'],
    ['Student app first open on 4G (cheap phone)', 'under 3 seconds', 'under 3 seconds'],
    ['Android apps crash-free sessions', 'above 99.5%', 'above 99.8%'],
    ['Ledger balance check', 'zero difference every night', 'zero difference every night'],
  ], [3, 3, 3]),

  H1('3. Automatic tests'),
  ...T(['Level', 'What it checks', 'Tool'], [
    ['Unit tests', 'Bill calculation, delivery fee slabs, GST, rider pay, trust score, COD rules, status changes', 'Vitest'],
    ['Ledger tests', 'Every type of event (order, refund, cancel fee, fine, payout, rider netting) produces entries that add up to zero; balances match', 'Vitest + test database'],
    ['API tests', 'Each API call with right and wrong roles, bad input, double taps (idempotency)', 'Supertest + test database'],
    ['End-to-end tests', 'Full order: student orders → shop accepts → rider delivers with OTP → money split; cancellations; refunds', 'Playwright (PWA, admin) + scripted API calls'],
    ['Dispatch tests', 'Nearest rider chosen, route match, batching, 30-second hand-over, 5-minute fallback, cash limit', 'Vitest with fake riders'],
  ], [2, 5, 2]),
  P('Tests run automatically on every code change (GitHub Actions). A release cannot go out if any test fails.'),

  H1('4. Tests on real phones'),
  ...T(['Phone type', 'Why'], [
    ['Cheap Android (2–3 GB RAM), Android 9–10', 'Many shop owners and riders use older phones'],
    ['Common brands: Redmi/Xiaomi, Realme, Samsung, Vivo/Oppo', 'Some brands stop background apps aggressively; the shop alert and rider GPS must survive this'],
    ['Recent Android (13–15)', 'New permission and notification rules'],
    ['iPhone (Safari)', 'Students using the PWA'],
  ], [3, 5]),
  H2('4.1 Special checks'),
  ...B([
    'Shop alert rings when the phone is locked, on silent, with the screen off for 30 minutes, and after a phone restart.',
    'Rider GPS keeps working with the Zomato rider app running at the same time; battery use measured over a 4-hour shift.',
    'Weak network: 2G speed, network lost in the middle of placing an order or uploading a photo.',
    'Hindi and English screens; large text setting.',
  ]),

  H1('5. Load tests'),
  ...T(['Test', 'Users simulated', 'Pass if'], [
    ['Pilot test (Phase 7)', 'about 1,000 at once (double the pilot)', 'No errors; 95% of calls under 300 ms; server below 70% busy'],
    ['Dinner rush', '300 orders in 15 minutes with 20 riders', 'Every order placed once; offers and alerts on time'],
    ['Worst case (before full scale)', '10,600 at once (10,000 students, 500 shops, 100 riders)', 'No crash; slower is acceptable; no lost orders'],
    ['Soak test', 'Normal load for 8 hours', 'No memory growth or slowdown'],
  ], [2, 3, 4]),
  P('Tool: k6 (free). Load tests run against a copy of the server, never against real users.'),

  H1('6. Trials with real people (Phase 7)'),
  ...T(['Step', 'Who', 'Goal'], [
    ['1', 'Owner and family (3 phones)', 'Every screen and rule works end to end'],
    ['2', '2–3 friendly shops, 3–5 riders, 10–20 students', 'Real orders for 1–2 weeks with COD; collect problems'],
    ['3', 'Owner reviews money', 'Every rupee of the trial matches the ledger, payouts and rider netting'],
    ['4', 'Fix and repeat', 'Until the owner approves the pilot launch'],
  ], [1, 3, 5]),

  H1('7. Bug levels'),
  ...T(['Level', 'Example', 'Fix within'], [
    ['Critical', 'Orders not reaching shops; wrong money; app down', 'Same day, release paused'],
    ['High', 'Rider cannot complete delivery; refund not applied', '1–2 days'],
    ['Medium', 'A screen shows wrong text or layout', 'Next release'],
    ['Low', 'Small visual issue', 'When convenient'],
  ], [1, 4, 2]),

  H1('8. Release checklist'),
  ...B([
    'All automatic tests pass.',
    'Database migration tested on a copy of the real data.',
    'Backup taken just before the release.',
    'Tested on at least one cheap Android phone and one iPhone (for the PWA).',
    'Shop alert sound and rider GPS checked on a real phone.',
    'Release notes written (what changed) for shops and riders if they see a difference.',
    'Owner approves the release.',
    'After release: health check, error reports and live orders watched for 30 minutes.',
  ]),

  H1('9. Security checks before launch'),
  ...B([
    'Try to see another shop\'s orders or another student\'s order with a valid login (must fail).',
    'Try OTP guessing (must lock after 5 tries).',
    'Send a fake payment message to the webhook (must be refused).',
    'Place the same order twice with the same key (must create one order).',
    'Check that no secret key is inside the apps or the Git history.',
    'Restore a backup to a test database and check it works.',
  ]),
];

(async () => {
  const docs = [
    ['06 Momu Foods - Backend and API.docx', { docNo: '06', title: 'Backend and API', subtitle: 'Code layout, login, API calls, live events, background jobs, dispatch, billing and security' }, api],
    ['07 Momu Foods - Infrastructure and Deployment.docx', { docNo: '07', title: 'Infrastructure and Deployment', subtitle: 'Local setup, pilot and full-scale servers, releases, backups and monitoring' }, infra],
    ['08 Momu Foods - Tools and Services.docx', { docNo: '08', title: 'Tools and Services', subtitle: 'Every tool, library, outside service and legal item, with cost and status' }, tools],
    ['09 Momu Foods - Testing and Quality.docx', { docNo: '09', title: 'Testing and Quality', subtitle: 'Quality targets, automatic tests, phone tests, load tests, trials and release checklist' }, testing],
  ];
  for (const [name, meta, body] of docs) {
    await build(path.join(OUT, name), meta, body);
    console.log('wrote', name);
  }
})();
