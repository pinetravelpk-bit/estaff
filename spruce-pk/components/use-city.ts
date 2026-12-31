'use client';
import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'spruce.city';
const EVENT = 'spruce:city';
export const DEFAULT_CITY = 'islamabad';

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function read(): string {
  try {
    return window.localStorage.getItem(KEY) || DEFAULT_CITY;
  } catch {
    return DEFAULT_CITY;
  }
}

/** The visitor's preferred city, remembered on this device only (no account needed). */
export function useCity(): [string, (slug: string) => void] {
  const city = useSyncExternalStore(subscribe, read, () => DEFAULT_CITY);
  const setCity = useCallback((slug: string) => {
    try {
      window.localStorage.setItem(KEY, slug);
    } catch {
      /* storage unavailable (private mode): the choice simply is not remembered */
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [city, setCity];
}
