import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useIngredients } from '../context/IngredientsContext';
import { matchIngredient, suggestIngredients } from '../lib/ingredientMatch';
import { parseIngredientLine, parseIngredientLines, UNITS, type ParsedIngredientLine } from '../lib/parseIngredientLine';
import { equalsTr, trCapitalize } from '../lib/turkishText';
import type { Ingredient } from '../lib/types';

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
  const { ingredients, categories, addIngredient, loading, error } = useIngredients();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [text, setText] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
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
    if (sugg.length === 0 || !sugg.some((s) => equalsTr(s.name, query))) {
      const m = matchIngredient(query, ingredients);
      if (m && !sugg.some((s) => s.id === m.ingredient.id)) {
        opts.unshift({ kind: 'ing', ingredient: m.ingredient, extra: m.extra });
      }
    }
    const exact = opts.some((o) => o.kind === 'ing' && equalsTr(o.ingredient.name, query));
    if (!exact) opts.push({ kind: 'new', name: trCapitalize(query) });
    return opts;
  }, [query, ingredients]);

  useEffect(() => setHighlight(0), [text]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2500);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (!flashKey) return;
    const t = setTimeout(() => setFlashKey(null), 1200);
    return () => clearTimeout(t);
  }, [flashKey]);

  const categoryName = (id: number | null) => categories.find((c) => c.id === id)?.name ?? '';

  /** Satır(lar) ekle; zaten listede olanları atla. Eklenen sayısını döner. */
  const appendRows = (newRows: IngredientRow[]): number => {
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
    return fresh.length;
  };

  const resetInput = () => {
    setText('');
    setOpen(false);
    setNewDraft(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const choose = (opt: Option) => {
    if (opt.kind === 'ing') {
      const added = appendRows([rowFrom(opt.ingredient, parsed, opt.extra)]);
      if (!added) setMessage(`“${opt.ingredient.name}” zaten listede.`);
      resetInput();
    } else {
      setNewDraft({ name: opt.name, categoryId: defaultCategoryId, parsed });
      setOpen(false);
    }
  };

  const confirmNew = async () => {
    if (!newDraft || !newDraft.name.trim()) return;
    setBusy(true);
    try {
      const ing = await addIngredient(trCapitalize(newDraft.name), newDraft.categoryId);
      const added = appendRows([rowFrom(ing, newDraft.parsed, null)]);
      setMessage(added ? `“${ing.name}” kataloğa eklendi.` : `“${ing.name}” zaten listede.`);
      resetInput();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Malzeme eklenemedi');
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
          const ing = await addIngredient(trCapitalize(line.parsed.name), choice ?? defaultCategoryId);
          out.push(rowFrom(ing, line.parsed, null));
        }
      }
      const added = appendRows(out);
      setMessage(`${added} malzeme eklendi.`);
      setBulkText('');
      setBulkNewCats({});
      setBulkOpen(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Malzemeler eklenemedi');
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

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-700">Malzeme kataloğu yüklenemedi: {error}</p>}

      {/* Hızlı giriş */}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          className="input pr-24"
          placeholder={loading ? 'Malzemeler yükleniyor…' : 'ör. 2 su bardağı un, 3 adet yumurta, tuz…  (Enter ile ekle)'}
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
          aria-label="Malzeme ekle"
          autoComplete="off"
          disabled={loading}
        />
        {(parsed.amount || parsed.unit) && query && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-lg bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
            {[parsed.amount, parsed.unit].filter(Boolean).join(' ')}
          </span>
        )}
        {showDropdown && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg"
          >
            {options.map((opt, i) => (
              <li
                key={opt.kind === 'ing' ? `i${opt.ingredient.id}` : 'new'}
                role="option"
                aria-selected={i === highlight}
                className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${
                  i === highlight ? 'bg-brand-50' : 'hover:bg-stone-50'
                }`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(opt);
                }}
                onMouseEnter={() => setHighlight(i)}
              >
                {opt.kind === 'ing' ? (
                  <>
                    <span className="font-medium">{opt.ingredient.name}</span>
                    {opt.extra && <span className="text-xs text-stone-500">(+ not: {opt.extra})</span>}
                    <span className="ml-auto text-xs text-stone-400">{categoryName(opt.ingredient.category_id)}</span>
                  </>
                ) : (
                  <span className="text-olive-600 font-medium">＋ “{opt.name}” yeni malzeme olarak ekle</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {newDraft && (
        <div
          className="flex flex-wrap items-end gap-2 rounded-xl border border-olive-500/30 bg-olive-100/60 p-3"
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
          <div className="flex-1 min-w-[10rem]">
            <label className="label">Yeni malzeme adı</label>
            <input
              className="input"
              value={newDraft.name}
              onChange={(e) => setNewDraft({ ...newDraft, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Kategori</label>
            <select
              className="input"
              autoFocus
              value={newDraft.categoryId ?? ''}
              onChange={(e) => setNewDraft({ ...newDraft, categoryId: e.target.value ? Number(e.target.value) : null })}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn-primary" onClick={() => void confirmNew()} disabled={busy}>
            {busy ? 'Ekleniyor…' : 'Kataloğa ekle'}
          </button>
          <button type="button" className="btn-ghost" onClick={() => setNewDraft(null)}>
            Vazgeç
          </button>
        </div>
      )}

      <div className="flex items-center gap-3 text-sm">
        <button type="button" className="text-brand-700 font-medium hover:underline" onClick={() => setBulkOpen((v) => !v)}>
          📋 Toplu yapıştır {bulkOpen ? '▴' : '▾'}
        </button>
        {message && <span className="text-stone-600" role="status">{message}</span>}
      </div>

      {bulkOpen && (
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-3">
          <textarea
            className="input min-h-[120px] font-mono"
            placeholder={'Her satıra bir malzeme:\n2 su bardağı un\n3 adet yumurta\n1 yemek kaşığı salça\ntuz'}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            autoFocus
          />
          {bulkLines.length > 0 && (
            <>
              <ul className="space-y-1 text-sm">
                {bulkLines.map((l, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-2 py-1">
                    <span className="w-24 text-brand-700 font-medium">
                      {[l.parsed.amount, l.parsed.unit].filter(Boolean).join(' ') || '—'}
                    </span>
                    {l.match ? (
                      <>
                        <span className="font-medium">✔ {l.match.ingredient.name}</span>
                        {(l.parsed.note || l.match.extra) && (
                          <span className="text-stone-500">({[l.parsed.note, l.match.extra].filter(Boolean).join(', ')})</span>
                        )}
                      </>
                    ) : l.parsed.name ? (
                      <>
                        <span className="font-medium text-olive-600">＋ {trCapitalize(l.parsed.name)} (yeni)</span>
                        <select
                          className="rounded-lg border border-stone-200 px-2 py-0.5 text-xs"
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
                              {c.name}
                            </option>
                          ))}
                          <option value="skip">— ekleme, atla —</option>
                        </select>
                      </>
                    ) : (
                      <span className="text-stone-400">Malzeme adı yok, atlanacak</span>
                    )}
                    {l.parsed.optional && <span className="text-xs text-stone-500">isteğe bağlı</span>}
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button type="button" className="btn-primary" onClick={() => void addAllBulk()} disabled={busy}>
                  {busy ? 'Ekleniyor…' : `Hepsini ekle (${bulkLines.filter((l) => l.parsed.name).length})`}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setBulkText('');
                    setBulkOpen(false);
                  }}
                >
                  Vazgeç
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Satırlar */}
      <datalist id="unit-options">
        {UNITS.map((u) => (
          <option key={u} value={u} />
        ))}
      </datalist>
      {rows.length === 0 ? (
        <p className="text-sm text-stone-400 italic">Henüz malzeme eklenmedi.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r, i) => (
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
              className={`flex flex-wrap items-center gap-2 rounded-xl border bg-white p-2 transition ${
                flashKey === r.key ? 'border-amber-400 ring-2 ring-amber-200' : 'border-stone-200'
              } ${dragIndex === i ? 'opacity-50' : ''}`}
            >
              <span
                className="cursor-grab select-none px-1 text-stone-300 hover:text-stone-500"
                title="Sürükleyerek sırala"
                aria-hidden
                onMouseDown={() => setArmedKey(r.key)}
                onMouseUp={() => setArmedKey(null)}
              >
                ⠿
              </span>
              <input
                className="input !w-16 !px-2"
                value={r.amount}
                placeholder="Mik."
                aria-label={`${r.name} miktar`}
                onChange={(e) => updateRow(r.key, { amount: e.target.value })}
              />
              <input
                className="input !w-32 !px-2"
                list="unit-options"
                value={r.unit}
                placeholder="Birim"
                aria-label={`${r.name} birim`}
                onChange={(e) => updateRow(r.key, { unit: e.target.value })}
              />
              <span className="font-medium text-stone-800 min-w-[6rem]">{r.name}</span>
              <input
                className="input flex-1 !min-w-[8rem] !px-2"
                value={r.note}
                placeholder="Not (ör. rendelenmiş)"
                aria-label={`${r.name} not`}
                onChange={(e) => updateRow(r.key, { note: e.target.value })}
              />
              <label className="flex items-center gap-1 text-xs text-stone-600 whitespace-nowrap">
                <input
                  type="checkbox"
                  className="accent-brand-600"
                  checked={r.isOptional}
                  onChange={(e) => updateRow(r.key, { isOptional: e.target.checked })}
                />
                isteğe bağlı
              </label>
              <div className="flex items-center gap-0.5 ml-auto">
                <IconBtn label="Yukarı taşı" onClick={() => moveRow(i, i - 1)} disabled={i === 0}>
                  ↑
                </IconBtn>
                <IconBtn label="Aşağı taşı" onClick={() => moveRow(i, i + 1)} disabled={i === rows.length - 1}>
                  ↓
                </IconBtn>
                <IconBtn label="Kaldır" onClick={() => removeRow(r.key)}>
                  ✕
                </IconBtn>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="h-8 w-8 rounded-lg text-stone-500 hover:bg-stone-100 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
