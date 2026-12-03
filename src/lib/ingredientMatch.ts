import type { Ingredient } from './types';
import { normalize, rankByQuery } from './turkishText';

export interface IngredientMatch {
  ingredient: Ingredient;
  /** Kesin eşleşme mi (adın tamamı aynı)? */
  exact: boolean;
  /** Eşleşmeden artan kelimeler (ör. "büyük soğan" → "büyük"), not olarak kullanılabilir */
  extra: string | null;
}

/** Malzemenin aranabilir tüm adları (Türkçe + varsa Almanca). */
export function ingredientNames(ing: Pick<Ingredient, 'name' | 'name_de'>): string[] {
  return ing.name_de ? [ing.name, ing.name_de] : [ing.name];
}

/**
 * Serbest yazılmış malzeme adını katalogla eşleştirir (Türkçe ve Almanca adlar).
 * 1) Tam eşleşme (Türkçe/aksan duyarsız)
 * 2) Katalogdaki bir ad, yazılan metnin içinde bütün kelimeler olarak geçiyorsa (en uzun kazanır)
 *    "büyük boy soğan" → "Soğan" (extra: "büyük boy")
 * 3) Tek aday kalan baştan eşleşme ("doma" → "Domates")
 */
export function matchIngredient(name: string, catalog: readonly Ingredient[]): IngredientMatch | null {
  const q = normalize(name);
  if (!q) return null;

  for (const ing of catalog) {
    if (ingredientNames(ing).some((n) => normalize(n) === q)) return { ingredient: ing, exact: true, extra: null };
  }

  const qWords = q.split(' ');
  let best: { ing: Ingredient; len: number; start: number; words: number } | null = null;
  for (const ing of catalog) {
    for (const ingName of ingredientNames(ing)) {
      const nWords = normalize(ingName).split(' ');
      if (nWords.length > qWords.length) continue;
      for (let start = 0; start + nWords.length <= qWords.length; start++) {
        let ok = true;
        for (let k = 0; k < nWords.length; k++) {
          if (qWords[start + k] !== nWords[k]) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const len = nWords.join(' ').length;
          if (!best || len > best.len) best = { ing, len, start, words: nWords.length };
          break;
        }
      }
    }
  }
  if (best) {
    const originalWords = name.trim().split(/\s+/);
    const leftover =
      originalWords.length === qWords.length
        ? [...originalWords.slice(0, best.start), ...originalWords.slice(best.start + best.words)].join(' ')
        : '';
    return { ingredient: best.ing, exact: false, extra: leftover || null };
  }

  const prefixHits = rankByQuery(catalog, name, ingredientNames).filter((i) =>
    ingredientNames(i).some((n) => normalize(n).startsWith(q)),
  );
  if (prefixHits.length === 1 && prefixHits[0]) {
    return { ingredient: prefixHits[0], exact: false, extra: null };
  }
  return null;
}

/** Otomatik tamamlama önerileri. */
export function suggestIngredients(
  query: string,
  catalog: readonly Ingredient[],
  limit = 8,
): Ingredient[] {
  return rankByQuery(catalog, query, ingredientNames, { limit });
}
