import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { TERMS_VERSION } from '@momu/shared';
import { PrismaClient } from '../src/generated/prisma/client';

// 1. Load DATABASE_URL from the .env at the top of the repo.
config({ path: '../../.env' });

// 2. Open the connection. PrismaPg is the "plug" for PostgreSQL.
const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Money is in paise: ₹120 = 12000. This helper saves typing "* 100" everywhere.
const rs = (rupees: number) => rupees * 100;

// All phone numbers here are FAKE test numbers (+91 90000 000xx). Never put real ones in the repo.
const PHONES = {
    student: '+919000000001',
    annapurnaOwner: '+919000000011',
    annapurnaStaff: '+919000000012',
    chaiOwner: '+919000000021',
    momoOwner: '+919000000022',
};

// Approximate test map points near the Amity campus and Achrol (Amity: 27.1764 N, 75.9568 E,
// from Wikipedia). Real shop pins are set by the admin when a shop joins.
const PINS = {
    annapurna: { lat: 27.1781, lng: 75.9549 }, // near Amity Gate 2
    chai: { lat: 27.199, lng: 75.974 }, // Achrol market
    momo: { lat: 27.1985, lng: 75.9735 }, // Achrol market, near the UCO bank
};

// FAKE test riders (+91 90000 0003x). R-03 is still waiting for document checks,
// so the app can show "verification pending".
const RIDERS = [
    { phone: '+919000000031', name: 'Sunil Test', code: 'R-01', kycStatus: 'verified' as const },
    { phone: '+919000000032', name: 'Vikas Test', code: 'R-02', kycStatus: 'verified' as const },
    { phone: '+919000000033', name: 'Ajay Test', code: 'R-03', kycStatus: 'pending' as const },
];

// The pilot service area (doc 05 "zones"): 10 km around a centre between Achrol and the
// universities. Doc 05 says the real centre is still "to be measured"; this one is only the
// midpoint of the two test shop pins. The admin will set the real one.
const PILOT_ZONE = { name: 'Achrol–Amity–NIMS', centerLat: 27.1886, centerLng: 75.9645, radiusM: 10_000 };

// Saved addresses for the test student (doc 01 S-ADDR-01). Fake places near the test shops.
const STUDENT_ADDRESSES = [
    {
        label: 'hostel' as const,
        addressLine: 'Test Boys Hostel B, room 214',
        landmark: 'Outside Amity Gate 2',
        note: 'Meet at Gate 2, riders cannot enter the campus',
        lat: 27.1779,
        lng: 75.9552,
        isDefault: true,
    },
    {
        label: 'pg' as const,
        addressLine: 'Shiv Test PG, 2nd floor, room 6',
        landmark: 'Behind Achrol bus stand',
        lat: 27.1975,
        lng: 75.9722,
        isDefault: false,
    },
];

// "Heading to" areas (doc 03 R-HEAD-01). The names come from the prototype and are samples;
// centres and sizes are rough test values. The admin sets the real list later.
const AREAS = [
    { name: 'Amity side', lat: 27.1764, lng: 75.9568, radiusM: 1500, sort: 1 },
    { name: 'NIMS side', lat: 27.2265, lng: 75.9902, radiusM: 1500, sort: 2 },
    { name: 'Achrol market', lat: 27.2012, lng: 75.9768, radiusM: 800, sort: 3 },
    { name: 'Towards Jaipur', lat: 27.15, lng: 75.93, radiusM: 3000, sort: 4 },
];

type SeedItem = { name: string; price: number; isVeg?: boolean; inStock?: boolean; description?: string };

/**
 * The third test shop, a momo shop (added 16 Dec 2026). It is also added by topUp() to databases
 * that already have data, so the test server gets it without a wipe. Fake numbers only.
 */
const MOMO_SHOP = {
    name: 'Raghu Momo Point (Direct from home)',
    phone: '+919000000103',
    addressText: 'Shop 9895, opposite UCO bank, Achrol',
    packaging: 10,
    owner: { phone: PHONES.momoOwner, name: 'Raghu Test' },
    menu: {
        'Veg momos': [
            { name: 'Veg steamed momos', price: 60, description: 'Cabbage, carrot and onion filling, with red chutney and mayo' },
            { name: 'Veg fried momos', price: 70, description: 'Steamed, then fried golden' },
            { name: 'Paneer steamed momos', price: 80, description: 'Paneer, onion and coriander filling' },
            { name: 'Veg kurkure momos', price: 90, description: 'Crunchy cornflake coating' },
            { name: 'Veg tandoori momos', price: 110, description: 'Tossed in tandoori masala, roasted in the oven' },
        ],
        'Non-veg momos': [
            { name: 'Chicken steamed momos', price: 90, isVeg: false, description: 'Minced chicken, ginger and garlic' },
            { name: 'Chicken fried momos', price: 100, isVeg: false },
            { name: 'Chicken kurkure momos', price: 120, isVeg: false, description: 'Crunchy cornflake coating' },
            { name: 'Chicken tandoori momos', price: 140, isVeg: false, description: 'Roasted with tandoori masala' },
            { name: 'Chicken cheese momos', price: 130, isVeg: false, inStock: false },
        ],
        'Darjeeling special': [
            { name: 'Darjeeling veg jhol momos', price: 90, description: 'Steamed momos in a spicy tomato and sesame soup (jhol)' },
            { name: 'Darjeeling chicken jhol momos', price: 120, isVeg: false, description: 'Chicken momos in jhol' },
            { name: 'Veg kothey momos', price: 90, description: 'Pan-fried on one side, soft on the other' },
            { name: 'Chilli paneer momos', price: 110, description: 'Fried momos tossed with peppers in chilli sauce' },
            { name: 'Chilli chicken momos', price: 130, isVeg: false, description: 'Fried chicken momos in chilli sauce' },
        ],
        Extras: [
            { name: 'Veg thukpa', price: 90, description: 'Tibetan noodle soup with vegetables' },
            { name: 'Clear veg soup', price: 40, description: 'Light hot soup, goes with steamed momos' },
            { name: 'Extra red chutney', price: 10 },
            { name: 'Extra mayo dip', price: 15 },
            { name: 'Cold drink (250 ml)', price: 25 },
        ],
    } as Record<string, SeedItem[]>,
};

/** Plate size on the plain momos of the momo shop (doc 01 S-BRW-05): choose 1. */
const MOMO_PLATE = { name: 'Plate', minSelect: 1, maxSelect: 1, choices: [['6 pieces', 0], ['10 pieces', 40]] as [string, number][] };
const MOMO_PLATE_ITEMS = ['Veg steamed momos', 'Veg fried momos', 'Paneer steamed momos', 'Chicken steamed momos', 'Chicken fried momos'];

/** Makes a shop with its owner (and staff), categories and items in one go. */
async function createShop(shop: {
    name: string;
    phone: string;
    addressText: string;
    pin: { lat: number; lng: number };
    packaging: number;
    owner: { phone: string; name: string };
    staff?: { phone: string; name: string };
    menu: Record<string, SeedItem[]>; // category name -> items
}) {
    const owner = await prisma.user.create({
        data: { phone: shop.owner.phone, name: shop.owner.name, role: 'shop_owner' },
    });
    const staff = shop.staff
        ? await prisma.user.create({ data: { phone: shop.staff.phone, name: shop.staff.name, role: 'shop_staff' } })
        : null;

    const created = await prisma.shop.create({
        data: {
            name: shop.name,
            phone: shop.phone,
            addressText: shop.addressText,
            lat: shop.pin.lat,
            lng: shop.pin.lng,
            packagingPaise: rs(shop.packaging),
            status: 'active', // in real life the admin activates a shop after checking FSSAI
            isOpen: true,
            staff: {
                create: [
                    { userId: owner.id, staffRole: 'owner' },
                    ...(staff ? [{ userId: staff.id, staffRole: 'staff' as const }] : []),
                ],
            },
        },
    });

    // Categories in order; each one creates its own items.
    let sort = 0;
    for (const [categoryName, items] of Object.entries(shop.menu)) {
        await prisma.menuCategory.create({
            data: {
                shopId: created.id,
                name: categoryName,
                sort: sort++,
                items: {
                    create: items.map((it, i) => ({
                        shopId: created.id,
                        name: it.name,
                        description: it.description,
                        pricePaise: rs(it.price),
                        isVeg: it.isVeg ?? true,
                        inStock: it.inStock ?? true,
                        sort: i,
                    })),
                },
            },
        });
    }
}

/**
 * Adds test data that came after the first seed, without touching anything else:
 * map points for the two test shops (only if they have none), the test riders, the "Heading to"
 * areas, the pilot zone, sample item options and the test student's saved addresses and accepted terms (only if they have none).
 * Safe to run any number of times, also on the test server's existing data.
 */
/** Item name -> one option group: [choice name, extra rupees]. */
const SAMPLE_OPTIONS: [string, { name: string; minSelect: number; maxSelect: number; choices: [string, number][] }][] = [
    ['Paneer roll', { name: 'Size', minSelect: 1, maxSelect: 1, choices: [['Regular', 0], ['Large', 30]] }],
    ['Cold coffee', { name: 'Add-ons', minSelect: 0, maxSelect: 2, choices: [['Ice cream', 25], ['Chocolate syrup', 15], ['Extra shot', 20]] }],
];

async function topUp() {
    await prisma.zone.upsert({ where: { name: PILOT_ZONE.name }, update: {}, create: PILOT_ZONE });

    const student = await prisma.user.findUnique({ where: { phone: PHONES.student } });
    if (student?.role === 'student' && (await prisma.address.count({ where: { userId: student.id } })) === 0) {
        await prisma.address.createMany({ data: STUDENT_ADDRESSES.map((a) => ({ ...a, userId: student.id })) });
    }
    // The test student has already accepted the current terms, so the app goes straight to Home.
    // (Any other number gets the first-time profile screen.)
    if (student?.role === 'student' && (await prisma.consent.count({ where: { userId: student.id } })) === 0) {
        await prisma.consent.createMany({
            data: (['terms', 'privacy'] as const).map((kind) => ({ userId: student.id, kind, docVersion: TERMS_VERSION })),
        });
    }

    // The momo shop came after the first seed: add it (with its owner) if it isn't there yet.
    if (!(await prisma.shop.findFirst({ where: { phone: MOMO_SHOP.phone } }))) {
        const ownerTaken = await prisma.user.findUnique({ where: { phone: MOMO_SHOP.owner.phone } });
        if (ownerTaken) console.warn(`${MOMO_SHOP.owner.phone} is already used: test shop "${MOMO_SHOP.name}" skipped.`);
        else await createShop({ ...MOMO_SHOP, pin: PINS.momo });
    }

    const shopPins: [string, { lat: number; lng: number }][] = [
        ['+919000000101', PINS.annapurna],
        ['+919000000102', PINS.chai],
        [MOMO_SHOP.phone, PINS.momo],
    ];
    for (const [phone, pin] of shopPins) {
        await prisma.shop.updateMany({ where: { phone, lat: null }, data: pin });
    }

    await prisma.area.createMany({ data: AREAS, skipDuplicates: true }); // never changes existing areas

    // Sample options (doc 01 S-BRW-05): two items of each of the first two test shops, and the plate size
    // on the momo shop's plain momos; only if the item never had any.
    const sampleOptions: [string, string, (typeof SAMPLE_OPTIONS)[number][1]][] = [
        ...shopPins.slice(0, 2).flatMap(([phone]) => SAMPLE_OPTIONS.map(([item, group]) => [phone, item, group] as [string, string, typeof group])),
        ...MOMO_PLATE_ITEMS.map((item) => [MOMO_SHOP.phone, item, MOMO_PLATE] as [string, string, typeof MOMO_PLATE]),
    ];
    for (const [phone, itemName, group] of sampleOptions) {
        const item = await prisma.menuItem.findFirst({
            where: { name: itemName, shop: { phone } },
            include: { _count: { select: { optionGroups: true } } },
        });
        if (!item || item._count.optionGroups > 0) continue;
        await prisma.optionGroup.create({
            data: {
                itemId: item.id,
                name: group.name,
                minSelect: group.minSelect,
                maxSelect: group.maxSelect,
                choices: { create: group.choices.map(([name, rupees], sort) => ({ name, pricePaise: rupees * 100, sort })) },
            },
        });
    }

    for (const r of RIDERS) {
        const existing = await prisma.user.findUnique({ where: { phone: r.phone } });
        if (existing && existing.role !== 'rider') {
            console.warn(`${r.phone} is already used by a ${existing.role}: test rider ${r.code} skipped.`);
            continue;
        }
        const user = existing ?? (await prisma.user.create({ data: { phone: r.phone, name: r.name, role: 'rider' } }));
        const n = r.phone.slice(-2);
        await prisma.rider.upsert({
            where: { userId: user.id },
            update: {}, // never undo changes made since (e.g. by the admin)
            create: {
                userId: user.id,
                code: r.code,
                kycStatus: r.kycStatus,
                bikeNo: `RJ14 TS 00${n}`,
                dlNo: `TEST-DL-00${n}`,
                upiId: `test.rider${n}@upi`,
                emergencyPhone: `+9190000001${n}`,
            },
        });
    }
}

async function main() {
    // On the test server (SEED_IF_EMPTY=1, run on every deploy) only fill an empty database,
    // so friends' test orders are not wiped each time the code is updated.
    if (process.env.SEED_IF_EMPTY === '1' && (await prisma.user.count()) > 0) {
        await topUp();
        console.log('Database already has data: full seed skipped; momo shop, test riders, areas, shop pins, zone and student addresses checked.');
        return;
    }

    // 3. Start clean, so running the seed twice doesn't create duplicates.
    //    Delete children before parents (orders before shops, items before categories ...).
    //    Money, complaints and photos first, in one TRUNCATE: ledger rows refuse DELETE (they are
    //    insert-only, doc 05), and dues, credits and complaints point at orders.
    await prisma.$executeRawUnsafe(
        'TRUNCATE payout_lines, payouts, account_balances, ledger_entries, ledger_transactions, ledger_accounts, ' +
            'order_files, complaints, files, student_credits, student_dues RESTART IDENTITY',
    );
    await prisma.dispatchOffer.deleteMany();
    await prisma.deliveryCheck.deleteMany();
    await prisma.orderEvent.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.orderCounter.deleteMany();
    await prisma.session.deleteMany();
    await prisma.pushSubscription.deleteMany();
    await prisma.studentDue.deleteMany();
    await prisma.problemReport.deleteMany();
    await prisma.consent.deleteMany();
    await prisma.address.deleteMany();
    await prisma.zone.deleteMany();
    await prisma.rider.deleteMany();
    await prisma.area.deleteMany();
    await prisma.shopStaff.deleteMany();
    await prisma.optionChoice.deleteMany();
    await prisma.optionGroup.deleteMany();
    await prisma.menuItem.deleteMany();
    await prisma.menuCategory.deleteMany();
    await prisma.shop.deleteMany();
    await prisma.user.deleteMany();

    // 4. A test student who can log in to the student app.
    await prisma.user.create({ data: { phone: PHONES.student, name: 'Rohit Test', role: 'student' } });

    // 5. Shops, with the categories from the Shop-Menu prototype.
    await createShop({
        name: 'Annapurna Bhojnalaya',
        phone: '+919000000101',
        addressText: 'Near Amity Gate 2, Achrol',
        pin: PINS.annapurna,
        packaging: 15,
        owner: { phone: PHONES.annapurnaOwner, name: 'Ramesh Test' },
        staff: { phone: PHONES.annapurnaStaff, name: 'Suresh Test' },
        menu: {
            Thali: [
                { name: 'Veg thali', price: 120, description: '4 roti, dal, sabzi, rice and salad' },
                { name: 'Special thali', price: 160 },
                { name: 'Dal baati churma', price: 140, inStock: false },
            ],
            Rolls: [
                { name: 'Paneer roll', price: 70 },
                { name: 'Egg roll', price: 60, isVeg: false, inStock: false },
            ],
            'Sabzi and curry': [{ name: 'Paneer butter masala', price: 150 }],
            Drinks: [{ name: 'Cold coffee', price: 60 }],
        },
    });

    await createShop({
        name: 'Shree Chai Point',
        phone: '+919000000102',
        addressText: 'Shop no 143, opposite UCO bank Achrol',
        pin: PINS.chai,
        packaging: 15,
        owner: { phone: PHONES.chaiOwner, name: 'Mahesh Test' },
        menu: {
            Tea: [
                { name: 'Special tea', price: 20 },
                { name: 'Ginger tea', price: 25 },
            ],
            Sandwiches: [
                { name: 'Corn sandwich', price: 80, inStock: false },
                { name: 'Paneer sandwich', price: 120 },
            ],
            Rolls: [
                { name: 'Paneer roll', price: 70 },
                { name: 'Egg roll', price: 90, isVeg: false, inStock: false },
            ],
            Drinks: [{ name: 'Cold coffee', price: 80 }],
        },
    });

    await createShop({ ...MOMO_SHOP, pin: PINS.momo });

    // 6. Test riders, the pilot zone, the student's addresses (anything added after the first seed).
    await topUp();

    // 7. Print how many rows exist, so you know it worked.
    const [users, riders, shops, categories, items, addresses] = await Promise.all([
        prisma.user.count(),
        prisma.rider.count(),
        prisma.shop.count(),
        prisma.menuCategory.count(),
        prisma.menuItem.count(),
        prisma.address.count(),
    ]);
    console.log(`Seeded ${users} users (${riders} riders), ${shops} shops, ${categories} categories, ${items} menu items and ${addresses} saved addresses.`);
    console.log('Test logins (OTP is printed in the API console):');
    console.log(`  student app:  ${PHONES.student}`);
    console.log(`  rider app:    ${RIDERS.map((r) => `${r.phone} (${r.code}${r.kycStatus === 'pending' ? ', documents pending' : ''})`).join(', ')}`);
    console.log(`  partner app:  ${PHONES.annapurnaOwner} (Annapurna owner), ${PHONES.annapurnaStaff} (Annapurna staff), ${PHONES.chaiOwner} (Shree Chai owner), ${PHONES.momoOwner} (Raghu Momo owner)`);
}

// 8. Run main(). If anything fails, show the error. Always close the connection at the end.
main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
