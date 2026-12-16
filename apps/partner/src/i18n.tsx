import { Fragment, useSyncExternalStore, type ReactNode } from 'react';
import { HI } from './i18n-hi';

/**
 * Hindi and English in the shop app (doc 02 P-APP-01; owner decided 2026-12-16).
 * The English sentence is the key: t('Orders') gives "ऑर्डर" in Hindi. A sentence with no
 * Hindi yet simply shows in English, so screens can be translated one at a time.
 * Parts that change are written {name}: t('{n} min', { n: 5 }).
 * The choice is kept on this device (a shop's tablet or phone).
 */
export type Lang = 'en' | 'hi';

const KEY = 'momu.partner.lang';
// Hindi first for shops (owner decided 2026-12-16); English is one tap away.
const DEFAULT_LANG: Lang = 'hi';

function saved(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'hi' || v === 'en' ? v : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

let current: Lang = saved();
const listeners = new Set<() => void>();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export function setLang(lang: Lang) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // private mode: the choice lasts until the page is closed
  }
  document.documentElement.lang = lang;
  listeners.forEach((fn) => fn());
}

export const getLang = () => current;

/** For dates: "14 दिस॰" in Hindi, "14 Dec" in English. */
export const dateLocale = () => (current === 'hi' ? 'hi-IN' : 'en-IN');

export function useLang(): Lang {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
  );
}

/** The sentence in the chosen language, with {name} parts filled in. */
export function t(en: string, vars?: Record<string, string | number>): string {
  const text = current === 'hi' ? (HI[en] ?? en) : en;
  return vars
    ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
    : text;
}

/** Draws the whole app again when the language changes, so every t() reads the new one. */
export function LangRoot({ children }: { children: ReactNode }) {
  const lang = useLang();
  return <Fragment key={lang}>{children}</Fragment>;
}

/** "English | हिंदी" buttons. */
export function LangSwitch() {
  const lang = useLang();
  return (
    <div className="lang-switch" role="group" aria-label="Language / भाषा">
      <button
        type="button"
        className={lang === 'en' ? 'on' : ''}
        aria-pressed={lang === 'en'}
        onClick={() => setLang('en')}
      >
        English
      </button>
      <button
        type="button"
        className={lang === 'hi' ? 'on' : ''}
        aria-pressed={lang === 'hi'}
        onClick={() => setLang('hi')}
      >
        हिंदी
      </button>
    </div>
  );
}
