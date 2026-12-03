import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowUp, ClipboardList, GripVertical, Plus, Sparkles, X } from 'lucide-react';
import { useIngredients } from '../context/IngredientsContext';
import { ingredientNames, matchIngredient, suggestIngredients } from '../lib/ingredientMatch';
import { parseIngredientLine, parseIngredientLines, UNITS, type ParsedIngredientLine } from '../lib/parseIngredientLine';
import { POPULAR_INGREDIENTS } from '../lib/popular';
import { equalsTr, normalize, trCapitalize } from '../lib/turkishText';
import type { Ingredient } from '../lib/types';
import { useI18n } from '../i18n';

export interface IngredientRow {
  key: string;
  ingredientId: number;
  name: string;
  amount: string;
  unit: string;
  note: string;
  isOptional: boolean;
}

let keySeq = 0;
export function newRowKey(): string {
  keySeq += 1;
  return `r${Date.now().toString(36)}${keySeq}`;
}

function rowFrom(ing: Ingredient, parsed: ParsedIngredientLine | null, extraNote: string | null): IngredientRow {
  const note = [parsed?.note, extraNote].filter(Boolean).join(', ');
  return {
    key: newRowKey(),
    ingredientId: ing.id,
    name: ing.name,
    amount: parsed?.amount ?? '',
    unit: parsed?.unit ?? '',
    note,
    isOptional: parsed?.optional ?? false,
  };
}

type Option =
  | { kind: 'ing'; ingredient: Ingredient; extra: string | null }
  | { kind: 'new'; name: string };

interface Props {
  rows: IngredientRow[];
  onChange: (rows: IngredientRow[]) => void;
}

export default function IngredientEntry({ rows, onChange }: Props) {
  const { ingredients, categories, byId, byName, addIngredient, loading, error } = useIngredients();
  const { t, lang, ingName, catName, unitLabel } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const helpId = useId();
  const [text, setText] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [newDraft, setNewDraft] = useState<{ name: string; categoryId: number | null; parsed: ParsedIngredientLine } | null>(null);
  const [busy, setBusy] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [armedKey, setArmedKey] = useState<string | null>(null);

  const defaultCategoryId = useMemo(
    () => categories.find((c) => c.name === 'Diğer')?.id ?? categories[0]?.id ?? null,
    [categories],
  );

  const parsed = useMemo(() => parseIngredientLine(text), [text]);
  const query = parsed.name;

  const options = useMemo<Option[]>(() => {
    if (!query.trim()) return [];
    const sugg = suggestIngredients(query, ingredients, 7);
    const opts: Option[] = sugg.map((ingredient) => ({ kind: 'ing', ingredient, extra: null }));
    const isExact = (ing: Ingredient) => ingredientNames(ing).some((n) => equalsTr(n, query));
    if (sugg.length === 0 || !sugg.some(isExact)) {
      const m = matchIngredient(query, ingredients);
      if (m && !sugg.some((s) => s.id === m.ingredient.id)) {
        opts.unshift({ kind: 'ing', ingredient: m.ingredient, extra: m.extra });
      }
    }
    const exact = opts.some((o) => o.kind === 'ing' && isExact(o.ingredient));
    if (!exact) opts.push({ kind: 'new', name: trCapitalize(query) });
    return opts;
  }, [query, ingredients]);

  const listedIds = useMemo(() => new Set(rows.map((r) => r.ingredientId)), [rows]);
  const quickPicks = useMemo(
    () =>
      POPULAR_INGREDIENTS.map((n) => byName.get(normalize(n)))
        .filter((x): x is Ingredient => Boolean(x) && !listedIds.has((x as Ingredient).id))
        .slice(0, 12),
    [byName, listedIds],
  );

  useEffect(() => setHighlight(0), [text]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!flashKey) return;
    const timer = setTimeout(() => setFlashKey(null), 1200);
    return () => clearTimeout(timer);
  }, [flashKey]);

  // Miktarı yazılmadan eklenen satırda miktar alanına odaklan
  useEffect(() => {
    if (!focusKey) return;
    document.getElementById(`amt-${focusKey}`)?.focus();
    setFocusKey(null);
  }, [focusKey, rows]);

  const categoryLabel = (id: number | null) => {
    const c = categories.find((x) => x.id === id);
    return c ? catName(c) : '';
  };
  const rowName = (r: IngredientRow) => {
    const ing = byId.get(r.ingredientId);
    return ing ? ingName(ing) : r.name;
  };

  /** Satır(lar) ekle; zaten listede olanları atla. Eklenenleri döner. */
  const appendRows = (newRows: IngredientRow[]): IngredientRow[] => {
    const existing = new Set(rows.map((r) => r.ingredientId));
    const fresh: IngredientRow[] = [];
    for (const r of newRows) {
      if (existing.has(r.ingredientId)) {
        const dup = rows.find((x) => x.ingredientId === r.ingredientId);
        if (dup) setFlashKey(dup.key);
        continue;
      }
      existing.add(r.ingredientId);
      fresh.push(r);
    }
    if (fresh.length) onChange([...rows, ...fresh]);
    return fresh;
  };

  const resetInput = () => {
    setText('');
    setOpen(false);
    setNewDraft(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  /** Tek satır ekler; miktar yazılmamışsa satırın miktar alanına geçer. */
  const addOne = (ing: Ingredient, p: ParsedIngredientLine | null, extra: string | null) => {
    const [added] = appendRows([rowFrom(ing, p, extra)]);
    if (!added) {
      setMessage(t('ing.alreadyListed', { name: ingName(ing) }));
      resetInput();
      return;
    }
    setText('');
    setOpen(false);
    setNewDraft(null);
    if (!added.amount) setFocusKey(added.key);
    else requestAnimationFrame(() => inputRef.current?.focus());
  };

  const choose = (opt: Option) => {
    if (opt.kind === 'ing') {
      addOne(opt.ingredient, parsed, opt.extra);
    } else {
      setNewDraft({ name: opt.name, categoryId: defaultCategoryId, parsed });
      setOpen(false);
    }
  };

  const confirmNew = async () => {
    if (!newDraft || !newDraft.name.trim()) return;
    setBusy(true);
    try {
      const name = trCapitalize(newDraft.name);
      const ing = await addIngredient(name, newDraft.categoryId, lang === 'de' ? name : null);
      setMessage(t('ing.addedToCatalog', { name: ingName(ing) }));
      addOne(ing, newDraft.parsed, null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t('ing.addFailed'));
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => Math.min(h + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      if (e.ctrlKey || e.metaKey) return; // form kaydetme kısayolu
      e.preventDefault();
      const opt = options[highlight] ?? options[0];
      if (opt) choose(opt);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setNewDraft(null);
    }
  };

  // --- Toplu yapıştırma ---
  const bulkLines = useMemo(
    () =>
      parseIngredientLines(bulkText).map((p) => {
        const m = p.name ? matchIngredient(p.name, ingredients) : null;
        return { parsed: p, match: m };
      }),
    [bulkText, ingredients],
  );
  const [bulkNewCats, setBulkNewCats] = useState<Record<number, number | null | 'skip'>>({});

  const addAllBulk = async () => {
    setBusy(true);
    try {
      const out: IngredientRow[] = [];
      for (let i = 0; i < bulkLines.length; i++) {
        const line = bulkLines[i];
        if (!line || !line.parsed.name) continue;
        if (line.match) {
          out.push(rowFrom(line.match.ingredient, line.parsed, line.match.extra));
        } else {
          const choice = bulkNewCats[i];
          if (choice === 'skip') continue;
          const name = trCapitalize(line.parsed.name);
          const ing = await addIngredient(name, choice ?? defaultCategoryId, lang === 'de' ? name : null);
          out.push(rowFrom(ing, line.parsed, null));
        }
      }
      const added = appendRows(out);
      setMessage(t('ing.bulkAdded', { n: added.length }));
      setBulkText('');
      setBulkNewCats({});
      setBulkOpen(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : t('ing.addFailed'));
    } finally {
      setBusy(false);
    }
  };

  // --- Satır düzenleme ---
  const updateRow = (key: string, patch: Partial<IngredientRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: string) => onChange(rows.filter((r) => r.key !== key));
  const moveRow = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return;
    const next = [...rows];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    onChange(next);
  };

  const showDropdown = open && options.length > 0 && !newDraft;
  const parsedBadge = [parsed.amount, unitLabel(parsed.unit)].filter(Boolean).join(' ');

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-700">{t('ing.catalogError', { e: error })}</p>}

      {/* Hızlı giriş */}
      <div>
        <label htmlFor="ingredient-input" className="label">
          {t('ing.inputLabel')}
        </label>
        <div className="relative">
          <input
            id="ingredient-input"
            ref={inputRef}
            type="text"
            className="input !min-h-12 pr-32"
            placeholder={loading ? t('ing.loading') : t('ing.placeholder')}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setNewDraft(null);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={onKeyDown}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData('text');
              if (/\r?\n/.test(pasted.trim())) {
                e.preventDefault();
                setBulkText((prev) => (prev ? `${prev}\n${pasted}` : pasted));
                setBulkOpen(true);
              }
            }}
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-describedby={helpId}
            autoComplete="off"
            disabled={loading}
          />
          {parsedBadge && query && (
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-lg bg-brand-50 px-2 py-1 text-sm font-semibold text-brand-800 ring-1 ring-brand-200">
              {parsedBadge}
            </span>
          )}
          {showDropdown && (
            <ul
              id={listId}
              role="listbox"
              className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl bg-white py-1 shadow-lift ring-1 ring-line"
            >
              {options.map((opt, i) => (
                <li
                  key={opt.kind === 'ing' ? `i${opt.ingredient.id}` : 'new'}
                  role="option"
                  aria-selected={i === highlight}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 px-4 text-[15px] ${
                    i === highlight ? 'bg-brand-50' : 'hover:bg-muted'
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(opt);
                  }}
                  onMouseEnter={() => setHighlight(i)}
                >
                  {opt.kind === 'ing' ? (
                    <>
                      <span className="font-semibold text-stone-900">{ingName(opt.ingredient)}</span>
                      {opt.extra && <span className="text-sm text-stone-600">({t('ing.notePrefix', { x: opt.extra })})</span>}
                      <span className="ml-auto text-xs text-stone-500">{categoryLabel(opt.ingredient.category_id)}</span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-2 font-semibold text-herb-700">
                      <Plus className="h-4 w-4" aria-hidden />
                      {t('ing.createNew', { name: opt.name })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p id={helpId} className="help">
          {t('ing.help')}
        </p>
      </div>

      {newDraft && (
        <div
          className="flex flex-wrap items-end gap-3 rounded-2xl bg-herb-50 p-4 ring-1 ring-herb-200"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
              e.preventDefault();
              void confirmNew();
            } else if (e.key === 'Escape') {
              setNewDraft(null);
              inputRef.current?.focus();
            }
          }}
        >
          <div className="min-w-[10rem] flex-1">
            <label className="label" htmlFor="new-ing-name">
              {t('ing.newName')}
            </label>
            <input
              id="new-ing-name"
              className="input"
              value={newDraft.name}
              onChange={(e) => setNewDraft({ ...newDraft, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="new-ing-cat">
              {t('form.category')}
            </label>
            <select
              id="new-ing-cat"
              className="input"
              autoFocus
              value={newDraft.categoryId ?? ''}
              onChange={(e) => setNewDraft({ ...newDraft, categoryId: e.target.value ? Number(e.target.value) : null })}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {catName(c)}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn-accent" onClick={() => void confirmNew()} disabled={busy}>
            {busy ? t('common.adding') : t('ing.addToCatalog')}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setNewDraft(null)}>
            {t('common.cancel')}
          </button>
        </div>
      )}

      {/* Hızlı ekle */}
      {quickPicks.length > 0 && (
        <div>
          <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-stone-800">
            <Sparkles className="h-4 w-4 text-brand-700" aria-hidden />
            {t('ing.quick')}
          </p>
          <div className="flex flex-wrap gap-2">
            {quickPicks.map((ing) => (
              <button key={ing.id} type="button" className="chip-off" onClick={() => addOne(ing, null, null)}>
                <Plus className="h-4 w-4 text-brand-700" aria-hidden />
                {ingName(ing)}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-secondary"
          aria-expanded={bulkOpen}
          onClick={() => setBulkOpen((v) => !v)}
        >
          <ClipboardList className="h-4 w-4" aria-hidden />
          {t('ing.bulk')}
        </button>
        {message && (
          <span className="text-sm font-medium text-brand-800" role="status" aria-live="polite">
            {message}
          </span>
        )}
      </div>

      {bulkOpen && (
        <div className="space-y-3 rounded-2xl bg-muted p-4 ring-1 ring-line">
          <textarea
            className="input min-h-[140px] font-mono text-sm"
            aria-label={t('ing.bulk')}
            placeholder={t('ing.bulkPlaceholder')}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            autoFocus
          />
          {bulkLines.length > 0 && (
            <>
              <ul className="space-y-1.5 text-[15px]">
                {bulkLines.map((l, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 ring-1 ring-line">
                    <span className="w-24 font-bold tabular-nums text-brand-800">
                      {[l.parsed.amount, unitLabel(l.parsed.unit)].filter(Boolean).join(' ') || '—'}
                    </span>
                    {l.match ? (
                      <>
                        <span className="font-semibold text-stone-900">{ingName(l.match.ingredient)}</span>
                        {(l.parsed.note || l.match.extra) && (
                          <span className="text-stone-600">({[l.parsed.note, l.match.extra].filter(Boolean).join(', ')})</span>
                        )}
                      </>
                    ) : l.parsed.name ? (
                      <>
                        <span className="font-semibold text-herb-700">
                          {t('ing.bulkNew', { name: trCapitalize(l.parsed.name) })}
                        </span>
                        <select
                          className="min-h-9 rounded-lg border border-line bg-white px-2 text-sm"
                          aria-label={t('form.category')}
                          value={String(bulkNewCats[i] ?? defaultCategoryId ?? '')}
                          onChange={(e) =>
                            setBulkNewCats({
                              ...bulkNewCats,
                              [i]: e.target.value === 'skip' ? 'skip' : Number(e.target.value),
                            })
                          }
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {catName(c)}
                            </option>
                          ))}
                          <option value="skip">{t('ing.bulkSkip')}</option>
                        </select>
                      </>
                    ) : (
                      <span className="text-stone-500">{t('ing.bulkNoName')}</span>
                    )}
                    {l.parsed.optional && <span className="text-xs text-stone-600">{t('common.optional')}</span>}
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button type="button" className="btn-primary" onClick={() => void addAllBulk()} disabled={busy}>
                  {busy ? t('common.adding') : t('ing.bulkAddAll', { n: bulkLines.filter((l) => l.parsed.name).length })}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setBulkText('');
                    setBulkOpen(false);
                  }}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Satırlar */}
      {rows.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-line px-4 py-6 text-center text-[15px] text-stone-600">
          {t('ing.empty')}
        </p>
      ) : (
        <div>
          <p className="mb-2 text-sm font-bold text-stone-800">{t('ing.count', { n: rows.length })}</p>
          <ul className="space-y-2">
            {rows.map((r, i) => {
              const name = rowName(r);
              const unitIsKnown = !r.unit || (UNITS as readonly string[]).includes(r.unit);
              return (
                <li
                  key={r.key}
                  draggable={armedKey === r.key}
                  onDragStart={(e) => {
                    setDragIndex(i);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null) moveRow(dragIndex, i);
                    setDragIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setArmedKey(null);
                  }}
                  className={`flex flex-wrap items-center gap-2 rounded-2xl bg-white p-2 ring-1 transition duration-200 sm:grid sm:grid-cols-[auto_5rem_8.5rem_minmax(0,1fr)_minmax(0,1fr)_auto_auto] ${
                    flashKey === r.key ? 'ring-2 ring-amber-400' : 'ring-line'
                  } ${dragIndex === i ? 'opacity-50' : ''}`}
                >
                  <span
                    className="hidden cursor-grab select-none items-center px-1 text-stone-400 hover:text-stone-600 sm:order-1 sm:flex"
                    aria-hidden
                    onMouseDown={() => setArmedKey(r.key)}
                    onMouseUp={() => setArmedKey(null)}
                  >
                    <GripVertical className="h-5 w-5" />
                  </span>
                  {/* Mobilde ad üstte, alanlar altta */}
                  <span className="order-1 min-w-0 flex-1 px-1 font-semibold text-stone-900 sm:order-4 sm:px-0">{name}</span>
                  <span className="order-3 basis-full sm:hidden" aria-hidden />
                  <input
                    id={`amt-${r.key}`}
                    className="input order-4 !w-20 !px-2.5 tabular-nums sm:order-2 sm:!w-full"
                    value={r.amount}
                    inputMode="decimal"
                    placeholder={t('ing.amount')}
                    aria-label={`${name}: ${t('ing.amount')}`}
                    onChange={(e) => updateRow(r.key, { amount: e.target.value })}
                  />
                  <select
                    className="input order-5 !w-32 !px-2 sm:order-3 sm:!w-full"
                    value={r.unit}
                    aria-label={`${name}: ${t('ing.unit')}`}
                    onChange={(e) => updateRow(r.key, { unit: e.target.value })}
                  >
                    <option value="">{t('ing.unit')}</option>
                    {!unitIsKnown && <option value={r.unit}>{r.unit}</option>}
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {unitLabel(u)}
                      </option>
                    ))}
                  </select>
                  <input
                    className="input order-6 !w-auto min-w-[8rem] flex-1 !px-2.5 sm:order-5 sm:!w-full"
                    value={r.note}
                    placeholder={t('ing.notePlaceholder')}
                    aria-label={`${name}: ${t('ing.note')}`}
                    onChange={(e) => updateRow(r.key, { note: e.target.value })}
                  />
                  <label className="order-7 flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap px-1 text-sm text-stone-700 sm:order-6">
                    <input
                      type="checkbox"
                      className="h-5 w-5 cursor-pointer accent-brand-700"
                      checked={r.isOptional}
                      onChange={(e) => updateRow(r.key, { isOptional: e.target.checked })}
                    />
                    {t('common.optional')}
                  </label>
                  <div className="order-2 flex items-center sm:order-7">
                    <button
                      type="button"
                      className="btn-icon !h-10 !w-10"
                      title={t('ing.moveUp')}
                      aria-label={`${name}: ${t('ing.moveUp')}`}
                      onClick={() => moveRow(i, i - 1)}
                      disabled={i === 0}
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn-icon !h-10 !w-10"
                      title={t('ing.moveDown')}
                      aria-label={`${name}: ${t('ing.moveDown')}`}
                      onClick={() => moveRow(i, i + 1)}
                      disabled={i === rows.length - 1}
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="btn-icon !h-10 !w-10 hover:!bg-red-50 hover:!text-red-700"
                      title={t('common.remove')}
                      aria-label={`${name}: ${t('common.remove')}`}
                      onClick={() => removeRow(r.key)}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
