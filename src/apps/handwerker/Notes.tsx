import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  CalendarClock,
  Check,
  CircleCheck,
  Euro,
  Loader2,
  Pencil,
  Phone,
  Pin,
  PinOff,
  RotateCcw,
  Star,
  StickyNote,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { Lang } from '../../i18n';
import { localeOf } from '../../i18n';
import { NOTE_KINDS, type HwNote, type NoteDraft, type NoteKind } from './model';
import { KIND_LABEL, type HwText } from './texts';

export const KIND_STYLE: Record<NoteKind, { icon: LucideIcon; chip: string; dot: string }> = {
  note: { icon: StickyNote, chip: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  call: { icon: Phone, chip: 'bg-tq-100 text-tq-800', dot: 'bg-tq-500' },
  offer: { icon: Euro, chip: 'bg-amber-100 text-amber-900', dot: 'bg-amber-500' },
  appointment: { icon: CalendarClock, chip: 'bg-cobalt-100 text-cobalt-800', dot: 'bg-cobalt-600' },
  impression: { icon: Star, chip: 'bg-coral-100 text-coral-700', dot: 'bg-coral-500' },
};

const PLACEHOLDER: Record<NoteKind, Parameters<HwText>[0]> = {
  note: 'notePh',
  call: 'notePhCall',
  offer: 'notePhOffer',
  appointment: 'notePhAppointment',
  impression: 'notePhImpression',
};

export function formatMoney(amount: number, lang: Lang): string {
  return new Intl.NumberFormat(localeOf(lang), { style: 'currency', currency: 'EUR' }).format(amount);
}

export function formatDate(iso: string, lang: Lang, withTime = true): string {
  return new Date(iso).toLocaleString(localeOf(lang), {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  });
}

/** ISO zamanı <input type="datetime-local"> değerine (yerel saat) çevirir. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

interface ComposerProps {
  t: HwText;
  lang: Lang;
  initial?: NoteDraft;
  submitLabel: string;
  onSubmit: (draft: NoteDraft) => Promise<boolean>;
  onCancel?: () => void;
  autoFocus?: boolean;
  compact?: boolean;
}

export function NoteComposer({ t, lang, initial, submitLabel, onSubmit, onCancel, autoFocus, compact }: ComposerProps) {
  const [kind, setKind] = useState<NoteKind>(initial?.kind ?? 'note');
  const [body, setBody] = useState(initial?.body ?? '');
  const [amount, setAmount] = useState(initial?.amount != null ? String(initial.amount) : '');
  const [due, setDue] = useState(toLocalInput(initial?.due_at ?? null));
  const [rating, setRating] = useState<number | null>(initial?.rating ?? null);
  const [busy, setBusy] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  useEffect(() => {
    if (autoFocus) textRef.current?.focus();
  }, [autoFocus]);

  const parsedAmount = amount.trim() ? Number(amount.replace(',', '.')) : null;
  const amountValid = parsedAmount === null || (Number.isFinite(parsedAmount) && parsedAmount >= 0);
  const hasContent =
    body.trim().length > 0 ||
    (kind === 'offer' && parsedAmount !== null) ||
    (kind === 'appointment' && Boolean(due)) ||
    (kind === 'impression' && rating !== null);
  const canSave = hasContent && amountValid && !busy;

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSave) {
      textRef.current?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSubmit({
      kind,
      body: body.trim(),
      amount: kind === 'offer' ? parsedAmount : null,
      due_at: kind === 'appointment' && due ? new Date(due).toISOString() : null,
      rating: kind === 'impression' ? rating : null,
    });
    setBusy(false);
    if (ok && !initial) {
      setBody('');
      setAmount('');
      setDue('');
      setRating(null);
      setKind('note');
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submit();
    }
    if (e.key === 'Escape' && onCancel) onCancel();
  };

  return (
    <form onSubmit={submit} onKeyDown={onKey} className="space-y-3">
      <div role="radiogroup" aria-label={t('notes')} className="flex flex-wrap gap-1.5">
        {NOTE_KINDS.map((k) => {
          const { icon: Icon } = KIND_STYLE[k];
          const on = kind === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setKind(k)}
              className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500 ${
                on ? 'bg-cobalt-700 text-white shadow-sm' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-cobalt-50 hover:ring-cobalt-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {KIND_LABEL[lang][k]}
            </button>
          );
        })}
      </div>

      {kind !== 'note' && kind !== 'call' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {kind === 'offer' && (
            <label className="block text-sm font-semibold text-slate-700" htmlFor={`${id}-amount`}>
              {t('amount')}
              <input
                id={`${id}-amount`}
                inputMode="decimal"
                className="hw-input mt-1 tabular-nums"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1.250"
                aria-invalid={!amountValid}
              />
            </label>
          )}
          {kind === 'appointment' && (
            <label className="block text-sm font-semibold text-slate-700" htmlFor={`${id}-due`}>
              {t('dueAt')}
              <input
                id={`${id}-due`}
                type="datetime-local"
                className="hw-input mt-1"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </label>
          )}
          {kind === 'impression' && (
            <fieldset>
              <legend className="text-sm font-semibold text-slate-700">{t('rating')}</legend>
              <div className="mt-1 flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={t('ratingOf', { n })}
                    aria-pressed={rating === n}
                    onClick={() => setRating(rating === n ? null : n)}
                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl text-amber-500 transition hover:bg-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500"
                  >
                    <Star className={`h-6 w-6 ${rating !== null && n <= rating ? 'fill-current' : 'text-slate-300'}`} aria-hidden />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}

      <textarea
        ref={textRef}
        aria-label={t('notes')}
        className={`hw-input resize-y py-2.5 ${compact ? 'min-h-[72px]' : 'min-h-[96px]'}`}
        placeholder={t(PLACEHOLDER[kind])}
        value={body}
        maxLength={5000}
        onChange={(e) => setBody(e.target.value)}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="hw-btn-primary" disabled={!canSave}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="hw-btn-ghost" onClick={onCancel}>
            {t('cancel')}
          </button>
        )}
        <span className="ml-auto hidden text-xs text-slate-500 sm:inline">{t('shortcut')}</span>
      </div>
    </form>
  );
}

interface ItemProps {
  note: HwNote;
  t: HwText;
  lang: Lang;
  onUpdate: (id: string, patch: Partial<HwNote>) => Promise<boolean>;
  onDelete: (id: string) => void;
  /** Not defteri görünümünde firma adını göstermek için. */
  context?: string;
}

export function NoteItem({ note, t, lang, onUpdate, onDelete, context }: ItemProps) {
  const [editing, setEditing] = useState(false);
  const style = KIND_STYLE[note.kind];
  const Icon = style.icon;
  const past = note.due_at ? new Date(note.due_at).getTime() < Date.now() : false;

  if (editing) {
    return (
      <li className="rounded-2xl bg-white p-3 ring-2 ring-cobalt-200">
        <NoteComposer
          t={t}
          lang={lang}
          initial={note}
          compact
          autoFocus
          submitLabel={t('saveChange')}
          onCancel={() => setEditing(false)}
          onSubmit={async (draft) => {
            const ok = await onUpdate(note.id, draft);
            if (ok) setEditing(false);
            return ok;
          }}
        />
      </li>
    );
  }

  return (
    <li
      className={`group relative rounded-2xl bg-white p-3.5 ring-1 transition duration-150 ${
        note.pinned ? 'ring-amber-300 shadow-sm' : 'ring-slate-200'
      } ${note.done ? 'opacity-70' : ''}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${style.chip}`}>
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {KIND_LABEL[lang][note.kind]}
        </span>
        {note.pinned && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
            <Pin className="h-3.5 w-3.5 fill-current" aria-hidden />
            <span className="sr-only">{t('pin')}</span>
          </span>
        )}
        {context && <span className="truncate text-xs font-semibold text-slate-600">{context}</span>}
        <time className="ml-auto text-xs text-slate-500" dateTime={note.created_at}>
          {formatDate(note.created_at, lang)}
        </time>
      </div>

      {(note.amount !== null || note.due_at || note.rating !== null) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          {note.amount !== null && (
            <span className="font-jakarta text-lg font-extrabold tabular-nums text-slate-900">{formatMoney(note.amount, lang)}</span>
          )}
          {note.due_at && (
            <span
              className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                note.done ? 'text-slate-500 line-through' : past ? 'text-coral-700' : 'text-cobalt-800'
              }`}
            >
              <CalendarClock className="h-4 w-4" aria-hidden />
              {formatDate(note.due_at, lang)}
            </span>
          )}
          {note.rating !== null && (
            <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={t('ratingOf', { n: note.rating })}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} className={`h-4 w-4 ${n <= note.rating! ? 'fill-current' : 'text-slate-300'}`} aria-hidden />
              ))}
            </span>
          )}
        </div>
      )}

      {note.body && <p className="mt-1.5 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">{note.body}</p>}

      <div className="mt-2 flex flex-wrap gap-1">
        <IconAction
          label={note.pinned ? t('unpin') : t('pin')}
          icon={note.pinned ? PinOff : Pin}
          onClick={() => void onUpdate(note.id, { pinned: !note.pinned })}
        />
        {note.kind === 'appointment' && (
          <IconAction
            label={note.done ? t('markOpen') : t('markDone')}
            icon={note.done ? RotateCcw : CircleCheck}
            onClick={() => void onUpdate(note.id, { done: !note.done })}
          />
        )}
        <IconAction label={t('edit')} icon={Pencil} onClick={() => setEditing(true)} />
        <IconAction label={t('delete')} icon={Trash2} danger onClick={() => onDelete(note.id)} />
      </div>
    </li>
  );
}

function IconAction({
  label,
  icon: Icon,
  onClick,
  danger,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500 ${
        danger ? 'text-slate-500 hover:bg-coral-50 hover:text-coral-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label}
    </button>
  );
}
