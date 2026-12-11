const path = require('path');
const { P, H1, H2, H3, B, T, CODE, NOTE, build } = require('./lib');
const FEAT = require('./features');
const OUT = process.env.OUT || 'C:/Users/kanaram/OneDrive/Desktop/Momu-food';

// ───────────────────────── 00 SYSTEM OVERVIEW ─────────────────────────
const overview = [
  H1('1. About this document'),
  P('This is the master design document for Momu Foods. It explains the whole system: the business idea, the four apps, how they connect, how money moves, and the rules everyone follows. Each app has its own document (01 to 04) with its screens and features, and the technical documents (05 to 09) cover the database, server, tools and testing. Read this one first.'),
  ...T(['No.', 'Document', 'For'], [
    ['00', 'System Overview (this document)', 'Everyone'],
    ['01', 'Student App (PWA)', 'Students of Amity, NIMS and Achrol hostels'],
    ['02', 'Shop App (Momu Partner)', 'Restaurant, dhaba and café owners'],
    ['03', 'Rider App (Momu Rider)', 'Delivery riders'],
    ['04', 'Admin Panel (Momu Admin)', 'The owner (and later, support staff)'],
    ['05', 'Database Design', 'Developers'],
    ['06', 'Backend and API', 'Developers'],
    ['07', 'Infrastructure and Deployment', 'Developers and owner'],
    ['08', 'Tools and Services', 'Owner and developers'],
    ['09', 'Testing and Quality', 'Developers and owner'],
  ], [1, 4, 5]),

  H1('2. The business in short'),
  H2('2.1 The problem'),
  ...B([
    'Achrol village (pin 303002, near Jaipur) and the Amity and NIMS university area (pin 303121), about 8 km apart, have many hostels and students.',
    'Zomato already delivers here, but shops lose 25–35% or more of each order to commission, GST on commission, payment fees, discounts and ads.',
    'Students pay a platform fee (₹14.90 per order since March 2026) plus delivery charges.',
    'Riders are paid per order with falling base pay and depend on target bonuses.',
  ]),
  H2('2.2 The Momu idea [Approved]'),
  ...B([
    '**Run alongside Zomato, do not fight it.** Riders keep doing Zomato orders and take Momu orders on the same routes, so they earn more from the same trips.',
    'Shops compare what they pay on Zomato and on Momu, and move to Momu by their own choice.',
    'Momu charges much less and pays riders fairly, and still earns for the owner because it has no big office, no national ads and no cash burn.',
    'Rider and shop apps are installed by hand (APK file). No Play Store. Students use a web app (PWA) from a link.',
  ]),
  H2('2.3 Size'),
  ...T(['', 'Pilot (first months)', 'Full scale (10 km zone)'], [
    ['Students (customers)', 'about 500', 'up to 10,000'],
    ['Shops', 'about 50', 'up to 500'],
    ['Riders', 'about 20', 'up to 100'],
    ['Orders per day (estimate)', '40–150', '500–1,500'],
  ], [3, 3, 3]),

  H1('3. The four apps'),
  ...T(['App', 'Who uses it', 'Form', 'Why this form'], [
    ['Momu Foods (Student App)', 'Students', 'PWA: a web app opened from a link, can be added to the home screen', 'Shared in hostel WhatsApp groups; works on Android and iPhone; no Play Store'],
    ['Momu Partner (Shop App)', 'Shop owners and staff', 'Android app (APK), installed by hand', 'Must ring loudly for a new order even when the phone is locked'],
    ['Momu Rider (Rider App)', 'Riders', 'Android app (APK), installed by hand', 'Needs GPS in the background while riding'],
    ['Momu Admin (Admin Panel)', 'Owner', 'Website, best on a laptop', 'Big screen for live orders, money, shops, riders, complaints'],
  ], [3, 2, 3, 4]),

  H1('4. System architecture'),
  H2('4.1 Picture of the system'),
  ...CODE([
    ' Students (PWA)   Shops (Android)   Riders (Android)   Admin (Web)',
    '        \\               |                  |               /',
    '         \\______________|__________________|______________/',
    '                              |  HTTPS + live connection',
    '                    +---------v----------+',
    '                    |   MOMU BACKEND     |  one server, split into modules',
    '                    |  Login, Shops &    |',
    '                    |  Menu, Orders,     |',
    '                    |  Dispatch, Tracking|',
    '                    |  Money & Payouts,  |',
    '                    |  Alerts, Reports   |',
    '                    +--+------+------+---+',
    '                       |      |      |',
    '               PostgreSQL   Redis   Job queue',
    '              (all data,  (live rider (payouts, timeouts,',
    '               money)      positions,  nightly checks)',
    '                           cache)',
    '',
    ' Outside services: payment gateway (UPI/cards) - push alerts (FCM) -',
    ' SMS OTP - maps - photo storage + CDN (Cloudflare)',
  ]),
  P('**One server split into modules** (a "modular monolith"), not microservices. Microservices are for millions of orders; for our size they only add cost and failure points. Modules can be split out later if Momu grows to other towns.'),
  H2('4.2 Backend modules'),
  ...T(['Module', 'What it does'], [
    ['Accounts & Login', 'Phone number + OTP login for students, shops, riders, admin. Roles and permissions.'],
    ['Shops & Menus', 'Shop details, opening hours, Busy mode, menu categories, items, prices, stock on/off, photos.'],
    ['Cart & Orders', 'Cart rules, bill calculation, placing orders, order status, cancellations.'],
    ['Dispatch', 'Finds the best free rider (nearest, matching route, batching), offers the order, handles timeouts.'],
    ['Tracking', 'Rider GPS positions, delivery OTP and distance check.'],
    ['Money (Ledger)', 'Every rupee of every order: student, shop, rider and Momu accounts; refunds, fees, fines, dues, payouts.'],
    ['Trust & Disputes', 'Trust score for students, shops, riders; complaints with evidence; decisions.'],
    ['Notifications', 'Push alerts, loud shop alerts, SMS where needed.'],
    ['Files', 'Signed upload links for photos (packing, gate, complaints, menu).'],
    ['Reports', 'Daily/monthly reports, GST reports, payout lists, export for the CA.'],
    ['Settings', 'Fees, rates, limits, service hours, delivery zone, no-entry places. All changeable by admin without new code.'],
  ], [1, 3]),
  H2('4.3 Technology [Approved]'),
  ...T(['Part', 'Technology', 'Why'], [
    ['Language', 'TypeScript everywhere', 'One language for all apps and the server'],
    ['Student PWA, Admin', 'React + Vite', 'Same as the owner\'s other projects'],
    ['Shop and Rider apps', 'React Native (Expo)', 'Real Android features (loud alert, background GPS) with React skills'],
    ['Backend', 'Node.js + NestJS', 'Clear modules; widely used in real companies'],
    ['Database', 'PostgreSQL (+ PostGIS for distances)', 'Exact money records, reports and GST data'],
    ['Live data', 'Redis + WebSockets', 'Rider positions and live order status'],
    ['Payments', 'Payment gateway (e.g. Razorpay) + cash on delivery', 'UPI/cards, refunds, split payments to shops'],
    ['Push alerts', 'Firebase Cloud Messaging', 'Free'],
    ['Maps', 'OpenStreetMap / Ola Maps; "Navigate" opens Google Maps on the phone', 'Free at our size'],
    ['Photos', 'Cloudflare R2 + CDN', '10 GB free; fast photo loading'],
  ], [2, 3, 4]),
  NOTE('**[Approved] on 11 December 2026:** PostgreSQL + NestJS for the backend, chosen over all-Firebase because of the money ledger, GST reports, nearest-rider search, many short timers and predictable cost. Firebase is used only for push alerts.'),

  H1('5. Life of an order'),
  ...T(['Step', 'Status', 'Who acts', 'What happens'], [
    ['1', 'Placed', 'Student', 'Pays online or chooses COD (if allowed). Shop phone rings.'],
    ['2', 'Accepted / Rejected', 'Shop', 'Accepts with a preparation time, or rejects with a reason. No answer in 3 minutes = auto-cancel and full refund.'],
    ['3', 'Rider assigned', 'System + Rider', 'Best free rider is offered the order for 30 seconds, then the next one. Booked while food is cooking. No rider in 5 minutes: shop may deliver itself.'],
    ['4', 'Ready', 'Shop', 'Shop seals the packet, takes a packing photo, taps Ready.'],
    ['5', 'Picked up', 'Rider', 'Rider checks item count and taps Picked up.'],
    ['6', 'Delivered', 'Rider + Student', 'Student tells the 4-digit OTP. GPS must show the rider within about 150–200 m of the drop point.'],
    ['7', 'Settled', 'System', 'Ledger splits the money: shop share, Momu commission and fees, GST, rider pay.'],
  ], [1, 2, 2, 6]),
  P('Other end states: **Cancelled** (by the student: free before acceptance, with the cancel rules after; by the shop; by the admin; or by system timeout), **Undelivered** (student not reachable after 10 minutes), **Disputed** (complaint raised).'),

  H1('6. Money'),
  H2('6.1 The Momu ledger (khata)'),
  P('All automatic debits, credits, refunds, fees, fines and recoveries are entries in Momu\'s own ledger (our database). This is free and needs no bank API. Every entry has two sides ("–" in one account, "+" in another), so the books always balance, and a nightly check confirms it.'),
  ...T(['Account', 'Holds'], [
    ['Student', 'Momu credit (from refunds and offers), dues (cancel or refusal fees)'],
    ['Shop', 'Money owed to the shop for its orders, minus commission and any refunds it caused'],
    ['Rider', 'Earnings, COD cash held, fines, dues'],
    ['Momu', 'Commission, platform fee, delivery fee margin, goodwill refunds'],
    ['GST', 'GST collected, to be paid to the government (not Momu income)'],
  ], [1, 3]),
  H2('6.2 Where real money moves'),
  ...T(['Point', 'How', 'Cost'], [
    ['Student pays online', 'Payment gateway', 'about 2% per payment, no monthly fee'],
    ['Refund to a bank', 'Same gateway\'s refund feature', 'Included'],
    ['Pay shops and riders', 'Pilot: owner pays by UPI from the admin payout list. Later: automatic payout service.', 'Pilot free; later about ₹2–5 per transfer'],
    ['Rider pays COD dues', 'UPI QR code in the rider app', 'Free'],
  ], [2, 4, 2]),
  NOTE('**Ask the CA:** collecting students\' money and paying shops weekly in the pilot, the GST rules (5% on food sold through the app, 18% on delivery fees, paid by Momu), and the FSSAI licence for an online food business.'),
  H2('6.3 Example money model for a ₹250 order [Proposal]'),
  ...T(['', 'Zomato (approx.)', 'Momu (proposal)'], [
    ['Commission from shop', 'about 22% = ₹55', '10% = ₹25'],
    ['Platform fee from student', '₹14.90', '₹5'],
    ['Delivery fee from student', 'about ₹25–30', 'about ₹20 (by distance)'],
    ['Rider pay', '₹15–50 + target bonuses', '₹25 up to 3 km + ₹5 per extra km (avg about ₹30)'],
    ['Student pays in total', 'about ₹320', 'about ₹308'],
    ['Shop loses', '₹70–120', 'about ₹30'],
    ['Momu keeps (after rider and payment fees)', '—', 'about ₹15'],
  ], [3, 3, 3]),
  P('Pilot break-even is about 14 orders a day. All numbers are for discussion; the owner decides the final commission, fees and rider rates.'),

  H1('7. Rules for everyone [Approved]'),
  P('These rules were approved by the owner on 11 December 2026. Exact amounts (fees, limits) can be changed by the admin in Settings.'),
  ...T(['Situation', 'Rule'], [
    ['Student cancels', 'Free only until the shop accepts. After that: online-paid orders get no refund; COD orders get a cancel fee (e.g. ₹30) added to the next order, credited to the shop.'],
    ['Fake COD orders', 'Phone OTP login. COD only after 1 successful order, or up to ₹300 for new users. One refusal blocks COD and adds a fee to the next order.'],
    ['Fake "delivered"', 'Delivery needs the student\'s 4-digit OTP and GPS within about 150–200 m.'],
    ['Fake "not received"', 'OTP + GPS record + time is proof; the claim is rejected automatically.'],
    ['Fake "missing / wrong item"', 'Shop\'s sealed-packing photo at Ready; student must send a photo within 30 minutes; refund limit per student per month.'],
    ['Student not reachable', 'Rider waits 10 minutes, calls from the app (logged), takes a gate photo. Online-paid: no refund. COD: counts as a refusal.'],
    ['Shop rejects a paid order', 'Automatic full refund. Reject rate tracked; high rate brings a warning, then removal.'],
    ['Item out of stock', 'Shop removes the item; the student approves; that item is refunded.'],
    ['Rush hour', 'Shop "Busy" button (+15 minutes) or a maximum number of open orders.'],
    ['Rider holds COD cash', 'Limit about ₹2,000. Above the limit: no more COD orders. Dues older than a day: rider paused.'],
    ['Many accounts for offers', 'One account per phone number and per device (Android apps); students limited by phone + device/browser + delivery location.'],
    ['Off-app dealing', 'Phone numbers shown only during an active order.'],
    ['Payment cut, no order', 'Gateway confirmation + nightly check: auto-refund or create the order.'],
    ['Hygiene', 'FSSAI number required to join. Repeated complaints: warning, then removal.'],
  ], [2, 5]),
  H2('7.1 Who pays when something goes wrong'),
  ...T(['Fault', 'Who pays'], [
    ['Wrong or missing item (packing photo shows it)', 'Shop'],
    ['Food spilled or damaged on the way', 'Rider (small fixed fine), or Momu the first time'],
    ['Very late delivery (30+ minutes late)', 'Momu, as ₹20–50 Momu credit'],
    ['Student refused COD or was not reachable', 'Student (fee on next order + COD blocked)'],
    ['Unclear case', 'Momu as goodwill, first time only, and noted'],
  ], [3, 2]),
  H2('7.2 Refunds'),
  ...B([
    'Small refunds: instant **Momu credit** (usable only on Momu, cannot be withdrawn as cash, refund/offer only).',
    'Larger refunds: back to the bank through the payment gateway (3–7 days).',
  ]),
  H2('7.3 Trust score'),
  P('Every student, shop and rider has a hidden score from their history (delivered orders, refusals, complaints, rejects). High score: COD allowed and refunds approved automatically. Low score: COD off and refunds checked by the admin. Very low: blocked.'),

  H1('8. Photos'),
  ...B([
    'One photo per order (shop packing photo). Gate photos and complaint photos are rare.',
    'Photos are shrunk on the phone to about 100–200 KB before upload.',
    'Photos go straight from the phone to storage with a one-time upload link; they never pass through our server.',
    'Uploads run in the background and retry on weak networks.',
    'Proof photos are deleted automatically after about 60 days. At full scale we keep about 9 GB (within the 10 GB free storage).',
  ]),

  H1('9. Load and reliability'),
  ...T(['', 'Pilot', 'Full scale worst case'], [
    ['People online at once', 'about 570', 'about 10,600'],
    ['Requests per second', 'about 60', 'about 1,100'],
    ['Server setup', '1 server, 2 cores / 4 GB, app + database + Redis', '2+ app servers, load balancer, autoscaling, managed database and Redis'],
    ['Server cost per month (approx.)', '₹2,500–3,500', '₹9,000–13,000'],
  ], [3, 3, 4]),
  P('**No-crash rule [Approved]:** the system must survive everyone online at once. Safeguards: two servers behind a load balancer, autoscaling, menu cache, CDN for photos, order queue, rate limits, managed database with point-in-time backups, phone alerts, and a load test before launch.'),
  P('**Pilot safety:** auto-restart, uptime alert, daily backup with an off-site copy, ready-made server image (rebuild in about 30 minutes), load test with about 1,000 fake users.'),
  P('**Move to the production setup** when students pass 2,000–3,000, or the server is above 60% busy at dinner for a week.'),
  P('**The real limit is riders, not servers:** 100 riders deliver about 200–300 orders an hour. The apps show honest delivery times, let shops switch to Busy, and warn students before paying if no rider is free.'),

  H1('10. Security and privacy'),
  ...B([
    'Login by phone number + OTP for everyone. Admin login also needs a second check.',
    'Each person sees only what their role allows (student, shop, rider, admin).',
    'Phone numbers are hidden, shown only during an active order.',
    'All traffic uses HTTPS. Passwords are never stored (OTP login).',
    'Money entries are never edited or deleted; mistakes are fixed with a reversing entry. Every admin action is logged.',
    'Privacy policy and terms written for India\'s data protection law (DPDP Act 2023). Documents (Aadhaar, licence) are stored privately and shown only to the admin.',
    'Daily backups with an off-site copy.',
  ]),

  H1('11. How we build: phases'),
  NOTE('**[Approved] No-purchase rule:** nothing is bought or signed up for until the owner says so. Everything is built and tested on the owner\'s PC and phone for free. The first spending happens only in Phase 8, with the owner\'s approval.'),
  ...T(['Phase', 'What we build', 'Owner can test'], [
    ['0. Design', 'These documents, database tables, screen designs, API list', 'Read and approve on paper'],
    ['1. Foundation', 'Project setup, backend, database, login (fake OTP), admin adds shops and menus', 'Add 5 Achrol shops with menus'],
    ['2. Student app', 'Browse, menu, cart, delivery address with map pin, COD order, order status', 'Order from a phone'],
    ['3. Shop app', 'Loud alert, Accept/Reject, Ready + photo, Busy, stock on/off', 'One phone as shop, one as student'],
    ['4. Rider app', 'Available/Busy, offers, route match, pickup, OTP delivery, GPS, earnings', 'A full order on 3 phones'],
    ['5. Money', 'Ledger, fees, payouts, rider netting, savings screen, online payment in test mode', 'Check every rupee of 20 test orders'],
    ['6. Admin panel', 'Live orders, money, shops, riders, complaints, settings', 'A pretend dinner rush'],
    ['7. Testing', 'Load test, bug fixing, trial with friendly shops and riders on home Wi-Fi', 'Real people try it'],
    ['8. Go live (pilot)', 'Buy server, domain, SMS; GST and licences; install apps for riders and shops', 'First spending, with owner\'s OK'],
  ], [2, 5, 3]),
  P('Each phase ends with a demo. We move on only after the owner approves.'),

  H1('12. Open decisions'),
  ...T(['Decision', 'Options / note'], [
    ['iPhone users among shops or riders?', 'If yes, iPhone builds later (Apple account needed then)'],
    ['Money model', 'Commission %, platform fee, delivery fee, rider rates (section 6.3 is a proposal)'],
    ['Language', 'English for students, Hindi for shops and riders?'],
    ['Payout timing', 'Shops daily or weekly; riders daily (proposed)'],
    ['Service hours', 'Including late night?'],
    ['The 40 requirement questions', 'Kept on record; answered step by step'],
  ], [2, 3]),

  H1('13. Words used in these documents'),
  ...T(['Word', 'Meaning'], [
    ['PWA', 'Progressive Web App: a website that works like an app and can be added to the home screen'],
    ['APK', 'An Android app file that can be installed without the Play Store'],
    ['OTP', 'One-time password: a short code sent by SMS or shown on screen'],
    ['COD', 'Cash on delivery'],
    ['Ledger', 'The account book in our database where every rupee is recorded'],
    ['Backend / server', 'The computer program in the cloud that all apps talk to'],
    ['CDN', 'A worldwide network that serves photos fast, so our server does not have to'],
    ['Payment gateway', 'A company (e.g. Razorpay) that takes UPI and card payments for us'],
    ['Push notification', 'An alert that appears on a phone even when the app is closed'],
    ['Load test', 'A test that sends many fake users at once to prove the system does not crash'],
  ], [1, 4]),
];

// ───────────────────────── 01 STUDENT APP ─────────────────────────
const student = [
  H1('1. Purpose and users'),
  P('The Student App lets students order food from local shops at lower prices than Zomato and track their order until it arrives.'),
  ...B([
    'Main users: students living in hostels around Amity and NIMS (pin 303121) and in Achrol (pin 303002).',
    'Later: villagers and families in the same 10 km zone.',
    'Students come from all over India, so the app must be simple, fast and in English (Hindi option: **[Open]**).',
  ]),

  H1('2. Form and installation'),
  ...B([
    '**PWA** (web app): opened from a link or QR code, shared in hostel WhatsApp groups, on posters and on shop counters.',
    'Works on Android and iPhone without any store. A banner invites the student to "Add to Home screen" so it opens like an app.',
    'On iPhone, push alerts work only after the app is added to the home screen (iOS 16.4 or newer). The app explains this with a short picture guide.',
  ]),

  H1('3. Screens'),
  ...T(['#', 'Screen', 'What it shows and does', 'Pilot?'], [
    ['1', 'Welcome', 'Logo, one-line promise ("Cheaper than other apps, from your local shops"), Add to Home screen help', 'Yes'],
    ['2', 'Login', 'Phone number, then OTP. During building the OTP is shown on screen (no SMS cost).', 'Yes'],
    ['3', 'Profile setup', 'Name and optional second phone. The delivery address is added at the first order.', 'Yes'],
    ['4', 'Home', 'Open shops near the delivery address with delivery time and "Busy" tags; search; veg-only switch; food categories; offer banner', 'Yes'],
    ['5', 'Search', 'Search shops and dishes; recent searches', 'Yes'],
    ['6', 'Shop page', 'Shop name, rating, open/busy status, delivery time; menu by category with veg/non-veg marks, prices, photos, "out of stock" items greyed', 'Yes'],
    ['7', 'Item options', 'Half/full, add-ons, cooking note', 'Yes'],
    ['8', 'Cart', 'Items from one shop only; full bill (see section 7); apply Momu credit; previous dues shown', 'Yes'],
    ['9', '**Delivery address**', '**Use current location** or search, then drag the pin to the exact place to meet the rider. Type the details: building / hostel / PG name, room or flat, landmark, and a note for the rider (e.g. "I will be at NIMS Gate 2"). Save as Hostel, PG, Home or Other. If the pin is inside a university or hospital campus, the app asks to move it to the gate or outside, because riders cannot go in [Proposal].', 'Yes'],
    ['10', 'Payment', 'Cash on delivery (if allowed by the rules) or UPI/card through the gateway; Momu credit applied first', 'COD first; online in test mode'],
    ['11', 'Order tracking', 'Status steps: Placed → Accepted → Rider assigned → Ready → Picked up → Delivered; rider\'s first name and call button; **4-digit delivery OTP** shown large; cancel button (free before the shop accepts; after that a warning shows the cancel fee or that there is no refund; gone once picked up)', 'Yes'],
    ['12', 'Item change request', 'If the shop removes an out-of-stock item: approve the change (refund for that item) or cancel', 'Yes'],
    ['13', 'Orders', 'Past orders, reorder in one tap, download bill', 'Yes'],
    ['14', 'Help / complaint', 'Choose the problem (missing item, wrong item, spilled, late, other), add photo within 30 minutes, see the decision', 'Yes'],
    ['15', 'Momu credit and dues', 'Credit balance and history; any fees owed and why', 'Yes'],
    ['16', 'Rate order', 'Stars for food and delivery, short comment', 'Later'],
    ['17', 'Account', 'Edit profile and saved addresses, notification settings, terms, privacy policy, logout, delete account', 'Yes'],
    ['18', 'Live rider map', 'Rider position on a map', 'Later'],
    ['19', 'Offers and referrals', 'Coupons, "invite a friend"', 'Later'],
  ], [1, 3, 9, 2]),

  ...FEAT.student,

  H1('5. Ordering step by step'),
  ...T(['Step', 'Student does', 'App does'], [
    ['1', 'Opens the link or home-screen icon', 'Shows open shops for the chosen delivery address'],
    ['2', 'Picks a shop and adds items', 'Keeps one shop per cart; warns if adding from another shop'],
    ['3', 'Opens the cart', 'Shows the full bill, credit and dues; warns if no rider is free or the shop is busy'],
    ['4', 'Chooses COD or online and places the order', 'Checks COD rules; for online, opens the payment gateway'],
    ['5', 'Waits', 'Shows live status; push alerts at each step; cancelling is free only until the shop accepts'],
    ['6', 'Meets the rider and tells the OTP', 'Marks delivered after OTP + GPS check'],
    ['7', 'Complains if needed (within 30 min)', 'Collects photo; applies the refund rules'],
  ], [1, 4, 5]),

  H1('6. Rules that apply to students [Approved]'),
  ...T(['Rule', 'Detail'], [
    ['Cancel', 'Free until the shop accepts. After that: online-paid = no refund; COD = cancel fee on the next order.'],
    ['COD allowed', 'After 1 successful order, or up to ₹300 for new users. Turned off after one refusal or for a low trust score.'],
    ['Not reachable', 'Rider waits 10 minutes and calls. Online-paid: no refund. COD: counts as a refusal (fee + COD blocked).'],
    ['Complaints', 'Within 30 minutes with a photo. Monthly refund limit. Fake claims lower the trust score.'],
    ['Refunds', 'Small: instant Momu credit. Larger: back to the bank in 3–7 days.'],
    ['Late delivery', '30+ minutes late: ₹20–50 Momu credit automatically.'],
    ['One account', 'One account per phone number; offers limited per phone, device and delivery location.'],
    ['Delivery place', 'Riders do not enter universities or the hospital. The student meets the rider at the pin, which must be at a gate or outside the campus.'],
  ], [1, 4]),

  H1('7. The bill (example)'),
  ...T(['Line', 'Amount'], [
    ['Food (menu price)', '₹250.00'],
    ['Packaging (set by shop)', '₹15.00'],
    ['GST on food and packaging (5%)', '₹13.25'],
    ['Delivery fee ₹20 + 18% GST', '₹23.60'],
    ['Platform fee ₹5 + 18% GST', '₹5.90'],
    ['Previous dues (if any)', '₹0.00'],
    ['Momu credit used', '– ₹0.00'],
    ['**Total**', '**₹307.75**'],
  ], [3, 1]),
  P('Fee amounts are a proposal (see Overview, section 6.3). The bill always shows every line, with no hidden charges.'),

  H1('8. Notifications'),
  ...T(['When', 'Message'], [
    ['Shop accepts', '"Your order is accepted. Ready in about 20 min."'],
    ['Shop rejects / auto-cancel', '"Sorry, the shop couldn\'t take your order. Full refund done."'],
    ['Rider picked up', '"Your food is on the way. Delivery OTP: 4821"'],
    ['Rider at the gate', '"Your rider is at the gate."'],
    ['Delivered', '"Enjoy your meal! Rate your order."'],
    ['Refund / credit', '"₹40 added to your Momu credit."'],
  ], [1, 3]),

  H1('9. Quality targets'),
  ...B([
    'Opens in under 3 seconds on a cheap Android phone with 4G; app size kept small.',
    'Menu photos small and loaded only when visible.',
    'With weak internet: shows the last loaded menu, retries automatically, never places an order twice.',
    'Large buttons and clear text; works one-handed.',
    'Safe: login by OTP only; no card details stored by Momu (the gateway handles them).',
  ]),

  H1('10. Open questions for this app'),
  ...T(['#', 'Question'], [
    ['8', 'Login by mobile OTP only, or Google too?'],
    ['10', '**Answered 11 Dec 2026:** the customer\'s own address + map pin. No hostel list.'],
    ['11', '**Answered 11 Dec 2026:** riders cannot enter the universities or the hospital; the student meets the rider at the gate or outside.'],
    ['13', 'Ratings, coupons, referrals, student ID check: which in the pilot?'],
    ['14', 'Live rider map in the pilot, or status steps only?'],
    ['15', 'Support by in-app chat, call button or WhatsApp?'],
    ['35', 'English only, or Hindi too?'],
  ], [1, 8]),
];

// ───────────────────────── 02 SHOP APP ─────────────────────────
const shop = [
  H1('1. Purpose and users'),
  P('Momu Partner lets restaurants, dhabas, cafés, bakeries and tiffin services receive and manage Momu orders, alongside the Zomato partner app they already use.'),
  ...B([
    'Users: shop owners and their counter staff. Many are busy and not comfortable with complex apps.',
    'Goal: **never miss an order**, and make Momu\'s lower commission clearly visible.',
    'Language: Hindi and English (switch in settings) **[Open]**.',
  ]),

  H1('2. Form and installation'),
  ...B([
    'Android app (APK), installed by hand by the owner or a helper during shop onboarding. No Play Store.',
    'One-time phone setting: "Allow install from unknown sources". Also: allow notifications, turn off battery saving for Momu Partner, and test the alert sound.',
    'Updates arrive automatically over the internet for most changes. For big changes, the app asks to download a new version.',
    'Works on older and cheaper Android phones (minimum Android version to be fixed in Phase 3).',
    'Google plans to require "verified developer" registration even for apps installed outside the Play Store (other countries from 2026, India possibly around 2027). Check before launch.',
  ]),

  H1('3. Joining Momu (done with the admin)'),
  ...T(['Item', 'Why'], [
    ['Shop name, address, map location, photos', 'Shown to students; used for distance and dispatch'],
    ['Owner name and phone; staff phones', 'Login; who receives alerts'],
    ['FSSAI number', 'Required to join (food safety)'],
    ['GST number (if any)', 'For commission invoices; the shop can claim back GST on commission'],
    ['Bank account or UPI ID', 'For payouts'],
    ['Opening hours, average preparation time', 'Shown to students; used for delivery time'],
    ['Commission rate', 'Set by admin per shop'],
    ['Menu', 'Shop enters it, or the admin enters it for them **[Open]**'],
    ['Signed shop agreement', 'Rules, fees and payout terms'],
  ], [2, 3]),

  H1('4. Screens'),
  ...T(['#', 'Screen', 'What it shows and does', 'Pilot?'], [
    ['1', 'Login', 'Phone number + OTP', 'Yes'],
    ['2', '**New order alert**', 'Full screen, loud ring that repeats until someone acts, even when the phone is locked. Shows items, total, COD/paid. Buttons: Accept (choose prep time: 10/15/20/30 min) or Reject (reason). 3-minute countdown, then auto-cancel.', 'Yes'],
    ['3', 'Orders board', 'Tabs: New, Preparing, Ready, Picked up. Big cards with time since order.', 'Yes'],
    ['4', 'Order detail', 'Items, options, cooking notes, student\'s first name, rider name and arrival time', 'Yes'],
    ['5', 'Mark Ready', 'Camera opens: photo of the sealed packet (required), then Ready', 'Yes'],
    ['6', 'Item unavailable', 'Remove an out-of-stock item; student is asked to approve', 'Yes'],
    ['7', 'No rider found', 'After 5 minutes: "Deliver yourself?" option with a simple delivery confirm', 'Yes'],
    ['8', 'Shop status', 'Open / Closed / Busy (+15 min); maximum open orders', 'Yes'],
    ['9', 'Menu manager', 'Categories, items, price, veg/non-veg, photo, in stock on/off', 'Yes'],
    ['10', 'Earnings and payouts', 'Today and this week; every order with commission, GST on commission, refunds; next payout amount and date; past payouts', 'Yes'],
    ['11', '**Momu vs Zomato savings**', '"This month on Momu you paid ₹1,200 commission. The same orders on Zomato would cost about ₹3,400."', 'Yes'],
    ['12', 'Complaints', 'Complaints about my orders with photos; reply; see decision and who paid', 'Yes'],
    ['13', 'Settings', 'Hours, staff phones, alert sound test, language, help/call Momu', 'Yes'],
    ['14', 'Ratings and reviews', 'What students say', 'Later'],
    ['15', 'Bill printer', 'Print order slips on a small thermal printer', 'Later'],
    ['16', 'Sales report', 'Best-selling items, busy hours', 'Later'],
  ], [1, 3, 9, 2]),

  ...FEAT.shop,

  H1('6. An order from the shop\'s side'),
  ...T(['Step', 'Shop does', 'App does'], [
    ['1', '—', 'Loud ring + full-screen alert'],
    ['2', 'Accepts with prep time (or rejects)', 'Tells the student; starts finding a rider while food cooks'],
    ['3', 'Cooks; removes an item if out of stock', 'Asks student to approve any change'],
    ['4', 'Seals the packet, takes photo, taps Ready', 'Saves the photo as proof; tells the rider'],
    ['5', 'Hands over to the rider', 'Rider confirms pickup; order moves to "Picked up"'],
    ['6', '—', 'Adds the order to the shop\'s earnings'],
  ], [1, 4, 5]),

  H1('7. Rules that apply to shops [Approved]'),
  ...T(['Rule', 'Detail'], [
    ['Answer every order', 'No answer in 3 minutes = auto-cancel and full refund to the student.'],
    ['Reject rate', 'Tracked. A high rate brings a warning, then removal.'],
    ['Wrong or missing item', 'If the packing photo shows the shop\'s fault, the refund is cut from the next payout.'],
    ['Student cancels after acceptance (COD)', 'Cancel fee (e.g. ₹30) is credited to the shop.'],
    ['Busy hours', 'Use Busy mode or the maximum-orders setting instead of rejecting.'],
    ['Hygiene', 'FSSAI number required. Repeated complaints: warning, then removal.'],
    ['Phone numbers', 'Student numbers are hidden. Momu orders must stay on Momu.'],
  ], [1, 3]),

  H1('8. Money for shops'),
  P('**Shop gets = food price + packaging – Momu commission – GST on commission – refunds caused by the shop + cancel fees received.**'),
  ...T(['Example: ₹250 food order', 'Zomato (approx.)', 'Momu (proposal)'], [
    ['Commission', '₹55 (about 22%)', '₹25 (10%)'],
    ['GST on commission (18%)', '₹10', '₹4.50 (claimable if GST-registered)'],
    ['Payment fee', 'about ₹5', '₹0 (Momu pays)'],
    ['Discount share / ads', 'often ₹20–50', 'none'],
    ['**Shop loses**', '**₹70–120**', '**about ₹30**'],
  ], [3, 2, 3]),
  ...B([
    'Payout: one transfer per period with a statement of every order. Daily or weekly **[Open]**.',
    'Pilot: the owner pays shops by UPI from the admin payout list. Later: automatic payouts.',
  ]),

  H1('9. Quality targets'),
  ...B([
    '**The new-order alert must never be missed:** push alert + live connection + repeated ring; works when locked; reminder if not answered in 1 minute; admin alerted after 2 minutes.',
    'Alert must work even if the phone is on silent (alarm-style sound; to be tested on several phones in Phase 3).',
    'A different sound from Zomato\'s, so staff know which app is calling.',
    'Big buttons, few words, readable from a distance on the counter.',
    'Keeps working on weak internet; actions retry automatically.',
  ]),

  H1('10. Open questions for this app'),
  ...T(['#', 'Question'], [
    ['16', 'Which kinds of shops in the pilot (restaurants, dhabas, cafés, bakeries, tiffin, home kitchens, grocery)?'],
    ['17', 'Will owners manage menus themselves, or will the admin enter them?'],
    ['18', 'Alert by app ring only, or also WhatsApp or printed slip?'],
    ['20', 'Payout daily or weekly?'],
    ['21', 'May a shop use its own delivery boy?'],
    ['35', 'Hindi and English both?'],
  ], [1, 8]),
];

// ───────────────────────── 03 RIDER APP ─────────────────────────
const rider = [
  H1('1. Purpose and users'),
  P('Momu Rider lets delivery riders earn extra by taking Momu orders on the same routes they already ride for Zomato.'),
  ...B([
    'Users: about 20 riders in the pilot (the riders already working in the area), up to 100 later.',
    'Riders run Momu Rider and the Zomato rider app on the same phone.',
    'Goal: **extra money on the same trip, fixed fair pay, paid every day.**',
    'Language: Hindi and English **[Open]**.',
  ]),

  H1('2. Form and installation'),
  ...B([
    'Android app (APK), installed by hand during rider onboarding. No Play Store.',
    'Permissions: location "all the time" (only used while Available), notifications, camera, and no battery saving for Momu Rider.',
    'Automatic updates over the internet; the app asks to update for big changes.',
    'Light on battery and mobile data, because the Zomato app is also using GPS.',
  ]),

  H1('3. Joining Momu (done with the admin)'),
  ...T(['Item', 'Why'], [
    ['Name, phone, photo', 'Login; shown to shop and student'],
    ['Driving licence, Aadhaar (KYC)', 'Identity check'],
    ['Bike number', 'Safety and identification'],
    ['UPI ID / bank account', 'Daily payouts'],
    ['Emergency contact', 'Accidents'],
    ['Police verification', '**[Open]**'],
    ['Signed rider agreement', 'Pay rates, rules, cash limit'],
    ['Accident insurance (group policy)', 'Before going live'],
  ], [2, 3]),

  H1('4. Screens'),
  ...T(['#', 'Screen', 'What it shows and does', 'Pilot?'], [
    ['1', 'Login', 'Phone number + OTP', 'Yes'],
    ['2', 'Home', 'Big **Available / Busy** switch; today\'s earnings; cash held vs limit; dues to pay', 'Yes'],
    ['3', '**Heading to**', 'Optional: tap where you are going now (e.g. NIMS gate, Amity gate, Achrol market) so Momu offers orders on your route', 'Yes'],
    ['4', '**Order offer**', 'Pops up with its own sound for 30 seconds: pickup shop, drop place, distance, **pay in ₹**, "On your route" badge, COD amount if any. Accept or Skip.', 'Yes'],
    ['5', 'Go to shop', 'Shop name and address; "Navigate" opens Google Maps; "Arrived"', 'Yes'],
    ['6', 'Pick up', 'Item count to check; "Picked up"', 'Yes'],
    ['7', 'Go to student', 'Drop pin on the map, address, landmark and rider note; Navigate; call student (number shown only now)', 'Yes'],
    ['8', 'Deliver', 'Enter the 4-digit OTP from the student; GPS check; for COD, cash amount to collect', 'Yes'],
    ['9', 'Student not reachable', '10-minute timer; call attempts logged; gate photo; then "Undelivered" and return instructions', 'Yes'],
    ['10', 'Second order offer', 'While on an order: another order going the same way, extra ₹20', 'Yes'],
    ['11', 'Earnings', 'Every order and its pay; today, this week; daily result: "Momu pays you ₹150" or "Pay ₹405 to Momu"', 'Yes'],
    ['12', 'Pay dues', 'UPI QR code with the exact amount', 'Yes'],
    ['13', 'History', 'Past deliveries', 'Yes'],
    ['14', 'Help / SOS', 'Call admin; report accident or problem', 'Yes'],
    ['15', 'Profile', 'Documents, UPI ID, bike number', 'Yes'],
    ['16', 'Ratings and bonuses', 'Ratings from students; special bonuses', 'Later'],
  ], [1, 3, 9, 2]),

  ...FEAT.rider,

  H1('6. How orders are given out'),
  ...B([
    'Only riders switched to **Available** get offers. A rider busy with a Zomato delivery switches to Busy.',
    'Order of choice: riders whose "Heading to" matches the route first, then the nearest free riders.',
    'Each rider gets 30 seconds; if skipped, the next rider is offered. Skipping has no penalty, because riders are part-time on Momu **[Proposal]**.',
    'Riders with cash above the limit get no COD orders. Riders with unpaid dues older than a day are paused.',
    'Two orders whose drop points are close together (about 150 m) or on the same route can be given to one rider (batching).',
    'No rider in 5 minutes: the shop may deliver itself.',
  ]),

  H1('7. Pay [Proposal]'),
  ...T(['Trip', 'Rider gets'], [
    ['Up to 3 km', '₹25'],
    ['Each extra km', '+₹5 (Achrol to NIMS, 8 km = ₹50)'],
    ['Second order on the same trip', '+₹20'],
    ['Rain or late night (after 11 pm)', '+₹10'],
    ['Average per order', 'about ₹30'],
    ['Paid', 'Every day, to UPI'],
  ], [2, 3]),
  P('No daily targets: every order pays the same. Expected extra income on top of Zomato: about ₹3,500–4,500 a month in the pilot, about ₹9,000 a month at full scale.'),

  H1('8. Cash and daily netting [Approved]'),
  P('Cash collected on COD orders belongs to the shop and Momu. Each night the system nets it against the rider\'s earnings:'),
  ...T(['', 'Day 1', 'Day 2'], [
    ['Earnings', '6 orders × ₹30 = +₹180', '10 orders × ₹30 = +₹300'],
    ['COD cash collected', '–₹585', '–₹150'],
    ['Result', '**Rider pays ₹405** (UPI QR in the app)', '**Momu pays ₹150** to the rider'],
  ], [2, 3, 3]),
  ...B([
    'Cash limit about ₹2,000: above it, no new COD orders until paid.',
    'Dues not paid within a day: rider paused.',
    'Spilled or damaged food: a small fixed fine from earnings (Momu pays the first time).',
  ]),

  H1('9. Delivery proof [Approved]'),
  ...B([
    'Delivery completes only with the student\'s **4-digit OTP**.',
    'GPS must show the rider within about **150–200 m** of the drop point (phone GPS is not exact near tall buildings).',
    'If the student is not reachable: wait 10 minutes, call from the app, take a gate photo.',
  ]),

  H1('10. GPS and battery'),
  ...T(['Rider state', 'Location sent'], [
    ['Busy / offline', 'Never'],
    ['Available, no order', 'Every 30–60 seconds'],
    ['On a Momu order', 'Every 5–10 seconds'],
  ], [2, 3]),
  P('This keeps battery and data use low while giving students and the admin accurate tracking during deliveries.'),

  H1('11. Open questions for this app'),
  ...T(['#', 'Question'], [
    ['4', 'Final pay rates (section 7 is a proposal)'],
    ['22', 'Own bike and fuel? (assumed yes)'],
    ['23', 'Assignment: automatic (proposed), first to accept, or by admin?'],
    ['26', 'Checks: driving licence, Aadhaar, police verification?'],
    ['27', 'Shifts or attendance needed, or free Available/Busy only?'],
  ], [1, 8]),
];

// ───────────────────────── 04 ADMIN PANEL ─────────────────────────
const admin = [
  H1('1. Purpose and users'),
  P('Momu Admin is where the owner runs the business: watching live orders, managing shops and riders, handling complaints, paying out money and changing settings.'),
  ...B([
    'Users: the owner. Later: a support person with limited rights.',
    'Website, best on a laptop; usable on a phone browser for quick checks.',
    'Login by phone OTP plus a second check. Every action is logged.',
  ]),

  H1('2. Screens and modules'),
  ...T(['#', 'Module', 'What it shows and does', 'Pilot?'], [
    ['1', 'Dashboard', 'Today: orders, live orders, sales, Momu earnings, active riders, open complaints, problems needing attention', 'Yes'],
    ['2', '**Live orders**', 'Board of all active orders by status. Red alerts: shop not answering (2 min), no rider (5 min), running late, stuck. Actions: call shop/rider/student, assign rider by hand, cancel with refund.', 'Yes'],
    ['3', 'Shops', 'Add/edit shop, documents (FSSAI, GST, bank), commission per shop, hours, menu (edit for them), pause or remove, reject rate, trust score', 'Yes'],
    ['4', 'Riders', 'Add/edit rider, KYC documents, pay rates, cash held, dues, earnings, pause or remove, trust score', 'Yes'],
    ['5', 'Students', 'Search by phone, order history, trust score, COD on/off, credit, dues, block', 'Yes'],
    ['6', '**Complaints and disputes**', 'One screen per complaint with all evidence: order timeline, shop packing photo, student photo, rider GPS path, OTP result, call log, past history. One-tap decision: refund (and who pays), reject, or warn.', 'Yes'],
    ['7', '**Money**', 'Ledger by account; daily payout list ("Pay today: Shop A ₹2,340, Rider B ₹150"); mark as paid; rider dues received; nightly balance check result', 'Yes'],
    ['8', 'Reports', 'Daily and monthly sales, earnings, shop-wise, rider-wise; GST report (5% food, 18% fees); export to Excel for the CA', 'Yes'],
    ['9', 'Settings', 'Commission default, platform fee, delivery fee by distance, rider pay rates, cancel fee, COD limits, rider cash limit, refund limits, service hours, delivery zone (10 km), no-entry places (campus and hospital boundaries)', 'Yes'],
    ['10', 'Audit log', 'Who changed what and when', 'Yes'],
    ['11', 'Offers and coupons', 'First-order offers, Momu Pass', 'Later'],
    ['12', 'Broadcast messages', 'Send a message to all students, shops or riders', 'Later'],
    ['13', 'Staff accounts', 'Support person with limited rights', 'Later'],
    ['14', 'Live map', 'All riders and orders on one map', 'Later'],
  ], [1, 3, 9, 2]),

  ...FEAT.admin,

  H1('4. The owner\'s daily routine (pilot)'),
  ...T(['When', 'What', 'Time needed'], [
    ['Morning', 'Check last night\'s balance check; pay shops and riders from the payout list by UPI; mark paid; confirm rider dues received', 'about 15–20 minutes'],
    ['Lunch and dinner', 'Watch Live orders; act on red alerts; answer complaints', 'as needed'],
    ['Night (automatic)', 'System closes the day: rider netting, shop balances, payout list, backup, balance check', 'none'],
    ['Weekly', 'Review reports, reject rates, trust scores; send GST data to the CA', 'about 30 minutes'],
  ], [2, 6, 2]),

  H1('5. Money control rules'),
  ...B([
    'Ledger entries are never edited or deleted. A mistake is fixed with a reversing entry, so the history is always complete.',
    'Every refund, fine, manual payout or settings change records who did it and why.',
    'The nightly check compares the ledger with the payment gateway\'s report and the cash received. Any difference is shown on the dashboard.',
    'Changing fees or rates applies only to new orders, never to old ones.',
  ]),

  H1('6. Alerts to the owner\'s phone'),
  ...T(['Alert', 'When'], [
    ['Server down or slow', 'Within about 1 minute'],
    ['Shop not answering', 'After 2 minutes'],
    ['No rider found', 'After 5 minutes'],
    ['Order running very late', '30+ minutes past the promised time'],
    ['Ledger does not balance', 'After the nightly check'],
    ['Rider dues overdue', 'More than one day'],
  ], [2, 3]),

  H1('7. Security'),
  ...B([
    'Only the owner can change money settings, commission, and pay rates.',
    'Documents (Aadhaar, licence) are visible only in the admin panel.',
    'Admin login: OTP plus a second check; automatic logout when idle.',
  ]),

  H1('8. Open questions for the admin side'),
  ...T(['#', 'Question'], [
    ['1–4', 'Final commission, platform fee, delivery fee and rider pay'],
    ['5', 'Monthly earning target for break-even planning'],
    ['7', 'Firm or company registration and GST'],
    ['28', 'Anything else the owner wants to see in the admin panel?'],
    ['29', 'Will there be staff (support person, operations manager)?'],
    ['30', 'Service hours, including late night?'],
  ], [1, 8]),
];

(async () => {
  const docs = [
    ['00 Momu Foods - System Overview.docx', { docNo: '00', title: 'System Overview', subtitle: 'The whole system: business idea, four apps, architecture, money, rules and build phases' }, overview],
    ['01 Momu Foods - Student App.docx', { docNo: '01', title: 'Student App (PWA)', version: 'Draft 0.4', changesLabel: 'Changes in 0.4', changes: 'Detailed feature list added: every feature with an ID and exact rules (11 Dec 2026). 0.3: hostel list removed; delivery uses the customer’s own address and map pin. 0.2: backend approved.', subtitle: 'Screens, ordering, rules and quality targets for the app students use' }, student],
    ['02 Momu Foods - Shop App.docx', { docNo: '02', title: 'Shop App (Momu Partner)', version: 'Draft 0.4', changesLabel: 'Changes in 0.4', changes: 'Detailed feature list added: every feature with an ID and exact rules (11 Dec 2026). 0.3: hostel list removed; delivery uses the customer’s own address and map pin. 0.2: backend approved.', subtitle: 'Screens, order handling, rules and payouts for shop owners' }, shop],
    ['03 Momu Foods - Rider App.docx', { docNo: '03', title: 'Rider App (Momu Rider)', version: 'Draft 0.4', changesLabel: 'Changes in 0.4', changes: 'Detailed feature list added: every feature with an ID and exact rules (11 Dec 2026). 0.3: hostel list removed; delivery uses the customer’s own address and map pin. 0.2: backend approved.', subtitle: 'Screens, order offers, pay, cash netting and delivery proof for riders' }, rider],
    ['04 Momu Foods - Admin Panel.docx', { docNo: '04', title: 'Admin Panel (Momu Admin)', version: 'Draft 0.4', changesLabel: 'Changes in 0.4', changes: 'Detailed feature list added: every feature with an ID and exact rules (11 Dec 2026). 0.3: hostel list removed; delivery uses the customer’s own address and map pin. 0.2: backend approved.', subtitle: 'Live orders, shops, riders, complaints, money and settings for the owner' }, admin],
  ];
  for (const [name, meta, body] of docs) {
    await build(path.join(OUT, name), meta, body);
    console.log('wrote', name);
  }
})();
