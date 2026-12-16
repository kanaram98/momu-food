/**
 * Places a TEST order as the fake student (+91 90000 00001), so shop and rider screens can be
 * tried without the student app. Works only when the API shows OTPs on screen (OTP_MODE=screen):
 * the test server on Render, or your PC with OTP_MODE=screen in .env.
 *
 *   pnpm --filter @momu/api test-order                       (your PC, http://localhost:3000)
 *   pnpm --filter @momu/api test-order -- --api https://momu-api-ymfk.onrender.com
 *   options: --shop annapurna|chai|momo   --to amity|achrol|nims   --cash (default; online comes later)
 *
 * It prints the order number and the 4-digit delivery code the student would tell the rider.
 */

// Approximate test drop points (see prisma/seed.ts). Fake addresses only.
const DROPS = {
  amity: { line: 'Lane behind Amity Gate 2, room 12 (TEST)', landmark: 'Tea stall', pin: { lat: 27.1752, lng: 75.9601 } },
  achrol: { line: 'Achrol market, near bus stop (TEST)', landmark: 'Bus stop', pin: { lat: 27.2012, lng: 75.9768 } },
  nims: { line: 'Outside NIMS main gate (TEST)', landmark: 'Main gate', pin: { lat: 27.2265, lng: 75.9902 } },
} as const;
const SHOPS = { annapurna: 'Annapurna', chai: 'Shree Chai', momo: 'Raghu Momo' } as const;
const STUDENT = '9000000001';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const api = arg('api', 'http://localhost:3000').replace(/\/$/, '') + '/v1';
const shopKey = arg('shop', 'annapurna') as keyof typeof SHOPS;
const dropKey = arg('to', 'amity') as keyof typeof DROPS;
if (!SHOPS[shopKey]) throw new Error(`--shop must be one of: ${Object.keys(SHOPS).join(', ')}`);
if (!DROPS[dropKey]) throw new Error(`--to must be one of: ${Object.keys(DROPS).join(', ')}`);

async function call<T>(path: string, body?: unknown, token?: string): Promise<T> {
  const res = await fetch(api + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T & { message?: unknown };
  if (!res.ok) throw new Error(`${path}: ${res.status} ${JSON.stringify(data.message ?? data)}`);
  return data;
}

async function main() {
  console.log(`API: ${api}  (a sleeping test server can take about a minute to wake up)`);

  const otp = await call<{ demoCode?: string }>('/auth/otp/request', { phone: STUDENT, app: 'student' });
  if (!otp.demoCode) throw new Error('This API does not show OTPs on screen. Use the test server, or set OTP_MODE=screen');
  const { token } = await call<{ token: string }>('/auth/otp/verify', { phone: STUDENT, app: 'student', code: otp.demoCode });

  const shops = await call<{ id: string; name: string; isOpen: boolean }[]>('/shops');
  const shop = shops.find((s) => s.name.startsWith(SHOPS[shopKey]));
  if (!shop) throw new Error(`Shop "${SHOPS[shopKey]}" not found`);
  if (!shop.isOpen) throw new Error(`${shop.name} is closed. Open it in the shop app first`);

  type Item = { id: string; name: string; inStock: boolean; optionGroups?: { minSelect: number }[] };
  const menu = await call<{ categories: { items: Item[] }[] }>(`/shops/${shop.id}`);
  // The first item in stock that needs no choice (e.g. not momos with "Plate: 6 or 10 pieces").
  const item = menu.categories
    .flatMap((c) => c.items)
    .find((i) => i.inStock && !(i.optionGroups ?? []).some((g) => g.minSelect > 0));
  if (!item) throw new Error(`${shop.name} has nothing in stock`);

  const order = await call<{ orderNo: string; grandTotalPaise: number; tripMeters: number | null; deliveryCode: string }>(
    '/orders',
    {
      shopId: shop.id,
      items: [{ menuItemId: item.id, qty: 1 }],
      paymentMethod: 'cod',
      idempotencyKey: `test-${Date.now()}`,
      drop: DROPS[dropKey],
      note: 'TEST order from scripts/test-order.ts',
    },
    token,
  );

  console.log('');
  console.log(`Order ${order.orderNo} placed at ${shop.name}: 1 x ${item.name}`);
  console.log(`  Cash to collect:  ₹${(order.grandTotalPaise / 100).toFixed(2)}`);
  console.log(`  Shop to drop:     ${order.tripMeters == null ? 'unknown (shop has no map point)' : `${(order.tripMeters / 1000).toFixed(1)} km`}`);
  console.log(`  Delivery code:    ${order.deliveryCode}   (the student tells this to the rider)`);
  console.log('Next: accept it in the shop app within 3 minutes, or it expires.');
}

main().catch((e: Error) => {
  console.error(`Test order failed: ${e.message}`);
  process.exit(1);
});
