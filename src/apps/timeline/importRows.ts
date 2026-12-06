import { parseLooseDate, type ISODate } from './dates';

export interface ImportedRow {
  title: string;
  start_date: ISODate;
  end_date: ISODate;
  category: string;
  notes: string;
  source_key: string;
}

/** Başlık adları (TR/DE/EN), küçük harf ve aksansız karşılaştırılır. */
const HEADERS: Record<'title' | 'start' | 'end' | 'category' | 'notes', string[]> = {
  title: ['olay', 'event', 'etkinlik', 'gorev', 'is', 'baslik', 'ad', 'isim', 'name', 'title', 'task', 'aufgabe', 'ereignis', 'titel', 'bezeichnung', 'aktivite', 'surec'],
  start: ['baslangic', 'baslangic tarihi', 'start', 'start date', 'beginn', 'von', 'anfang', 'startdatum', 'from', 'tarih', 'date', 'datum'],
  end: ['bitis', 'bitis tarihi', 'end', 'end date', 'ende', 'bis', 'enddatum', 'to', 'son'],
  category: ['kategori', 'grup', 'tur', 'category', 'group', 'type', 'kategorie', 'gruppe', 'typ', 'proje', 'project', 'projekt'],
  notes: ['not', 'notlar', 'aciklama', 'notes', 'note', 'description', 'notiz', 'beschreibung', 'bemerkung', 'kommentar'],
};

const norm = (v: unknown) =>
  String(v ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Tablo satırlarını olaylara çevirir. İlk satır başlıksa sütunları adından tanır,
 * değilse sırayı varsayar: ad, başlangıç, bitiş, kategori, not.
 */
export function rowsFromSheet(table: unknown[][]): { rows: ImportedRow[]; skipped: number } {
  const first = (table[0] ?? []).map(norm);
  const find = (keys: string[]) => first.findIndex((h) => keys.includes(h));
  const idx = {
    title: find(HEADERS.title),
    start: find(HEADERS.start),
    end: find(HEADERS.end),
    category: find(HEADERS.category),
    notes: find(HEADERS.notes),
  };
  const hasHeader = idx.title >= 0 && idx.start >= 0;
  const col = hasHeader ? idx : { title: 0, start: 1, end: 2, category: 3, notes: 4 };
  const body = hasHeader ? table.slice(1) : table;

  const rows: ImportedRow[] = [];
  let skipped = 0;
  for (const r of body) {
    if (!r || r.every((c) => c === null || c === undefined || String(c).trim() === '')) continue;
    const title = String(r[col.title] ?? '').trim();
    const start = parseLooseDate(r[col.start]);
    const endRaw = col.end >= 0 ? parseLooseDate(r[col.end]) : null;
    if (!title || !start) {
      skipped++;
      continue;
    }
    let end = endRaw ?? start;
    let s = start;
    if (end < s) [s, end] = [end, s];
    const category = col.category >= 0 ? String(r[col.category] ?? '').trim().slice(0, 80) : '';
    const notes = col.notes >= 0 ? String(r[col.notes] ?? '').trim().slice(0, 5000) : '';
    rows.push({
      title: title.slice(0, 200),
      start_date: s,
      end_date: end,
      category,
      notes,
      source_key: `${title.slice(0, 200)}|${s}|${end}`,
    });
  }
  return { rows, skipped };
}

/** .xlsx/.xls/.csv dosyasını okur (SheetJS, yalnızca gerektiğinde yüklenir). */
export async function readSpreadsheet(file: File): Promise<{ rows: ImportedRow[]; skipped: number }> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const all: ImportedRow[] = [];
  let skipped = 0;
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name];
    if (!sheet) continue;
    const table = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
    const res = rowsFromSheet(table);
    all.push(...res.rows);
    skipped += res.skipped;
  }
  return { rows: all, skipped };
}
