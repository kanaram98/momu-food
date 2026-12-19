import { useState, type FormEvent } from 'react';
import { formatINR, rupees } from '@momu/shared';
import { errorText } from '../api';
import { Icon } from '../components/icons';
import { ItemEditor } from '../components/ItemEditor';
import { t } from '../i18n';
import { ErrorBox, Spinner, Switch, VegDot } from '../components/ui';
import {
  useAddCategory,
  useAddItem,
  useAllInStock,
  useMe,
  useMenu,
  useOrderCategories,
  useRemoveItem,
  useSetStock,
  useUpdateCategory,
} from '../queries';
import type { MenuCategory, MenuItem } from '../types';

/** Shop-Menu: stock switches for everyone; adding items and categories for the owner. */
export function MenuPage() {
  const menu = useMenu();
  const me = useMe();
  const allIn = useAllInStock();
  const [adding, setAdding] = useState(false);
  const [find, setFind] = useState('');
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const order = useOrderCategories();
  const isOwner = me.data?.staffRole === 'owner';

  if (menu.isPending) return <Spinner />;
  if (menu.error) return <ErrorBox error={menu.error} />;

  const items = menu.data.flatMap((c) => c.items);
  const outCount = items.filter((i) => !i.inStock).length;
  // Search box: show only items whose name has these letters (categories with none are hidden).
  const words = find.trim().toLowerCase();
  const shown = words
    ? menu.data
        .map((c) => ({ ...c, items: c.items.filter((i) => i.name.toLowerCase().includes(words)) }))
        .filter((c) => c.items.length > 0)
    : menu.data;

  return (
    <section>
      <div className="page-head">
        <h2>{t('Menu')}</h2>
        <div className="row gap">
          <button className="btn small" disabled={outCount === 0 || allIn.isPending} onClick={() => allIn.mutate()}>
            <Icon name="check" size={16} /> {t('All in stock')}
          </button>
          {isOwner && (
            <button className="btn small primary" onClick={() => setAdding((v) => !v)}>
              <Icon name={adding ? 'x' : 'plus'} size={16} /> {t(adding ? 'Close' : 'Add item')}
            </button>
          )}
        </div>
      </div>

      <div className="menu-tools">
        <div className="stat">
          <strong>{items.length}</strong>
          <span>{t('Items')}</span>
        </div>
        <div className="stat">
          <strong>{items.length - outCount}</strong>
          <span>{t('In stock')}</span>
        </div>
        <div className={outCount ? 'stat warn' : 'stat'}>
          <strong>{outCount}</strong>
          <span>{t('Out of stock')}</span>
        </div>
        <label className="find">
          <Icon name="search" size={18} />
          <input
            type="search"
            placeholder={t('Find an item')}
            aria-label={t('Find an item')}
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        </label>
      </div>
      {!isOwner && <p className="muted small">{t('Only the owner can add or remove items.')}</p>}
      {allIn.error && <p className="error-box">{errorText(allIn.error)}</p>}

      {adding && isOwner && <AddItemForm categories={menu.data} onDone={() => setAdding(false)} />}

      {words && shown.length === 0 && <p className="empty">{t('No item named “{name}”.', { name: find.trim() })}</p>}
      {order.error && <p className="error-box">{errorText(order.error)}</p>}
      <div className="menu-grid">
        {shown.map((c) => {
          const at = menu.data.findIndex((x) => x.id === c.id);
          // Move a category up or down: the whole new order is sent (P-MENU-01).
          const move = (by: -1 | 1) => {
            const ids = menu.data.map((x) => x.id);
            [ids[at], ids[at + by]] = [ids[at + by]!, ids[at]!];
            order.mutate(ids);
          };
          return (
            <CategoryBlock
              key={c.id}
              c={c}
              isOwner={isOwner}
              onEdit={setEditing}
              onMove={words ? undefined : move}
              first={at === 0}
              last={at === menu.data.length - 1}
            />
          );
        })}
      </div>
      {editing && <ItemEditor item={editing} categories={menu.data} onClose={() => setEditing(null)} />}

      {isOwner && <AddCategory />}
    </section>
  );
}

function CategoryBlock({
  c,
  isOwner,
  onEdit,
  onMove,
  first,
  last,
}: {
  c: MenuCategory;
  isOwner: boolean;
  onEdit: (item: MenuItem) => void;
  onMove?: (by: -1 | 1) => void;
  first: boolean;
  last: boolean;
}) {
  const setStock = useSetStock();
  const remove = useRemoveItem();
  const updateCat = useUpdateCategory();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const error = setStock.error ?? remove.error ?? updateCat.error;

  return (
    <div className={c.active ? 'category card' : 'category card hidden-cat'}>
      <div className="row between cat-head">
        {renaming !== null ? (
          <form
            className="row gap grow"
            onSubmit={(e) => {
              e.preventDefault();
              updateCat.mutate({ id: c.id, name: renaming.trim() }, { onSuccess: () => setRenaming(null) });
            }}
          >
            <input
              className="input grow"
              aria-label={t('Category name')}
              value={renaming}
              maxLength={40}
              autoFocus
              onChange={(e) => setRenaming(e.target.value)}
            />
            <button className="btn small primary" disabled={renaming.trim().length < 2 || updateCat.isPending}>
              {t('Save')}
            </button>
            <button type="button" className="btn small" onClick={() => setRenaming(null)}>
              {t('Cancel')}
            </button>
          </form>
        ) : (
          <h3>
            {c.name} <span className="muted small">({c.items.length})</span>{' '}
            {!c.active && <span className="pill">{t('Hidden from students')}</span>}
          </h3>
        )}
        {isOwner && renaming === null && (
          <div className="row cat-tools">
            {onMove && (
              <>
                <button className="icon-btn plain" aria-label={t('Move {name} up', { name: c.name })} disabled={first} onClick={() => onMove(-1)}>
                  <Icon name="up" size={18} />
                </button>
                <button className="icon-btn plain" aria-label={t('Move {name} down', { name: c.name })} disabled={last} onClick={() => onMove(1)}>
                  <Icon name="down" size={18} />
                </button>
              </>
            )}
            <button className="icon-btn plain" aria-label={t('Rename {name}', { name: c.name })} onClick={() => setRenaming(c.name)}>
              <Icon name="edit" size={18} />
            </button>
            <button className="btn link small" onClick={() => updateCat.mutate({ id: c.id, active: !c.active })}>
              <Icon name={c.active ? 'eyeOff' : 'eye'} size={16} /> {t(c.active ? 'Hide' : 'Show')}
            </button>
          </div>
        )}
      </div>
      {error && <p className="error-box">{errorText(error)}</p>}
      <div className="list">
        {c.items.length === 0 && <p className="muted small">{t('No items yet.')}</p>}
        {c.items.map((it) => (
          <div key={it.id} className={it.inStock ? 'item-row' : 'item-row out'}>
            <div className="grow">
              <div className="item-name">
                <VegDot veg={it.isVeg} /> {it.name}
              </div>
              <div className="muted small ellipsis">
                <b className="price">{formatINR(it.pricePaise)}</b>
                {it.description ? ` · ${it.description}` : ''}
              </div>
              {it.optionGroups.length > 0 && (
                <div className="small opt-summary">
                  <Icon name="layers" size={14} /> {it.optionGroups.map((g) => `${g.name}: ${g.choices.map((x) => x.name).join('/')}`).join(' · ')}
                </div>
              )}
            </div>
            <span className={it.inStock ? 'small stock-label' : 'small stock-label out'}>
              {t(it.inStock ? 'In stock' : 'Out')}
            </span>
            <Switch
              label={t('{name} in stock', { name: it.name })}
              on={it.inStock}
              onChange={(inStock) => setStock.mutate({ id: it.id, inStock })}
            />
            {isOwner && (
              <button className="icon-btn plain" title={t('Edit item')} aria-label={t('Edit {name}', { name: it.name })} onClick={() => onEdit(it)}>
                <Icon name="edit" size={18} />
              </button>
            )}
            {isOwner && (
              <button
                className={confirmId === it.id ? 'btn small danger' : 'icon-btn'}
                title={t('Remove item')}
                onBlur={() => setConfirmId(null)}
                onClick={() => (confirmId === it.id ? remove.mutate(it.id) : setConfirmId(it.id))}
              >
                {confirmId === it.id ? t('Remove?') : <Icon name="trash" size={18} />}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AddItemForm({ categories, onDone }: { categories: MenuCategory[]; onDone: () => void }) {
  const add = useAddItem();
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [isVeg, setIsVeg] = useState(true);
  const [description, setDescription] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate(
      {
        categoryId,
        name: name.trim(),
        pricePaise: rupees(Number(price)),
        isVeg,
        description: description.trim() || undefined,
      },
      { onSuccess: onDone },
    );
  }

  return (
    <form className="card stack add-form" onSubmit={submit}>
      <h3>{t('Add an item')}</h3>
      <label className="field">
        <span>{t('Item name')}</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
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
          <span>{t('Price for students (₹)')}</span>
          <input
            className="input"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))}
            required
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
      {add.error && <p className="error-box">{errorText(add.error)}</p>}
      <button className="btn primary" disabled={add.isPending || !name.trim() || !price || !categoryId}>
        {t(add.isPending ? 'Saving…' : 'Save item')}
      </button>
    </form>
  );
}

function AddCategory() {
  const add = useAddCategory();
  const [name, setName] = useState('');
  return (
    <form
      className="add-category"
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate(name.trim(), { onSuccess: () => setName('') });
      }}
    >
      <div className="row gap">
        <input
          className="input grow"
          placeholder={t('New category, e.g. Winter specials')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
        />
        <button className="btn" disabled={name.trim().length < 2 || add.isPending}>
          <Icon name="plus" size={16} /> {t('Add category')}
        </button>
      </div>
      {add.error && <p className="error-box">{errorText(add.error)}</p>}
    </form>
  );
}
