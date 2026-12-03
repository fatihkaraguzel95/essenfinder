import { useEffect, useState } from 'react';

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/** localStorage okuma/yazma; erişim engellenirse sessizce varsayılana döner. */
export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // gizli pencere / kota dolu: yoksay
  }
}

export function totalMinutes(prep: number | null, cook: number | null): number | null {
  const t = (prep ?? 0) + (cook ?? 0);
  return t > 0 ? t : null;
}
