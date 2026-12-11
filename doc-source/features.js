// Detailed feature lists for the four apps. Each feature: ID, name, pilot flag, exact rules.
const { P, H1, H2, H3, B, NOTE } = require('./lib');

const F = (id, name, pilot, rules) => [
  H3(`${id} · ${name}`),
  ...B([...rules, `**Pilot:** ${pilot}`]),
];
const intro = (n, prefix) => [
  H1(`${n}. Features in detail`),
  P(`Every feature has an ID (${prefix}-…) so it can be referred to in discussions, in the code and in tests. Each rule below is exact: developers build it as written, and each rule gets a test. Numbers marked **[Proposal]** wait for the owner's decision; all numbers live in Settings (document 05, section 9) and can be changed without new code.`),
];

// ───────────── STUDENT ─────────────
const student = [
  ...intro(4, 'S'),
  H2('4.1 Login and account'),
  ...F('S-AUTH-01', 'Login with phone number and OTP', 'Yes', [
    'Student types a 10-digit Indian mobile number (starting 6–9). +91 is added automatically.',
    'A 6-digit OTP is sent by SMS (while building: shown on screen). It is valid for 5 minutes.',
    '"Resend OTP" appears after 30 seconds; at most 3 OTPs per number in 10 minutes.',
    '5 wrong OTPs lock that number for 15 minutes, with a clear message.',
    'On Android Chrome the OTP is filled in automatically from the SMS where the phone allows it.',
    'A new number creates a new student account; an existing number logs in.',
  ]),
  ...F('S-AUTH-02', 'Stay logged in and log out', 'Yes', [
    'The student stays logged in for 30 days after last use; the app renews the login silently.',
    '"Log out" ends the session on this phone. "Log out from all devices" ends every session.',
    'If the account is blocked or removed, every session ends at once.',
  ]),
  ...F('S-AUTH-03', 'First-time profile', 'Yes', [
    'After the first login: name (required, 2–60 characters), second phone (optional), language.',
    'Must tick "I accept the Terms and Privacy Policy" (links open the full text). The accepted version and time are saved.',
    'The delivery address is asked at the first order, not at signup, so signup stays quick.',
  ]),
  ...F('S-AUTH-04', 'Edit profile', 'Yes', [
    'Name, second phone and language can be changed any time.',
    'The login phone number cannot be changed by the student in the pilot; support changes it after checking (later: self-service with OTP on both numbers).',
  ]),
  ...F('S-AUTH-05', 'Paused or blocked account', 'Yes', [
    'Paused: can log in and see orders, cannot place new orders. Message shows the reason and a support contact.',
    'Blocked: cannot log in; message shows a support contact.',
  ]),
  ...F('S-AUTH-06', 'Delete account', 'Yes', [
    'Account → Delete account → confirm with a fresh OTP.',
    'Not allowed while an order is active (placed to delivered).',
    'Name, phone, addresses and devices are removed or anonymised at once. Orders and money records are kept without personal details for the legal period (document 05, section 11).',
    'Unused Momu credit is lost; the app warns about this before confirming. Unpaid dues stay on record.',
  ]),

  H2('4.2 Delivery addresses'),
  ...F('S-ADDR-01', 'Save several delivery addresses', 'Yes', [
    'A student can save up to 10 addresses [Proposal].',
    'Each address has: label (Hostel, PG, Home or Other), address line (required: building / hostel / PG name, room or flat; 3–150 characters), landmark (optional), note for the rider (optional, up to 200 characters) and a map pin (required).',
    'Add: "Use current location" or search a place; then drag the pin to the exact meeting point. The map shows the pin\'s accuracy circle.',
    'Edit and delete any time. An address used by an active order cannot be deleted or moved until that order ends.',
    'One address is the default. The first saved address becomes the default; the student can choose another.',
  ]),
  ...F('S-ADDR-02', 'Choose the address on Home and at checkout', 'Yes', [
    'The top of the Home screen shows the address in use; tapping it opens the list to switch or add.',
    'Changing the address refreshes shops, delivery times and fees for that place.',
    'At checkout the address in use is shown again with a small map; the student confirms or changes it before paying.',
  ]),
  ...F('S-ADDR-03', 'Location permission', 'Yes', [
    'Location is asked only when the student taps "Use current location", with one line explaining why.',
    'If refused, the student can still search a place and drag the pin by hand.',
  ]),
  ...F('S-ADDR-04', 'Outside the service zone', 'Yes', [
    'If the pin is outside the 10 km zone: "Sorry, we don\'t deliver here yet." The address cannot be saved.',
  ]),
  ...F('S-ADDR-05', 'Pin inside a university or hospital campus [Proposal]', 'Yes, if approved', [
    'Riders cannot enter the universities or the hospital. If the pin is inside a no-entry place marked by the admin, the app shows: "Riders can\'t enter this campus. Please move the pin to the gate or outside where you will meet the rider."',
    'The nearest gates are shown as one-tap choices.',
    'The address cannot be saved with the pin inside the campus.',
  ]),

  H2('4.3 Browsing shops and menus'),
  ...F('S-BRW-01', 'Shop list', 'Yes', [
    'Shows active shops that deliver to the chosen address.',
    'Each shop shows: photo, name, veg-only tag (if all items are veg), delivery time range (e.g. 25–35 min), delivery fee, "Busy" tag when busy.',
    'Open shops first, sorted by delivery time. Closed shops are shown greyed at the bottom with "Opens at 7:00 pm" and cannot be ordered from.',
    'A shop that has reached its maximum open orders shows "Not taking orders right now".',
  ]),
  ...F('S-BRW-02', 'Search', 'Yes', [
    'Search box on Home searches shop names and dish names (at least 2 letters).',
    'Results grouped: Shops, then Dishes (with their shop).',
    'The last 10 searches are kept on the phone and can be cleared.',
  ]),
  ...F('S-BRW-03', 'Filters', 'Yes', [
    'Veg-only switch: hides non-veg items and shops with no veg items. Remembered on the phone.',
    'Category chips (e.g. Thali, Chinese, Snacks, Bakery) from the shops\' menus. More filters later.',
  ]),
  ...F('S-BRW-04', 'Shop menu page', 'Yes', [
    'Shows shop name, open/busy status, delivery time, delivery fee; menu by category with veg/non-veg marks, price, photo and description.',
    'Out-of-stock items are greyed with "Out of stock" and cannot be added. Items removed by the shop are hidden.',
    'A sticky bar shows the cart total from this shop.',
  ]),
  ...F('S-BRW-05', 'Item options', 'Yes', [
    'Items with options (half/full, add-ons) open a sheet. Required groups must be chosen; limits (e.g. "choose up to 3") are enforced.',
    'The price updates as options are chosen.',
  ]),
  ...F('S-BRW-06', 'Delivery time estimate', 'Yes', [
    'Estimate = shop\'s preparation time + rider travel time + Busy extra minutes; shown as a 10-minute range.',
    'If no rider is likely to be free, a note says "Delivery may take longer right now".',
  ]),

  H2('4.4 Cart'),
  ...F('S-CART-01', 'One shop per order', 'Yes', [
    'The cart holds items from one shop only.',
    'Adding an item from another shop shows: "Your cart has items from Shop A. Start a new cart with Shop B?" with buttons [Keep current cart] and [Start new cart]. Start new cart empties the old one.',
  ]),
  ...F('S-CART-02', 'Cart limits', 'Yes', [
    'Quantity per line: 1–50. Order value: up to ₹5,000 [Proposal]. Minimum order value: none in the pilot [Proposal].',
    'The cart is kept on the phone for 24 hours.',
    'When the cart is opened, it is checked against the live menu: changed prices are updated with a notice; out-of-stock items are marked and left out; if the shop has closed, checkout is disabled.',
  ]),
  ...F('S-CART-03', 'Bill', 'Yes', [
    'The bill always comes from the server (never calculated only on the phone) and shows every line: items, packaging, GST on food, delivery fee with GST, platform fee with GST, previous dues, Momu credit used, round-off, total.',
    'Tapping a line explains it (e.g. "Delivery fee depends on distance: 3.4 km").',
  ]),
  ...F('S-CART-04', 'Cooking note', 'Yes', [
    'Optional note to the shop, up to 200 characters (e.g. "less spicy").',
  ]),
  ...F('S-CART-05', 'Momu credit and dues', 'Yes', [
    'Momu credit is applied automatically (the student can switch it off). It never makes the total go below zero.',
    'Unpaid dues (cancel or refusal fees) are added automatically, with the reason shown. They cannot be removed by the student.',
  ]),

  H2('4.5 Checkout and payment'),
  ...F('S-PAY-01', 'Choosing how to pay', 'Yes', [
    'Options: Cash on delivery (COD) and Pay online (UPI, cards).',
    'COD is shown only when allowed: after 1 delivered order, or up to ₹300 for new students; not after a refusal or with a low trust score.',
    'When COD is not allowed, the reason is shown (e.g. "Cash on delivery is available after your first completed order").',
  ]),
  ...F('S-PAY-02', 'Online payment', 'COD first; online in test mode', [
    'The gateway\'s screen opens (UPI apps, cards). The order is sent to the shop only after the payment succeeds.',
    'Payment failed or cancelled: the order is not sent; the student can retry or switch to COD (if allowed).',
    'Payment taken but the app lost the connection: the server checks with the gateway within 5–10 minutes and either places the order or refunds the money automatically. The student sees "Confirming your payment…".',
  ]),
  ...F('S-PAY-03', 'Checks before placing the order', 'Yes', [
    'The server checks again: shop open and taking orders, items in stock, address in the zone, bill unchanged.',
    'If anything changed, the new bill or problem is shown and the student must confirm again.',
    'A double tap or a retry on weak internet never creates two orders (one key per checkout).',
  ]),
  ...F('S-PAY-04', 'Several active orders', 'Yes', [
    'A student can have up to 3 active orders at once [Proposal], from the same or different shops.',
  ]),

  H2('4.6 Tracking an order'),
  ...F('S-ORD-01', 'Live status', 'Yes', [
    'Steps with times: Placed → Accepted (with ready time) → Rider assigned → Ready → Picked up → Delivered.',
    'A push alert at each step; the screen updates live while open.',
    'Shows shop name, items, bill and delivery address.',
  ]),
  ...F('S-ORD-02', 'Delivery OTP', 'Yes', [
    'A 4-digit OTP is shown large on the order screen from the moment the order is placed.',
    'The student tells it to the rider only when receiving the food. The app says: "Share this code only when you get your food."',
  ]),
  ...F('S-ORD-03', 'Calling the rider', 'Yes', [
    'A call button appears once a rider is assigned and disappears when the order is delivered.',
    'Each press is recorded (call log). Real number masking comes later.',
  ]),
  ...F('S-ORD-04', 'Cancelling', 'Yes', [
    'Before the shop accepts: free, full refund (online) and no fee.',
    'After the shop accepts and before pickup: the app warns first: online-paid = no refund; COD = ₹30 cancel fee on the next order [Proposal amount]. The student must confirm and choose a reason.',
    'After pickup: no cancel button; the student can call support.',
  ]),
  ...F('S-ORD-05', 'Approving an item change', 'Yes', [
    'If the shop removes an out-of-stock item, the student gets an alert and has 3 minutes [Proposal] to approve or refuse.',
    'Approve: the order continues without that item; its amount (with GST share) is refunded (credit or original payment).',
    'Refuse or no answer: the whole order is cancelled with a full refund and no fee.',
  ]),
  ...F('S-ORD-06', 'Late orders', 'Yes', [
    'After the promised time the screen shows "Running late" with the latest step.',
    'If delivered 30+ minutes late, Momu credit (₹30 [Proposal]) is added automatically with a message.',
  ]),
  ...F('S-ORD-07', 'Not reachable', 'Yes', [
    'When the rider arrives, the student gets an alert "Your rider is here".',
    'If the student is not reachable for 10 minutes, the order is marked Undelivered. Online-paid: no refund. COD: counts as a refusal (fee and COD blocked). The reason is shown in the order.',
  ]),

  H2('4.7 Order history'),
  ...F('S-HIS-01', 'Past orders', 'Yes', [
    'List of orders, newest first, 20 at a time; each opens to the full detail with bill and timeline.',
  ]),
  ...F('S-HIS-02', 'Reorder', 'Yes', [
    'One tap puts the same items in a new cart at today\'s prices.',
    'Items no longer available are left out with a notice; changed prices are shown.',
  ]),
  ...F('S-HIS-03', 'Bill / receipt', 'Yes', [
    'Each delivered order has a receipt with every line and GST details, viewable and downloadable as PDF. Exact invoice format to be confirmed with the CA (Momu collects GST as the e-commerce operator).',
  ]),

  H2('4.8 Help and complaints'),
  ...F('S-HELP-01', 'Raise a complaint', 'Yes', [
    'Available for 30 minutes after delivery, from the order screen.',
    'Choose the problem: Missing item, Wrong item, Spilled or damaged, Bad quality, Late, Not received, Other. For missing, wrong, spilled and quality a photo is required (camera or gallery).',
    'For missing or wrong items, the student ticks which items.',
    'One open complaint per order. The student sees the status and the decision, and gets an alert when it is decided.',
    'Small refunds come instantly as Momu credit; larger ones go to the bank (3–7 days).',
  ]),
  ...F('S-HELP-02', 'Contact support', 'Yes', [
    'Help screen with a call button and a WhatsApp button to the Momu support number [Open: question 15].',
    'Short answers to common questions (delivery time, cancel rules, refunds, COD).',
  ]),

  H2('4.9 Momu credit and dues'),
  ...F('S-WAL-01', 'Momu credit', 'Yes', [
    'Shows the balance and every addition and use, with the order number.',
    'Credit comes only from refunds, late delivery and offers; it cannot be bought or withdrawn as cash.',
    'Credit does not expire in the pilot [Proposal].',
  ]),
  ...F('S-WAL-02', 'Dues', 'Yes', [
    'Shows any fee owed, with the reason and order number. Dues are collected with the next order.',
  ]),

  H2('4.10 Alerts and the app itself'),
  ...F('S-APP-01', 'Push alerts', 'Yes', [
    'Permission is asked after the first order is placed (not at first open), with one line explaining why.',
    'On iPhone, a short picture guide shows how to add the app to the home screen so alerts work.',
  ]),
  ...F('S-APP-02', 'Install banner', 'Yes', [
    '"Add Momu to your home screen" banner; if dismissed, shown again after 7 days.',
  ]),
  ...F('S-APP-03', 'Weak or no internet', 'Yes', [
    'Shows the last loaded shops and menus with "You are offline". Ordering needs a connection; actions retry automatically when it returns.',
  ]),
  ...F('S-APP-04', 'Language', 'Yes', ['English. Hindi as a second language [Open: question 35].']),
  ...F('S-LATER-01', 'Later features', 'Later', [
    'Ratings and reviews; live rider map; coupons and first-order offers; refer a friend; Momu Pass (free delivery plan); scheduled orders.',
  ]),
];

// ───────────── SHOP ─────────────
const shop = [
  ...intro(5, 'P'),
  H2('5.1 Login and setup'),
  ...F('P-AUTH-01', 'Login with phone and OTP', 'Yes', [
    'Only phone numbers registered by the admin for this shop can log in. Any other number sees "This number is not registered with Momu. Please contact Momu."',
    'OTP rules as for students (6 digits, 5 minutes, resend after 30 seconds, lock after 5 wrong tries).',
  ]),
  ...F('P-AUTH-02', 'Stay logged in', 'Yes', [
    'The counter phone stays logged in for 90 days [Proposal] so the shop never misses orders because of a logout.',
    'When the admin removes a staff phone, that phone is logged out at once.',
  ]),
  ...F('P-AUTH-03', 'Owner and staff', 'Yes', [
    'One owner and up to 5 staff phones per shop [Proposal]. All of them get the new-order alert.',
    'Staff can: accept, reject, mark ready, switch items in/out of stock, use Busy mode.',
    'Only the owner can: change prices and menu items, see earnings and payouts, change opening hours.',
  ]),
  ...F('P-SET-01', 'First-time setup checklist', 'Yes', [
    'On first login a checklist guides: allow notifications, allow the alarm-style alert, turn off battery saving for Momu Partner, allow auto-start (brand-specific picture guide for Xiaomi, Realme, Vivo, Oppo, Samsung), test the alert sound.',
    'The app shows a warning banner whenever one of these settings is turned off later.',
  ]),

  H2('5.2 Shop status'),
  ...F('P-STAT-01', 'Open / Closed', 'Yes', [
    'A big switch on the home screen. Closed shops are shown greyed to students.',
    'Opening is allowed only within the saved opening hours unless the admin allows otherwise [Proposal]. The shop closes automatically at closing time.',
    'Closing does not cancel orders already accepted; they continue normally.',
  ]),
  ...F('P-STAT-02', 'Busy mode', 'Yes', [
    'Busy +15 or +30 minutes, for 30 or 60 minutes. Students see the longer delivery time. Busy mode ends by itself.',
  ]),
  ...F('P-STAT-03', 'Maximum open orders', 'Yes', [
    'Optional limit (1–50). When reached, students see "Not taking orders right now" until an order is picked up.',
  ]),
  ...F('P-STAT-04', 'Auto-close after missed orders [Proposal]', 'Yes', [
    'If 3 orders in a row expire unanswered, the shop is set to Closed, the owner gets an alert and the admin is told. Protects students from a shop that is not watching the phone.',
  ]),

  H2('5.3 Handling orders'),
  ...F('P-ORD-01', 'New order alert', 'Yes', [
    'Full-screen alert with a loud ring that repeats until someone acts, even when the phone is locked or on silent (alarm-style sound channel).',
    'Shows items with options, cooking note, total, and whether the student paid online or pays cash (the shop never collects money from the rider).',
    'The alert goes to all of the shop\'s phones; the first person to act wins and the others see "Accepted by Ramesh".',
    'A 3-minute countdown; no answer = order expires with a full refund to the student, and counts as a missed order.',
  ]),
  ...F('P-ORD-02', 'Accept', 'Yes', [
    'Accept with a preparation time: 10, 15, 20, 30 or 45 minutes (the usual time is pre-selected).',
    'Rider search starts at once so the rider arrives about when the food is ready.',
  ]),
  ...F('P-ORD-03', 'Reject', 'Yes', [
    'Reason required: Item not available, Shop closing, Too busy, Other (with text).',
    'The student gets a full refund. Rejections count towards the reject rate shown to the owner and the admin.',
  ]),
  ...F('P-ORD-04', 'Orders board', 'Yes', [
    'Tabs with counts: New, Preparing, Ready, Picked up. Each card shows order number, items count, time since accepted and the rider\'s name and arrival time.',
    'A card turns red when its preparation time has passed.',
  ]),
  ...F('P-ORD-05', 'Order detail', 'Yes', [
    'Items, options, cooking note, student\'s first name only, payment type, rider name, photo and arrival time.',
    'The shop never sees the student\'s phone number, address or delivery OTP.',
  ]),
  ...F('P-ORD-06', 'Remove an out-of-stock item', 'Yes', [
    'Allowed before Ready. The student is asked to approve (3 minutes). If refused or unanswered, the order is cancelled with a full refund and is not counted as a shop reject.',
    'Removing every item is not allowed; the shop must reject instead.',
  ]),
  ...F('P-ORD-07', 'Need more time [Proposal]', 'Yes', [
    'Once per order, the shop can add 10 minutes. The student and rider are told the new time.',
  ]),
  ...F('P-ORD-08', 'Mark Ready with packing photo', 'Yes', [
    'Tapping Ready opens the camera (gallery not allowed). The photo must show the sealed packet. Retake is allowed.',
    'The photo is shrunk to about 150 KB and uploads in the background; Ready is saved even if the upload is still finishing.',
  ]),
  ...F('P-ORD-09', 'Handover to the rider', 'Yes', [
    'The rider confirms pickup in the rider app; the shop sees the order move to Picked up. The shop can tap "Rider took the order" if the rider forgot.',
  ]),
  ...F('P-ORD-10', 'Shop delivers itself', 'Yes, if allowed for the shop', [
    'Offered when no rider accepts within 5 minutes. The shop\'s own delivery person delivers.',
    'Delivery is completed in the shop app with the student\'s OTP and the phone\'s GPS, the same as a rider.',
    'The rider pay for that order goes to the shop instead [Proposal].',
  ]),
  ...F('P-ORD-11', 'Order history', 'Yes', [
    'Past orders with search by order number and a date filter.',
  ]),

  H2('5.4 Menu'),
  ...F('P-MENU-01', 'Categories', 'Yes', ['Add, rename, reorder and hide categories.']),
  ...F('P-MENU-02', 'Items', 'Yes', [
    'Add or edit: name, price, veg/non-veg, description, photo (camera or gallery, shrunk automatically), category and options.',
    'A price change applies to new orders only; carts already open show the new price at checkout.',
    'Removing an item hides it; past orders keep their copy.',
  ]),
  ...F('P-MENU-03', 'Quick stock switch', 'Yes', [
    'On/off switch next to every item, usable by staff. "Mark all in stock" button for the morning [Proposal].',
  ]),
  ...F('P-MENU-04', 'Admin help with the menu', 'Yes', [
    'The admin can create and edit the menu for the shop (e.g. from a printed menu). Every admin change is in the audit log.',
  ]),

  H2('5.5 Money'),
  ...F('P-MONEY-01', 'Earnings', 'Yes (owner only)', [
    'Today, this week and this month: number of orders, sales, commission, GST on commission, refunds caused by the shop, cancel fees received, net amount.',
  ]),
  ...F('P-MONEY-02', 'Order-by-order breakdown', 'Yes (owner only)', [
    'For every order: food + packaging − commission − GST on commission − refunds = shop share.',
  ]),
  ...F('P-MONEY-03', 'Payouts and statements', 'Yes (owner only)', [
    'Next payout amount and date; past payouts with date and UPI/bank reference; statement for any period as PDF.',
  ]),
  ...F('P-MONEY-04', 'Savings compared with Zomato', 'Yes', [
    '"This month you paid ₹1,200 commission on Momu. The same orders on Zomato would cost about ₹3,400."',
    'Uses an estimated Zomato rate set by the admin (default 25% + GST [Proposal]); clearly labelled as an estimate.',
  ]),
  ...F('P-MONEY-05', 'Commission invoice', 'Yes', [
    'Each month Momu issues a GST tax invoice to the shop for its commission. GST-registered shops use it to claim back the GST. Format to be confirmed with the CA.',
  ]),

  H2('5.6 Complaints, help and profile'),
  ...F('P-CMP-01', 'Complaints about the shop\'s orders', 'Yes', [
    'List of complaints with the student\'s photo and the shop\'s own packing photo. The shop can reply within 24 hours.',
    'The decision and any amount charged to the shop are shown.',
  ]),
  ...F('P-HELP-01', 'Help', 'Yes', ['Call Momu button; "Report a problem" with a short text.']),
  ...F('P-PROF-01', 'Shop profile', 'Yes', [
    'The owner can see the shop details and change opening hours and the usual preparation time.',
    'Name, address, map location, FSSAI, GST and bank details are changed only by the admin (after checking).',
  ]),
  ...F('P-APP-01', 'App updates and language', 'Yes', [
    'If the app is too old, it shows "Please update" with the download link and stops taking orders until updated.',
    'Hindi and English [Open: question 35].',
  ]),
  ...F('P-LATER-01', 'Later features', 'Later', ['Ratings and reviews; bill printer; sales reports (best items, busy hours); offers run by the shop.']),
];

// ───────────── RIDER ─────────────
const rider = [
  ...intro(5, 'R'),
  H2('5.1 Login and setup'),
  ...F('R-AUTH-01', 'Login with phone and OTP', 'Yes', [
    'Only riders registered by the admin can log in; other numbers see "Not registered with Momu".',
    'OTP rules as for students. Stays logged in for 90 days [Proposal].',
  ]),
  ...F('R-AUTH-02', 'Verification pending', 'Yes', [
    'Until the admin verifies the documents (KYC), the rider can log in and see the status but cannot go Available.',
  ]),
  ...F('R-SET-01', 'First-time setup checklist', 'Yes', [
    'Guides: location "Allow all the time", notifications, battery saving off, auto-start (brand-specific picture guide), test the offer sound.',
    'A warning banner appears if any of these is turned off later; going Available is blocked while location is off.',
  ]),

  H2('5.2 Availability'),
  ...F('R-STATE-01', 'Available / Busy / Offline', 'Yes', [
    'One big switch. Going Available needs: verified KYC, not paused, location on, app up to date.',
    'Riders above the cash limit can go Available but get only online-paid orders until they pay their dues.',
    'Busy: no new offers (e.g. while on a Zomato delivery); active Momu orders continue.',
  ]),
  ...F('R-STATE-02', 'Automatic offline [Proposal]', 'Yes', [
    'If no location arrives for 10 minutes while Available, the rider is set to Offline and gets a notification.',
  ]),
  ...F('R-HEAD-01', 'Heading to', 'Yes', [
    'Optional: tap the area the rider is going towards (e.g. NIMS gate, Amity gate, Achrol market). Orders on that route are offered first.',
    'It clears itself after 60 minutes [Proposal] or when the rider taps Clear.',
  ]),

  H2('5.3 Order offers'),
  ...F('R-OFFER-01', 'Offer screen', 'Yes', [
    'Pops up with its own sound and vibration (different from Zomato) and a 30-second countdown.',
    'Shows: shop name and distance from the rider, drop area, total trip distance, pay in ₹, cash to collect (if COD), and badges "On your route" or "Second order on this trip".',
    'Accept or Skip. Skipping or letting it time out has no penalty.',
  ]),
  ...F('R-OFFER-02', 'How many orders at once', 'Yes', [
    'One offer at a time. A rider can carry up to 2 Momu orders at once (batching) [Proposal].',
  ]),

  H2('5.4 Doing a delivery'),
  ...F('R-ORD-01', 'Steps', 'Yes', [
    'Go to shop → Arrived at shop (GPS within 200 m of the shop) → Waiting (shows "Food ready in about X min") → Picked up (only after the shop marked Ready; rider confirms the number of packets) → Go to student → Arrived (GPS) → Deliver.',
    'Each step is one big button; the next step unlocks only when the previous one is done.',
  ]),
  ...F('R-ORD-02', 'Navigation', 'Yes', ['"Navigate" opens Google Maps with the shop or the drop pin as the destination.']),
  ...F('R-ORD-03', 'Calls', 'Yes', [
    'Call shop and Call student buttons only during an active order. The student\'s number is never shown after delivery.',
  ]),
  ...F('R-ORD-04', 'Cash on delivery', 'Yes', [
    'For COD orders the screen shows "Collect ₹307". The rider confirms "Cash collected" before entering the OTP. The amount is added to the cash held.',
  ]),
  ...F('R-ORD-05', 'Delivery OTP', 'Yes', [
    'The rider types the student\'s 4-digit OTP. Wrong OTP: up to 5 tries, then "Call support".',
    'GPS must be within 200 m of the drop pin; if not: "Move closer to the delivery point".',
  ]),
  ...F('R-ORD-06', 'Student not reachable', 'Yes', [
    'After Arrived, a "Can\'t reach student" button starts a 10-minute timer. The rider must call from the app at least twice.',
    'After 10 minutes: take a photo at the spot → Undelivered. The app tells the rider what to do with the food (default: keep it; it is not returned to the shop) [Proposal].',
    'The rider is paid for the trip [Proposal].',
  ]),
  ...F('R-ORD-07', 'Rider cancels after accepting', 'Yes', [
    'Allowed before pickup with a reason (bike problem, emergency, other). The order goes back to dispatch at once. Counted in the trust score.',
    'After pickup the rider cannot cancel; must call support.',
  ]),
  ...F('R-ORD-08', 'Problem at the shop', 'Yes', [
    '"Report problem": shop closed, food not ready after a long wait, wrong packet. The admin is alerted.',
  ]),
  ...F('R-ORD-09', 'Second order on the same trip', 'Yes', [
    'While carrying an order, the rider may get an offer for another order going the same way, with the extra pay shown. Both orders then appear as a list with their own steps.',
  ]),

  H2('5.5 Money'),
  ...F('R-EARN-01', 'Earnings', 'Yes', [
    'Today\'s earnings update after every delivery; list of orders with pay for each; this week\'s total.',
  ]),
  ...F('R-EARN-02', 'Daily netting', 'Yes', [
    'After the nightly close the rider sees the result: earnings − cash held − fines.',
    'If Momu owes the rider: "Momu pays you ₹150" with the payout status and UPI reference once paid.',
    'If the rider owes Momu: "Pay ₹405" with Momu\'s UPI QR code; after paying, the rider enters the UPI reference; the admin confirms.',
  ]),
  ...F('R-CASH-01', 'Cash held', 'Yes', [
    'A bar shows cash held against the limit (₹2,000). Warning at 80%. At the limit, only online-paid offers.',
    'Dues not paid within 24 hours: the rider is paused until paid.',
  ]),
  ...F('R-HIS-01', 'History', 'Yes', ['Past deliveries with date, shop, pay and status.']),

  H2('5.6 Safety, profile and app'),
  ...F('R-HELP-01', 'Help and SOS', 'Yes', [
    'Call Momu; report accident; call emergency contact. An accident report alerts the admin with the rider\'s last location.',
  ]),
  ...F('R-PROF-01', 'Profile', 'Yes', [
    'Shows photo, documents and their status, bike number, UPI ID. Changes are made by the admin after checking.',
  ]),
  ...F('R-LOC-01', 'Location use', 'Yes', [
    'Location is sent only while Available or on a Momu order: every 45 seconds when waiting, every 7 seconds during a delivery [Proposal]. Never while Busy or Offline.',
  ]),
  ...F('R-APP-01', 'App updates and language', 'Yes', [
    'Too-old apps must update before going Available. Hindi and English [Open: question 35].',
  ]),
  ...F('R-LATER-01', 'Later features', 'Later', ['Ratings from students; weekly bonuses; shift planning; in-app chat.']),
];

// ───────────── ADMIN ─────────────
const admin = [
  ...intro(3, 'A'),
  H2('3.1 Login and roles'),
  ...F('A-AUTH-01', 'Secure login', 'Yes', [
    'Phone OTP plus a 6-digit code from an authenticator app (e.g. Google Authenticator).',
    'Logged out after 30 minutes without activity. Only admin and support roles can log in.',
  ]),
  ...F('A-AUTH-02', 'Roles', 'Owner only in the pilot; support later', [
    'Owner admin: everything.',
    'Support (later): see orders, call people, decide complaints up to ₹300 [Proposal], pause riders; cannot change settings, commission, pay rates or payouts.',
  ]),

  H2('3.2 Live operations'),
  ...F('A-DASH-01', 'Dashboard', 'Yes', [
    'Today: orders (placed, delivered, cancelled), sales, Momu revenue, active riders, open shops, open complaints, money waiting to be paid out. Updates live.',
  ]),
  ...F('A-LIVE-01', 'Live orders board', 'Yes', [
    'All active orders by status with filters (shop, rider, area). Red alerts with a sound: shop not answering after 2 minutes, no rider after 5 minutes, late by 15+ minutes, stuck in a status too long.',
  ]),
  ...F('A-LIVE-02', 'Assign a rider by hand', 'Yes', [
    'List of available riders sorted by distance to the shop, with their cash held and current orders. The chosen rider gets the offer.',
  ]),
  ...F('A-LIVE-03', 'Cancel or refund an order', 'Yes', [
    'Reason required; choose refund type (credit or bank) and who pays (shop, rider, Momu). Written to the audit log.',
  ]),
  ...F('A-LIVE-04', 'Contact anyone', 'Yes', ['Call buttons for the shop, rider and student of any order.']),

  H2('3.3 Shops, riders and students'),
  ...F('A-SHOP-01', 'Add a shop', 'Yes', [
    'Form: name, address, map pin, area, FSSAI number and photo, GST number, owner phone, staff phones, bank or UPI, commission, packaging charge, opening hours, usual preparation time, documents, signed agreement.',
    'The shop stays Pending until FSSAI is entered and the payout account is verified (₹1 test transfer); then the admin activates it.',
    'The admin shows the shop owner a QR code to install the app.',
  ]),
  ...F('A-SHOP-02', 'Manage shops', 'Yes', [
    'Edit details, pause (with a reason shown to the shop), remove; edit the menu on their behalf; see reject rate, average preparation time, complaints and trust score.',
  ]),
  ...F('A-RID-01', 'Add a rider', 'Yes', [
    'Form: name, phone, photo, driving licence, Aadhaar (last 4 digits + document), bike number, UPI ID, emergency contact, cash limit, signed agreement.',
    'KYC pending until the admin verifies the documents. QR code to install the app.',
  ]),
  ...F('A-RID-02', 'Manage riders', 'Yes', [
    'Pause and unpause with a reason; see live location, today\'s orders, cash held, dues, settlements and trust score.',
  ]),
  ...F('A-STU-01', 'Students', 'Yes', [
    'Search by phone or order number; see orders, trust score, credit and dues.',
    'Switch COD on or off; add or remove credit (reason required); block or unblock.',
  ]),
  ...F('A-PLACE-01', 'Zone, areas and no-entry places', 'Yes', [
    'Map editor: the 10 km zone, areas for "Heading to", and no-entry campus and hospital boundaries with their gates [Proposal].',
  ]),

  H2('3.4 Complaints'),
  ...F('A-CMP-01', 'Complaints queue', 'Yes', [
    'Oldest first. Each complaint shows all evidence: timeline, packing photo, student photo, rider GPS path, OTP result, call log, history of the student, shop and rider.',
    'One-tap decision: approve (amount, refund type, who pays) or reject (reason). The student and shop are told automatically.',
    'Complaints the rules decide automatically are listed for review.',
  ]),

  H2('3.5 Money'),
  ...F('A-MONEY-01', 'Daily payout list', 'Yes', [
    'Every morning: who to pay today (shops and riders), how much, and their UPI or bank details. The owner pays from the bank app and marks each line paid with the UPI reference.',
  ]),
  ...F('A-MONEY-02', 'Rider dues', 'Yes', ['List of rider UPI payments waiting for confirmation; confirm or reject (e.g. wrong reference).']),
  ...F('A-MONEY-03', 'Ledger and checks', 'Yes', [
    'See any account\'s entries and balance; trial balance (must be zero); last night\'s check result with any differences.',
  ]),
  ...F('A-MONEY-04', 'Manual adjustment', 'Yes', [
    'For rare corrections only: a reversing or adjusting entry with a reason, confirmed with a fresh OTP. Never edits old entries.',
  ]),
  ...F('A-MONEY-05', 'GST and accounts', 'Yes', [
    'Monthly GST report (5% food, 18% delivery, 18% platform fee, 18% commission), commission invoices to shops, all as Excel for the CA.',
  ]),

  H2('3.6 Reports, settings and records'),
  ...F('A-REP-01', 'Reports', 'Yes', [
    'Daily and monthly summary; shop-wise; rider-wise; busiest hours; area-wise orders. Excel export.',
  ]),
  ...F('A-SET-01', 'Settings', 'Yes', [
    'Edit every setting within its allowed range (document 05, section 9). Changes apply to new orders only and are written to the audit log with old and new value.',
  ]),
  ...F('A-SET-02', 'Fee and pay rules', 'Yes', [
    'Delivery fee slabs and rider pay rules are edited as a new version with a start time; old orders keep the version they used.',
  ]),
  ...F('A-SET-03', 'Rain mode', 'Yes', ['One switch to add the rain bonus for riders while it is raining.']),
  ...F('A-SET-04', 'App versions', 'Yes', ['Set the minimum and latest version and the download link for each app.']),
  ...F('A-AUD-01', 'Audit log', 'Yes', ['Who changed what and when, with filters. Cannot be edited or deleted.']),
  ...F('A-ALERT-01', 'Alerts on the owner\'s phone', 'Yes', [
    'The admin panel can be added to the owner\'s phone home screen and sends push alerts for red events (server down, shop not answering, no rider, ledger difference).',
  ]),
  ...F('A-LATER-01', 'Later features', 'Later', ['Broadcast messages; offers and coupons; staff accounts; live map of all riders; menu import from a spreadsheet.']),
];

module.exports = { student, shop, rider, admin };
