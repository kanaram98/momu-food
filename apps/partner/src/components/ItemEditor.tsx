import { useState } from 'react';
import { formatINR, OPTION_LIMITS, rupees } from '@momu/shared';
import { errorText } from '../api';
import { t } from '../i18n';
import { useSetItemOptions, useUpdateItem } from '../queries';
import type { MenuCategory, MenuItem } from '../types';
import { Icon } from './icons';
import { VegDot } from './ui';

/** A group as typed in the form: prices as text in rupees. */
interface GroupDraft {
  key: number;
  name: string;
  required: boolean;
  maxSelect: number;
  choices: { key: number; name: string; price: string }[];
}

let keys = 0;
const nextKey = () => ++keys;

const toDraft = (item: MenuItem): GroupDraft[] =>
  item.optionGroups.map((g) => ({
    key: nextKey(),
    name: g.name,
    required: g.minSelect > 0,
    maxSelect: g.maxSelect,
    choices: g.choices.map((c) => ({ key: nextKey(), name: c.name, price: c.pricePaise ? String(c.pricePaise / 100) : '' })),
  }));

/** What the student must do, as the shop reads it (same rule as groupRuleText in @momu/shared). */
function ruleText(min: number, max: number) {
  if (min >= 1 && min === max) return min === 1 ? t('Choose 1') : t('Choose {n}', { n: min });
  if (min >= 1) return t('Choose {min} to {max}', { min, max });
  return max === 1 ? t('Optional, choose 1') : t('Optional, up to {n}', { n: max });
}

/** Ready-made groups, so most shops only type the prices. Names stay in English: students see them. */
const TEMPLATES: { label: string; make: () => GroupDraft }[] = [
  {
    label: 'Half / Full',
    make: () => ({
      key: nextKey(),
      name: 'Size',
      required: true,
      maxSelect: 1,
      choices: [
        { key: nextKey(), name: 'Half', price: '' },
        { key: nextKey(), name: 'Full', price: '' },
      ],
    }),
  },
  {
    label: 'Add-ons',
    make: () => ({
      key: nextKey(),
      name: 'Add-ons',
      required: false,
      maxSelect: 2,
      choices: [{ key: nextKey(), name: '', price: '' }],
    }),
  },
];

/**
 * Owner: edit an item (doc 02 P-MENU-02): name, price, veg, category, description, and its
 * options (Half / Full, add-ons). A new price applies to new orders only.
 */
export function ItemEditor({ item, categories, onClose }: { item: MenuItem; categories: MenuCategory[]; onClose: () => void }) {
  const update = useUpdateItem();
  const setOptions = useSetItemOptions();
  const startCategory = categories.find((c) => c.items.some((i) => i.id === item.id))?.id ?? '';
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(String(item.pricePaise / 100));
  const [isVeg, setIsVeg] = useState(item.isVeg);
  const [description, setDescription] = useState(item.description ?? '');
  const [categoryId, setCategoryId] = useState(startCategory);
  const [groups, setGroups] = useState<GroupDraft[]>(() => toDraft(item));
  const startGroups = JSON.stringify(toPayload(toDraft(item)));

  const busy = update.isPending || setOptions.isPending;
  const error = update.error ?? setOptions.error;
  const base = rupees(Number(price) || 0);

  const changeGroup = (key: number, patch: Partial<GroupDraft>) =>
    setGroups((gs) => gs.map((g) => (g.key === key ? { ...g, ...patch } : g)));

  async function save() {
    const itemChanges = {
      ...(name.trim() !== item.name ? { name: name.trim() } : {}),
      ...(base !== item.pricePaise ? { pricePaise: base } : {}),
      ...(isVeg !== item.isVeg ? { isVeg } : {}),
      ...((description.trim() || null) !== item.description ? { description: description.trim() || null } : {}),
      ...(categoryId !== startCategory ? { categoryId } : {}),
    };
    try {
      if (Object.keys(itemChanges).length) await update.mutateAsync({ id: item.id, ...itemChanges });
      const payload = toPayload(groups);
      if (JSON.stringify(payload) !== startGroups) await setOptions.mutateAsync({ id: item.id, groups: payload });
      onClose();
    } catch {
      /* shown below */
    }
  }

  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={t('Edit {name}', { name: item.name })} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{t('Edit item')}</h3>
          <button className="icon-btn" aria-label={t('Close')} onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-body stack">
          <label className="field">
            <span>{t('Item name')}</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          </label>
          <div className="row gap wrap">
            <label className="field grow">
              <span>{t('Category')}</span>
              <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t('Price (₹)')}</span>
              <input
                className="input"
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))}
              />
            </label>
          </div>
          <div className="segmented">
            <button type="button" className={isVeg ? 'on' : ''} onClick={() => setIsVeg(true)}>
              <VegDot veg /> {t('Veg')}
            </button>
            <button type="button" className={!isVeg ? 'on' : ''} onClick={() => setIsVeg(false)}>
              <VegDot veg={false} /> {t('Non-veg')}
            </button>
          </div>
          <label className="field">
            <span>{t('Short description (optional)')}</span>
            <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
          </label>

          <div className="options-head">
            <div>
              <strong className="block">{t('Options')}</strong>
              <span className="small muted">
                {t('Students choose these when adding the item. Extra price is added to {price}.', { price: formatINR(base) })}
              </span>
            </div>
          </div>
          {groups.map((g) => (
            <div key={g.key} className="opt-group">
              <div className="row gap">
                <input
                  className="input grow"
                  aria-label={t('Group name')}
                  placeholder={t('Group name, e.g. Size')}
                  value={g.name}
                  onChange={(e) => changeGroup(g.key, { name: e.target.value })}
                  maxLength={40}
                />
                <button
                  className="icon-btn"
                  aria-label={t('Remove {name}', { name: g.name || t('group') })}
                  onClick={() => setGroups((gs) => gs.filter((x) => x.key !== g.key))}
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
              <div className="row gap wrap small">
                <label className="row gap">
                  <input
                    type="checkbox"
                    checked={g.required}
                    onChange={(e) => changeGroup(g.key, { required: e.target.checked })}
                  />
                  {t('Must choose')}
                </label>
                <label className="row gap">
                  {t('Up to')}
                  <select
                    className="input mini"
                    value={g.maxSelect}
                    onChange={(e) => changeGroup(g.key, { maxSelect: Number(e.target.value) })}
                  >
                    {g.choices.map((_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="muted">
                  {ruleText(g.required ? 1 : 0, Math.min(g.maxSelect, g.choices.length))}
                </span>
              </div>
              {g.choices.map((c) => (
                <div key={c.key} className="row gap choice-row">
                  <input
                    className="input grow"
                    aria-label={t('Choice name')}
                    placeholder={t('Choice, e.g. Half')}
                    value={c.name}
                    maxLength={40}
                    onChange={(e) =>
                      changeGroup(g.key, {
                        choices: g.choices.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)),
                      })
                    }
                  />
                  <label className="price-in">
                    + ₹
                    <input
                      inputMode="decimal"
                      aria-label={t('Extra price')}
                      placeholder="0"
                      value={c.price}
                      onChange={(e) =>
                        changeGroup(g.key, {
                          choices: g.choices.map((x) =>
                            x.key === c.key ? { ...x, price: e.target.value.replace(/[^\d.]/g, '') } : x,
                          ),
                        })
                      }
                    />
                  </label>
                  <button
                    className="icon-btn"
                    aria-label={t('Remove choice')}
                    disabled={g.choices.length === 1}
                    onClick={() =>
                      changeGroup(g.key, {
                        choices: g.choices.filter((x) => x.key !== c.key),
                        maxSelect: Math.min(g.maxSelect, g.choices.length - 1),
                      })
                    }
                  >
                    <Icon name="x" size={16} />
                  </button>
                </div>
              ))}
              {g.choices.length < OPTION_LIMITS.choices && (
                <button
                  className="btn link small"
                  onClick={() => changeGroup(g.key, { choices: [...g.choices, { key: nextKey(), name: '', price: '' }] })}
                >
                  <Icon name="plus" size={14} /> {t('Add a choice')}
                </button>
              )}
            </div>
          ))}
          {groups.length < OPTION_LIMITS.groups && (
            <div className="row gap wrap">
              {TEMPLATES.map((tpl) => (
                <button key={tpl.label} className="btn small" onClick={() => setGroups((gs) => [...gs, tpl.make()])}>
                  <Icon name="plus" size={14} /> {t(tpl.label)}
                </button>
              ))}
            </div>
          )}
          {error && <p className="error-box">{errorText(error)}</p>}
        </div>
        <div className="sheet-foot row gap">
          <button className="btn ghost" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button className="btn primary grow" disabled={busy || name.trim().length < 2 || !price} onClick={() => void save()}>
            {t(busy ? 'Saving…' : 'Save')}
          </button>
        </div>
      </div>
    </div>
  );
}

function toPayload(groups: GroupDraft[]) {
  return groups.map((g) => ({
    name: g.name.trim(),
    minSelect: g.required ? 1 : 0,
    maxSelect: Math.max(1, Math.min(g.maxSelect, g.choices.length)),
    choices: g.choices.map((c) => ({ name: c.name.trim(), pricePaise: rupees(Number(c.price) || 0) })),
  }));
}
