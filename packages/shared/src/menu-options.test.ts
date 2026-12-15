import { describe, expect, it } from 'vitest';
import { cartLineKey, checkOptions, groupRuleText, optionsText, type OptionGroup } from './menu-options';
import { clockText, indiaMinutes, withinHours } from './shop-hours';

const SIZE: OptionGroup = {
  id: 'g1',
  name: 'Size',
  minSelect: 1,
  maxSelect: 1,
  choices: [
    { id: 'half', name: 'Half', pricePaise: 0 },
    { id: 'full', name: 'Full', pricePaise: 4000 },
  ],
};
const ADDONS: OptionGroup = {
  id: 'g2',
  name: 'Add-ons',
  minSelect: 0,
  maxSelect: 2,
  choices: [
    { id: 'cheese', name: 'Extra cheese', pricePaise: 2000 },
    { id: 'butter', name: 'Butter', pricePaise: 1000 },
    { id: 'mayo', name: 'Mayo', pricePaise: 1000 },
  ],
};

describe('checkOptions', () => {
  it('adds the price of every choice, in menu order', () => {
    const r = checkOptions([SIZE, ADDONS], ['cheese', 'full']);
    expect(r).toEqual({
      ok: true,
      extraPaise: 6000,
      chosen: [
        { choiceId: 'full', group: 'Size', name: 'Full', pricePaise: 4000 },
        { choiceId: 'cheese', group: 'Add-ons', name: 'Extra cheese', pricePaise: 2000 },
      ],
    });
  });

  it('needs a choice in a required group', () => {
    expect(checkOptions([SIZE], [])).toEqual({ ok: false, message: 'Choose a size' });
  });

  it('keeps to the most choices in a group', () => {
    const r = checkOptions([SIZE, ADDONS], ['half', 'cheese', 'butter', 'mayo']);
    expect(r).toEqual({ ok: false, message: 'Choose up to 2 in Add-ons' });
  });

  it('refuses a choice the item no longer has', () => {
    expect(checkOptions([SIZE], ['half', 'gone']).ok).toBe(false);
  });

  it('is fine with no groups and no choices', () => {
    expect(checkOptions([], [])).toEqual({ ok: true, chosen: [], extraPaise: 0 });
  });
});

describe('option helpers', () => {
  it('makes the same cart key for the same choices in any order', () => {
    expect(cartLineKey('item', ['b', 'a'])).toBe(cartLineKey('item', ['a', 'b']));
    expect(cartLineKey('item')).toBe('item');
  });
  it('writes the rules and the chosen names', () => {
    expect(groupRuleText(SIZE)).toBe('Choose 1');
    expect(groupRuleText(ADDONS)).toBe('Optional, up to 2');
    expect(optionsText([{ name: 'Full' }, { name: 'Butter' }])).toBe('Full, Butter');
  });
});

describe('opening hours', () => {
  // 10:00 India time = 04:30 UTC
  const at = (utc: string) => new Date(`2026-12-15T${utc}:00Z`);

  it('works in India time', () => {
    expect(indiaMinutes(at('04:30'))).toBe(600);
  });
  it('is open between opening and closing time', () => {
    expect(withinHours('08:00', '22:00', at('04:30'))).toBe(true); // 10:00
    expect(withinHours('08:00', '22:00', at('17:00'))).toBe(false); // 22:30
  });
  it('handles hours that pass midnight', () => {
    expect(withinHours('18:00', '02:00', at('18:00'))).toBe(true); // 23:30
    expect(withinHours('18:00', '02:00', at('04:30'))).toBe(false); // 10:00
  });
  it('allows any time when no hours are saved', () => {
    expect(withinHours(null, null, at('20:00'))).toBe(true);
  });
  it('writes 12-hour times', () => {
    expect(clockText('18:30')).toBe('6:30 pm');
    expect(clockText('00:05')).toBe('12:05 am');
  });
});
