import { memo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Heart,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  NotebookPen,
  Phone,
  Send,
  Star,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type { Lang } from '../../i18n';
import { STATUSES, sortNotes, telHref, type Firm, type FirmStatus, type HwNote, type JobCode, type NoteDraft } from './model';
import { mailtoHref } from './mailText';
import { NoteComposer, NoteItem } from './Notes';
import { JOB_LABEL, STATUS_LABEL, type HwText } from './texts';

export const STATUS_STYLE: Record<FirmStatus, string> = {
  open: 'bg-slate-100 text-slate-700 ring-slate-200',
  to_call: 'bg-amber-50 text-amber-900 ring-amber-200',
  called: 'bg-cobalt-50 text-cobalt-800 ring-cobalt-200',
  offer: 'bg-tq-50 text-tq-800 ring-tq-200',
  rejected: 'bg-coral-50 text-coral-700 ring-coral-100',
};

interface Props {
  firm: Firm;
  index: number;
  t: HwText;
  lang: Lang;
  status: FirmStatus;
  favorite: boolean;
  notes: HwNote[];
  canEdit: boolean;
  onStatus: (status: FirmStatus) => void;
  onFavorite: () => void;
  onAddNote: (draft: NoteDraft) => Promise<boolean>;
  onUpdateNote: (id: string, patch: Partial<HwNote>) => Promise<boolean>;
  onDeleteNote: (id: string) => void;
  onCopy: (text: string, btn: HTMLButtonElement) => void;
  /** Teklif isteme e-postası (şablondan). */
  mail: { subject: string; body: string };
}

function FirmCard({
  firm: d,
  index,
  t,
  lang,
  status,
  favorite,
  notes,
  canEdit,
  onStatus,
  onFavorite,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onCopy,
  mail,
}: Props) {
  const [open, setOpen] = useState(false);
  const sorted = sortNotes(notes);
  const preview = sorted[0];
  const out = status === 'rejected';
  const panelId = `notes-${d.key}`;

  return (
    <article
      className={`flex flex-col rounded-3xl bg-white shadow-tile ring-1 ring-slate-200/80 transition duration-200 hover:shadow-tile-lg ${
        out ? 'opacity-75' : ''
      }`}
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <header className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-cobalt-50 font-jakarta text-sm font-extrabold tabular-nums text-cobalt-700">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className={`font-jakarta text-lg font-bold leading-snug text-slate-900 [overflow-wrap:anywhere] ${out ? 'line-through decoration-coral-500/60' : ''}`}>
              {d.n}
            </h2>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {d.tr && (
                <span className="rounded-full bg-tq-100 px-2.5 py-0.5 text-xs font-bold text-tq-800" title={d.tr}>
                  {t('turkish')}
                </span>
              )}
              {[...d.j].map((k) => (
                <span key={k} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {JOB_LABEL[lang][k as JobCode]}
                </span>
              ))}
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={onFavorite}
              aria-pressed={favorite}
              aria-label={favorite ? t('favRemove') : t('favAdd')}
              title={favorite ? t('favRemove') : t('favAdd')}
              className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500 ${
                favorite ? 'text-coral-600 hover:bg-coral-50' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <Heart className={`h-5 w-5 ${favorite ? 'fill-current' : ''}`} aria-hidden />
            </button>
          )}
        </header>

        <p className="text-[15px] leading-relaxed text-slate-700">{d.d}</p>

        {/* Bilgiler: her satırın başında ne olduğu yazar */}
        <dl className="divide-y divide-slate-100 rounded-2xl bg-slate-50/80 px-4 ring-1 ring-slate-100 [overflow-wrap:anywhere]">
          {d.o && (
            <Row icon={UserRound} label={t('contact')}>
              <span className="font-semibold text-slate-900">{d.o}</span>
            </Row>
          )}
          <Row icon={Phone} label={t('phone')}>
            {d.p?.length ? (
              <ul className="space-y-0.5">
                {d.p.map((p) => (
                  <li key={p} className="flex flex-wrap items-center gap-x-1">
                    <a href={telHref(p)} className="font-semibold tabular-nums text-cobalt-700 hover:underline">
                      {p}
                    </a>
                    <CopyButton label={t('copy')} onClick={(b) => onCopy(p, b)} />
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-slate-500">{t('noPhone')}</span>
            )}
          </Row>
          <Row icon={Mail} label={t('email')}>
            {d.e ? (
              <span className="flex flex-wrap items-center gap-x-1">
                <a href={`mailto:${d.e}`} className="font-semibold text-cobalt-700 hover:underline">
                  {d.e}
                </a>
                <CopyButton label={t('copy')} onClick={(b) => onCopy(d.e!, b)} />
              </span>
            ) : (
              <span className="text-slate-500">{t('noEmail')}</span>
            )}
          </Row>
          <Row icon={MapPin} label={t('address')}>
            <span className="text-slate-800">{d.a}</span>
            <span className="block text-sm text-slate-500">{t('approx', { n: d.km })}</span>
          </Row>
          {d.h && (
            <Row icon={Clock} label={t('hours')}>
              <span className="text-slate-800">{d.h}</span>
            </Row>
          )}
          {d.r !== undefined && (
            <Row icon={Star} label={t('googleRating')}>
              <span className="inline-flex items-center gap-1 text-slate-800">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden />
                {t('reviews', { r: d.r.toLocaleString(lang === 'de' ? 'de-DE' : 'tr-TR'), c: d.c ?? 0 })}
              </span>
            </Row>
          )}
          {d.w && (
            <Row icon={Globe} label={t('web')}>
              <a href={d.w} target="_blank" rel="noopener noreferrer" className="font-semibold text-cobalt-700 hover:underline">
                {d.w.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '')}
              </a>
            </Row>
          )}
        </dl>

        {d.x && (
          <p className="flex gap-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              <b>{t('hint')}:</b> {d.x}
            </span>
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {d.p?.[0] && (
            <a className="hw-btn-primary" href={telHref(d.p[0])}>
              <Phone className="h-4 w-4" aria-hidden />
              {t('call')}
            </a>
          )}
          {d.e && (
            <a className="hw-btn-secondary" href={mailtoHref(d.e, mail.subject, mail.body)} title={t('mailFirmHint')}>
              <Send className="h-4 w-4" aria-hidden />
              {t('mailFirm')}
            </a>
          )}
          {d.wa && (
            <a className="hw-btn-secondary" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${d.wa}`}>
              <MessageCircle className="h-4 w-4" aria-hidden />
              {t('whatsapp')}
            </a>
          )}
          <a className="hw-btn-secondary" target="_blank" rel="noopener noreferrer" href={d.mapUrl}>
            <MapPin className="h-4 w-4" aria-hidden />
            {t('maps')}
          </a>
          <a className="hw-btn-secondary" target="_blank" rel="noopener noreferrer" href={d.routeUrl}>
            <Navigation className="h-4 w-4" aria-hidden />
            {t('route')}
          </a>
          {d.s && d.s !== d.w && (
            <a className="hw-btn-ghost" target="_blank" rel="noopener noreferrer" href={d.s}>
              <ExternalLink className="h-4 w-4" aria-hidden />
              {t('source')}
            </a>
          )}
        </div>
      </div>

      {/* Durum + notlar */}
      <div className="mt-auto rounded-b-3xl border-t border-slate-100 bg-slate-50/70 p-4 sm:px-6">
        {canEdit ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor={`st-${d.key}`}>
                {t('status')}
              </label>
              <select
                id={`st-${d.key}`}
                value={status}
                onChange={(e) => onStatus(e.target.value as FirmStatus)}
                className={`hw-select min-h-10 w-auto rounded-full border-0 py-0 pl-3.5 text-sm font-bold ring-1 ${STATUS_STYLE[status]}`}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[lang][s]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpen((o) => !o)}
                className="ml-auto inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-bold text-cobalt-800 transition hover:bg-cobalt-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500"
              >
                <NotebookPen className="h-4 w-4" aria-hidden />
                {notes.length ? t('notesCount', { n: notes.length }) : t('addNote')}
                <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
              </button>
            </div>

            {!open && preview && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="mt-3 block w-full cursor-pointer rounded-2xl bg-white p-3 text-left text-sm text-slate-700 ring-1 ring-slate-200 transition hover:ring-cobalt-200"
              >
                <span className="line-clamp-2 whitespace-pre-wrap break-words">{preview.body || '—'}</span>
              </button>
            )}

            {open && (
              <div id={panelId} className="mt-3 space-y-3">
                <NoteComposer t={t} lang={lang} compact autoFocus={!notes.length} submitLabel={t('addNote')} onSubmit={onAddNote} />
                {sorted.length > 0 && (
                  <ul className="space-y-2">
                    {sorted.map((n) => (
                      <NoteItem key={n.id} note={n} t={t} lang={lang} onUpdate={onUpdateNote} onDelete={onDeleteNote} />
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-600">
            <Link to="/giris" state={{ from: '/handwerker' }} className="font-bold text-cobalt-700 hover:underline">
              {t('login')}
            </Link>{' '}
            · {t('needLogin')}
          </p>
        )}
      </div>
    </article>
  );
}

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 py-2.5 text-[15px] min-[420px]:grid-cols-[8.5rem_minmax(0,1fr)]">
      <dt className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 min-[420px]:items-start min-[420px]:pt-0.5">
        <Icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        {label}
      </dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function CopyButton({ label, onClick }: { label: string; onClick: (btn: HTMLButtonElement) => void }) {
  return (
    <button
      type="button"
      onClick={(e) => onClick(e.currentTarget)}
      title={label}
      aria-label={label}
      className="-my-1 inline-grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500"
    >
      <Copy className="h-4 w-4" aria-hidden />
    </button>
  );
}

export default memo(FirmCard);
