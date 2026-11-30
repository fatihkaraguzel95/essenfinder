import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listRecipes } from '../lib/api';
import type { RecipeSummary } from '../lib/types';
import { compareTr, includesTr } from '../lib/turkishText';
import { formatMinutes, totalMinutes } from '../lib/hooks';
import RecipeCard from '../components/RecipeCard';
import { EmptyState, ErrorBox, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';

export default function RecipesPage() {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    setRecipes(null);
    listRecipes()
      .then(setRecipes)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Tarifler yüklenemedi'));
  }, []);

  useEffect(load, [load]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const r of recipes ?? []) if (r.category) set.add(r.category);
    return [...set].sort(compareTr);
  }, [recipes]);

  const filtered = useMemo(
    () =>
      (recipes ?? []).filter(
        (r) => (!category || r.category === category) && (!query || includesTr(r.title, query)),
      ),
    [recipes, query, category],
  );

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-brand-600 to-amber-500 text-white p-6 sm:p-8 shadow">
        <h1 className="text-3xl sm:text-4xl font-bold">Bugün ne pişirsek?</h1>
        <p className="mt-2 text-brand-50 max-w-xl">
          Tariflere göz at ya da evdeki malzemeleri seç, hemen yapabileceklerini görelim.
        </p>
        <Link to="/elimdekiler" className="btn mt-4 bg-white text-brand-700 hover:bg-brand-50">
          🧺 Elimde ne var?
        </Link>
      </section>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          className="input sm:max-w-sm"
          placeholder="Tarif ara… (ör. çorba)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Tarif ara"
        />
        {categories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              className={`chip whitespace-nowrap ${!category ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-stone-200'}`}
              onClick={() => setCategory(null)}
            >
              Tümü
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={`chip whitespace-nowrap ${category === c ? 'bg-brand-600 text-white border-brand-600' : 'bg-white border-stone-200 hover:border-brand-300'}`}
                onClick={() => setCategory(category === c ? null : c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <ErrorBox message={error} onRetry={load} />}
      {!error && recipes === null && <Spinner label="Tarifler yükleniyor…" />}
      {recipes !== null && recipes.length === 0 && (
        <EmptyState title="Henüz tarif yok">
          {user ? (
            <Link to="/tarif-ekle" className="btn-primary mt-2">
              İlk tarifi ekle
            </Link>
          ) : (
            'Yakında burada lezzetli tarifler olacak.'
          )}
        </EmptyState>
      )}
      {recipes !== null && recipes.length > 0 && filtered.length === 0 && (
        <EmptyState icon="🔍" title="Aramanızla eşleşen tarif bulunamadı">
          Farklı bir kelime deneyin ya da kategori filtresini kaldırın.
        </EmptyState>
      )}
      {filtered.length > 0 && (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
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
