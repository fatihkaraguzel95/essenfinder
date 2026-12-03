import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createIngredient, fetchCategories, fetchIngredients } from '../lib/api';
import type { Ingredient, IngredientCategory } from '../lib/types';
import { compareTr, normalize } from '../lib/turkishText';
import { t } from '../i18n';

interface IngredientsState {
  ingredients: Ingredient[];
  categories: IngredientCategory[];
  byId: Map<number, Ingredient>;
  /** Normalize edilmiş Türkçe ad → malzeme (match_recipes eksik adlarını çevirmek için) */
  byName: Map<string, Ingredient>;
  loading: boolean;
  error: string | null;
  reload: () => void;
  addIngredient: (name: string, categoryId: number | null, nameDe?: string | null) => Promise<Ingredient>;
}

const IngredientsContext = createContext<IngredientsState | null>(null);

/** Malzeme kataloğunu bir kez yükler ve uygulama boyunca önbellekte tutar. */
export function IngredientsProvider({ children }: { children: ReactNode }) {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [categories, setCategories] = useState<IngredientCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([fetchIngredients(), fetchCategories()])
      .then(([ings, cats]) => {
        if (!active) return;
        setIngredients([...ings].sort((a, b) => compareTr(a.name, b.name)));
        setCategories(cats);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : t('err.ingredients'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const addIngredient = useCallback(async (name: string, categoryId: number | null, nameDe: string | null = null) => {
    const ing = await createIngredient(name, categoryId, nameDe);
    setIngredients((prev) =>
      prev.some((p) => p.id === ing.id)
        ? prev
        : [...prev, ing].sort((a, b) => compareTr(a.name, b.name)),
    );
    return ing;
  }, []);

  const byId = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const byName = useMemo(() => new Map(ingredients.map((i) => [normalize(i.name), i])), [ingredients]);

  const value = useMemo<IngredientsState>(
    () => ({ ingredients, categories, byId, byName, loading, error, reload, addIngredient }),
    [ingredients, categories, byId, byName, loading, error, reload, addIngredient],
  );

  return <IngredientsContext.Provider value={value}>{children}</IngredientsContext.Provider>;
}

export function useIngredients(): IngredientsState {
  const ctx = useContext(IngredientsContext);
  if (!ctx) throw new Error('useIngredients, IngredientsProvider içinde kullanılmalı');
  return ctx;
}
