import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useIngredients } from '../context/IngredientsContext';
import { matchRecipes } from '../lib/api';
import { readStorage, useDebounced, writeStorage } from '../lib/hooks';
import { suggestIngredients } from '../lib/ingredientMatch';
import { compareTr, includesTr } from '../lib/turkishText';
import type { Ingredient, MatchResult } from '../lib/types';
import RecipeCard from '../components/RecipeCard';
import { EmptyState, ErrorBox, Spinner } from '../components/States';

const STORAGE_KEY = 'essenfinder:pantry:v1';

interface PantryState {
  selected: number[];
  ignoreStaples: boolean;
  maxMissing: number;
}

const DEFAULT_STATE: PantryState = { selected: [], ignoreStaples: true, maxMissing: 2 };

function loadState(): PantryState {
  const s = readStorage<Partial<PantryState>>(STORAGE_KEY, {});
  return {
    selected: Array.isArray(s.selected) ? s.selected.filter((x): x is number => typeof x === 'number') : [],
    ignoreStaples: typeof s.ignoreStaples === 'boolean' ? s.ignoreStaples : true,
    maxMissing:
      typeof s.maxMissing === 'number' && s.maxMissing >= 0 && s.maxMissing <= 3 ? s.maxMissing : DEFAULT_STATE.maxMissing,
  };
}

export default function PantryPage() {
  const { ingredients, categories, byId, loading, error, reload } = useIngredients();
  const [state, setState] = useState<PantryState>(loadState);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [openCats, setOpenCats] = useState<Set<number>>(() => new Set([1]));
  const [results, setResults] = useState<MatchResult[] | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matching, setMatching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => writeStorage(STORAGE_KEY, state), [state]);

  const selectedSet = useMemo(() => new Set(state.selected), [state.selected]);
  const selectedIngredients = useMemo(
    () => state.selected.map((id) => byId.get(id)).filter((x): x is Ingredient => Boolean(x)),
    [state.selected, byId],
  );

  const toggle = (id: number) =>
    setState((s) => ({
      ...s,
      selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id],
    }));

  const suggestions = useMemo(
    () => (query.trim() ? suggestIngredients(query, ingredients, 8) : []),
    [query, ingredients],
  );
  useEffect(() => setHighlight(0), [query]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const ing = suggestions[highlight] ?? suggestions[0];
      if (ing) {
        if (!selectedSet.has(ing.id)) toggle(ing.id);
        setQuery('');
      }
    } else if (e.key === 'Escape') {
      setQuery('');
    }
  };

  // Kategoriye göre gruplanmış (arama varsa filtrelenmiş) malzemeler
  const grouped = useMemo(() => {
    const map = new Map<number, Ingredient[]>();
    for (const ing of ingredients) {
      if (query.trim() && !includesTr(ing.name, query)) continue;
      const cid = ing.category_id ?? 0;
      const list = map.get(cid) ?? [];
      list.push(ing);
      map.set(cid, list);
    }
    const cats = [...categories];
    if (map.has(0)) cats.push({ id: 0, name: 'Kategorisiz', sort_order: 999 });
    return cats
      .map((c) => ({ category: c, items: (map.get(c.id) ?? []).sort((a, b) => compareTr(a.name, b.name)) }))
      .filter((g) => g.items.length > 0);
  }, [ingredients, categories, query]);

  // Eşleşen tarifleri canlı getir (gecikmeli)
  // Sabit bir anahtar üzerinden gecikme: nesne kimliği her render'da değişmesin
  const debouncedKey = useDebounced(
    JSON.stringify({ ids: state.selected, ignore: state.ignoreStaples, max: state.maxMissing }),
    350,
  );
  useEffect(() => {
    const debounced = JSON.parse(debouncedKey) as { ids: number[]; ignore: boolean; max: number };
    if (debounced.ids.length === 0) {
      setResults(null);
      setMatchError(null);
      return;
    }
    let active = true;
    setMatching(true);
    setMatchError(null);
    matchRecipes(debounced.ids, debounced.ignore, debounced.max)
      .then((r) => {
        if (active) setResults(r);
      })
      .catch((e: unknown) => {
        if (active) setMatchError(e instanceof Error ? e.message : 'Tarifler getirilemedi');
      })
      .finally(() => {
        if (active) setMatching(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedKey]);

  const sections = useMemo(() => {
    const out: { missing: number; items: MatchResult[] }[] = [];
    for (let m = 0; m <= state.maxMissing; m++) {
      const items = (results ?? []).filter((r) => r.missing === m);
      if (items.length) out.push({ missing: m, items });
    }
    return out;
  }, [results, state.maxMissing]);

  const toggleCat = (id: number) =>
    setOpenCats((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Elimde Ne Var?</h1>
        <p className="text-stone-500">Evdeki malzemeleri seç, yapabileceğin tarifleri hemen görelim.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* Seçici */}
        <section className="space-y-4">
          <div className="card p-4 space-y-3">
            <div className="relative">
              <input
                ref={inputRef}
                type="search"
                className="input"
                placeholder="Malzeme ara… (ör. domates) — Enter ile seç"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                aria-label="Malzeme ara"
                autoComplete="off"
              />
              {suggestions.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg" role="listbox">
                  {suggestions.map((s, i) => (
                    <li
                      key={s.id}
                      role="option"
                      aria-selected={i === highlight}
                      className={`flex cursor-pointer items-center px-3 py-2 text-sm ${i === highlight ? 'bg-brand-50' : 'hover:bg-stone-50'}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        toggle(s.id);
                        setQuery('');
                        inputRef.current?.focus();
                      }}
                      onMouseEnter={() => setHighlight(i)}
                    >
                      <span className="font-medium">{s.name}</span>
                      {selectedSet.has(s.id) && <span className="ml-2 text-olive-600">✔ seçili</span>}
                      <span className="ml-auto text-xs text-stone-400">
                        {categories.find((c) => c.id === s.category_id)?.name}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-stone-700">Seçtiklerin ({selectedIngredients.length})</span>
                {selectedIngredients.length > 0 && (
                  <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => setState((s) => ({ ...s, selected: [] }))}>
                    Temizle
                  </button>
                )}
              </div>
              {selectedIngredients.length === 0 ? (
                <p className="text-sm text-stone-400 italic">Henüz malzeme seçmedin.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedIngredients.map((ing) => (
                    <button
                      key={ing.id}
                      type="button"
                      className="chip bg-brand-600 border-brand-600 text-white hover:bg-brand-700"
                      onClick={() => toggle(ing.id)}
                      title="Kaldır"
                    >
                      {ing.name} <span aria-hidden>✕</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-stone-100 pt-3 text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand-600"
                  checked={state.ignoreStaples}
                  onChange={(e) => setState((s) => ({ ...s, ignoreStaples: e.target.checked }))}
                />
                Temel malzemeleri (tuz, su, yağ...) yok say
              </label>
              <label className="flex items-center gap-2">
                En fazla eksik:
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={state.maxMissing}
                  onChange={(e) => setState((s) => ({ ...s, maxMissing: Number(e.target.value) }))}
                  className="accent-brand-600"
                  aria-label="En fazla eksik malzeme sayısı"
                />
                <span className="w-4 font-semibold text-brand-700">{state.maxMissing}</span>
              </label>
            </div>
          </div>

          {error && <ErrorBox message={error} onRetry={reload} />}
          {loading ? (
            <Spinner label="Malzemeler yükleniyor…" />
          ) : (
            <div className="space-y-2">
              {grouped.length === 0 && <p className="text-sm text-stone-500">“{query}” ile eşleşen malzeme yok.</p>}
              {grouped.map(({ category, items }) => {
                const isOpen = query.trim() !== '' || openCats.has(category.id);
                const selectedCount = items.filter((i) => selectedSet.has(i.id)).length;
                return (
                  <div key={category.id} className="card overflow-hidden">
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left font-semibold text-stone-700 hover:bg-stone-50"
                      onClick={() => toggleCat(category.id)}
                      aria-expanded={isOpen}
                    >
                      <span>{category.name}</span>
                      <span className="text-xs font-normal text-stone-400">{items.length}</span>
                      {selectedCount > 0 && (
                        <span className="rounded-full bg-brand-100 px-2 text-xs text-brand-800">{selectedCount} seçili</span>
                      )}
                      <span className="ml-auto text-stone-400">{isOpen ? '▴' : '▾'}</span>
                    </button>
                    {isOpen && (
                      <div className="flex flex-wrap gap-2 px-4 pb-4">
                        {items.map((ing) => {
                          const on = selectedSet.has(ing.id);
                          return (
                            <button
                              key={ing.id}
                              type="button"
                              onClick={() => toggle(ing.id)}
                              aria-pressed={on}
                              className={`chip ${
                                on
                                  ? 'bg-brand-600 border-brand-600 text-white'
                                  : 'bg-white border-stone-200 text-stone-700 hover:border-brand-300'
                              } ${ing.is_staple && state.ignoreStaples && !on ? 'opacity-60' : ''}`}
                              title={ing.is_staple ? 'Temel malzeme' : undefined}
                            >
                              {ing.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Sonuçlar */}
        <section className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold">Yapabileceklerin</h2>
            {matching && <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />}
          </div>
          {matchError && <ErrorBox message={matchError} />}
          {state.selected.length === 0 && (
            <EmptyState icon="🧺" title="Malzeme seçerek başla">
              Soldan evde olan malzemeleri seç; tarifler burada anında listelenir.
            </EmptyState>
          )}
          {state.selected.length > 0 && results !== null && sections.length === 0 && !matching && (
            <EmptyState icon="🤔" title="Bu malzemelerle eşleşen tarif yok">
              Biraz daha malzeme ekle ya da izin verilen eksik sayısını artır.
            </EmptyState>
          )}
          {state.selected.length > 0 && results === null && !matchError && <Spinner label="Tarifler aranıyor…" />}
          {sections.map(({ missing, items }) => (
            <div key={missing} className="space-y-3">
              <h3 className={`text-lg font-bold ${missing === 0 ? 'text-olive-600' : 'text-stone-700'}`}>
                {missing === 0 ? '✅ Hemen yapabilirsin' : `${missing} eksik`}
                <span className="ml-2 text-sm font-normal text-stone-400">({items.length})</span>
              </h3>
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
                {items.map((r) => (
                  <RecipeCard
                    key={r.recipe_id}
                    id={r.recipe_id}
                    title={r.title}
                    imagePath={r.image_path}
                    footer={
                      <div className="text-xs space-y-1">
                        <div className="text-stone-500">
                          {r.matched}/{r.total_required} malzeme var
                        </div>
                        {r.missing_names.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            <span className="text-stone-500">Eksik:</span>
                            {r.missing_names.map((n) => (
                              <span key={n} className="rounded-full bg-red-50 px-2 text-red-700">
                                {n}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
