import type { Paise } from './money';

/**
 * Item options (doc 01 S-BRW-05, doc 02 P-MENU-02): an item can have groups of choices,
 * e.g. "Size" (Half / Full, choose 1) or "Add-ons" (choose up to 3). Each choice adds its
 * price to the item's price. Used by the API (to check a cart) and the apps (to show the sheet).
 */
export interface OptionChoice {
  id: string;
  name: string;
  /** Added to the item's price; 0 = no extra charge. */
  pricePaise: Paise;
}

export interface OptionGroup {
  id: string;
  name: string;
  /** 0 = optional; 1 or more = the student must choose at least this many. */
  minSelect: number;
  /** Most choices allowed in this group. */
  maxSelect: number;
  choices: OptionChoice[];
}

/** A choice as copied onto an order line, so later menu edits never change old orders. */
export interface ChosenOption {
  choiceId: string;
  group: string;
  name: string;
  pricePaise: Paise;
}

/** Most groups on one item, and most choices in one group. */
export const OPTION_LIMITS = { groups: 5, choices: 12 } as const;

export type OptionsCheck =
  | { ok: true; chosen: ChosenOption[]; extraPaise: Paise }
  | { ok: false; message: string };

/**
 * Are these choices allowed for an item with these groups? Gives the chosen options
 * (in the menu's order) and the extra price.
 */
export function checkOptions(groups: OptionGroup[], choiceIds: readonly string[]): OptionsCheck {
  const wanted = new Set(choiceIds);
  if (wanted.size !== choiceIds.length) return { ok: false, message: 'A choice was picked twice' };

  const chosen: ChosenOption[] = [];
  for (const g of groups) {
    const picked = g.choices.filter((c) => wanted.has(c.id));
    if (picked.length < g.minSelect) {
      return {
        ok: false,
        message: g.minSelect === 1 ? `Choose a ${g.name.toLowerCase()}` : `Choose at least ${g.minSelect} in ${g.name}`,
      };
    }
    if (picked.length > g.maxSelect) return { ok: false, message: `Choose up to ${g.maxSelect} in ${g.name}` };
    for (const c of picked) {
      chosen.push({ choiceId: c.id, group: g.name, name: c.name, pricePaise: c.pricePaise });
      wanted.delete(c.id);
    }
  }
  // Anything left over is not on this item any more (the shop changed the options).
  if (wanted.size > 0) return { ok: false, message: 'The options for this item changed. Add it again' };
  return { ok: true, chosen, extraPaise: chosen.reduce((s, c) => s + c.pricePaise, 0) };
}

/** The same item with the same choices is one cart line; with other choices, another line. */
export const cartLineKey = (menuItemId: string, choiceIds: readonly string[] = []): string =>
  choiceIds.length ? `${menuItemId}:${[...choiceIds].sort().join('+')}` : menuItemId;

/** "Full, Extra cheese" for a line under the item name. */
export const optionsText = (options: readonly { name: string }[]): string => options.map((o) => o.name).join(', ');

/** "Choose 1", "Choose up to 3", "Optional" for the options sheet. */
export function groupRuleText(g: Pick<OptionGroup, 'minSelect' | 'maxSelect'>): string {
  if (g.minSelect >= 1 && g.minSelect === g.maxSelect) return g.minSelect === 1 ? 'Choose 1' : `Choose ${g.minSelect}`;
  if (g.minSelect >= 1) return `Choose ${g.minSelect} to ${g.maxSelect}`;
  return g.maxSelect === 1 ? 'Optional, choose 1' : `Optional, up to ${g.maxSelect}`;
}
