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
  { re: /thali|meal|combo|bhojan|bhojnalaya|dhaba/i, files: ['thali', 'thali-2', 'thali-3'] },
  { re: /cold coffee|iced coffee|frapp|shake|smoothie/i, files: ['cold-coffee'] },
  { re: /chai|tea\b|coffee|kulhad/i, files: ['chai', 'chai-2'] },
  { re: /jhol/i, files: ['momo-jhol'], nonVeg: true }, // the photo shows buff momos: chicken jhol only
  { re: /(fried|kurkure|kothey|chilli|tandoori) [a-z ]*momo/i, files: ['momo-fried'] },
  { re: /momo|dumpling|dim ?sum/i, files: ['momo', 'momo-2'] },
  { re: /pizza/i, files: ['pizza'] },
  { re: /burger/i, files: ['burger'], nonVeg: true },
  { re: /noodle|chowmein|chow mein|maggi|hakka|chinese|manchurian|thukpa/i, files: ['noodles'] },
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

/**
 * Dishes with their own photo, by exact name (lower case). Each photo here belongs to one dish
 * only, so two different dishes never look the same. All of them suit veg dishes, except where
 * the dish itself is non-veg.
 */
const DISH_PHOTOS: Record<string, string> = {
  // Annapurna Bhojnalaya, Shree Chai Point (a dish on both menus shows the same photo)
  'veg thali': 'thali',
  'special thali': 'thali-2',
  'dal baati churma': 'dal-baati',
  'paneer butter masala': 'paneer-curry',
  'paneer roll': 'roll',
  'egg roll': 'egg-roll',
  'paneer sandwich': 'sandwich',
  'corn sandwich': 'corn-sandwich',
  'cold coffee': 'cold-coffee',
  'special tea': 'chai',
  'ginger tea': 'ginger-tea',
  // Raghu Momo Point
  'veg steamed momos': 'momo-2',
  'veg fried momos': 'momo-fried',
  'paneer steamed momos': 'momo-paneer',
  'veg kurkure momos': 'momo-kurkure',
  'veg tandoori momos': 'momo-tandoori',
  'chicken steamed momos': 'momo-chicken',
  'chicken fried momos': 'momo-chicken-fried',
  'chicken kurkure momos': 'momo-chicken-kurkure',
  'chicken tandoori momos': 'momo-chicken-tandoori',
  'chicken cheese momos': 'momo-chicken-cheese',
  'darjeeling veg jhol momos': 'momo-jhol-veg',
  'darjeeling chicken jhol momos': 'momo-jhol',
  'veg kothey momos': 'momo-kothey',
  'chilli paneer momos': 'momo-chilli-paneer',
  'chilli chicken momos': 'momo-chilli-chicken',
  'veg thukpa': 'thukpa',
  'clear veg soup': 'soup',
  'extra red chutney': 'chutney',
  'extra mayo dip': 'mayo',
  'cold drink (250 ml)': 'cold-drink',
};

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const url = (file: string) => `/food/${file}.jpg`;
const key = (name: string) => name.trim().toLowerCase();

/**
 * Every photo a name could use, best first: the dish's own photo, then the photos of each
 * matching rule (`name` first, then the `hints`: its category, or a shop's categories).
 * For a veg dish (veg = true) photos showing meat or egg are left out.
 */
export function photoChoices(name: string, hints: (string | null | undefined)[] = [], veg = false): string[] {
  const out: string[] = [];
  const own = DISH_PHOTOS[key(name)];
  if (own) out.push(own);
  for (const words of [[name], hints]) {
    const text = words.filter(Boolean).join(' · ');
    if (!text) continue;
    for (const r of RULES) {
      if (!r.re.test(text) || (veg && r.nonVeg)) continue;
      const start = hash(name) % r.files.length; // the same name always starts at the same photo
      out.push(...r.files.slice(start), ...r.files.slice(0, start));
    }
  }
  return [...new Set(out)].map(url);
}

/** The best photo for one name, or null (then the drawn picture shows). */
export const photoFor = (name: string, hints: (string | null | undefined)[] = [], veg = false): string | null =>
  photoChoices(name, hints, veg)[0] ?? null;

/** Photos that belong to one dish (DISH_PHOTOS). */
const DISH_OWN = new Set(Object.values(DISH_PHOTOS).map(url));

/**
 * A shop's picture (home page card, top of its page): the best photo for its name and food types
 * that is not a dish's own photo, so it never looks like one of its dishes. Null: none fits.
 */
export function shopCover(name: string, categories: string[] = []): string | null {
  const all = photoChoices(name, categories);
  return all.find((p) => !DISH_OWN.has(p)) ?? all[0] ?? null;
}

/**
 * Photos for a whole list (a shop's menu, search results, the food circles), so no photo shows
 * for two different things. The same name gets the same photo. Dishes with their own photo choose
 * first; the others take the next free photo of their kind, or none (the drawn picture).
 * `taken`: photos already on the screen (shop pictures), left for those.
 */
export function menuPhotos(
  dishes: { name: string; hints?: (string | null | undefined)[]; veg?: boolean }[],
  taken: (string | null)[] = [],
) {
  const chosen = new Map<string, string | null>();
  const used = new Set<string>(taken.filter((p): p is string => !!p));
  const ordered = [...dishes].sort((a, b) => Number(!DISH_PHOTOS[key(a.name)]) - Number(!DISH_PHOTOS[key(b.name)]));
  for (const d of ordered) {
    if (chosen.has(key(d.name))) continue;
    const pick = photoChoices(d.name, d.hints, d.veg).find((p) => !used.has(p)) ?? null;
    if (pick) used.add(pick);
    chosen.set(key(d.name), pick);
  }
  return { get: (name: string) => chosen.get(key(name)) ?? null, used };
}
