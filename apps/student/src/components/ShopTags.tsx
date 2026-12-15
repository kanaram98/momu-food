import { clockText, formatEstimate } from '@momu/shared';
import type { ShopCard } from '../types';
import { money } from './cart';
import { Icon } from './icons';

/** "1.2 km", or "300 m" when it is under 1 km. */
export const kmText = (m: number) =>
  m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`;

/** Time, distance, fee and state of a shop: used on the shop list and on the menu page. */
export function ShopTags({ shop }: { shop: ShopCard }) {
  return (
    <div className="meta">
      {shop.delivery && (
        <span className="time-badge">
          <Icon name="clock" size={14} />
          {formatEstimate(shop.delivery)}
        </span>
      )}
      {shop.distanceM != null && <span>{kmText(shop.distanceM)}</span>}
      <span>{money(shop.deliveryFeePaise)} delivery</span>
      {shop.isOpen && shop.busy && <span className="busy-text">Busy</span>}
    </div>
  );
}

/** Why the shop can't take an order now, or nothing. */
export function shopClosedText(shop: ShopCard): string | null {
  if (!shop.isOpen)
    return shop.hours
      ? `Closed now · open ${clockText(shop.hours.open)} to ${clockText(shop.hours.close)}`
      : 'Closed now';
  if (shop.full) return 'Not taking orders right now';
  return null;
}
