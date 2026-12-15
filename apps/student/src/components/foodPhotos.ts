/**
 * Sample food photos, used until shops upload their own (doc 01 S-BRW-01, 04; doc 03 menu
 * editor). Free-licence photos from Wikimedia Commons, kept in public/food/ (about 50 KB each).
 * Their authors and licences are in public/food/CREDITS.txt (served at /food/CREDITS.txt). Most
 * licences (CC BY, CC BY-SA) require that credit: keep the file when adding or changing photos.
 *
 * A name is matched by words: the first rule (top to bottom) that matches wins, so the more
 * exact rules come first ("dal baati" before "dal", "cold coffee" before "tea and coffee").
 */

interface Rule {
  re: RegExp;
  /** Photo file names in public/food/; with more than one, the name picks one (always the same). */
  files: string[];
  /** The photo shows meat or egg: never used for a veg dish. */
  nonVeg?: true;
}

const RULES: Rule[] = [
  { re: /baati|bati\b|churma/i, files: ['dal-baati'] },
  { re: /thali|meal|combo|bhojan|bhojnalaya|dhaba/i, files: ['thali', 'thali-2'] },
  { re: /cold coffee|iced coffee|frapp|shake|smoothie/i, files: ['cold-coffee'] },
  { re: /chai|tea\b|coffee|kulhad/i, files: ['chai'] },
  { re: /momo|dumpling|dim ?sum/i, files: ['momo'] },
  { re: /pizza/i, files: ['pizza'] },
  { re: /burger/i, files: ['burger'], nonVeg: true },
  { re: /noodle|chowmein|chow mein|maggi|hakka|chinese|manchurian/i, files: ['noodles'] },
  { re: /roll|wrap|frank|kathi|shawarma/i, files: ['roll'] },
  { re: /sandwich|toast|sub\b/i, files: ['sandwich'] },
  { re: /samosa|kachori|pakod|pakor|snack/i, files: ['samosa'] },
  { re: /fries/i, files: ['fries'] },
  { re: /biryani|pulao/i, files: ['biryani'], nonVeg: true },
  { re: /dosa|idli|uttapam|vada|south indian/i, files: ['dosa'] },
  { re: /paratha|parantha|kulcha|naan|roti/i, files: ['paratha'] },
  { re: /paneer|sabzi|curry|masala|kadai|north indian|dal\b/i, files: ['paneer-curry'] },
  { re: /chicken|tandoor|kebab|tikka|mutton/i, files: ['chicken'], nonVeg: true },
  { re: /egg|omelet|bhurji/i, files: ['egg'], nonVeg: true },
  { re: /lassi|juice|drink|cola|soda|beverage|mocktail|lemon/i, files: ['lassi'] },
  { re: /ice ?cream|kulfi|sundae/i, files: ['ice-cream'] },
  { re: /cake|pastry|dessert|sweet|gulab|jamun|halwa|mithai/i, files: ['sweets'] },
  { re: /pasta|italian/i, files: ['pasta'] },
  { re: /salad|healthy|fruit/i, files: ['salad'] },
  { re: /bakery|bread|bun|puff|patties/i, files: ['bakery'] },
  { re: /caf[eé]|kitchen|restaurant|food|corner|point/i, files: ['thali'] }, // a general veg meal photo
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * The sample photo for a name, or null. `name` is tried first (a dish or shop name), then the
 * `hints` (its category, or a shop's categories), so "Shree Chai Point" gets chai even though
 * it also sells rolls. For a veg dish (veg = true) photos showing meat or egg are skipped.
 */
export function photoFor(name: string, hints: (string | null | undefined)[] = [], veg = false): string | null {
  for (const words of [[name], hints]) {
    const text = words.filter(Boolean).join(' · ');
    if (!text) continue;
    const rule = RULES.find((r) => r.re.test(text) && !(veg && r.nonVeg));
    if (rule) return `/food/${rule.files[hash(name) % rule.files.length]}.jpg`;
  }
  return null;
}
