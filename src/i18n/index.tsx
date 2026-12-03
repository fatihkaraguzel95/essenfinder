import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readStorage, writeStorage } from '../lib/hooks';
import type { Ingredient, IngredientCategory } from '../lib/types';
import {
  DIFFICULTY_DE,
  LANGS,
  MESSAGES,
  RECIPE_CATEGORY_DE,
  UNIT_DE,
  type Lang,
  type MessageKey,
} from './messages';

export type { Lang, MessageKey } from './messages';

const STORAGE_KEY = 'essenfinder:lang';
/** Uygulama varsayılan olarak Almanca açılır. */
export const DEFAULT_LANG: Lang = 'de';

function initialLang(): Lang {
  const stored = readStorage<string>(STORAGE_KEY, DEFAULT_LANG);
  return (LANGS as readonly string[]).includes(stored) ? (stored as Lang) : DEFAULT_LANG;
}

// Bileşen dışı kod (api, görsel işleme) için geçerli dil
let currentLang: Lang = initialLang();

export function getLang(): Lang {
  return currentLang;
}

export type TParams = Record<string, string | number>;

/** Geçerli dilde metni döner; {ad} yer tutucularını doldurur. */
export function t(key: MessageKey, params?: TParams, lang: Lang = currentLang): string {
  const text = MESSAGES[lang][key] ?? MESSAGES.tr[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

export function localeOf(lang: Lang): string {
  return lang === 'de' ? 'de-DE' : 'tr-TR';
}

interface I18nState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, params?: TParams) => string;
  /** Malzemenin geçerli dildeki adı (Almanca ad yoksa Türkçe ad). */
  ingName: (ing: Pick<Ingredient, 'name' | 'name_de'>) => string;
  catName: (cat: Pick<IngredientCategory, 'name' | 'name_de'>) => string;
  unitLabel: (unit: string | null | undefined) => string;
  difficultyLabel: (d: string | null | undefined) => string;
  recipeCategoryLabel: (c: string | null | undefined) => string;
  formatMinutes: (min: number | null) => string | null;
  compare: (a: string, b: string) => number;
}

const I18nContext = createContext<I18nState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(currentLang);

  useEffect(() => {
    currentLang = lang;
    document.documentElement.lang = lang;
    writeStorage(STORAGE_KEY, lang);
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    currentLang = next;
    setLangState(next);
  }, []);

  const value = useMemo<I18nState>(() => {
    const de = lang === 'de';
    const locale = localeOf(lang);
    const tt = (key: MessageKey, params?: TParams) => t(key, params, lang);
    return {
      lang,
      setLang,
      t: tt,
      ingName: (ing) => (de && ing.name_de ? ing.name_de : ing.name),
      catName: (cat) => (de && cat.name_de ? cat.name_de : cat.name),
      unitLabel: (u) => (u ? (de ? (UNIT_DE[u] ?? u) : u) : ''),
      difficultyLabel: (d) => (d ? (de ? (DIFFICULTY_DE[d] ?? d) : d) : ''),
      recipeCategoryLabel: (c) => (c ? (de ? (RECIPE_CATEGORY_DE[c] ?? c) : c) : ''),
      formatMinutes: (min) => {
        if (!min) return null;
        if (min < 60) return tt('time.min', { n: min });
        const h = Math.floor(min / 60);
        const m = min % 60;
        return m ? tt('time.hmin', { h, m }) : tt('time.h', { h });
      },
      compare: (a, b) => a.localeCompare(b, locale),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nState {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside LanguageProvider');
  return ctx;
}

/** Almanca kategori etiketini veritabanındaki Türkçe değere çevirir ("Suppe" → "Çorba"). */
export function canonicalRecipeCategory(value: string): string {
  const v = value.trim().toLocaleLowerCase('de-DE');
  const hit = Object.entries(RECIPE_CATEGORY_DE).find(([, label]) => label.toLocaleLowerCase('de-DE') === v);
  return hit ? hit[0] : value.trim();
}
