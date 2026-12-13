import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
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
};

type SeedItem = { name: string; price: number; isVeg?: boolean; inStock?: boolean; description?: string };

/** Makes a shop with its owner (and staff), categories and items in one go. */
async function createShop(shop: {
    name: string;
    phone: string;
    addressText: string;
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

async function main() {
    // On the test server (SEED_IF_EMPTY=1, run on every deploy) only fill an empty database,
    // so friends' test orders are not wiped each time the code is updated.
    if (process.env.SEED_IF_EMPTY === '1' && (await prisma.user.count()) > 0) {
        console.log('Database already has data: seed skipped.');
        return;
    }

    // 3. Start clean, so running the seed twice doesn't create duplicates.
    //    Delete children before parents (orders before shops, items before categories ...).
    await prisma.orderEvent.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.orderCounter.deleteMany();
    await prisma.session.deleteMany();
    await prisma.shopStaff.deleteMany();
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

    // 6. Print how many rows exist, so you know it worked.
    const [users, shops, categories, items] = await Promise.all([
        prisma.user.count(),
        prisma.shop.count(),
        prisma.menuCategory.count(),
        prisma.menuItem.count(),
    ]);
    console.log(`Seeded ${users} users, ${shops} shops, ${categories} categories and ${items} menu items.`);
    console.log('Test logins (OTP is printed in the API console):');
    console.log(`  student app:  ${PHONES.student}`);
    console.log(`  partner app:  ${PHONES.annapurnaOwner} (Annapurna owner), ${PHONES.annapurnaStaff} (Annapurna staff), ${PHONES.chaiOwner} (Shree Chai owner)`);
}

// 7. Run main(). If anything fails, show the error. Always close the connection at the end.
main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
