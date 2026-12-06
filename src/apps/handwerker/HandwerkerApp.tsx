import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BRAND } from '../../brand';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardCopy,
  CloudAlert,
  Euro,
  Calculator as CalcIcon,
  Hammer,
  Layers,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  NotebookPen,
  Search,
  SearchX,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n';
import { LanguageSwitch } from '../../components/Header';
import { readStorage, writeStorage } from '../../lib/hooks';
import Calculator from './Calculator';
import Drawer from './Drawer';
import FirmCard from './FirmCard';
import Materials from './Materials';
import { useEstimate } from './useEstimate';
import MailTemplate, { useMailTemplate } from './MailTemplate';
import { FIRMS, FIRM_BY_KEY, JOB_CODES, STATUSES, fold, sortNotes, type FirmStatus, type HwNote } from './model';
import { NoteComposer, NoteItem, formatDate, formatMoney } from './Notes';
import { JOB_LABEL, STATUS_LABEL, hwText } from './texts';
import { useHandwerkerStore } from './useHandwerkerStore';

const FILTER_KEY = 'handwerker:filters:v1';

type Mode = 'all' | 'tr' | 'notes' | 'fav';
type SortBy = 'tr' | 'km' | 'reviews' | 'name' | 'activity';

interface Filters {
  mode: Mode;
  q: string;
  job: string;
  km: number;
  status: '' | FirmStatus;
  sort: SortBy;
}

const DEFAULT_FILTERS: Filters = { mode: 'all', q: '', job: '', km: 999, status: '', sort: 'tr' };

export default function HandwerkerApp() {
  const { user, signOut } = useAuth();
  const { lang } = useI18n();
  const t = useMemo(() => hwText(lang), [lang]);
  const store = useHandwerkerStore(user);
  const mail = useMailTemplate();
  const est = useEstimate(user);
  const [drawer, setDrawer] = useState<'materials' | 'calc' | null>(null);
  const closeDrawer = useCallback(() => setDrawer(null), []);
  const [filters, setFilters] = useState<Filters>(() => ({ ...DEFAULT_FILTERS, ...readStorage(FILTER_KEY, {}) }));
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => writeStorage(FILTER_KEY, filters), [filters]);
  useEffect(() => {
    document.title = t('title');
    return () => {
      document.title = BRAND;
    };
  }, [t]);

  const showToast = useCallback((text: string, undo?: () => void) => {
    clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = setTimeout(() => setToast(null), undo ? 6000 : 2500);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const copy = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(t('copied'));
      } catch {
        showToast(t('copyFailed'));
      }
    },
    [showToast, t],
  );

  const notesByFirm = useMemo(() => {
    const m = new Map<string, HwNote[]>();
    for (const n of store.notes) {
      const k = n.firm_key ?? '';
      const arr = m.get(k);
      if (arr) arr.push(n);
      else m.set(k, [n]);
    }
    return m;
  }, [store.notes]);

  const lastActivity = useCallback(
    (key: string) => {
      const ns = notesByFirm.get(key) ?? [];
      const s = store.states.get(key)?.updated_at ?? '';
      return ns.reduce((max, n) => (n.updated_at > max ? n.updated_at : max), s);
    },
    [notesByFirm, store.states],
  );

  const list = useMemo(() => {
    const q = fold(filters.q.trim());
    const rows = FIRMS.filter((d) => {
      const st = store.states.get(d.key);
      const ns = notesByFirm.get(d.key) ?? [];
      if (filters.mode === 'tr' && !d.tr) return false;
      if (filters.mode === 'notes' && !ns.length) return false;
      if (filters.mode === 'fav' && !st?.favorite) return false;
      if (filters.job && !d.j.includes(filters.job)) return false;
      if (d.km > filters.km) return false;
      if (filters.status && (st?.status ?? 'open') !== filters.status) return false;
      if (q && !(d.haystack + ' ' + fold(ns.map((n) => n.body).join(' '))).includes(q)) return false;
      return true;
    });
    const by: Record<SortBy, (a: (typeof FIRMS)[number], b: (typeof FIRMS)[number]) => number> = {
      tr: (a, b) => Number(!a.tr) - Number(!b.tr),
      km: (a, b) => a.km - b.km,
      reviews: (a, b) => (b.c ?? 0) - (a.c ?? 0),
      name: (a, b) => a.n.localeCompare(b.n, 'de'),
      activity: (a, b) => lastActivity(b.key).localeCompare(lastActivity(a.key)),
    };
    return rows.sort(by[filters.sort]);
  }, [filters, store.states, notesByFirm, lastActivity]);

  const upcoming = useMemo(
    () =>
      store.notes
        .filter((n) => n.kind === 'appointment' && n.due_at && !n.done)
        .sort((a, b) => a.due_at!.localeCompare(b.due_at!)),
    [store.notes],
  );
  const offers = useMemo(
    () => store.notes.filter((n) => n.kind === 'offer' && n.amount !== null).sort((a, b) => a.amount! - b.amount!),
    [store.notes],
  );
  const generalNotes = useMemo(() => sortNotes(notesByFirm.get('') ?? []), [notesByFirm]);
  const notedCount = useMemo(() => FIRMS.filter((d) => notesByFirm.has(d.key)).length, [notesByFirm]);

  const onDelete = useCallback(
    async (id: string) => {
      const removed = await store.deleteNote(id);
      if (removed) showToast(t('deleted'), () => void store.restoreNote(removed));
    },
    [store, showToast, t],
  );

  const exportList = () => {
    const lines = list.map((d) => {
      const st = store.states.get(d.key)?.status ?? 'open';
      const ns = (notesByFirm.get(d.key) ?? []).map((n) => n.body.replace(/\s+/g, ' ')).filter(Boolean);
      return [d.n, d.o, d.a, (d.p ?? []).join(' / '), d.e, d.mapUrl, STATUS_LABEL[lang][st], ns.join(' / ')]
        .filter(Boolean)
        .join(' | ');
    });
    const general = generalNotes.map((n) => `${t('general')}: ${n.body}`);
    void copy([...lines, ...general].join('\n'));
  };

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));
  const canEdit = Boolean(user);
  const modes: { v: Mode; label: string; count: number; needsUser?: boolean }[] = [
    { v: 'all', label: t('all'), count: FIRMS.length },
    { v: 'tr', label: t('turkish'), count: FIRMS.filter((d) => d.tr).length },
    { v: 'notes', label: t('withNotes'), count: notedCount, needsUser: true },
    { v: 'fav', label: t('favorites'), count: [...store.states.values()].filter((s) => s.favorite).length, needsUser: true },
  ];

  return (
    <div lang={lang} className="flex min-h-dvh flex-col bg-[#f5f7fc] font-jakarta text-slate-900">
      <a
        href="#hw-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:shadow-tile"
      >
        Skip
      </a>
      <TileStrip />

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link to="/handwerker" className="flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cobalt-700 text-white shadow-sm">
              <Hammer className="h-5 w-5" aria-hidden />
            </span>
            <span className="hidden text-lg font-extrabold tracking-tight sm:inline">{t('title')}</span>
          </Link>
          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <SyncBadge sync={store.sync} t={t} />
            <button type="button" className="hw-btn-ghost hidden px-3 sm:inline-flex" onClick={() => setDrawer('materials')} title={t('materialTitle')}>
              <Layers className="h-5 w-5" aria-hidden />
              <span className="hidden lg:inline">{t('materialBtn')}</span>
            </button>
            <button type="button" className="hw-btn-ghost hidden px-3 sm:inline-flex" onClick={() => setDrawer('calc')} title={t('calcTitle')}>
              <CalcIcon className="h-5 w-5" aria-hidden />
              <span className="hidden lg:inline">{t('calcBtn')}</span>
            </button>
            <LanguageSwitch />
            <Link to="/" className="hw-btn-ghost px-3" title={t('apps')}>
              <LayoutGrid className="h-5 w-5" aria-hidden />
              <span className="hidden md:inline">{t('apps')}</span>
            </Link>
            <Link to="/ayarlar" className="hw-btn-ghost w-11 px-0" title={t('settings')} aria-label={t('settings')}>
              <Settings className="h-5 w-5" aria-hidden />
            </Link>
            {user ? (
              <button type="button" className="hw-btn-ghost w-11 px-0" onClick={() => void signOut()} title={user.email ?? ''} aria-label="Logout">
                <LogOut className="h-5 w-5" aria-hidden />
              </button>
            ) : (
              <Link to="/giris" state={{ from: '/handwerker' }} className="hw-btn-primary px-3.5">
                <LogIn className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">{t('login')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="hw-main" className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-8 sm:px-6">
        {/* Hero */}
        <section className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-tq-700">{t('heroEyebrow')}</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-slate-900 [text-wrap:balance] sm:text-4xl lg:text-[44px]">
            {t('heroTitle')}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">{t('heroLead')}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="hw-btn-primary" onClick={() => setDrawer('calc')}>
              <CalcIcon className="h-4 w-4" aria-hidden />
              {t('calcBtn')}
            </button>
            <button type="button" className="hw-btn-secondary" onClick={() => setDrawer('materials')}>
              <Layers className="h-4 w-4" aria-hidden />
              {t('materialBtn')}
            </button>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat icon={Hammer} label={t('statFirms')} value={FIRMS.length} tone="cobalt" />
            <Stat icon={NotebookPen} label={t('statNoted')} value={notedCount} tone="tq" />
            <Stat icon={Euro} label={t('statOffers')} value={offers.length} tone="amber" />
            <Stat icon={CalendarClock} label={t('statUpcoming')} value={upcoming.length} tone="coral" />
          </dl>
          {!user && (
            <p className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-cobalt-50 p-4 text-[15px] text-cobalt-900 ring-1 ring-cobalt-100">
              <span className="flex-1">{t('needLogin')}</span>
              <Link to="/giris" state={{ from: '/handwerker' }} className="hw-btn-primary">
                <LogIn className="h-4 w-4" aria-hidden />
                {t('login')}
              </Link>
            </p>
          )}
          {store.loadError && (
            <p role="alert" className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-coral-50 p-4 text-[15px] text-coral-700 ring-1 ring-coral-100">
              <CloudAlert className="h-5 w-5" aria-hidden />
              <span className="flex-1">
                {t('loadError')} <span className="text-sm opacity-80">({store.loadError})</span>
              </span>
              <button type="button" className="hw-btn-secondary" onClick={store.reload}>
                {t('retry')}
              </button>
            </p>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          {/* Not defteri: masaüstünde sağda yapışkan, mobilde listenin üstünde */}
          <aside className="space-y-4 lg:sticky lg:top-24 lg:order-2 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:pb-2 lg:pr-1">
            <Panel icon={Mail} title={t('message')} defaultOpen={!canEdit}>
              <p className="mb-4 text-sm text-slate-600">{t('messageLead')}</p>
              <MailTemplate t={t} mail={mail} onCopy={(text: string) => void copy(text)} />
            </Panel>

            {canEdit && (
              <>
                <Panel icon={CalendarClock} title={t('upcoming')} badge={upcoming.length} defaultOpen>
                  {upcoming.length ? (
                    <ul className="space-y-2">
                      {upcoming.map((n) => {
                        const firm = n.firm_key ? FIRM_BY_KEY.get(n.firm_key) : undefined;
                        const past = new Date(n.due_at!).getTime() < Date.now();
                        return (
                          <li key={n.id} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                            <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${past ? 'bg-coral-500' : 'bg-cobalt-600'}`} aria-hidden />
                            <div className="min-w-0 flex-1">
                              <p className={`text-sm font-bold ${past ? 'text-coral-700' : 'text-cobalt-800'}`}>{formatDate(n.due_at!, lang)}</p>
                              <p className="truncate text-sm font-semibold text-slate-800">{firm?.n ?? t('general')}</p>
                              {n.body && <p className="line-clamp-2 text-sm text-slate-600">{n.body}</p>}
                            </div>
                            <button
                              type="button"
                              title={t('markDone')}
                              aria-label={t('markDone')}
                              onClick={() => void store.updateNote(n.id, { done: true })}
                              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-500 transition hover:bg-tq-50 hover:text-tq-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500"
                            >
                              <Check className="h-5 w-5" aria-hidden />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-500">{t('noUpcoming')}</p>
                  )}
                </Panel>

                <Panel icon={Euro} title={t('offers')} badge={offers.length} defaultOpen>
                  {offers.length ? (
                    <ol className="space-y-2">
                      {offers.map((n, i) => {
                        const firm = n.firm_key ? FIRM_BY_KEY.get(n.firm_key) : undefined;
                        const max = offers[offers.length - 1]?.amount || 1;
                        return (
                          <li key={n.id} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                            <div className="flex items-baseline gap-2">
                              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{firm?.n ?? t('general')}</span>
                              <span className="text-base font-extrabold tabular-nums text-slate-900">{formatMoney(n.amount!, lang)}</span>
                            </div>
                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${i === 0 ? 'bg-tq-500' : 'bg-cobalt-300'}`}
                                style={{ width: `${Math.max(6, (n.amount! / max) * 100)}%` }}
                              />
                            </div>
                            {i === 0 && offers.length > 1 && (
                              <p className="mt-1.5 text-xs font-bold uppercase tracking-wider text-tq-700">{t('cheapest')}</p>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="text-sm text-slate-500">{t('noOffers')}</p>
                  )}
                </Panel>

                <Panel icon={NotebookPen} title={t('generalNotes')} badge={generalNotes.length} defaultOpen>
                  <p className="mb-3 text-sm text-slate-600">{t('generalLead')}</p>
                  <NoteComposer t={t} lang={lang} compact submitLabel={t('addNote')} onSubmit={(d) => store.addNote(null, d)} />
                  {generalNotes.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {generalNotes.map((n) => (
                        <NoteItem key={n.id} note={n} t={t} lang={lang} onUpdate={store.updateNote} onDelete={onDelete} />
                      ))}
                    </ul>
                  )}
                </Panel>
              </>
            )}
          </aside>

          <div className="min-w-0 lg:order-1">
            {/* Filtreler */}
            <section aria-label="Filter" className="rounded-3xl bg-cobalt-700 p-4 text-white shadow-tile sm:p-5">
              <div className="flex flex-wrap gap-2" role="group">
                {modes
                  .filter((m) => !m.needsUser || canEdit)
                  .map((m) => (
                    <button
                      key={m.v}
                      type="button"
                      aria-pressed={filters.mode === m.v}
                      onClick={() => set('mode', m.v)}
                      className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-bold transition duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        filters.mode === m.v ? 'bg-white text-cobalt-800 shadow-sm' : 'bg-white/10 text-white hover:bg-white/20'
                      }`}
                    >
                      {m.label}
                      <span className={`rounded-full px-1.5 text-xs tabular-nums ${filters.mode === m.v ? 'bg-cobalt-100' : 'bg-white/15'}`}>
                        {m.count}
                      </span>
                    </button>
                  ))}
              </div>
              <div className={`mt-4 grid grid-cols-2 gap-3 ${canEdit ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
                <label className="col-span-full block text-sm font-semibold">
                  {t('search')}
                  <span className="relative mt-1 block">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                    <input
                      type="search"
                      className="hw-input border-0 pl-9"
                      placeholder={t('searchPh')}
                      value={filters.q}
                      onChange={(e) => set('q', e.target.value)}
                    />
                  </span>
                </label>
                <FilterSelect label={t('job')} value={filters.job} onChange={(v) => set('job', v)}>
                  <option value="">{t('any')}</option>
                  {JOB_CODES.map((k) => (
                    <option key={k} value={k}>
                      {JOB_LABEL[lang][k]}
                    </option>
                  ))}
                </FilterSelect>
                <FilterSelect label={t('distance')} value={String(filters.km)} onChange={(v) => set('km', Number(v))}>
                  <option value="999">{t('any')}</option>
                  {[8, 20, 30].map((n) => (
                    <option key={n} value={n}>
                      {t('upTo', { n })}
                    </option>
                  ))}
                </FilterSelect>
                {canEdit && (
                  <FilterSelect label={t('status')} value={filters.status} onChange={(v) => set('status', v as Filters['status'])}>
                    <option value="">{t('any')}</option>
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[lang][s]}
                      </option>
                    ))}
                  </FilterSelect>
                )}
                <FilterSelect label={t('sort')} value={filters.sort} onChange={(v) => set('sort', v as SortBy)}>
                  <option value="tr">{t('sortTr')}</option>
                  <option value="km">{t('sortKm')}</option>
                  <option value="reviews">{t('sortReviews')}</option>
                  <option value="name">{t('sortName')}</option>
                  {canEdit && <option value="activity">{t('sortActivity')}</option>}
                </FilterSelect>
              </div>
            </section>

            <div className="my-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-base font-bold text-slate-800" aria-live="polite">
                {list.length === 1 ? t('count1') : t('countN', { n: list.length })}
                {store.loading && <Loader2 className="ml-2 inline h-4 w-4 animate-spin text-cobalt-600" aria-hidden />}
              </p>
              <button type="button" className="hw-btn-secondary" onClick={exportList}>
                <ClipboardCopy className="h-4 w-4" aria-hidden />
                {t('copyList')}
              </button>
            </div>

            {list.length ? (
              <div className="grid gap-5 xl:grid-cols-2">
                {list.map((d, i) => {
                  const st = store.states.get(d.key);
                  return (
                    <FirmCard
                      key={d.key}
                      firm={d}
                      index={i}
                      t={t}
                      lang={lang}
                      status={st?.status ?? 'open'}
                      favorite={st?.favorite ?? false}
                      notes={notesByFirm.get(d.key) ?? EMPTY_NOTES}
                      canEdit={canEdit}
                      onStatus={(s) => void store.setStatus(d.key, s)}
                      onFavorite={() => void store.toggleFavorite(d.key)}
                      onAddNote={(draft) => store.addNote(d.key, draft)}
                      onUpdateNote={store.updateNote}
                      onDeleteNote={onDelete}
                      onCopy={(text) => void copy(text)}
                      mail={{ subject: mail.subject, body: mail.body }}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-3xl bg-white px-6 py-12 text-center shadow-tile ring-1 ring-slate-200">
                <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-cobalt-50 text-cobalt-700">
                  <SearchX className="h-7 w-7" aria-hidden />
                </span>
                <h2 className="text-xl font-bold">{t('empty')}</h2>
                <p className="mt-1 text-slate-600">{filters.mode === 'notes' ? t('emptyNotes') : t('emptyHint')}</p>
                <button type="button" className="hw-btn-primary mt-5" onClick={() => setFilters(DEFAULT_FILTERS)}>
                  {t('resetFilters')}
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <p className="mx-auto max-w-7xl px-4 text-sm text-slate-500 sm:px-6">{t('footer')}</p>
      </footer>

      <Drawer open={drawer === 'materials'} onClose={closeDrawer} title={t('materialTitle')} closeLabel={t('close')}>
        <Materials lang={lang} />
      </Drawer>
      <Drawer open={drawer === 'calc'} onClose={closeDrawer} title={t('calcTitle')} closeLabel={t('close')} wide>
        <Calculator
          lang={lang}
          data={est.data}
          update={est.update}
          reset={est.reset}
          signedIn={canEdit}
          saveError={est.saveError}
          onCopy={(text) => void copy(text)}
        />
      </Drawer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-[15px] text-white shadow-tile-lg pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <span className="flex-1">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              className="min-h-10 cursor-pointer rounded-xl px-3 font-bold text-tq-200 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
            >
              {t('undo')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const EMPTY_NOTES: HwNote[] = [];

function SyncBadge({ sync, t }: { sync: ReturnType<typeof useHandwerkerStore>['sync']; t: ReturnType<typeof hwText> }) {
  if (sync === 'idle') return null;
  const cfg = {
    saving: { icon: Loader2, text: t('syncing'), cls: 'text-slate-600', spin: true },
    saved: { icon: Check, text: t('synced'), cls: 'text-tq-700', spin: false },
    error: { icon: CloudAlert, text: t('syncError'), cls: 'text-coral-700', spin: false },
  }[sync];
  const Icon = cfg.icon;
  return (
    <span role="status" className={`hidden items-center gap-1.5 text-sm font-semibold md:inline-flex ${cfg.cls}`}>
      <Icon className={`h-4 w-4 ${cfg.spin ? 'animate-spin' : ''}`} aria-hidden />
      {cfg.text}
    </span>
  );
}

const TONES = {
  cobalt: 'bg-cobalt-50 text-cobalt-700',
  tq: 'bg-tq-50 text-tq-700',
  amber: 'bg-amber-50 text-amber-700',
  coral: 'bg-coral-50 text-coral-700',
} as const;

function Stat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number; tone: keyof typeof TONES }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-tile ring-1 ring-slate-200/80">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <dd className="text-2xl font-extrabold tabular-nums leading-none text-slate-900">{value}</dd>
        <dt className="mt-1 text-sm text-slate-600">{label}</dt>
      </div>
    </div>
  );
}

function Panel({
  icon: Icon,
  title,
  badge,
  defaultOpen,
  children,
}: {
  icon: LucideIcon;
  title: string;
  badge?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group rounded-3xl bg-white shadow-tile ring-1 ring-slate-200/80">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-3xl px-5 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500 [&::-webkit-details-marker]:hidden">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-cobalt-50 text-cobalt-700">
          <Icon className="h-[18px] w-[18px]" aria-hidden />
        </span>
        <h2 className="flex-1 text-base font-bold text-slate-900">{title}</h2>
        {badge !== undefined && badge > 0 && (
          <span className="rounded-full bg-cobalt-100 px-2 py-0.5 text-xs font-bold tabular-nums text-cobalt-800">{badge}</span>
        )}
        <ChevronDown className="h-5 w-5 text-slate-400 transition-transform duration-200 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-5 pb-5">{children}</div>
    </details>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <select className="hw-select mt-1 border-0" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

/** Fayans ustasının numune panosu: kobalt ve turkuaz karolardan bir şerit. */
function TileStrip() {
  return (
    <svg className="block h-10 w-full" aria-hidden>
      <defs>
        <pattern id="hw-tile" width="80" height="40" patternUnits="userSpaceOnUse">
          <rect width="80" height="40" fill="#fff" />
          <rect x="1" y="1" width="38" height="38" fill="#1740a8" />
          <path d="M20 4C26 13 27 14 36 20 27 26 26 27 20 36 14 27 13 26 4 20 13 14 14 13 20 4Z" fill="#fff" />
          <circle cx="20" cy="20" r="5.5" fill="#c8372d" />
          <rect x="41" y="1" width="38" height="38" fill="#19a7a0" />
          <path d="M41 1h14a14 14 0 0 1-14 14zM79 1v14a14 14 0 0 1-14-14zM41 39V25a14 14 0 0 1 14 14zM79 39H65a14 14 0 0 1 14-14z" fill="#fff" />
          <circle cx="60" cy="20" r="6.5" fill="#1740a8" />
        </pattern>
      </defs>
      <rect width="100%" height="40" fill="url(#hw-tile)" />
    </svg>
  );
}
