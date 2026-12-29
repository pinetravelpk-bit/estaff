'use client';
import { useCallback, useSyncExternalStore } from 'react';

export type SavedItem = { href: string; title: string; kind: string; savedAt: string };

const KEY = 'spruce.saved';
const EVENT = 'spruce:saved';
const EMPTY: SavedItem[] = [];
let cacheRaw: string | null = null;
let cache: SavedItem[] = EMPTY;

function read(): SavedItem[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed)
      ? parsed.filter((x): x is SavedItem => !!x && typeof x.href === 'string' && /^\/(?!\/)/.test(x.href) && typeof x.title === 'string')
      : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function write(items: SavedItem[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, 200)));
  } catch {
    /* storage unavailable: nothing is saved, and the button state will show that */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Saved pages, kept in this browser only. There is no account or server copy. */
export function useSaved() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  const toggle = useCallback((item: Omit<SavedItem, 'savedAt'>) => {
    const current = read();
    write(
      current.some((x) => x.href === item.href)
        ? current.filter((x) => x.href !== item.href)
        : [{ ...item, savedAt: new Date().toISOString() }, ...current],
    );
  }, []);
  const remove = useCallback((href: string) => write(read().filter((x) => x.href !== href)), []);
  const clear = useCallback(() => write([]), []);
  return { items, toggle, remove, clear };
}
