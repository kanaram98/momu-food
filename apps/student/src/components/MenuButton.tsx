import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icons';

export interface MenuSection {
  id: string;
  name: string;
  count: number;
}

/** The element id of a menu section on the shop page. */
export const sectionId = (id: string) => `cat-${id}`;

/**
 * Floating "Menu" button at the bottom right of a shop's page. It opens the list of menu
 * sections with item counts; tapping one scrolls there. The section on screen is marked.
 */
export function MenuButton({ sections, lifted }: { sections: MenuSection[]; lifted: boolean }) {
  const [open, setOpen] = useState(false);
  const current = useSectionOnScreen(sections);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (sections.length < 2) return null; // one section: nothing to jump between

  const go = (id: string) => {
    setOpen(false);
    document.getElementById(sectionId(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Drawn on <body> so it floats above the page, the cart bar and the tabs.
  return createPortal(
    <>
      {open && <div className="menu-pop-overlay" role="presentation" onClick={() => setOpen(false)} />}
      <div className={lifted ? 'menu-fab-wrap lifted' : 'menu-fab-wrap'}>
        {open && (
          <nav className="menu-pop" aria-label="Menu sections">
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                className={s.id === current ? 'menu-pop-item on' : 'menu-pop-item'}
                aria-current={s.id === current ? 'location' : undefined}
                onClick={() => go(s.id)}
              >
                <span>{s.name}</span>
                <span className="menu-pop-count">{s.count}</span>
              </button>
            ))}
          </nav>
        )}
        <button
          type="button"
          className="menu-fab"
          aria-expanded={open}
          aria-haspopup="true"
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name={open ? 'x' : 'menu'} size={18} />
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
    </>,
    document.body,
  );
}

/** The section nearest the top of the screen, to mark it in the list. */
function useSectionOnScreen(sections: MenuSection[]) {
  const [current, setCurrent] = useState<string | null>(null);
  const key = sections.map((s) => s.id).join(',');
  useEffect(() => {
    const els = sections.map((s) => document.getElementById(sectionId(s.id))).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const visible = new Map<string, boolean>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting);
        const first = els.find((el) => visible.get(el.id));
        if (first) setCurrent(first.id.replace(/^cat-/, ''));
      },
      { rootMargin: '-120px 0px -55% 0px' }, // "on screen" = upper part, below the top bar and the chips (.menu-section scroll-margin)
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return current;
}
