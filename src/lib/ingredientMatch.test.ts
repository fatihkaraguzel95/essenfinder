import { describe, expect, it } from 'vitest';
import { matchIngredient, suggestIngredients } from './ingredientMatch';
import type { Ingredient } from './types';

const catalog: Ingredient[] = [
  ['Domates', 'Tomate'],
  ['Soğan', 'Zwiebel'],
  ['Kırmızı soğan', 'Rote Zwiebel'],
  ['Yumurta', 'Eier'],
  ['Un', 'Mehl'],
  ['Tam buğday unu', 'Weizenvollkornmehl'],
].map(([name, de], i) => ({ id: i + 1, name: name!, name_de: de!, category_id: 1, is_staple: false }));

describe('matchIngredient (iki dilli)', () => {
  it('Almanca tam ad', () => {
    expect(matchIngredient('Eier', catalog)?.ingredient.name).toBe('Yumurta');
    expect(matchIngredient('zwiebel', catalog)?.ingredient.name).toBe('Soğan');
  });

  it('Almanca çok kelimeli ad, artan kelime not olur', () => {
    const m = matchIngredient('große rote Zwiebel', catalog);
    expect(m?.ingredient.name).toBe('Kırmızı soğan');
    expect(m?.extra).toBe('große');
  });

  it('Türkçe ad hâlâ çalışır', () => {
    expect(matchIngredient('domates', catalog)?.ingredient.name).toBe('Domates');
  });
});

describe('suggestIngredients (iki dilli)', () => {
  it('Almanca ön ek', () => {
    // "Mehl" baştan eşleşir; "Weizenvollkornmehl" yalnızca içinde geçtiği için sonra gelir
    expect(suggestIngredients('meh', catalog).map((i) => i.name)).toEqual(['Un', 'Tam buğday unu']);
    expect(suggestIngredients('tom', catalog).map((i) => i.name)).toEqual(['Domates']);
  });
});
