import { useState, type FormEvent } from 'react';
import { formatINR, rupees } from '@momu/shared';
import { errorText } from '../api';
import { ErrorBox, Spinner, Switch, VegDot } from '../components/ui';
import {
  useAddCategory,
  useAddItem,
  useAllInStock,
  useMe,
  useMenu,
  useRemoveItem,
  useSetStock,
  useUpdateCategory,
} from '../queries';
import type { MenuCategory } from '../types';

/** Shop-Menu: stock switches for everyone; adding items and categories for the owner. */
export function MenuPage() {
  const menu = useMenu();
  const me = useMe();
  const allIn = useAllInStock();
  const [adding, setAdding] = useState(false);
  const isOwner = me.data?.staffRole === 'owner';

  if (menu.isPending) return <Spinner />;
  if (menu.error) return <ErrorBox error={menu.error} />;

  const items = menu.data.flatMap((c) => c.items);
  const outCount = items.filter((i) => !i.inStock).length;

  return (
    <section>
      <div className="page-head">
        <h2>Menu</h2>
        <div className="row gap">
          <button className="btn small" disabled={outCount === 0 || allIn.isPending} onClick={() => allIn.mutate()}>
            All in stock
          </button>
          {isOwner && (
            <button className="btn small primary" onClick={() => setAdding((v) => !v)}>
              {adding ? 'Close' : '+ Add item'}
            </button>
          )}
        </div>
      </div>
      <p className="muted small">
        {items.length} items · {outCount} out of stock.{' '}
        {isOwner ? '' : 'Only the owner can add or remove items.'}
      </p>
      {allIn.error && <p className="error-box">{errorText(allIn.error)}</p>}

      {adding && isOwner && <AddItemForm categories={menu.data} onDone={() => setAdding(false)} />}

      {menu.data.map((c) => (
        <CategoryBlock key={c.id} c={c} isOwner={isOwner} />
      ))}

      {isOwner && <AddCategory />}
    </section>
  );
}

function CategoryBlock({ c, isOwner }: { c: MenuCategory; isOwner: boolean }) {
  const setStock = useSetStock();
  const remove = useRemoveItem();
  const updateCat = useUpdateCategory();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const error = setStock.error ?? remove.error ?? updateCat.error;

  return (
    <div className={c.active ? 'category' : 'category hidden-cat'}>
      <div className="row between">
        <h3>
          {c.name} <span className="muted small">({c.items.length})</span>{' '}
          {!c.active && <span className="pill">Hidden from students</span>}
        </h3>
        {isOwner && (
          <button className="btn link small" onClick={() => updateCat.mutate({ id: c.id, active: !c.active })}>
            {c.active ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error && <p className="error-box">{errorText(error)}</p>}
      <div className="card list">
        {c.items.length === 0 && <p className="muted small">No items yet.</p>}
        {c.items.map((it) => (
          <div key={it.id} className={it.inStock ? 'item-row' : 'item-row out'}>
            <div className="grow">
              <div>
                <VegDot veg={it.isVeg} /> {it.name}
              </div>
              <div className="muted small">
                {formatINR(it.pricePaise)}
                {it.description ? ` · ${it.description}` : ''}
              </div>
            </div>
            <span className="small stock-label">{it.inStock ? 'In stock' : 'Out'}</span>
            <Switch
              label={`${it.name} in stock`}
              on={it.inStock}
              onChange={(inStock) => setStock.mutate({ id: it.id, inStock })}
            />
            {isOwner && (
              <button
                className={confirmId === it.id ? 'btn small danger' : 'icon-btn'}
                title="Remove item"
                onBlur={() => setConfirmId(null)}
                onClick={() => (confirmId === it.id ? remove.mutate(it.id) : setConfirmId(it.id))}
              >
                {confirmId === it.id ? 'Remove?' : '🗑'}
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
      <h3>Add an item</h3>
      <label className="field">
        <span>Item name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
      </label>
      <div className="row gap wrap">
        <label className="field grow">
          <span>Category</span>
          <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Price for students (₹)</span>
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
          <VegDot veg /> Veg
        </button>
        <button type="button" className={!isVeg ? 'on' : ''} onClick={() => setIsVeg(false)}>
          <VegDot veg={false} /> Non-veg
        </button>
      </div>
      <label className="field">
        <span>Short description (optional)</span>
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
      </label>
      {add.error && <p className="error-box">{errorText(add.error)}</p>}
      <button className="btn primary" disabled={add.isPending || !name.trim() || !price || !categoryId}>
        {add.isPending ? 'Saving…' : 'Save item'}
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
          placeholder="New category, e.g. Winter specials"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
        />
        <button className="btn" disabled={name.trim().length < 2 || add.isPending}>
          Add category
        </button>
      </div>
      {add.error && <p className="error-box">{errorText(add.error)}</p>}
    </form>
  );
}
