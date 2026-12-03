import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown, CircleCheck, Loader2, Plus, Search, SearchX, ShoppingBasket, X } from 'lucide-react';
import { useIngredients } from '../context/IngredientsContext';
import { matchRecipes } from '../lib/api';
import { readStorage, useDebounced, writeStorage } from '../lib/hooks';
import { ingredientNames, matchIngredient, suggestIngredients } from '../lib/ingredientMatch';
import { POPULAR_INGREDIENTS } from '../lib/popular';
import { includesTr, normalize } from '../lib/turkishText';
import type { Ingredient, IngredientCategory, MatchResult } from '../lib/types';
import RecipeCard from '../components/RecipeCard';
import { EmptyState, ErrorBox, Spinner } from '../components/States';
import { useI18n } from '../i18n';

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
  const { ingredients, categories, byId, byName, loading, error, reload } = useIngredients();
  const { t, ingName, catName, compare } = useI18n();
  const [state, setState] = useState<PantryState>(loadState);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [focused, setFocused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [openCats, setOpenCats] = useState<Set<number>>(() => new Set([1]));
  const [results, setResults] = useState<MatchResult[] | null>(null);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [matching, setMatching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const listId = useId();
  const helpId = useId();

  useEffect(() => writeStorage(STORAGE_KEY, state), [state]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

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

  const addMany = (ids: number[]) =>
    setState((s) => {
      const next = [...s.selected];
      for (const id of ids) if (!next.includes(id)) next.push(id);
      return { ...s, selected: next };
    });

  // Virgülle yazılmışsa yalnızca son parça için öneri göster
  const lastPart = query.split(',').pop() ?? '';
  const suggestions = useMemo(
    () => (lastPart.trim() ? suggestIngredients(lastPart, ingredients, 8) : []),
    [lastPart, ingredients],
  );
  useEffect(() => setHighlight(0), [query]);

  const popular = useMemo(
    () =>
      POPULAR_INGREDIENTS.map((n) => byName.get(normalize(n))).filter(
        (x): x is Ingredient => Boolean(x) && !selectedSet.has((x as Ingredient).id),
      ),
    [byName, selectedSet],
  );

  /** Virgülle ayrılmış metindeki tüm malzemeleri ekler. */
  const commitText = (pickHighlighted: boolean) => {
    const parts = query
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const ids: number[] = [];
    const missing: string[] = [];
    parts.forEach((part, i) => {
      const isLast = i === parts.length - 1;
      const picked = isLast && pickHighlighted ? (suggestions[highlight] ?? suggestions[0]) : undefined;
      const ing = picked ?? matchIngredient(part, ingredients)?.ingredient ?? suggestIngredients(part, ingredients, 1)[0];
      if (ing) ids.push(ing.id);
      else missing.push(part);
    });
    addMany(ids);
    setQuery(missing.join(', '));
    const msgs: string[] = [];
    if (ids.length > 1) msgs.push(t('pantry.addedN', { n: ids.length }));
    if (missing.length) msgs.push(t('pantry.notFound', { names: missing.join(', ') }));
    setNotice(msgs.length ? msgs.join(' · ') : null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commitText(true);
    } else if (e.key === 'Escape') {
      setQuery('');
    } else if (e.key === 'Backspace' && query === '' && state.selected.length > 0) {
      // Boş kutuda geri silme son eklenen malzemeyi kaldırır
      setState((s) => ({ ...s, selected: s.selected.slice(0, -1) }));
    }
  };

  const pickSuggestion = (ing: Ingredient) => {
    const head = query.split(',').slice(0, -1).join(',');
    if (!selectedSet.has(ing.id)) toggle(ing.id);
    setQuery(head ? `${head}, ` : '');
    inputRef.current?.focus();
  };

  // Kategoriye göre gruplanmış (arama varsa filtrelenmiş) malzemeler
  const grouped = useMemo(() => {
    const q = lastPart.trim();
    const map = new Map<number, Ingredient[]>();
    for (const ing of ingredients) {
      if (q && !ingredientNames(ing).some((n) => includesTr(n, q))) continue;
      const cid = ing.category_id ?? 0;
      const list = map.get(cid) ?? [];
      list.push(ing);
      map.set(cid, list);
    }
    const cats: IngredientCategory[] = [...categories];
    if (map.has(0)) cats.push({ id: 0, name: t('pantry.uncategorized'), name_de: null, sort_order: 999 });
    return cats
      .map((c) => ({ category: c, items: (map.get(c.id) ?? []).sort((a, b) => compare(ingName(a), ingName(b))) }))
      .filter((g) => g.items.length > 0);
  }, [ingredients, categories, lastPart, compare, ingName, t]);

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
        if (active) setMatchError(e instanceof Error ? e.message : t('err.match'));
      })
      .finally(() => {
        if (active) setMatching(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKey]);

  const sections = useMemo(() => {
    const out: { missing: number; items: MatchResult[] }[] = [];
    for (let m = 0; m <= state.maxMissing; m++) {
      const items = (results ?? []).filter((r) => r.missing === m);
      if (items.length) out.push({ missing: m, items });
    }
    return out;
  }, [results, state.maxMissing]);
  const resultCount = sections.reduce((n, s) => n + s.items.length, 0);

  /** RPC eksik adları Türkçe döner; katalogdan geçerli dile çevir. */
  const displayName = (trName: string) => {
    const ing = byName.get(normalize(trName));
    return ing ? ingName(ing) : trName;
  };

  const toggleCat = (id: number) =>
    setOpenCats((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const showSuggestions = focused && suggestions.length > 0;

  return (
    <div className="space-y-8">
      <header className="max-w-2xl">
        <h1 className="text-4xl font-extrabold sm:text-5xl">{t('pantry.title')}</h1>
        <p className="mt-3 text-lg text-stone-700">{t('pantry.subtitle')}</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Seçici */}
        <section className="space-y-5">
          <div className="card space-y-5 p-5 sm:p-6">
            <div>
              <label htmlFor="pantry-input" className="label">
                {t('pantry.searchLabel')}
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500" aria-hidden />
                <input
                  id="pantry-input"
                  ref={inputRef}
                  type="text"
                  className="input !min-h-12 !pl-11 !pr-12"
                  placeholder={t('pantry.searchPlaceholder')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onKeyDown}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setTimeout(() => setFocused(false), 150)}
                  role="combobox"
                  aria-expanded={showSuggestions}
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-describedby={helpId}
                  autoComplete="off"
                  disabled={loading}
                />
                {query.trim() && (
                  <button
                    type="button"
                    className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-lg bg-brand-700 text-white transition hover:bg-brand-800"
                    aria-label={t('pantry.searchLabel')}
                    onClick={() => commitText(true)}
                  >
                    <Plus className="h-5 w-5" aria-hidden />
                  </button>
                )}
                {showSuggestions && (
                  <ul
                    id={listId}
                    role="listbox"
                    className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl bg-white py-1 shadow-lift ring-1 ring-line"
                  >
                    {suggestions.map((s, i) => (
                      <li
                        key={s.id}
                        role="option"
                        aria-selected={i === highlight}
                        className={`flex min-h-11 cursor-pointer items-center gap-2 px-4 text-[15px] ${
                          i === highlight ? 'bg-brand-50' : 'hover:bg-muted'
                        }`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickSuggestion(s);
                        }}
                        onMouseEnter={() => setHighlight(i)}
                      >
                        <span className="font-semibold text-stone-900">{ingName(s)}</span>
                        {selectedSet.has(s.id) && (
                          <span className="inline-flex items-center gap-1 text-sm text-herb-700">
                            <Check className="h-4 w-4" aria-hidden />
                            {t('pantry.selectedTag')}
                          </span>
                        )}
                        <span className="ml-auto text-xs text-stone-500">
                          {(() => {
                            const c = categories.find((cat) => cat.id === s.category_id);
                            return c ? catName(c) : '';
                          })()}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p id={helpId} className="help">
                {t('pantry.searchHelp')}
              </p>
              {notice && (
                <p className="mt-2 text-sm font-medium text-brand-800" role="status" aria-live="polite">
                  {notice}
                </p>
              )}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-sans text-sm font-bold text-stone-800">
                  {t('pantry.yours', { n: selectedIngredients.length })}
                </h2>
                {selectedIngredients.length > 0 && (
                  <button
                    type="button"
                    className="min-h-9 cursor-pointer rounded-lg px-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                    onClick={() => setState((s) => ({ ...s, selected: [] }))}
                  >
                    {t('common.clear')}
                  </button>
                )}
              </div>
              {selectedIngredients.length === 0 ? (
                <p className="text-[15px] italic text-stone-600">{t('pantry.none')}</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {selectedIngredients.map((ing) => (
                    <li key={ing.id}>
                      <button
                        type="button"
                        className="chip-on"
                        onClick={() => toggle(ing.id)}
                        aria-label={`${ingName(ing)} – ${t('common.remove')}`}
                      >
                        {ingName(ing)}
                        <X className="h-4 w-4 opacity-80" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {popular.length > 0 && (
              <div>
                <h2 className="mb-2 font-sans text-sm font-bold text-stone-800">{t('pantry.popular')}</h2>
                <div className="flex flex-wrap gap-2">
                  {popular.map((ing) => (
                    <button key={ing.id} type="button" className="chip-off" onClick={() => toggle(ing.id)}>
                      <Plus className="h-4 w-4 text-brand-700" aria-hidden />
                      {ingName(ing)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-line pt-5">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-stone-800">
                <input
                  type="checkbox"
                  className="h-5 w-5 cursor-pointer accent-brand-700"
                  checked={state.ignoreStaples}
                  onChange={(e) => setState((s) => ({ ...s, ignoreStaples: e.target.checked }))}
                />
                {t('pantry.ignoreStaples')}
              </label>
              <div className="flex items-center gap-3">
                <span className="text-[15px] text-stone-800" id="max-missing-label">
                  {t('pantry.maxMissing')}
                </span>
                <div role="radiogroup" aria-labelledby="max-missing-label" className="inline-flex rounded-xl bg-muted p-1 ring-1 ring-line">
                  {[0, 1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={state.maxMissing === n}
                      aria-label={`${t('pantry.maxMissingLabel')}: ${n}`}
                      onClick={() => setState((s) => ({ ...s, maxMissing: n }))}
                      className={`h-9 w-10 cursor-pointer rounded-lg text-sm font-bold tabular-nums transition duration-200 ${
                        state.maxMissing === n ? 'bg-white text-brand-800 shadow-sm' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {error && <ErrorBox message={error} onRetry={reload} />}

          <div className="card overflow-hidden">
            <button
              type="button"
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-5 text-left font-bold text-stone-900 hover:bg-muted"
              onClick={() => setBrowseOpen((v) => !v)}
              aria-expanded={browseOpen || lastPart.trim() !== ''}
            >
              {t('pantry.browse')}
              <ChevronDown
                className={`ml-auto h-5 w-5 text-stone-500 transition duration-200 ${browseOpen || lastPart.trim() ? 'rotate-180' : ''}`}
                aria-hidden
              />
            </button>
            {(browseOpen || lastPart.trim() !== '') &&
              (loading ? (
                <Spinner label={t('pantry.loadingIngredients')} />
              ) : (
                <div className="divide-y divide-line border-t border-line">
                  {grouped.length === 0 && (
                    <p className="px-5 py-4 text-[15px] text-stone-600">{t('pantry.noIngredientMatch', { q: lastPart.trim() })}</p>
                  )}
                  {grouped.map(({ category, items }) => {
                    const isOpen = lastPart.trim() !== '' || openCats.has(category.id);
                    const selectedCount = items.filter((i) => selectedSet.has(i.id)).length;
                    return (
                      <div key={category.id}>
                        <button
                          type="button"
                          className="flex min-h-12 w-full cursor-pointer items-center gap-2 px-5 text-left font-semibold text-stone-800 hover:bg-muted"
                          onClick={() => toggleCat(category.id)}
                          aria-expanded={isOpen}
                        >
                          <span>{catName(category)}</span>
                          <span className="text-sm font-normal text-stone-500">{items.length}</span>
                          {selectedCount > 0 && (
                            <span className="rounded-full bg-brand-100 px-2 text-xs font-bold text-brand-800">
                              {t('pantry.selectedCount', { n: selectedCount })}
                            </span>
                          )}
                          <ChevronDown
                            className={`ml-auto h-4 w-4 text-stone-500 transition duration-200 ${isOpen ? 'rotate-180' : ''}`}
                            aria-hidden
                          />
                        </button>
                        {isOpen && (
                          <div className="flex flex-wrap gap-2 px-5 pb-4">
                            {items.map((ing) => {
                              const on = selectedSet.has(ing.id);
                              return (
                                <button
                                  key={ing.id}
                                  type="button"
                                  onClick={() => toggle(ing.id)}
                                  aria-pressed={on}
                                  className={`${on ? 'chip-on' : 'chip-off'} ${ing.is_staple && state.ignoreStaples && !on ? 'opacity-70' : ''}`}
                                  title={ing.is_staple ? t('pantry.staple') : undefined}
                                >
                                  {on && <Check className="h-4 w-4" aria-hidden />}
                                  {ingName(ing)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </section>

        {/* Sonuçlar */}
        <section ref={resultsRef} id="results" className="scroll-mt-20 space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center gap-3">
            <h2 className="text-3xl font-bold">{t('pantry.results')}</h2>
            {matching && <Loader2 className="h-5 w-5 animate-spin text-brand-700" aria-label={t('pantry.searching')} />}
          </div>
          {matchError && <ErrorBox message={matchError} />}
          {state.selected.length === 0 && (
            <EmptyState icon={ShoppingBasket} title={t('pantry.startTitle')}>
              {t('pantry.startText')}
            </EmptyState>
          )}
          {state.selected.length > 0 && results !== null && sections.length === 0 && !matching && (
            <EmptyState icon={SearchX} title={t('pantry.noResultsTitle')}>
              {t('pantry.noResultsText')}
            </EmptyState>
          )}
          {state.selected.length > 0 && results === null && !matchError && <Spinner label={t('pantry.searching')} />}
          {sections.map(({ missing, items }) => (
            <div key={missing} className="space-y-3">
              <h3
                className={`flex items-center gap-2 font-sans text-lg font-bold ${missing === 0 ? 'text-herb-700' : 'text-stone-800'}`}
              >
                {missing === 0 && <CircleCheck className="h-5 w-5" aria-hidden />}
                {missing === 0 ? t('pantry.readyNow') : missing === 1 ? t('pantry.missing1') : t('pantry.missingN', { n: missing })}
                <span className="rounded-full bg-muted px-2 text-sm font-semibold text-stone-600">{items.length}</span>
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {items.map((r) => (
                  <RecipeCard
                    key={r.recipe_id}
                    id={r.recipe_id}
                    title={r.title}
                    imagePath={r.image_path}
                    footer={
                      <div className="space-y-2 text-sm">
                        <div>
                          <div className="mb-1 text-stone-600">{t('pantry.haveOf', { a: r.matched, b: r.total_required })}</div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                            <div
                              className={`h-full rounded-full ${r.missing === 0 ? 'bg-herb-600' : 'bg-brand-500'}`}
                              style={{ width: `${r.total_required ? (r.matched / r.total_required) * 100 : 100}%` }}
                            />
                          </div>
                        </div>
                        {r.missing_names.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-stone-600">{t('pantry.missingLabel')}</span>
                            {r.missing_names.map((n) => (
                              <span key={n} className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800 ring-1 ring-red-200">
                                {displayName(n)}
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

      {/* Mobil: sonuçlara hızlı geçiş */}
      {resultCount > 0 && (
        <div className="fixed inset-x-4 bottom-20 z-20 lg:hidden">
          <button
            type="button"
            className="btn-accent w-full !min-h-12 shadow-lift"
            onClick={() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            <CircleCheck className="h-5 w-5" aria-hidden />
            {t('pantry.showResults', { n: resultCount })}
          </button>
        </div>
      )}
    </div>
  );
}
