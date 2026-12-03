import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, SearchX, ShoppingBasket } from 'lucide-react';
import { listRecipes } from '../lib/api';
import type { RecipeSummary } from '../lib/types';
import { includesTr } from '../lib/turkishText';
import { totalMinutes } from '../lib/hooks';
import RecipeCard from '../components/RecipeCard';
import { EmptyState, ErrorBox, RecipeGridSkeleton } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';

export default function RecipesPage() {
  const { user } = useAuth();
  const { t, recipeCategoryLabel, formatMinutes, compare } = useI18n();
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    setRecipes(null);
    listRecipes()
      .then(setRecipes)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : t('err.recipes')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(load, [load]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of recipes ?? []) if (r.category) set.add(r.category);
    return [...set].sort((a, b) => compare(recipeCategoryLabel(a), recipeCategoryLabel(b)));
  }, [recipes, compare, recipeCategoryLabel]);

  const filtered = useMemo(
    () =>
      (recipes ?? []).filter(
        (r) => (!category || r.category === category) && (!query || includesTr(r.title, query)),
      ),
    [recipes, query, category],
  );

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-brand-800 px-6 py-10 text-white shadow-lift sm:px-10 sm:py-14">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-brand-700" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-herb-700/70" />
        <div aria-hidden className="pointer-events-none absolute right-10 top-10 hidden h-24 w-24 rounded-3xl bg-amber-400/90 rotate-12 md:block" />
        <div className="relative max-w-xl">
          {recipes && recipes.length > 0 && (
            <p className="mb-3 inline-flex rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              {t('home.count', { n: recipes.length })}
            </p>
          )}
          <h1 className="text-4xl font-extrabold leading-[1.1] text-white sm:text-5xl">{t('home.title')}</h1>
          <p className="mt-4 text-lg leading-relaxed text-brand-50">{t('home.text')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/elimdekiler" className="btn bg-white text-brand-800 shadow-sm hover:bg-brand-50">
              <ShoppingBasket className="h-5 w-5" aria-hidden />
              {t('home.cta')}
            </Link>
            {user && (
              <Link to="/tarif-ekle" className="btn text-white ring-1 ring-white/40 hover:bg-white/10">
                <Plus className="h-5 w-5" aria-hidden />
                {t('home.ctaAdd')}
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500" aria-hidden />
          <input
            type="search"
            className="input !pl-11"
            placeholder={t('recipes.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('recipes.searchLabel')}
          />
        </div>
        {categories.length > 0 && (
          <div role="group" aria-label={t('recipes.filters')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <button
              type="button"
              aria-pressed={!category}
              className={`whitespace-nowrap ${!category ? 'chip-on' : 'chip-off'}`}
              onClick={() => setCategory(null)}
            >
              {t('recipes.all')}
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                className={`whitespace-nowrap ${category === c ? 'chip-on' : 'chip-off'}`}
                onClick={() => setCategory(category === c ? null : c)}
              >
                {recipeCategoryLabel(c)}
              </button>
            ))}
          </div>
        )}
      </section>

      {error && <ErrorBox message={error} onRetry={load} />}
      {!error && recipes === null && <RecipeGridSkeleton />}
      {recipes !== null && recipes.length === 0 && (
        <EmptyState title={t('recipes.emptyTitle')}>
          {user ? (
            <Link to="/tarif-ekle" className="btn-primary mt-3">
              <Plus className="h-4 w-4" aria-hidden />
              {t('recipes.addFirst')}
            </Link>
          ) : (
            t('recipes.emptyText')
          )}
        </EmptyState>
      )}
      {recipes !== null && recipes.length > 0 && filtered.length === 0 && (
        <EmptyState icon={SearchX} title={t('recipes.noMatchTitle')}>
          {t('recipes.noMatchText')}
        </EmptyState>
      )}
      {filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((r) => (
            <RecipeCard
              key={r.id}
              id={r.id}
              title={r.title}
              imagePath={r.image_path}
              time={formatMinutes(totalMinutes(r.prep_minutes, r.cook_minutes))}
              difficulty={r.difficulty}
              category={r.category}
            />
          ))}
        </div>
      )}
    </div>
  );
}
