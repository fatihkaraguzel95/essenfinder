import { describe, expect, it } from 'vitest';
import { formatAmount, parseIngredientLine, parseIngredientLines } from './parseIngredientLine';

function p(line: string) {
  const r = parseIngredientLine(line);
  return { amount: r.amount, unit: r.unit, name: r.name, note: r.note, optional: r.optional };
}

describe('parseIngredientLine', () => {
  it.each([
    ['2 su bardağı un', '2', 'su bardağı', 'un'],
    ['3 adet yumurta', '3', 'adet', 'yumurta'],
    ['1 yemek kaşığı salça', '1', 'yemek kaşığı', 'salça'],
    ['1 tatlı kaşığı karabiber', '1', 'tatlı kaşığı', 'karabiber'],
    ['1 çay kaşığı tuz', '1', 'çay kaşığı', 'tuz'],
    ['2 çay bardağı süt', '2', 'çay bardağı', 'süt'],
    ['500 gr kıyma', '500', 'gr', 'kıyma'],
    ['1 kg patates', '1', 'kg', 'patates'],
    ['200 ml krema', '200', 'ml', 'krema'],
    ['1 lt su', '1', 'lt', 'su'],
    ['1 demet maydanoz', '1', 'demet', 'maydanoz'],
    ['3 diş sarımsak', '3', 'diş', 'sarımsak'],
    ['1 tutam tuz', '1', 'tutam', 'tuz'],
    ['1 paket makarna', '1', 'paket', 'makarna'],
    ['1 kutu ton balığı', '1', 'kutu', 'ton balığı'],
    ['4 dilim ekmek', '4', 'dilim', 'ekmek'],
  ])('"%s"', (line, amount, unit, name) => {
    expect(p(line)).toMatchObject({ amount, unit, name });
  });

  it('kesirler', () => {
    expect(p('1/2 su bardağı şeker')).toMatchObject({ amount: '1/2', unit: 'su bardağı', name: 'şeker' });
    expect(p('1 1/2 su bardağı un')).toMatchObject({ amount: '1 1/2', unit: 'su bardağı', name: 'un' });
    expect(p('½ çay kaşığı kimyon')).toMatchObject({ amount: '1/2', unit: 'çay kaşığı', name: 'kimyon' });
    expect(p('1½ su bardağı süt')).toMatchObject({ amount: '1 1/2', unit: 'su bardağı', name: 'süt' });
  });

  it('ondalık (virgül ve nokta)', () => {
    expect(p('1,5 su bardağı su')).toMatchObject({ amount: '1,5', unit: 'su bardağı', name: 'su', note: null });
    expect(p('0.5 kg dana kıyma')).toMatchObject({ amount: '0.5', unit: 'kg', name: 'dana kıyma' });
  });

  it('yarım / çeyrek / buçuk / yazıyla sayılar', () => {
    expect(p('yarım su bardağı süt')).toMatchObject({ amount: '1/2', unit: 'su bardağı', name: 'süt' });
    expect(p('Yarım limon')).toMatchObject({ amount: '1/2', unit: null, name: 'limon' });
    expect(p('çeyrek demet dereotu')).toMatchObject({ amount: '1/4', unit: 'demet', name: 'dereotu' });
    expect(p('1 buçuk su bardağı un')).toMatchObject({ amount: '1,5', unit: 'su bardağı', name: 'un' });
    expect(p('bir tutam tuz')).toMatchObject({ amount: '1', unit: 'tutam', name: 'tuz' });
    expect(p('iki adet soğan')).toMatchObject({ amount: '2', unit: 'adet', name: 'soğan' });
    expect(p('bir buçuk kg kuzu eti')).toMatchObject({ amount: '1,5', unit: 'kg', name: 'kuzu eti' });
  });

  it('aralıklar', () => {
    expect(p('2-3 diş sarımsak')).toMatchObject({ amount: '2-3', unit: 'diş', name: 'sarımsak' });
    expect(p('2 - 3 adet domates')).toMatchObject({ amount: '2-3', unit: 'adet', name: 'domates' });
  });

  it('bitişik birim', () => {
    expect(p('200gr beyaz peynir')).toMatchObject({ amount: '200', unit: 'gr', name: 'beyaz peynir' });
    expect(p('1kg un')).toMatchObject({ amount: '1', unit: 'kg', name: 'un' });
  });

  it('kısaltmalar ve aksansız yazım', () => {
    expect(p('2 yk zeytinyağı')).toMatchObject({ amount: '2', unit: 'yemek kaşığı', name: 'zeytinyağı' });
    expect(p('1 tk pul biber')).toMatchObject({ amount: '1', unit: 'tatlı kaşığı', name: 'pul biber' });
    expect(p('1 su bardagi pirinc')).toMatchObject({ amount: '1', unit: 'su bardağı', name: 'pirinc' });
    expect(p('2 YEMEK KAŞIĞI UN')).toMatchObject({ amount: '2', unit: 'yemek kaşığı', name: 'UN' });
    expect(p('3 tane yumurta')).toMatchObject({ amount: '3', unit: 'adet', name: 'yumurta' });
    expect(p('250 g tereyağı')).toMatchObject({ amount: '250', unit: 'gr', name: 'tereyağı' });
    expect(p('1 bardak su')).toMatchObject({ amount: '1', unit: 'su bardağı', name: 'su' });
  });

  it('miktarsız', () => {
    expect(p('tuz')).toMatchObject({ amount: null, unit: null, name: 'tuz' });
    expect(p('  Karabiber  ')).toMatchObject({ amount: null, unit: null, name: 'Karabiber' });
    expect(p('kırmızı mercimek')).toMatchObject({ amount: null, unit: null, name: 'kırmızı mercimek' });
  });

  it('birimsiz miktar', () => {
    expect(p('3 yumurta')).toMatchObject({ amount: '3', unit: null, name: 'yumurta' });
    expect(p('2 domates')).toMatchObject({ amount: '2', unit: null, name: 'domates' });
  });

  it('birim gibi başlayan malzeme adları bozulmaz', () => {
    // "ad" adet kısaltması ama miktar yokken kullanılmaz
    expect(p('gül suyu')).toMatchObject({ amount: null, unit: null, name: 'gül suyu' });
    expect(p('lor peyniri')).toMatchObject({ amount: null, unit: null, name: 'lor peyniri' });
    // "Dilim" tek başına yazıldıysa ad olarak kalır
    expect(p('demet')).toMatchObject({ amount: null, unit: null, name: 'demet' });
  });

  it('bilinmeyen malzeme yine de ad olarak döner', () => {
    expect(p('2 adet ejder meyvesi')).toMatchObject({ amount: '2', unit: 'adet', name: 'ejder meyvesi' });
  });

  it('notlar ve isteğe bağlı', () => {
    expect(p('2 adet domates, rendelenmiş')).toMatchObject({ amount: '2', name: 'domates', note: 'rendelenmiş', optional: false });
    expect(p('1 demet maydanoz (isteğe bağlı)')).toMatchObject({ name: 'maydanoz', optional: true, note: null });
    expect(p('1 adet soğan (küçük boy)')).toMatchObject({ name: 'soğan', note: 'küçük boy' });
    expect(p('pul biber, isteğe bağlı')).toMatchObject({ name: 'pul biber', optional: true });
    expect(p('kimyon isteğe bağlı')).toMatchObject({ name: 'kimyon', optional: true });
    expect(p('fesleğen (varsa)')).toMatchObject({ name: 'fesleğen', optional: true });
  });

  it('liste işaretleri temizlenir', () => {
    expect(p('- 2 su bardağı un')).toMatchObject({ amount: '2', unit: 'su bardağı', name: 'un' });
    expect(p('• tuz')).toMatchObject({ name: 'tuz' });
  });

  it('sadece miktar + birim', () => {
    expect(p('2 su bardağı')).toMatchObject({ amount: '2', unit: 'su bardağı', name: '' });
  });

  it('boş satır', () => {
    expect(p('')).toMatchObject({ amount: null, unit: null, name: '' });
  });
});

describe('parseIngredientLines', () => {
  it('boş satırları atlar', () => {
    const r = parseIngredientLines('2 su bardağı un\n\n  \n3 adet yumurta\r\ntuz');
    expect(r.map((x) => x.name)).toEqual(['un', 'yumurta', 'tuz']);
  });
});

describe('formatAmount', () => {
  it('birleştirir', () => {
    expect(formatAmount('2', 'su bardağı')).toBe('2 su bardağı');
    expect(formatAmount(null, 'tutam')).toBe('tutam');
    expect(formatAmount('', null)).toBe('');
  });
});

describe('parseIngredientLine (Almanca)', () => {
  it.each([
    ['200 g Mehl', '200', 'gr', 'Mehl'],
    ['2 EL Olivenöl', '2', 'yemek kaşığı', 'Olivenöl'],
    ['1 TL Salz', '1', 'çay kaşığı', 'Salz'],
    ['3 Stück Eier', '3', 'adet', 'Eier'],
    ['1 Bund Petersilie', '1', 'demet', 'Petersilie'],
    ['2 Zehen Knoblauch', '2', 'diş', 'Knoblauch'],
    ['1 Prise Zucker', '1', 'tutam', 'Zucker'],
    ['1 Dose Tomaten', '1', 'kutu', 'Tomaten'],
    ['2 Tassen Reis', '2', 'su bardağı', 'Reis'],
    ['500 ml Milch', '500', 'ml', 'Milch'],
  ])('"%s"', (line, amount, unit, name) => {
    expect(p(line)).toMatchObject({ amount, unit, name });
  });

  it('Almanca sayı kelimeleri ve "optional"', () => {
    expect(p('halbe Zitrone')).toMatchObject({ amount: '1/2', name: 'Zitrone' });
    expect(p('Petersilie (optional)')).toMatchObject({ name: 'Petersilie', optional: true });
    expect(p('Chili, nach belieben')).toMatchObject({ name: 'Chili', optional: true });
  });
});
