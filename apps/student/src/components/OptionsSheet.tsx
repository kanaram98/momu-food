import { useState } from 'react';
import { createPortal } from 'react-dom';
import { checkOptions, groupRuleText, type OptionGroup } from '@momu/shared';
import { MAX_QTY, type CartOption } from '../cart';
import { money, Stepper } from './cart';
import { Icon } from './icons';
import { VegDot } from './ui';

/**
 * Choose options before adding (doc 01 S-BRW-05): Half / Full (choose 1), add-ons (up to N).
 * The price on the button adds up the item and the chosen extras.
 */
export function OptionsSheet({
  item,
  start = [],
  onAdd,
  onClose,
}: {
  item: { name: string; isVeg: boolean; pricePaise: number; optionGroups: OptionGroup[] };
  /** Choice ids picked last time, to repeat quickly. */
  start?: string[];
  onAdd: (options: CartOption[], qty: number) => void;
  onClose: () => void;
}) {
  // Start with the last choice, or the first choice of each "choose 1" group.
  const [picked, setPicked] = useState<string[]>(() =>
    start.length
      ? start
      : item.optionGroups.flatMap((g) =>
          g.minSelect === 1 && g.maxSelect === 1 && g.choices[0] ? [g.choices[0].id] : [],
        ),
  );
  const [qty, setQty] = useState(1);
  const [tried, setTried] = useState(false);
  const check = checkOptions(item.optionGroups, picked);
  const extra = check.ok ? check.extraPaise : 0;

  const toggle = (g: OptionGroup, id: string) => {
    const inGroup = g.choices.map((c) => c.id);
    setPicked((now) => {
      if (g.maxSelect === 1) return [...now.filter((x) => !inGroup.includes(x)), id];
      if (now.includes(id)) return now.filter((x) => x !== id);
      if (now.filter((x) => inGroup.includes(x)).length >= g.maxSelect) return now; // full
      return [...now, id];
    });
  };

  function add() {
    setTried(true);
    if (!check.ok) return;
    onAdd(
      check.chosen.map((c) => ({ id: c.choiceId, name: c.name, pricePaise: c.pricePaise })),
      qty,
    );
  }

  // Drawn on <body>: inside the menu card it would sit under the tabs and the card badges.
  return createPortal(
    <div className="overlay sheet-overlay" role="presentation" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Choose options for ${item.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <span className="grow">
            <span className="row gap">
              <VegDot veg={item.isVeg} /> <strong className="sheet-title">{item.name}</strong>
            </span>
            <span className="small muted">{money(item.pricePaise)}</span>
          </span>
          <button type="button" className="round-btn small" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-body">
          {item.optionGroups.map((g) => {
            const count = picked.filter((x) => g.choices.some((c) => c.id === x)).length;
            const short = tried && count < g.minSelect;
            return (
              <fieldset key={g.id} className={short ? 'opt-group short' : 'opt-group'}>
                <legend className="row between">
                  <strong>{g.name}</strong>
                  <span className={g.minSelect > 0 ? 'opt-rule need' : 'opt-rule'}>
                    {groupRuleText(g)}
                  </span>
                </legend>
                {g.choices.map((c) => {
                  const on = picked.includes(c.id);
                  const full = !on && g.maxSelect > 1 && count >= g.maxSelect;
                  return (
                    <label
                      key={c.id}
                      className={on ? 'opt-choice on' : full ? 'opt-choice full' : 'opt-choice'}
                    >
                      <input
                        type={g.maxSelect === 1 ? 'radio' : 'checkbox'}
                        name={g.id}
                        checked={on}
                        disabled={full}
                        onChange={() => toggle(g, c.id)}
                      />
                      <span className="grow">{c.name}</span>
                      <span className="small muted">
                        {c.pricePaise ? `+ ${money(c.pricePaise)}` : 'Free'}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            );
          })}
          {tried && !check.ok && <p className="error-box">{check.message}</p>}
        </div>
        <div className="sheet-foot row gap">
          <Stepper
            qty={qty}
            label={item.name}
            onChange={(q) => setQty(Math.max(1, Math.min(MAX_QTY, q)))}
          />
          <button type="button" className="btn primary grow" onClick={add}>
            Add item · {money((item.pricePaise + extra) * qty)}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
