import { describe, expect, it } from 'vitest';
import { addDays, isoWeek, isWeekend, parseLooseDate, spanDays, weekday } from './dates';
import { easterSunday, holidayMap, holidaysNiedersachsen } from './holidays';
import { rowsFromSheet } from './importRows';

describe('dates', () => {
  it('gün aritmetiği ve hafta sonu', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(spanDays('2026-03-01', '2026-03-01')).toBe(1);
    expect(weekday('2026-12-06')).toBe(0);
    expect(isWeekend('2026-12-05')).toBe(true);
    expect(isWeekend('2026-12-07')).toBe(false);
    expect(isoWeek('2026-01-01')).toBe(1);
    expect(isoWeek('2027-01-01')).toBe(53);
  });

  it('serbest tarih biçimleri', () => {
    expect(parseLooseDate('2026-3-5')).toBe('2026-03-05');
    expect(parseLooseDate('05.03.2026')).toBe('2026-03-05');
    expect(parseLooseDate('5/3/26')).toBe('2026-03-05');
    expect(parseLooseDate(46086)).toBe('2026-03-05');
    expect(parseLooseDate('31.02.2026')).toBeNull();
    expect(parseLooseDate('')).toBeNull();
  });
});

describe('holidays', () => {
  it('Paskalya tarihleri', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });

  it('Niedersachsen 2026', () => {
    const dates = holidaysNiedersachsen(2026).map((h) => h.date);
    expect(dates).toEqual([
      '2026-01-01',
      '2026-04-03',
      '2026-04-06',
      '2026-05-01',
      '2026-05-14',
      '2026-05-25',
      '2026-10-03',
      '2026-10-31',
      '2026-12-25',
      '2026-12-26',
    ]);
    expect(holidayMap('2026-12-01', '2027-01-31').size).toBe(3);
  });
});

describe('rowsFromSheet', () => {
  it('başlıkları tanır, tarihleri çevirir, eksikleri atlar', () => {
    const { rows, skipped } = rowsFromSheet([
      ['Görev', 'Başlangıç', 'Bitiş', 'Kategori', 'Not'],
      ['Planlama', '01.03.2026', '10.03.2026', 'Proje', 'ilk adım'],
      ['Tek gün', 46100, '', '', ''],
      ['Ters', '2026-03-10', '2026-03-01', '', ''],
      ['', '2026-03-01', '2026-03-02', '', ''],
      ['Tarihsiz', '', '', '', ''],
    ]);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ title: 'Planlama', start_date: '2026-03-01', end_date: '2026-03-10', category: 'Proje', notes: 'ilk adım' });
    expect(rows[1]).toMatchObject({ title: 'Tek gün', start_date: '2026-03-19', end_date: '2026-03-19' });
    expect(rows[2]).toMatchObject({ start_date: '2026-03-01', end_date: '2026-03-10' });
    expect(skipped).toBe(2);
  });

  it('başlık yoksa ilk sütunları sırayla kullanır', () => {
    const { rows } = rowsFromSheet([['A', '2026-01-05', '2026-01-09']]);
    expect(rows[0]).toMatchObject({ title: 'A', start_date: '2026-01-05', end_date: '2026-01-09' });
  });
});
