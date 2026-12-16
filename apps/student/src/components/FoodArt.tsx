import { useState } from 'react';
import { photoFor } from './foodPhotos';

/**
 * Food pictures until shops can upload their own photos: a sample photo matched from the words
 * (foodPhotos.ts). Under it, and instead of it while it loads, if it fails or when no photo
 * matches: a warm gradient picked from the name, a food icon guessed from the words, and the
 * first letter.
 */

/** Gradient pairs in Momu's Violet + Mango palette, with warm food colours (saffron, tomato, chai). */
const GRADIENTS: [string, string][] = [
  ['#5b3cf5', '#2a1b6e'],
  ['#ffb020', '#f2600c'],
  ['#ef4f5a', '#a3192a'],
  ['#8b5cf6', '#4c1d95'],
  ['#f59e0b', '#b45309'],
  ['#ec4899', '#9d174d'],
  ['#7c6cf7', '#ffb020'],
  ['#c2410c', '#7c2d12'],
];

/** Words in a shop, category or dish name → its icon. The first match wins. */
const FOODS: [RegExp, string][] = [
  [/momo|dumpling|dim ?sum/i, '🥟'],
  [/pizza/i, '🍕'],
  [/burger/i, '🍔'],
  [/noodle|chowmein|chow mein|maggi|ramen|chinese|manchurian|hakka/i, '🍜'],
  [/roll|wrap|frank|kathi|shawarma/i, '🌯'],
  [/sandwich|toast|sub\b/i, '🥪'],
  [/fries|snack|samosa|pakod|pakor|kachori/i, '🍟'],
  [/biryani|pulao|rice/i, '🍚'],
  [/thali|meal|combo|dal|sabzi|paneer|curry|north indian/i, '🍛'],
  [/dosa|idli|south indian|uttapam|vada/i, '🫓'],
  [/paratha|roti|naan|kulcha/i, '🫓'],
  [/chicken|tandoor|kebab|tikka|egg|mutton/i, '🍗'],
  [/chai|tea|coffee/i, '☕'],
  [/shake|lassi|juice|drink|cola|soda|beverage|mocktail/i, '🥤'],
  [/ice ?cream|kulfi|sundae/i, '🍨'],
  [/cake|pastry|dessert|sweet|brownie|gulab|halwa/i, '🍰'],
  [/pasta|italian/i, '🍝'],
  [/salad|healthy|fruit/i, '🥗'],
  [/bakery|bread|bun|puff/i, '🥐'],
  [/dhaba|kitchen|caf[eé]|restaurant|food|bhojan/i, '🍽️'],
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** The food icon for the first of these words that matches, else a plate. */
export function foodIcon(...words: (string | null | undefined)[]): string {
  for (const w of words) {
    if (!w) continue;
    const hit = FOODS.find(([re]) => re.test(w));
    if (hit) return hit[1];
  }
  return '🍽️';
}

export function gradientFor(name: string): string {
  const [a, b] = GRADIENTS[hash(name) % GRADIENTS.length]!;
  return `linear-gradient(135deg, ${a}, ${b})`;
}

/**
 * The placeholder picture. `hint` words choose the icon (e.g. the shop's categories);
 * `letter` shows the first letter of the name in the corner.
 */
export function FoodArt({
  name,
  hint = [],
  className = '',
  letter = true,
  photo = true,
  veg = false,
  photoSrc,
}: {
  name: string;
  hint?: (string | null | undefined)[];
  className?: string;
  letter?: boolean;
  /** false = always the drawn picture. */
  photo?: boolean;
  /** A veg dish: never show a photo with meat or egg. */
  veg?: boolean;
  /** The photo already chosen for this dish (menuPhotos), or null for none. Unset = choose here. */
  photoSrc?: string | null;
}) {
  const src = !photo ? null : photoSrc !== undefined ? photoSrc : photoFor(name, hint, veg);
  const [shown, setShown] = useState<string | null>(null); // the src that has loaded
  const [failed, setFailed] = useState<string | null>(null);
  const showPhoto = !!src && failed !== src;
  const loaded = showPhoto && shown === src;

  return (
    <div className={`food-art ${className}`} style={{ background: gradientFor(name) }} aria-hidden>
      {!loaded && <span className="food-art-icon">{foodIcon(name, ...hint)}</span>}
      {!loaded && letter && <span className="food-art-letter">{name.trim().charAt(0).toUpperCase()}</span>}
      {showPhoto && (
        <img
          className={loaded ? 'food-photo loaded' : 'food-photo'}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setShown(src)}
          onError={() => setFailed(src)}
        />
      )}
    </div>
  );
}
