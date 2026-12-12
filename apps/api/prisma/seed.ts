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

async function main() {
    // 3. Start clean, so running the seed twice doesn't create duplicates.
    //    Delete children (menu items) before parents (shops).
    await prisma.menuItem.deleteMany();
    await prisma.shop.deleteMany();

    // 4. One shop + its menu in a single command.
    //    "menuItems: { create: [...] }" means: make these items AND link them to this shop.
    await prisma.shop.create({
        data: {
            name: 'Annapurna Bhojnalaya',
            addressText: 'Near Amity Gate 2, Achrol',
            packagingPaise: rs(15),
            isOpen: true,
            menuItems: {
                create: [
                    { name: 'Veg thali', pricePaise: rs(120), isVeg: true },
                    { name: 'Special thali', pricePaise: rs(160), isVeg: true },
                    { name: 'Dal baati churma', pricePaise: rs(140), isVeg: true, inStock: false },
                    { name: 'Paneer butter masala', pricePaise: rs(150), isVeg: true },
                    { name: 'Paneer roll', pricePaise: rs(70), isVeg: true },
                    { name: 'Egg roll', pricePaise: rs(60), isVeg: false, inStock: false },
                    { name: 'Cold coffee', pricePaise: rs(60), isVeg: true },
                ],
            },
        }
    });



    await prisma.shop.create({
        data: {
            name: 'Shree Chai Point',
            addressText: 'Shop no 143, opposite UCO bank Achrol',
            packagingPaise: rs(15),
            isOpen: true,
            menuItems: {
                create: [
                    { name: 'Special tea', pricePaise: rs(20), isVeg: true },
                    { name: 'Ginger tea', pricePaise: rs(25), isVeg: true },
                    { name: 'Corn sandwich', pricePaise: rs(80), isVeg: true, inStock: false },
                    { name: 'Paneer sandwich', pricePaise: rs(120), isVeg: true },
                    { name: 'Paneer roll', pricePaise: rs(70), isVeg: true },
                    { name: 'Egg roll', pricePaise: rs(90), isVeg: false, inStock: false },
                    { name: 'Cold coffee', pricePaise: rs(80), isVeg: true}
                ]
            },
        }
    })

    // 5. Print how many rows exist, so you know it worked.
    const shops = await prisma.shop.count();
    const items = await prisma.menuItem.count();
    console.log(`Seeded ${shops} shops and ${items} menu items.`);
}

// 6. Run main(). If anything fails, show the error. Always close the connection at the end.
main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());