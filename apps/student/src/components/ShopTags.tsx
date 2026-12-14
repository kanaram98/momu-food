import { formatEstimate, formatINR } from '@momu/shared';
import type { ShopCard } from '../types';

/** Time, fee and state of a shop: used on the shop list and on the menu page. */
export function ShopTags({ shop }: { shop: ShopCard }) {
  return (
    <div className="tags">
      {shop.delivery && <span className="tag strong">{formatEstimate(shop.delivery)}</span>}
      <span className="tag">Delivery {formatINR(shop.deliveryFeePaise).replace('.00', '')}</span>
      {shop.vegOnly && <span className="tag veg">Pure veg</span>}
      {shop.isOpen && shop.busy && <span className="tag amber">Busy</span>}
    </div>
  );
}

/** Why the shop can't take an order now, or nothing. */
export function shopClosedText(shop: ShopCard): string | null {
  if (!shop.isOpen) return 'Closed now';
  if (shop.full) return 'Not taking orders right now';
  return null;
}
