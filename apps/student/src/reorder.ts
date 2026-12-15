import { api } from './api';
import { cartActions, type CartOption } from './cart';
import type { Order, ShopMenu } from './types';

/**
 * "Order again" (doc 01 S-HIS-02): puts a past order's items back in the cart at today's
 * prices. Items that are gone, out of stock, or whose options changed are left out and named.
 */
export async function reorder(o: Order): Promise<{ added: number; skipped: string[] }> {
  const shop = await api<ShopMenu>(`/shops/${o.shop.id}`);
  const menu = shop.categories.flatMap((c) => c.items);
  const skipped: string[] = [];
  const lines = [];
  for (const line of o.items) {
    if (line.removedAt) continue;
    const item = menu.find((m) => m.id === line.menuItemId);
    if (!item || !item.inStock) {
      skipped.push(line.name);
      continue;
    }
    const choices = item.optionGroups.flatMap((g) => g.choices);
    const options: CartOption[] = [];
    let stillThere = true;
    for (const chosen of line.options) {
      const c = choices.find((x) => x.id === chosen.choiceId);
      if (!c) stillThere = false;
      else options.push({ id: c.id, name: c.name, pricePaise: c.pricePaise });
    }
    // Every "choose 1" group must still have a choice.
    const required = item.optionGroups.filter((g) => g.minSelect > 0);
    if (
      !stillThere ||
      required.some((g) => !g.choices.some((c) => options.some((o) => o.id === c.id)))
    ) {
      skipped.push(line.name);
      continue;
    }
    lines.push({
      menuItemId: item.id,
      name: item.name,
      isVeg: item.isVeg,
      pricePaise: item.pricePaise + options.reduce((n, x) => n + x.pricePaise, 0),
      qty: line.qty,
      options,
    });
  }
  if (lines.length) cartActions.fill({ id: shop.id, name: shop.name }, lines);
  return { added: lines.length, skipped };
}
