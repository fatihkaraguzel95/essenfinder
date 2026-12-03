import { describe, expect, it } from 'vitest';
import { compareTr, equalsTr, includesTr, matchScore, normalize, rankByQuery, trCapitalize, trLower } from './turkishText';
import { matchIngredient, suggestIngredients } from './ingredientMatch';
import type { Ingredient } from './types';

describe('normalize', () => {
  it('Türkçe küçük harf ve aksan', () => {
    expect(trLower('IŞIK')).toBe('ışık');
    expect(trLower('İSTANBUL')).toBe('istanbul');
    expect(normalize('IŞIK')).toBe('isik');
    expect(normalize('İstiridye Mantarı')).toBe('istiridye mantari');
    expect(normalize('Şeker')).toBe('seker');
    expect(normalize('ÇÖĞÜŞ')).toBe('cogus');
    expect(normalize('  Kırmızı   biber ')).toBe('kirmizi biber');
    expect(normalize('Kâse')).toBe('kase');
    expect(normalize('Et & Tavuk')).toBe('et tavuk');
  });

  it('trCapitalize', () => {
    expect(trCapitalize('ispanak')).toBe('İspanak');
    expect(trCapitalize('ıhlamur')).toBe('Ihlamur');
    expect(trCapitalize('  domates ')).toBe('Domates');
  });

  it('includesTr / equalsTr', () => {
    expect(includesTr('Mercimek Çorbası', 'corba')).toBe(true);
    expect(includesTr('Mercimek Çorbası', 'ÇORBA')).toBe(true);
    expect(includesTr('Menemen', 'çorba')).toBe(false);
    expect(includesTr('Herhangi', '')).toBe(true);
    expect(equalsTr('SÜT', 'sut')).toBe(true);
  });

  it('compareTr Türkçe alfabe sırası', () => {
    const list = ['Üzüm', 'Çilek', 'Ceviz', 'Şeftali', 'Soğan', 'Ispanak', 'İncir'].sort(compareTr);
    expect(list).toEqual(['Ceviz', 'Çilek', 'Ispanak', 'İncir', 'Soğan', 'Şeftali', 'Üzüm']);
  });
});

describe('matchScore', () => {
  it('puanlar', () => {
    expect(matchScore('domates', 'Domates')).toBe(0);
    expect(matchScore('dom', 'Domates')).toBe(1);
    expect(matchScore('biber', 'Sivri biber')).toBe(2);
    expect(matchScore('mat', 'Domates')).toBe(3);
    expect(matchScore('kir mer', 'Kırmızı mercimek')).toBe(4);
    expect(matchScore('xyz', 'Domates')).toBeNull();
    expect(matchScore('', 'Domates')).toBeNull();
  });
});

const catalog: Ingredient[] = [
  'Domates',
  'Cherry domates',
  'Domates salçası',
  'Soğan',
  'Kırmızı soğan',
  'Taze soğan',
  'Sivri biber',
  'Pul biber',
  'Biber salçası',
  'Un',
  'Tam buğday unu',
  'Mısır unu',
  'Yumurta',
  'Şeker',
  'Süt',
  'Sucuk',
  'Kırmızı mercimek',
  'Yeşil mercimek',
  'Ispanak',
  'İncir',
].map((name, i) => ({ id: i + 1, name, name_de: null, category_id: 1, is_staple: false }));

const names = (list: Ingredient[]) => list.map((i) => i.name);

describe('rankByQuery / suggestIngredients', () => {
  it('tam eşleşme önce, sonra baştan eşleşme, sonra kelime başı', () => {
    expect(names(suggestIngredients('domates', catalog))).toEqual(['Domates', 'Domates salçası', 'Cherry domates']);
    expect(names(suggestIngredients('dom', catalog))[0]).toBe('Domates');
  });

  it('aksansız arama', () => {
    expect(names(suggestIngredients('sogan', catalog))).toEqual(['Soğan', 'Taze soğan', 'Kırmızı soğan']);
    expect(names(suggestIngredients('seker', catalog))).toEqual(['Şeker']);
    expect(names(suggestIngredients('sut', catalog))).toEqual(['Süt']);
    expect(names(suggestIngredients('incir', catalog))).toEqual(['İncir']);
    expect(names(suggestIngredients('ıspanak', catalog))).toEqual(['Ispanak']);
  });

  it('içinde geçen', () => {
    expect(names(suggestIngredients('salça', catalog))).toEqual(['Biber salçası', 'Domates salçası']);
  });

  it('limit', () => {
    expect(suggestIngredients('a', catalog, 3)).toHaveLength(3);
  });

  it('kısa sorguda baştan eşleşen kısa ad önce', () => {
    expect(names(rankByQuery(catalog, 'un', (i) => i.name)).slice(0, 3)).toEqual(['Un', 'Mısır unu', 'Tam buğday unu']);
  });

  it('çok kelimeli kısmi sorgu', () => {
    expect(names(suggestIngredients('kır mer', catalog))).toEqual(['Kırmızı mercimek']);
  });
});

describe('matchIngredient', () => {
  it('tam eşleşme', () => {
    expect(matchIngredient('un', catalog)).toMatchObject({ ingredient: { name: 'Un' }, exact: true });
    expect(matchIngredient('YUMURTA', catalog)).toMatchObject({ ingredient: { name: 'Yumurta' }, exact: true });
    expect(matchIngredient('sogan', catalog)).toMatchObject({ ingredient: { name: 'Soğan' }, exact: true });
  });

  it('fazladan kelimeler not olur', () => {
    expect(matchIngredient('büyük boy soğan', catalog)).toMatchObject({
      ingredient: { name: 'Soğan' },
      exact: false,
      extra: 'büyük boy',
    });
    expect(matchIngredient('kırmızı soğan', catalog)).toMatchObject({ ingredient: { name: 'Kırmızı soğan' }, exact: true });
    expect(matchIngredient('olgun domates', catalog)).toMatchObject({ ingredient: { name: 'Domates' }, extra: 'olgun' });
  });

  it('tek aday baştan eşleşme', () => {
    expect(matchIngredient('yumur', catalog)).toMatchObject({ ingredient: { name: 'Yumurta' } });
  });

  it('bilinmeyen malzeme', () => {
    expect(matchIngredient('ejder meyvesi', catalog)).toBeNull();
    expect(matchIngredient('', catalog)).toBeNull();
    // Belirsiz baştan eşleşme ("do" → çok aday) null döner
    expect(matchIngredient('do', catalog)).toBeNull();
  });
});

describe('rankByQuery (çok adlı)', () => {
  it('Almanca adla da bulur', () => {
    const items = [
      { name: 'Domates', de: 'Tomate' },
      { name: 'Soğan', de: 'Zwiebel' },
    ];
    expect(rankByQuery(items, 'zwie', (i) => [i.name, i.de]).map((i) => i.name)).toEqual(['Soğan']);
    expect(rankByQuery(items, 'dom', (i) => [i.name, i.de]).map((i) => i.name)).toEqual(['Domates']);
  });
});
