/**
 * Tarih yardımcıları. Tüm günler saat dilimi sorunlarından kaçınmak için
 * "YYYY-MM-DD" metni ve UTC gün sayısı (epoch'tan beri gün) olarak tutulur.
 */

const DAY = 86_400_000;

export type ISODate = string;

export function toDayNumber(iso: ISODate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y!, m! - 1, d!) / DAY);
}

export function fromDayNumber(n: number): ISODate {
  return new Date(n * DAY).toISOString().slice(0, 10);
}

export function todayISO(): ISODate {
  const d = new Date();
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(iso: ISODate, days: number): ISODate {
  return fromDayNumber(toDayNumber(iso) + days);
}

/** 0 = Pazar … 6 = Cumartesi */
export function weekday(iso: ISODate): number {
  return new Date(toDayNumber(iso) * DAY).getUTCDay();
}

export const isWeekend = (iso: ISODate) => {
  const w = weekday(iso);
  return w === 0 || w === 6;
};

/** Başlangıç ve bitiş dahil gün sayısı. */
export function spanDays(start: ISODate, end: ISODate): number {
  return toDayNumber(end) - toDayNumber(start) + 1;
}

/** ISO 8601 hafta numarası. */
export function isoWeek(iso: ISODate): number {
  const n = toDayNumber(iso);
  const wd = (weekday(iso) + 6) % 7; // Pazartesi = 0
  const thursday = n - wd + 3;
  const yearStart = toDayNumber(`${fromDayNumber(thursday).slice(0, 4)}-01-01`);
  return Math.floor((thursday - yearStart) / 7) + 1;
}

export const isValidISO = (s: string): s is ISODate =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && fromDayNumber(toDayNumber(s)) === s;

/**
 * Excel/elle girilen tarihleri ISO'ya çevirir:
 * Excel seri sayısı, Date nesnesi, "2026-03-15", "15.03.2026", "15/03/2026".
 */
export function parseLooseDate(v: unknown): ISODate | null {
  if (v == null || v === '') return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const pad = (x: number) => String(x).padStart(2, '0');
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }
  if (typeof v === 'number' && Number.isFinite(v)) {
    // Excel seri günü (1900 sistemi): 25569 = 1970-01-01
    return v > 59 && v < 2_958_466 ? fromDayNumber(Math.floor(v) - 25569) : null;
  }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) {
    const iso = `${m[1]}-${m[2]!.padStart(2, '0')}-${m[3]!.padStart(2, '0')}`;
    return isValidISO(iso) ? iso : null;
  }
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{2,4})$/.exec(s);
  if (m) {
    const y = m[3]!.length === 2 ? `20${m[3]}` : m[3]!;
    const iso = `${y}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
    return isValidISO(iso) ? iso : null;
  }
  return null;
}
