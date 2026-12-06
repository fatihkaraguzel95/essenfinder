import { addDays, fromDayNumber, toDayNumber, type ISODate } from './dates';

export interface Holiday {
  date: ISODate;
  name: { de: string; tr: string };
}

/** Paskalya Pazarı (Gauss/Anonymous Gregorian algoritması). */
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Niedersachsen'deki resmi tatiller (Wolfsburg). */
export function holidaysNiedersachsen(year: number): Holiday[] {
  const easter = easterSunday(year);
  const fixed = (md: string, de: string, tr: string): Holiday => ({ date: `${year}-${md}`, name: { de, tr } });
  const rel = (days: number, de: string, tr: string): Holiday => ({ date: addDays(easter, days), name: { de, tr } });
  return [
    fixed('01-01', 'Neujahr', 'Yılbaşı'),
    rel(-2, 'Karfreitag', 'Kutsal Cuma'),
    rel(1, 'Ostermontag', 'Paskalya Pazartesi'),
    fixed('05-01', 'Tag der Arbeit', 'İşçi Bayramı'),
    rel(39, 'Christi Himmelfahrt', 'Göğe Yükseliş'),
    rel(50, 'Pfingstmontag', 'Pentekost Pazartesi'),
    fixed('10-03', 'Tag der Deutschen Einheit', 'Alman Birliği Günü'),
    fixed('10-31', 'Reformationstag', 'Reform Günü'),
    fixed('12-25', '1. Weihnachtstag', 'Noel (1. gün)'),
    fixed('12-26', '2. Weihnachtstag', 'Noel (2. gün)'),
  ].sort((x, y) => x.date.localeCompare(y.date));
}

/** Aralıktaki tatiller, tarihe göre eşlenmiş. */
export function holidayMap(start: ISODate, end: ISODate): Map<ISODate, Holiday> {
  const map = new Map<ISODate, Holiday>();
  const y0 = Number(start.slice(0, 4));
  const y1 = Number(end.slice(0, 4));
  const lo = toDayNumber(start);
  const hi = toDayNumber(end);
  for (let y = y0; y <= y1; y++) {
    for (const h of holidaysNiedersachsen(y)) {
      const n = toDayNumber(h.date);
      if (n >= lo && n <= hi) map.set(fromDayNumber(n), h);
    }
  }
  return map;
}
