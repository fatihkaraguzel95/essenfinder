import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { compareTr, equalsTr, rankByQuery } from '../../lib/turkishText';

interface Props {
  label: string;
  value: string;
  /** Olaylarda daha önce kullanılmış kategoriler */
  categories: string[];
  texts: { placeholder: string; create: string; createHint: string; clear: string; show: string };
  onChange: (value: string) => void;
}

/** Aranabilir kategori alanı: kayıtlı kategoriler önerilir, olmayan ad yeni kategori olarak eklenir. */
export function CategoryInput({ label, value, categories, texts, onChange }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  // Alan dolu açıldığında tüm kategoriler görünsün; süzme ancak yazınca başlar
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);

  const query = value.trim();
  const existing = categories.find((c) => equalsTr(c, query));
  const matches = typed && query ? rankByQuery(categories, query, (c) => c) : [...categories].sort(compareTr);
  const canCreate = query !== '' && !existing;
  const count = matches.length + (canCreate ? 1 : 0);

  useEffect(() => {
    list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const show = () => {
    if (open) return;
    setTyped(false);
    setActive(-1);
    setOpen(true);
  };
  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  /** Yazılanı kabul eder; aynı ad kayıtlıysa onun yazımı kullanılır (çift kategori oluşmasın). */
  const accept = () => choose(existing ?? query);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return show();
      if (!count) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (a < 0 && step < 0 ? count - 1 : (a + step + count) % count));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (active >= 0 && active < matches.length) choose(matches[active]!);
      else accept();
    } else if (e.key === 'Escape' && open) {
      // Yalnızca liste kapansın, pencere açık kalsın
      e.stopPropagation();
      setOpen(false);
    }
  };

  const optionClass = (i: number) => (i === active ? 'bg-blue-50 ring-1 ring-inset ring-blue-200' : 'hover:bg-slate-50');

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-slate-700">
        {label}
      </label>
      <div className="relative mt-1">
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          className="tl-input pr-20"
          value={value}
          maxLength={80}
          placeholder={texts.placeholder}
          onClick={show}
          onChange={(e) => {
            onChange(e.target.value);
            setTyped(true);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          onBlur={accept}
        />
        <div className="absolute inset-y-0 right-1 flex items-center">
          {value && (
            <button
              type="button"
              tabIndex={-1}
              aria-label={texts.clear}
              title={texts.clear}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange('');
                setTyped(false);
                setActive(-1);
                setOpen(true);
                input.current?.focus();
              }}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            aria-label={texts.show}
            title={texts.show}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              input.current?.focus();
              if (open) setOpen(false);
              else show();
            }}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
          </button>
        </div>

        {open && (
          <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200" onMouseDown={(e) => e.preventDefault()}>
            <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className="max-h-52 overflow-y-auto p-1">
              {matches.map((c, i) => (
                <li
                  key={c}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={c === existing}
                  data-active={i === active}
                  onClick={() => choose(c)}
                  className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-3 text-[15px] text-slate-900 ${optionClass(i)}`}
                >
                  <span className="min-w-0 flex-1 truncate">{c}</span>
                  {c === existing && <Check className="h-4 w-4 shrink-0 text-blue-600" aria-hidden />}
                </li>
              ))}
              {canCreate && (
                <li
                  id={`${id}-${matches.length}`}
                  role="option"
                  aria-selected={false}
                  data-active={active === matches.length}
                  onClick={accept}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3 text-[15px] font-semibold text-white hover:bg-blue-700 ${
                    active === matches.length ? 'ring-2 ring-inset ring-blue-300' : ''
                  }`}
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="min-w-0 truncate">{texts.create.replace('{name}', () => query)}</span>
                </li>
              )}
            </ul>
            {!query && (
              <p className="flex items-center gap-2 border-t border-slate-100 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800">
                <Plus className="h-4 w-4 shrink-0" aria-hidden />
                {texts.createHint}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
