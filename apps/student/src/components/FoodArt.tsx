/**
 * Picture placeholders until shops can upload food photos: a warm gradient picked from the
 * name (the same name always gets the same colours), a food icon guessed from the words, and
 * the first letter. Made in code, so there are no image files to download.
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
}: {
  name: string;
  hint?: (string | null | undefined)[];
  className?: string;
  letter?: boolean;
}) {
  return (
    <div className={`food-art ${className}`} style={{ background: gradientFor(name) }} aria-hidden>
      <span className="food-art-icon">{foodIcon(name, ...hint)}</span>
      {letter && <span className="food-art-letter">{name.trim().charAt(0).toUpperCase()}</span>}
    </div>
  );
}
