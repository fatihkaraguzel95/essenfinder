import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BRAND } from '../../brand';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Loader2,
  LogIn,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LanguageSwitch } from '../../components/Header';
import { useI18n, type Lang } from '../../i18n';
import { readStorage, writeStorage } from '../../lib/hooks';
import { CategoryInput } from './CategoryInput';
import { addDays, fromDayNumber, isoWeek, isWeekend, spanDays, toDayNumber, todayISO, weekday, type ISODate } from './dates';
import { holidayMap, type Holiday } from './holidays';
import { readSpreadsheet, type ImportedRow } from './importRows';
import { COLORS, isCustomColor, textOn, useTimeline, type BuiltinColor, type EventColor, type EventDraft, type TlEvent } from './useTimeline';

// ---------------------------------------------------------------------------
// Metinler
// ---------------------------------------------------------------------------

const TX = {
  tr: {
    title: 'Zaman Çizelgesi',
    add: 'Olay ekle',
    import: 'Excel içe aktar',
    export: 'Excel olarak indir',
    today: 'Bugün',
    zoom: 'Ölçek',
    zDay: 'Gün',
    zWeek: 'Hafta',
    zMonth: 'Ay',
    weekend: 'Hafta sonu',
    holiday: 'Resmi tatil (Niedersachsen)',
    todayLine: 'Bugün',
    events: 'Olaylar',
    noEvents: 'Henüz olay yok',
    noEventsHint: 'Olay ekle ya da bir Excel dosyası içe aktar.',
    uncategorized: 'Kategorisiz',
    days: '{n} gün',
    workdays: '{n} iş günü',
    edit: 'Olayı düzenle',
    newEvent: 'Yeni olay',
    fTitle: 'Olay adı',
    fStart: 'Başlangıç',
    fEnd: 'Bitiş',
    fCategory: 'Kategori / satır grubu',
    fColor: 'Renk',
    fNotes: 'Not',
    save: 'Kaydet',
    cancel: 'Vazgeç',
    delete: 'Sil',
    confirmDelete: 'Silinsin mi?',
    close: 'Kapat',
    needLogin: 'Olayları kalıcı olarak kaydetmek için giriş yap.',
    login: 'Giriş yap',
    apps: 'Uygulamalar',
    settings: 'Ayarlar',
    importTitle: 'Excel içe aktar',
    importLead: 'Sütunlar: Olay/Görev, Başlangıç, Bitiş, Kategori, Not. Başlık satırı Türkçe, Almanca ya da İngilizce olabilir. Aynı satır ikinci kez eklenmez.',
    importPick: 'Dosya seç (.xlsx, .xls, .csv)',
    importFound: '{n} olay bulundu',
    importSkipped: '{n} satır atlandı (ad ya da tarih eksik)',
    importDo: '{n} olayı ekle',
    importDone: '{n} yeni olay eklendi',
    importColor: 'İçe aktarılanların rengi',
    overlaps: 'Aynı anda: {n} olay',
    holidaysIn: 'Tatiller: {list}',
    loadError: 'Olaylar yüklenemedi',
    retry: 'Tekrar dene',
    endBeforeStart: 'Bitiş, başlangıçtan önce olamaz.',
    prev: 'Geri',
    next: 'İleri',
    jumpTo: 'Olaya git',
    done: 'Bitirildi',
    doneHint: 'Sağ tık: bitirildi olarak işaretle',
    undoneHint: 'Sağ tık: bitirildi işaretini kaldır',
    doneError: 'Durum kaydedilemedi',
    colorAdd: 'Paletten yeni renk seç',
    catPlaceholder: 'Kategori ara ya da yeni ekle',
    catCreate: '“{name}” kategorisini ekle',
    catHint: 'Yeni kategori için adını yaz',
    catClear: 'Kategoriyi temizle',
    catShow: 'Kategorileri göster',
  },
  de: {
    title: 'Zeitplan',
    add: 'Ereignis hinzufügen',
    import: 'Excel importieren',
    export: 'Als Excel herunterladen',
    today: 'Heute',
    zoom: 'Maßstab',
    zDay: 'Tag',
    zWeek: 'Woche',
    zMonth: 'Monat',
    weekend: 'Wochenende',
    holiday: 'Feiertag (Niedersachsen)',
    todayLine: 'Heute',
    events: 'Ereignisse',
    noEvents: 'Noch keine Ereignisse',
    noEventsHint: 'Füge ein Ereignis hinzu oder importiere eine Excel-Datei.',
    uncategorized: 'Ohne Kategorie',
    days: '{n} Tage',
    workdays: '{n} Arbeitstage',
    edit: 'Ereignis bearbeiten',
    newEvent: 'Neues Ereignis',
    fTitle: 'Bezeichnung',
    fStart: 'Beginn',
    fEnd: 'Ende',
    fCategory: 'Kategorie / Zeilengruppe',
    fColor: 'Farbe',
    fNotes: 'Notiz',
    save: 'Speichern',
    cancel: 'Abbrechen',
    delete: 'Löschen',
    confirmDelete: 'Wirklich löschen?',
    close: 'Schließen',
    needLogin: 'Melde dich an, um Ereignisse dauerhaft zu speichern.',
    login: 'Anmelden',
    apps: 'Apps',
    settings: 'Einstellungen',
    importTitle: 'Excel importieren',
    importLead: 'Spalten: Ereignis/Aufgabe, Beginn, Ende, Kategorie, Notiz. Kopfzeile auf Deutsch, Türkisch oder Englisch. Gleiche Zeilen werden nicht doppelt angelegt.',
    importPick: 'Datei wählen (.xlsx, .xls, .csv)',
    importFound: '{n} Ereignisse gefunden',
    importSkipped: '{n} Zeilen übersprungen (Name oder Datum fehlt)',
    importDo: '{n} Ereignisse hinzufügen',
    importDone: '{n} neue Ereignisse hinzugefügt',
    importColor: 'Farbe der importierten Ereignisse',
    overlaps: 'Gleichzeitig: {n} Ereignisse',
    holidaysIn: 'Feiertage: {list}',
    loadError: 'Ereignisse konnten nicht geladen werden',
    retry: 'Erneut versuchen',
    endBeforeStart: 'Das Ende darf nicht vor dem Beginn liegen.',
    prev: 'Zurück',
    next: 'Weiter',
    jumpTo: 'Zum Ereignis',
    done: 'Erledigt',
    doneHint: 'Rechtsklick: als erledigt markieren',
    undoneHint: 'Rechtsklick: Markierung aufheben',
    doneError: 'Status konnte nicht gespeichert werden',
    colorAdd: 'Neue Farbe aus der Palette wählen',
    catPlaceholder: 'Kategorie suchen oder neu anlegen',
    catCreate: 'Kategorie „{name}“ anlegen',
    catHint: 'Für eine neue Kategorie einfach den Namen eingeben',
    catClear: 'Kategorie leeren',
    catShow: 'Kategorien anzeigen',
  },
};
type T = (typeof TX)['de'];
const fill = (s: string, p: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in p ? String(p[k]) : m));

// Tailwind sınıfları sabit yazılmalı (JIT taraması için)
const COLOR_CLASS: Record<BuiltinColor, { bar: string; soft: string; dot: string }> = {
  blue: { bar: 'bg-blue-600 text-white', soft: 'bg-blue-50 text-blue-800', dot: 'bg-blue-600' },
  teal: { bar: 'bg-teal-600 text-white', soft: 'bg-teal-50 text-teal-800', dot: 'bg-teal-600' },
  green: { bar: 'bg-emerald-600 text-white', soft: 'bg-emerald-50 text-emerald-800', dot: 'bg-emerald-600' },
  amber: { bar: 'bg-amber-400 text-amber-950', soft: 'bg-amber-50 text-amber-900', dot: 'bg-amber-400' },
  orange: { bar: 'bg-orange-500 text-white', soft: 'bg-orange-50 text-orange-800', dot: 'bg-orange-500' },
  red: { bar: 'bg-rose-600 text-white', soft: 'bg-rose-50 text-rose-800', dot: 'bg-rose-600' },
  pink: { bar: 'bg-pink-500 text-white', soft: 'bg-pink-50 text-pink-800', dot: 'bg-pink-500' },
  violet: { bar: 'bg-violet-600 text-white', soft: 'bg-violet-50 text-violet-800', dot: 'bg-violet-600' },
  slate: { bar: 'bg-slate-600 text-white', soft: 'bg-slate-100 text-slate-800', dot: 'bg-slate-600' },
};

function colorProps(color: EventColor, part: 'bar' | 'dot'): { className: string; style?: CSSProperties } {
  if (isCustomColor(color)) return { className: '', style: { backgroundColor: color, color: textOn(color) } };
  return { className: (COLOR_CLASS[color as BuiltinColor] ?? COLOR_CLASS.blue)[part] };
}

// Bitirilen olay: gri ve ince üstü çizili, ad okunur kalır
const DONE_BAR = 'bg-slate-200 text-slate-700 hover:bg-slate-300';
const DONE_TEXT = 'line-through decoration-slate-500/60 decoration-1';

type Zoom = 'day' | 'week' | 'month';
const PX: Record<Zoom, number> = { day: 36, week: 14, month: 4 };
const ROW_H = 44;
const GROUP_H = 32;

const MONTHS: Record<Lang, string[]> = {
  de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
};
const WD: Record<Lang, string[]> = { de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], tr: ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'] };

function fmtDate(iso: ISODate, lang: Lang, withWeekday = false): string {
  const [y, m, d] = iso.split('-').map(Number);
  const base = `${d}. ${MONTHS[lang][m! - 1]!.slice(0, 3)} ${y}`;
  return withWeekday ? `${WD[lang][weekday(iso)]}, ${base}` : base;
}

/** Hafta sonu ve tatiller hariç gün sayısı. */
function workdays(start: ISODate, end: ISODate, hol: Map<ISODate, Holiday>): number {
  let n = 0;
  for (let d = toDayNumber(start); d <= toDayNumber(end); d++) {
    const iso = fromDayNumber(d);
    if (!isWeekend(iso) && !hol.has(iso)) n++;
  }
  return n;
}

// ---------------------------------------------------------------------------
// Uygulama
// ---------------------------------------------------------------------------

export default function TimelineApp() {
  const { user, loading: authLoading } = useAuth();
  const { lang } = useI18n();
  const tx = TX[lang];
  const tl = useTimeline(user);
  const [zoom, setZoom] = useState<Zoom>(() => readStorage<Zoom>('timeline:zoom', 'day'));
  const [editing, setEditing] = useState<TlEvent | 'new' | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{ key: number; x: number; y: number } | null>(null);
  const togglingDone = useRef(new Set<string>());
  const scroller = useRef<HTMLDivElement>(null);
  const today = todayISO();

  useEffect(() => writeStorage('timeline:zoom', zoom), [zoom]);
  useEffect(() => {
    document.title = tx.title;
    return () => {
      document.title = BRAND;
    };
  }, [tx.title]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!celebration) return;
    const id = setTimeout(() => setCelebration(null), 1600);
    return () => clearTimeout(id);
  }, [celebration]);

  /** Bitirildi işaretini değiştirir; kutlama yalnızca kayıt başarılıysa gösterilir. */
  const toggleDone = async (ev: TlEvent, at: { x: number; y: number }) => {
    if (togglingDone.current.has(ev.id)) return;
    togglingDone.current.add(ev.id);
    const done = !ev.done_at;
    const err = await tl.update(ev.id, { done_at: done ? new Date().toISOString() : null });
    togglingDone.current.delete(ev.id);
    if (err) {
      setToast(`${tx.doneError} (${err})`);
      return;
    }
    if (!done) return;
    setCelebration({ key: Date.now(), ...at });
    void confetti({
      particleCount: 60,
      spread: 65,
      startVelocity: 24,
      gravity: 0.9,
      scalar: 0.8,
      ticks: 110,
      origin: { x: at.x / window.innerWidth, y: at.y / window.innerHeight },
      colors: ['#2563eb', '#0d9488', '#f59e0b', '#ec4899'],
      zIndex: 55,
      disableForReducedMotion: true,
    });
  };

  // Görünür aralık: olayların etrafı, en az bugün −30 … +120 gün
  const range = useMemo(() => {
    let lo = toDayNumber(today) - 30;
    let hi = toDayNumber(today) + 120;
    for (const e of tl.events) {
      lo = Math.min(lo, toDayNumber(e.start_date) - 14);
      hi = Math.max(hi, toDayNumber(e.end_date) + 30);
    }
    // Ay başına hizala
    const start = `${fromDayNumber(lo).slice(0, 7)}-01`;
    const endMonth = fromDayNumber(hi).slice(0, 7);
    const [ey, em] = endMonth.split('-').map(Number);
    const end = addDays(`${em === 12 ? ey! + 1 : ey}-${String(em === 12 ? 1 : em! + 1).padStart(2, '0')}-01`, -1);
    return { start, end, days: spanDays(start, end) };
  }, [tl.events, today]);

  const holidays = useMemo(() => holidayMap(range.start, range.end), [range]);
  const px = PX[zoom];
  const width = range.days * px;
  const xOf = useCallback((iso: ISODate) => (toDayNumber(iso) - toDayNumber(range.start)) * px, [range.start, px]);

  // Satırlar: kategoriye göre gruplu, başlangıca göre sıralı
  const groups = useMemo(() => {
    const map = new Map<string, TlEvent[]>();
    for (const e of [...tl.events].sort((a, b) => a.start_date.localeCompare(b.start_date) || a.title.localeCompare(b.title))) {
      const k = e.category.trim();
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, lang)));
  }, [tl.events, lang]);
  // Olaylarda kullanılan özel renkler renk seçicide yeniden sunulur
  const customColors = useMemo(() => [...new Set(tl.events.map((e) => e.color).filter(isCustomColor))], [tl.events]);
  const showGroups = groups.length > 1 || (groups.length === 1 && groups[0]![0] !== '');

  const scrollToDate = useCallback(
    (iso: ISODate, smooth = true) => {
      const el = scroller.current;
      if (!el) return;
      el.scrollTo({ left: Math.max(0, xOf(iso) - el.clientWidth * 0.25), behavior: smooth ? 'smooth' : 'auto' });
    },
    [xOf],
  );

  // İlk açılışta bugüne kaydır
  const didScroll = useRef(false);
  useEffect(() => {
    if (didScroll.current || tl.loading) return;
    didScroll.current = true;
    requestAnimationFrame(() => scrollToDate(today, false));
  }, [tl.loading, scrollToDate, today]);

  // Ölçek değişince ekranın ortasındaki tarihi koru
  const changeZoom = (z: Zoom) => {
    const el = scroller.current;
    const centerDay = el ? (el.scrollLeft + el.clientWidth / 2) / px : 0;
    setZoom(z);
    requestAnimationFrame(() => {
      if (el) el.scrollLeft = centerDay * PX[z] - el.clientWidth / 2;
    });
  };

  const page = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * (scroller.current.clientWidth * 0.7), behavior: 'smooth' });

  const exportXlsx = async () => {
    const XLSX = await import('xlsx');
    const rows = tl.events
      .slice()
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .map((e) => ({
        [tx.fTitle]: e.title,
        [tx.fStart]: e.start_date,
        [tx.fEnd]: e.end_date,
        [tx.fCategory]: e.category,
        [tx.fNotes]: e.notes,
      }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), tx.events);
    XLSX.writeFile(wb, `zeitplan-${today}.xlsx`);
  };

  if (authLoading) return <Center><Loader2 className="h-6 w-6 animate-spin text-blue-600" aria-hidden /></Center>;

  return (
    <div lang={lang} className="flex min-h-dvh flex-col bg-slate-50 font-jakarta text-slate-900">
      {/* Üst bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
            <CalendarRange className="h-5 w-5" aria-hidden />
          </span>
          <h1 className="mr-auto text-lg font-extrabold tracking-tight">{tx.title}</h1>
          <LanguageSwitch />
          <Link to="/" className="tl-btn-ghost" title={tx.apps}>
            <LayoutGrid className="h-5 w-5" aria-hidden />
            <span className="hidden md:inline">{tx.apps}</span>
          </Link>
          <Link to="/ayarlar" className="tl-btn-ghost w-11 px-0" title={tx.settings} aria-label={tx.settings}>
            <Settings className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </header>

      {!user ? (
        <Center>
          <div className="max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
            <CalendarRange className="mx-auto h-10 w-10 text-blue-600" aria-hidden />
            <p className="mt-3 text-slate-700">{tx.needLogin}</p>
            <Link to="/giris" state={{ from: '/zeitplan' }} className="tl-btn-primary mt-5 w-full">
              <LogIn className="h-4 w-4" aria-hidden />
              {tx.login}
            </Link>
          </div>
        </Center>
      ) : (
        <main className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
          {/* Araç çubuğu */}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="tl-btn-primary" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" aria-hidden />
              {tx.add}
            </button>
            <button type="button" className="tl-btn-secondary" onClick={() => setImportOpen(true)}>
              <FileSpreadsheet className="h-4 w-4" aria-hidden />
              {tx.import}
            </button>
            {tl.events.length > 0 && (
              <button type="button" className="tl-btn-secondary" onClick={() => void exportXlsx()}>
                <Download className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">{tx.export}</span>
              </button>
            )}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <div role="group" aria-label={tx.zoom} className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200">
                {(['day', 'week', 'month'] as Zoom[]).map((z) => (
                  <button
                    key={z}
                    type="button"
                    aria-pressed={zoom === z}
                    onClick={() => changeZoom(z)}
                    className={`min-h-9 cursor-pointer rounded-lg px-3 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      zoom === z ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {z === 'day' ? tx.zDay : z === 'week' ? tx.zWeek : tx.zMonth}
                  </button>
                ))}
              </div>
              <button type="button" className="tl-btn-secondary w-11 px-0" onClick={() => page(-1)} aria-label={tx.prev} title={tx.prev}>
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </button>
              <button type="button" className="tl-btn-secondary" onClick={() => scrollToDate(today)}>
                <Crosshair className="h-4 w-4" aria-hidden />
                {tx.today}
              </button>
              <button type="button" className="tl-btn-secondary w-11 px-0" onClick={() => page(1)} aria-label={tx.next} title={tx.next}>
                <ChevronRight className="h-5 w-5" aria-hidden />
              </button>
            </div>
          </div>

          {/* Açıklama */}
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600">
            <li className="flex items-center gap-2">
              <span className="tl-weekend inline-block h-4 w-6 rounded ring-1 ring-slate-200" aria-hidden />
              {tx.weekend}
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-4 w-6 rounded bg-rose-100 ring-1 ring-rose-200" aria-hidden />
              {tx.holiday}
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-4 w-0.5 bg-blue-600" aria-hidden />
              {tx.todayLine}
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-4 w-6 rounded bg-slate-200 ring-1 ring-slate-300" aria-hidden />
              {tx.done} ({tx.doneHint})
            </li>
          </ul>

          {tl.error && (
            <p role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-rose-50 p-4 text-rose-800 ring-1 ring-rose-200">
              <span className="flex-1">
                {tx.loadError} <span className="text-sm opacity-80">({tl.error})</span>
              </span>
              <button type="button" className="tl-btn-secondary" onClick={tl.reload}>
                {tx.retry}
              </button>
            </p>
          )}

          <Chart
            tx={tx}
            lang={lang}
            groups={groups}
            showGroups={showGroups}
            range={range}
            px={px}
            zoom={zoom}
            width={width}
            xOf={xOf}
            holidays={holidays}
            today={today}
            scrollerRef={scroller}
            loading={tl.loading}
            onEdit={setEditing}
            onJump={scrollToDate}
            onToggleDone={(ev, at) => void toggleDone(ev, at)}
          />
        </main>
      )}

      {editing && (
        <EventDialog
          tx={tx}
          lang={lang}
          event={editing === 'new' ? null : editing}
          customColors={customColors}
          categories={[...new Set(tl.events.map((e) => e.category.trim()).filter(Boolean))]}
          holidays={holidays}
          onClose={() => setEditing(null)}
          onSave={async (draft) => {
            const err = editing === 'new' ? await tl.add(draft) : await tl.update(editing.id, draft);
            if (!err) {
              setEditing(null);
              requestAnimationFrame(() => scrollToDate(draft.start_date));
            }
            return err;
          }}
          onDelete={
            editing === 'new'
              ? undefined
              : async () => {
                  const err = await tl.remove(editing.id);
                  if (!err) setEditing(null);
                  return err;
                }
          }
        />
      )}

      {importOpen && (
        <ImportDialog
          tx={tx}
          lang={lang}
          customColors={customColors}
          onClose={() => setImportOpen(false)}
          onImport={async (rows, color) => {
            const res = await tl.importRows(rows, color);
            if (!res.error) {
              setImportOpen(false);
              setToast(fill(tx.importDone, { n: res.added }));
            }
            return res.error;
          }}
        />
      )}

      {celebration && (
        <div
          key={celebration.key}
          role="status"
          className="tl-done-pop pointer-events-none fixed z-[56] flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-700 px-3.5 py-1.5 text-sm font-bold text-white shadow-lg"
          style={{ left: Math.min(Math.max(celebration.x, 70), window.innerWidth - 70), top: celebration.y - 12 }}
        >
          <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
          {tx.done}
        </div>
      )}

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-md rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

function Center({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 items-center justify-center p-6">{children}</div>;
}

// ---------------------------------------------------------------------------
// Gantt grafiği: yatayda tarih, dikeyde olaylar
// ---------------------------------------------------------------------------

interface ChartProps {
  tx: T;
  lang: Lang;
  groups: [string, TlEvent[]][];
  showGroups: boolean;
  range: { start: ISODate; end: ISODate; days: number };
  px: number;
  zoom: Zoom;
  width: number;
  xOf: (iso: ISODate) => number;
  holidays: Map<ISODate, Holiday>;
  today: ISODate;
  scrollerRef: React.RefObject<HTMLDivElement>;
  loading: boolean;
  onEdit: (e: TlEvent) => void;
  onJump: (iso: ISODate) => void;
  onToggleDone: (e: TlEvent, at: { x: number; y: number }) => void;
}

function Chart({ tx, lang, groups, showGroups, range, px, zoom, width, xOf, holidays, today, scrollerRef, loading, onEdit, onJump, onToggleDone }: ChartProps) {
  const onRightClick = (e: React.MouseEvent<HTMLButtonElement>, ev: TlEvent) => {
    e.preventDefault();
    // Klavye menü tuşunda fare konumu yoktur; öğenin kendisi kullanılır
    const rect = e.currentTarget.getBoundingClientRect();
    const mouse = e.button === 2;
    onToggleDone(ev, { x: mouse ? e.clientX : rect.left + Math.min(rect.width / 2, 80), y: mouse ? e.clientY : rect.top });
  };
  const [hoverDay, setHoverDay] = useState<ISODate | null>(null);
  const days = useMemo(() => Array.from({ length: range.days }, (_, i) => addDays(range.start, i)), [range]);

  // Satır yerleşimi (grup başlıkları + olay satırları)
  const layout = useMemo(() => {
    const rows: ({ kind: 'group'; name: string; y: number } | { kind: 'event'; ev: TlEvent; y: number })[] = [];
    let y = 0;
    for (const [name, evs] of groups) {
      if (showGroups) {
        rows.push({ kind: 'group', name, y });
        y += GROUP_H;
      }
      for (const ev of evs) {
        rows.push({ kind: 'event', ev, y });
        y += ROW_H;
      }
    }
    return { rows, height: Math.max(y, ROW_H * 3) };
  }, [groups, showGroups]);

  const allEvents = useMemo(() => groups.flatMap(([, e]) => e), [groups]);
  const activeOnHover = useMemo(
    () => (hoverDay ? allEvents.filter((e) => e.start_date <= hoverDay && e.end_date >= hoverDay).length : 0),
    [hoverDay, allEvents],
  );

  const months = useMemo(() => {
    const out: { key: string; label: string; x: number; w: number }[] = [];
    for (const d of days) {
      if (d.endsWith('-01') || d === range.start) {
        const [y, m] = d.split('-').map(Number);
        const nextMonth = m === 12 ? `${y! + 1}-01-01` : `${y}-${String(m! + 1).padStart(2, '0')}-01`;
        const end = nextMonth > range.end ? addDays(range.end, 1) : nextMonth;
        out.push({ key: d, label: `${MONTHS[lang][m! - 1]} ${y}`, x: xOf(d), w: (toDayNumber(end) - toDayNumber(d)) * px });
      }
    }
    return out;
  }, [days, range, lang, xOf, px]);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left) / px);
    setHoverDay(i >= 0 && i < range.days ? addDays(range.start, i) : null);
  };

  const showTodayLine = today >= range.start && today <= range.end;
  const labelW = 'w-40 sm:w-64';

  return (
    <div className="relative flex min-h-[420px] flex-1 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      {/* Sol sütun: olay adları */}
      <div className={`${labelW} shrink-0 border-r border-slate-200 bg-white`}>
        <div className="flex h-[72px] items-end border-b border-slate-200 px-4 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          {tx.events} ({allEvents.length})
        </div>
        <div className="relative" style={{ height: layout.height }}>
          {layout.rows.map((r) =>
            r.kind === 'group' ? (
              <div key={`g-${r.name}`} className="absolute inset-x-0 flex items-center bg-slate-50 px-4 text-xs font-extrabold uppercase tracking-wider text-slate-600" style={{ top: r.y, height: GROUP_H }}>
                <span className="truncate">{r.name || tx.uncategorized}</span>
              </div>
            ) : (
              <button
                key={r.ev.id}
                type="button"
                onClick={() => onJump(r.ev.start_date)}
                onDoubleClick={() => onEdit(r.ev)}
                onContextMenu={(e) => onRightClick(e, r.ev)}
                title={`${tx.jumpTo}\n${r.ev.done_at ? tx.undoneHint : tx.doneHint}`}
                className="absolute inset-x-0 flex cursor-pointer items-center gap-2 border-b border-slate-100 px-4 text-left transition hover:bg-blue-50 focus:outline-none focus-visible:bg-blue-50"
                style={{ top: r.y, height: ROW_H }}
              >
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.ev.done_at ? 'bg-slate-300' : colorProps(r.ev.color, 'dot').className}`}
                  style={r.ev.done_at ? undefined : colorProps(r.ev.color, 'dot').style}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-semibold ${r.ev.done_at ? `text-slate-600 ${DONE_TEXT}` : 'text-slate-900'}`}>
                    {r.ev.title}
                    {r.ev.done_at && <span className="sr-only"> ({tx.done})</span>}
                  </span>
                  <span className="block truncate text-xs tabular-nums text-slate-500">
                    {fmtDate(r.ev.start_date, lang)} – {fmtDate(r.ev.end_date, lang)}
                  </span>
                </span>
              </button>
            ),
          )}
        </div>
      </div>

      {/* Sağ: kaydırılabilir zaman ekseni */}
      <div ref={scrollerRef} className="relative flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain">
        <div style={{ width }} className="relative">
          {/* Başlık: aylar + günler */}
          <div className="sticky top-0 z-10 h-[72px] border-b border-slate-200 bg-white">
            <div className="relative h-9 border-b border-slate-100">
              {months.map((m) => (
                <div key={m.key} className="absolute top-0 flex h-9 items-center border-l border-slate-200 px-2 text-sm font-bold text-slate-800" style={{ left: m.x, width: m.w }}>
                  <span className="sticky left-2 truncate">{m.label}</span>
                </div>
              ))}
            </div>
            <div className="relative h-[35px]">
              {days.map((d) => {
                const x = xOf(d);
                const hol = holidays.get(d);
                const we = isWeekend(d);
                const isToday = d === today;
                if (zoom === 'day') {
                  return (
                    <div
                      key={d}
                      title={hol ? hol.name[lang] : undefined}
                      className={`absolute top-0 flex h-[35px] flex-col items-center justify-center text-[11px] leading-none ${
                        isToday ? 'font-extrabold text-blue-700' : hol ? 'font-bold text-rose-700' : we ? 'text-slate-400' : 'text-slate-600'
                      }`}
                      style={{ left: x, width: px }}
                    >
                      <span>{WD[lang][weekday(d)]}</span>
                      <span className={`mt-0.5 ${isToday ? 'rounded-full bg-blue-600 px-1 text-white' : ''}`}>{Number(d.slice(8))}</span>
                    </div>
                  );
                }
                if (zoom === 'week' && weekday(d) === 1) {
                  return (
                    <div key={d} className="absolute top-0 flex h-[35px] items-center border-l border-slate-200 pl-1 text-[11px] text-slate-500" style={{ left: x }}>
                      KW {isoWeek(d)}
                    </div>
                  );
                }
                if (hol) {
                  return <span key={d} title={hol.name[lang]} className="absolute bottom-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-rose-500" style={{ left: x + px / 2 }} />;
                }
                return null;
              })}
            </div>
          </div>

          {/* Gövde */}
          <div className="relative" style={{ height: layout.height }} onMouseMove={onMove} onMouseLeave={() => setHoverDay(null)}>
            {/* Hafta sonu ve tatil sütunları */}
            {days.map((d) => {
              const hol = holidays.get(d);
              if (hol) return <div key={d} title={hol.name[lang]} className="absolute inset-y-0 bg-rose-100/70" style={{ left: xOf(d), width: Math.max(px, 2) }} />;
              if (isWeekend(d) && zoom !== 'month') return <div key={d} className="tl-weekend absolute inset-y-0" style={{ left: xOf(d), width: px }} />;
              return null;
            })}
            {/* Ay ayırıcıları */}
            {months.map((m) => (
              <div key={m.key} className="absolute inset-y-0 w-px bg-slate-200" style={{ left: m.x }} />
            ))}
            {/* Grup şeritleri ve satır çizgileri */}
            {layout.rows.map((r) =>
              r.kind === 'group' ? (
                <div key={`gb-${r.name}`} className="absolute inset-x-0 bg-slate-50/80" style={{ top: r.y, height: GROUP_H }} />
              ) : (
                <div key={`rl-${r.ev.id}`} className="absolute inset-x-0 border-b border-slate-100" style={{ top: r.y, height: ROW_H }} />
              ),
            )}
            {/* Bugün çizgisi */}
            {showTodayLine && <div className="absolute inset-y-0 z-[5] w-0.5 bg-blue-600" style={{ left: xOf(today) + px / 2 }} aria-hidden />}
            {/* Fare kılavuzu */}
            {hoverDay && (
              <div className="pointer-events-none absolute inset-y-0 z-[4] bg-blue-500/10" style={{ left: xOf(hoverDay), width: Math.max(px, 2) }}>
                <div className="absolute left-1/2 top-1 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-xs font-semibold text-white shadow">
                  {fmtDate(hoverDay, lang, true)}
                  {holidays.get(hoverDay) && <span className="text-rose-300"> · {holidays.get(hoverDay)!.name[lang]}</span>}
                  {activeOnHover > 0 && <span className="text-blue-200"> · {fill(tx.overlaps, { n: activeOnHover })}</span>}
                </div>
              </div>
            )}
            {/* Olay çubukları */}
            {layout.rows.map((r) => {
              if (r.kind !== 'event') return null;
              const ev = r.ev;
              const x = xOf(ev.start_date);
              const w = spanDays(ev.start_date, ev.end_date) * px;
              const c = colorProps(ev.color, 'bar');
              const n = spanDays(ev.start_date, ev.end_date);
              const label = w > 90;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onEdit(ev)}
                  onContextMenu={(e) => onRightClick(e, ev)}
                  title={`${ev.title}\n${fmtDate(ev.start_date, lang, true)} – ${fmtDate(ev.end_date, lang, true)}\n${fill(tx.days, { n })} · ${fill(tx.workdays, { n: workdays(ev.start_date, ev.end_date, holidays) })}${ev.notes ? `\n\n${ev.notes}` : ''}\n\n${ev.done_at ? tx.undoneHint : tx.doneHint}`}
                  className={`group absolute z-[6] flex cursor-pointer items-center overflow-visible rounded-lg px-2 text-left text-xs font-bold shadow-sm ring-1 ring-black/5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 ${ev.done_at ? DONE_BAR : `${c.className} hover:brightness-110`}`}
                  style={{ ...(ev.done_at ? undefined : c.style), left: x + 1, width: Math.max(w - 2, 6), top: r.y + 8, height: ROW_H - 16 }}
                >
                  {label ? (
                    <span className="truncate">
                      <span className={ev.done_at ? DONE_TEXT : ''}>{ev.title}</span> <span className="font-medium opacity-80">· {fill(tx.days, { n })}</span>
                    </span>
                  ) : (
                    <span className={`pointer-events-none absolute left-full ml-2 whitespace-nowrap font-semibold text-slate-700 ${ev.done_at ? DONE_TEXT : ''}`}>{ev.title}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {!loading && allEvents.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-[72px] flex justify-center p-10">
            <div className="text-center">
              <p className="text-lg font-bold text-slate-800">{tx.noEvents}</p>
              <p className="mt-1 text-sm text-slate-500">{tx.noEventsHint}</p>
            </div>
          </div>
        )}
        {loading && (
          <div className="absolute inset-x-0 top-[72px] flex justify-center p-10">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" aria-hidden />
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diyaloglar
// ---------------------------------------------------------------------------

function Dialog({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 font-jakarta shadow-xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="flex-1 text-lg font-extrabold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="grid h-11 w-11 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EventDialog({
  tx,
  lang,
  event,
  customColors,
  categories,
  holidays,
  onClose,
  onSave,
  onDelete,
}: {
  tx: T;
  lang: Lang;
  event: TlEvent | null;
  customColors: EventColor[];
  categories: string[];
  holidays: Map<ISODate, Holiday>;
  onClose: () => void;
  onSave: (d: EventDraft) => Promise<string | null>;
  onDelete?: () => Promise<string | null>;
}) {
  const today = todayISO();
  const [d, setD] = useState<EventDraft>(
    event
      ? { title: event.title, start_date: event.start_date, end_date: event.end_date, category: event.category, color: event.color, notes: event.notes }
      : { title: '', start_date: today, end_date: addDays(today, 6), category: '', color: 'blue', notes: '' },
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const invalid = d.end_date < d.start_date;
  const set = <K extends keyof EventDraft>(k: K, v: EventDraft[K]) => setD((x) => ({ ...x, [k]: v }));

  // Kapsanan tatiller (bilgi için; aralık dışındaysa da hesaplanır)
  const hols = useMemo(() => {
    if (invalid || !d.start_date || !d.end_date) return [];
    const map = holidayMap(d.start_date, d.end_date);
    return [...map.values()].map((h) => h.name[lang]);
  }, [d.start_date, d.end_date, invalid, lang]);
  void holidays;

  const submit = async () => {
    if (!d.title.trim() || invalid) return;
    setBusy(true);
    setErr(await onSave({ ...d, title: d.title.trim(), category: d.category.trim() }));
    setBusy(false);
  };

  return (
    <Dialog title={event ? tx.edit : tx.newEvent} closeLabel={tx.close} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Field label={tx.fTitle}>
          <input className="tl-input" value={d.title} onChange={(e) => set('title', e.target.value)} maxLength={200} required autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={tx.fStart}>
            <input type="date" className="tl-input" value={d.start_date} onChange={(e) => e.target.value && set('start_date', e.target.value)} required />
          </Field>
          <Field label={tx.fEnd}>
            <input type="date" className="tl-input" value={d.end_date} min={d.start_date} onChange={(e) => e.target.value && set('end_date', e.target.value)} required aria-invalid={invalid} />
          </Field>
        </div>
        {invalid ? (
          <p role="alert" className="text-sm font-semibold text-rose-700">{tx.endBeforeStart}</p>
        ) : (
          <p className="text-sm text-slate-600">
            {fill(tx.days, { n: spanDays(d.start_date, d.end_date) })} · {fill(tx.workdays, { n: workdays(d.start_date, d.end_date, holidayMap(d.start_date, d.end_date)) })}
            {hols.length > 0 && <span className="text-rose-700"> · {fill(tx.holidaysIn, { list: hols.join(', ') })}</span>}
          </p>
        )}
        <CategoryInput
          label={tx.fCategory}
          value={d.category}
          categories={categories}
          texts={{ placeholder: tx.catPlaceholder, create: tx.catCreate, createHint: tx.catHint, clear: tx.catClear, show: tx.catShow }}
          onChange={(v) => set('category', v)}
        />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-slate-700">{tx.fColor}</legend>
          <ColorPicker tx={tx} customColors={customColors} value={d.color} onChange={(c) => set('color', c)} />
        </fieldset>
        <Field label={tx.fNotes}>
          <textarea className="tl-input min-h-[88px] py-2.5" value={d.notes} onChange={(e) => set('notes', e.target.value)} maxLength={5000} />
        </Field>
        {err && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{err}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="submit" className="tl-btn-primary" disabled={busy || !d.title.trim() || invalid}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {tx.save}
          </button>
          <button type="button" className="tl-btn-ghost" onClick={onClose}>
            {tx.cancel}
          </button>
          {onDelete && (
            <button
              type="button"
              className={`ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition ${
                confirm ? 'bg-rose-600 text-white hover:bg-rose-700' : 'text-rose-700 hover:bg-rose-50'
              }`}
              onClick={async () => {
                if (!confirm) {
                  setConfirm(true);
                  return;
                }
                setBusy(true);
                setErr(await onDelete());
                setBusy(false);
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {confirm ? tx.confirmDelete : tx.delete}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}

function ImportDialog({
  tx,
  lang,
  customColors,
  onClose,
  onImport,
}: {
  tx: T;
  lang: Lang;
  customColors: EventColor[];
  onClose: () => void;
  onImport: (rows: ImportedRow[], color: EventColor) => Promise<string | null>;
}) {
  const [parsed, setParsed] = useState<{ rows: ImportedRow[]; skipped: number } | null>(null);
  const [color, setColor] = useState<EventColor>('teal');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  return (
    <Dialog title={tx.importTitle} closeLabel={tx.close} onClose={onClose}>
      <p className="text-sm text-slate-600">{tx.importLead}</p>
      <label className="tl-btn-secondary mt-4 w-full cursor-pointer">
        <FileSpreadsheet className="h-4 w-4" aria-hidden />
        {tx.importPick}
        <input
          type="file"
          accept=".xlsx,.xls,.csv,.ods"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setErr(null);
            setBusy(true);
            try {
              setParsed(await readSpreadsheet(f));
            } catch (ex) {
              setErr(ex instanceof Error ? ex.message : String(ex));
            }
            setBusy(false);
          }}
        />
      </label>
      {busy && !parsed && <Loader2 className="mx-auto mt-4 h-6 w-6 animate-spin text-blue-600" aria-hidden />}
      {parsed && (
        <div className="mt-4 space-y-3">
          <p className="font-bold text-slate-900">{fill(tx.importFound, { n: parsed.rows.length })}</p>
          {parsed.skipped > 0 && <p className="text-sm text-amber-700">{fill(tx.importSkipped, { n: parsed.skipped })}</p>}
          <ul className="max-h-56 space-y-1 overflow-y-auto rounded-2xl bg-slate-50 p-3 text-sm">
            {parsed.rows.slice(0, 200).map((r) => (
              <li key={r.source_key} className="flex gap-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{r.title}</span>
                <span className="shrink-0 tabular-nums text-slate-500">
                  {fmtDate(r.start_date, lang)} – {fmtDate(r.end_date, lang)}
                </span>
              </li>
            ))}
          </ul>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-slate-700">{tx.importColor}</legend>
            <ColorPicker tx={tx} customColors={customColors} value={color} onChange={setColor} />
          </fieldset>
          <button
            type="button"
            className="tl-btn-primary w-full"
            disabled={busy || parsed.rows.length === 0}
            onClick={async () => {
              setBusy(true);
              setErr(await onImport(parsed.rows, color));
              setBusy(false);
            }}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {fill(tx.importDo, { n: parsed.rows.length })}
          </button>
        </div>
      )}
      {err && <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{err}</p>}
    </Dialog>
  );
}

function ColorPicker({ tx, customColors, value, onChange }: { tx: T; customColors: EventColor[]; value: EventColor; onChange: (c: EventColor) => void }) {
  const options = [...new Set<EventColor>([...COLORS, ...customColors, value])];
  return (
    <div role="radiogroup" className="flex flex-wrap gap-2">
      {options.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={`h-9 w-9 cursor-pointer rounded-full ${colorProps(c, 'dot').className} ring-offset-2 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            value === c ? 'ring-2 ring-slate-900' : ''
          }`}
          style={colorProps(c, 'dot').style}
        />
      ))}
      {/* Serbest renk: tarayıcının renk paletini açar */}
      <span
        title={tx.colorAdd}
        className="relative grid h-9 w-9 place-items-center rounded-full ring-offset-2 focus-within:ring-2 focus-within:ring-blue-500"
        style={{ background: 'conic-gradient(#ef4444, #f59e0b, #84cc16, #06b6d4, #6366f1, #d946ef, #ef4444)' }}
      >
        <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-slate-800">
          <Plus className="h-4 w-4" aria-hidden />
        </span>
        <input
          type="color"
          value={isCustomColor(value) ? value : '#8b5e3c'}
          onChange={(e) => {
            const c = e.target.value.toLowerCase();
            if (isCustomColor(c)) onChange(c);
          }}
          aria-label={tx.colorAdd}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}
