/**
 * Türkçe metin yardımcıları: büyük/küçük harf ve aksan duyarsız arama.
 */

const DIACRITIC_MAP: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
  â: 'a',
  î: 'i',
  û: 'u',
};

/** Türkçe kurallarıyla küçük harfe çevirir (I → ı, İ → i). */
export function trLower(text: string): string {
  return text.toLocaleLowerCase('tr-TR');
}

/** Türkçe kurallarıyla büyük harfe çevirir (i → İ, ı → I). */
export function trUpper(text: string): string {
  return text.toLocaleUpperCase('tr-TR');
}

/** İlk harfi büyük yapar: "domates" → "Domates", "ispanak" → "İspanak". */
export function trCapitalize(text: string): string {
  const t = text.trim();
  if (!t) return t;
  const first = t.charAt(0);
  return trUpper(first) + t.slice(1);
}

/**
 * Arama için normalleştirir: Türkçe küçük harf, aksanları kaldır,
 * noktalama → boşluk, fazla boşlukları sil.
 * "Şeker" → "seker", "IŞIK" → "isik", "Kırmızı  Biber" → "kirmizi biber"
 */
export function normalize(text: string): string {
  const lower = trLower(text);
  let out = '';
  for (const ch of lower) {
    out += DIACRITIC_MAP[ch] ?? ch;
  }
  return out
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** haystack içinde needle var mı (Türkçe/aksan duyarsız)? */
export function includesTr(haystack: string, needle: string): boolean {
  const n = normalize(needle);
  if (!n) return true;
  return normalize(haystack).includes(n);
}

/** İki metin Türkçe/aksan duyarsız olarak eşit mi? */
export function equalsTr(a: string, b: string): boolean {
  return normalize(a) === normalize(b);
}

/**
 * Eşleşme puanı (küçük = daha iyi). Eşleşme yoksa null.
 * 0: tam eşleşme
 * 1: baştan eşleşme ("dom" → "Domates")
 * 2: kelime başı eşleşme ("biber" → "Sivri biber")
 * 3: içinde geçiyor ("mat" → "Domates")
 */
export function matchScore(query: string, candidate: string): number | null {
  const q = normalize(query);
  if (!q) return null;
  const c = normalize(candidate);
  if (c === q) return 0;
  if (c.startsWith(q)) return 1;
  if (c.split(' ').some((word, i) => i > 0 && word.startsWith(q))) return 2;
  if (c.includes(q)) return 3;
  // Çok kelimeli sorgu: tüm kelimeler bir kelimenin başında geçiyorsa ("kır mer" → "Kırmızı mercimek")
  const qWords = q.split(' ');
  if (qWords.length > 1) {
    const cWords = c.split(' ');
    const allMatch = qWords.every((qw) => cWords.some((cw) => cw.startsWith(qw)));
    if (allMatch) return 4;
  }
  return null;
}

export interface RankOptions {
  limit?: number;
}

/**
 * Listeyi sorguya göre sıralar: önce puan, sonra kısa isim, sonra alfabetik (tr).
 * getName birden fazla ad dönebilir (ör. Türkçe + Almanca); en iyi eşleşen ad sayılır.
 */
export function rankByQuery<T>(
  items: readonly T[],
  query: string,
  getName: (item: T) => string | readonly string[],
  options: RankOptions = {},
): T[] {
  const { limit } = options;
  const scored: { item: T; score: number; name: string }[] = [];
  for (const item of items) {
    const names = getName(item);
    let best: { score: number; name: string } | null = null;
    for (const name of typeof names === 'string' ? [names] : names) {
      const score = matchScore(query, name);
      if (score !== null && (!best || score < best.score || (score === best.score && name.length < best.name.length))) {
        best = { score, name };
      }
    }
    if (best) scored.push({ item, ...best });
  }
  scored.sort(
    (a, b) =>
      a.score - b.score ||
      a.name.length - b.name.length ||
      a.name.localeCompare(b.name, 'tr-TR'),
  );
  const result = scored.map((s) => s.item);
  return limit !== undefined ? result.slice(0, limit) : result;
}

/** Türkçe alfabetik karşılaştırma. */
export function compareTr(a: string, b: string): number {
  return a.localeCompare(b, 'tr-TR');
}
