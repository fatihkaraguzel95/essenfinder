import { normalize } from './turkishText';

/** Uygulamada kullanılan standart birimler (gösterim adıyla). */
export const UNITS = [
  'adet',
  'su bardağı',
  'çay bardağı',
  'yemek kaşığı',
  'tatlı kaşığı',
  'çay kaşığı',
  'gr',
  'kg',
  'ml',
  'lt',
  'demet',
  'diş',
  'tutam',
  'paket',
  'kutu',
  'dilim',
] as const;

export type Unit = (typeof UNITS)[number];

/** Birim eş anlamlıları / kısaltmaları, Almanca karşılıklarıyla (normalize edilmiş halde eşleşir). */
const UNIT_ALIASES: Record<Unit, string[]> = {
  adet: ['adet', 'tane', 'ad', 'stück', 'stk'],
  'su bardağı': ['su bardağı', 'su bardak', 'bardak', 'sb', 's.b.', 'su b.', 'tasse', 'tassen'],
  'çay bardağı': ['çay bardağı', 'çay bardak', 'çb', 'ç.b.', 'teeglas', 'teegläser'],
  'yemek kaşığı': ['yemek kaşığı', 'yemek kaşık', 'yk', 'y.k.', 'yemek k.', 'el', 'esslöffel', 'eßlöffel'],
  'tatlı kaşığı': ['tatlı kaşığı', 'tatlı kaşık', 'tk', 't.k.', 'dessertlöffel'],
  'çay kaşığı': ['çay kaşığı', 'çay kaşık', 'çk', 'ç.k.', 'tl', 'teelöffel'],
  gr: ['gr', 'g', 'gram', 'gr.', 'gramm'],
  kg: ['kg', 'kilo', 'kilogram', 'kg.'],
  ml: ['ml', 'mililitre', 'ml.'],
  lt: ['lt', 'l', 'litre', 'lt.', 'liter'],
  demet: ['demet', 'bund'],
  diş: ['diş', 'zehe', 'zehen'],
  tutam: ['tutam', 'prise', 'prisen'],
  paket: ['paket', 'pk', 'packung', 'päckchen', 'pck'],
  kutu: ['kutu', 'dose', 'dosen'],
  dilim: ['dilim', 'scheibe', 'scheiben'],
};

/** Normalize edilmiş takma ad → birim, uzun olanlar önce. */
const UNIT_LOOKUP: { alias: string[]; unit: Unit }[] = Object.entries(UNIT_ALIASES)
  .flatMap(([unit, aliases]) =>
    aliases.map((a) => ({ alias: normalize(a).split(' ').filter(Boolean), unit: unit as Unit })),
  )
  .sort((a, b) => b.alias.length - a.alias.length || b.alias.join(' ').length - a.alias.join(' ').length);

/** Metin olarak yazılan miktarlar. */
const WORD_AMOUNTS: Record<string, string> = {
  yarim: '1/2',
  ceyrek: '1/4',
  bir: '1',
  iki: '2',
  uc: '3',
  dort: '4',
  bes: '5',
  alti: '6',
  yedi: '7',
  sekiz: '8',
  dokuz: '9',
  on: '10',
  // Almanca
  halb: '1/2',
  halbe: '1/2',
  ein: '1',
  eine: '1',
  einen: '1',
  zwei: '2',
  drei: '3',
  vier: '4',
  funf: '5',
};

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
};

export interface ParsedIngredientLine {
  raw: string;
  /** "2", "1/2", "1,5", "2-3", "1 1/2" ya da null */
  amount: string | null;
  unit: Unit | null;
  /** Malzeme adı kısmı (kullanıcının yazdığı şekilde, kırpılmış) */
  name: string;
  note: string | null;
  optional: boolean;
}

const NUMBER_RE = /^(\d+(?:[.,]\d+)?(?:\/\d+)?)(?:\s*-\s*(\d+(?:[.,]\d+)?))?/;

/**
 * Tek satırlık malzeme girdisini ayrıştırır.
 *   "2 su bardağı un"            → { amount: "2", unit: "su bardağı", name: "un" }
 *   "yarım çay kaşığı tuz"       → { amount: "1/2", unit: "çay kaşığı", name: "tuz" }
 *   "1,5 kg kıyma"               → { amount: "1,5", unit: "kg", name: "kıyma" }
 *   "200gr beyaz peynir"         → { amount: "200", unit: "gr", name: "beyaz peynir" }
 *   "3 yumurta"                  → { amount: "3", unit: null, name: "yumurta" }
 *   "tuz"                        → { amount: null, unit: null, name: "tuz" }
 *   "2 domates, rendelenmiş"     → note: "rendelenmiş"
 *   "maydanoz (isteğe bağlı)"    → optional: true
 */
export function parseIngredientLine(input: string): ParsedIngredientLine {
  const raw = input;
  let text = input.trim();

  // Liste işaretlerini temizle: "- ", "• ", "* ", "– "
  text = text.replace(/^[-•*–—·▪]+\s*/, '');

  // Unicode kesirleri: "½" → "1/2", "1½" → "1 1/2"
  text = text.replace(/(\d)?([½¼¾⅓⅔])/g, (_m, d: string | undefined, f: string) =>
    d ? `${d} ${UNICODE_FRACTIONS[f]} ` : `${UNICODE_FRACTIONS[f]} `,
  );
  text = text.replace(/\s+/g, ' ').trim();

  let optional = false;
  const notes: string[] = [];

  // Parantez içi: not ya da "isteğe bağlı"
  text = text
    .replace(/\(([^)]*)\)/g, (_m, inner: string) => {
      const t = inner.trim();
      if (isOptionalMarker(t)) optional = true;
      else if (t) notes.push(t);
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();

  // Virgülden sonrası not ("1,5" gibi ondalıklar korunur)
  const sepIdx = findNoteSeparator(text);
  if (sepIdx >= 0) {
    const tail = text.slice(sepIdx + 1).trim();
    text = text.slice(0, sepIdx).trim();
    if (tail) {
      if (isOptionalMarker(tail)) optional = true;
      else notes.push(tail);
    }
  }

  // Sonda "isteğe bağlı" / "opsiyonel"
  const optTail = /\s*(?:-\s*)?(isteğe bağlı|istege bagli|opsiyonel|isteğe göre|istege gore|optional|nach belieben)\s*$/iu;
  if (optTail.test(text)) {
    optional = true;
    text = text.replace(optTail, '').trim();
  }

  // Miktar
  let amount: string | null = null;
  let rest = text;

  const numMatch = NUMBER_RE.exec(rest);
  if (numMatch) {
    const first = numMatch[1] ?? '';
    const rangeEnd = numMatch[2];
    amount = rangeEnd ? `${first}-${rangeEnd}` : first;
    rest = rest.slice(numMatch[0].length);
    // Karışık kesir: "1 1/2"
    const mixed = /^\s+(\d+\/\d+)(?=\s|$)/.exec(rest);
    if (mixed && !first.includes('/') && !rangeEnd) {
      amount = `${first} ${mixed[1]}`;
      rest = rest.slice(mixed[0].length);
    }
    // "1 buçuk"
    const bucuk = /^\s+(buçuk|bucuk)(?=\s|$)/iu.exec(rest);
    if (bucuk && /^\d+$/.test(first) && !rangeEnd) {
      amount = `${first},5`;
      rest = rest.slice(bucuk[0].length);
    }
    rest = rest.trimStart();
  } else {
    const firstWord = rest.split(' ')[0] ?? '';
    const nw = normalize(firstWord);
    const wordAmount = WORD_AMOUNTS[nw];
    // "bir" gibi kelimeler yalnızca arkasından başka kelime geliyorsa miktar sayılır
    if (wordAmount && rest.includes(' ')) {
      amount = wordAmount;
      rest = rest.slice(firstWord.length).trimStart();
      const bucuk = /^(buçuk|bucuk)(?=\s|$)/iu.exec(rest);
      if (bucuk && /^\d+$/.test(wordAmount)) {
        amount = `${wordAmount},5`;
        rest = rest.slice(bucuk[0].length).trimStart();
      }
    }
  }

  // Birim
  let unit: Unit | null = null;
  const words = rest.split(' ').filter(Boolean);
  const normWords = words.map((w) => normalize(w));
  for (const { alias, unit: u } of UNIT_LOOKUP) {
    if (alias.length === 0 || alias.length > normWords.length) continue;
    // Kısa tek harfli birimler (g, l) yalnızca miktardan sonra kabul edilir
    if (!amount && alias.join(' ').length <= 2 && !['ml', 'lt', 'kg', 'gr'].includes(alias.join(' '))) {
      continue;
    }
    let ok = true;
    for (let i = 0; i < alias.length; i++) {
      if (normWords[i] !== alias[i]) {
        ok = false;
        break;
      }
    }
    // Birimden sonra en az bir kelime kalmalı ya da miktar olmalı
    if (ok && (words.length > alias.length || amount)) {
      unit = u;
      words.splice(0, alias.length);
      break;
    }
  }

  const name = words.join(' ').trim();

  return {
    raw,
    amount,
    unit,
    name,
    note: notes.length ? notes.join(', ') : null,
    optional,
  };
}

function isOptionalMarker(text: string): boolean {
  const n = normalize(text);
  return ['istege bagli', 'opsiyonel', 'istege gore', 'varsa', 'arzuya gore', 'optional', 'nach belieben', 'nach geschmack'].includes(n);
}

/** Not ayıracı olan virgülün indeksini bulur ("1,5" ondalığını atlar). */
function findNoteSeparator(text: string): number {
  for (let i = 0; i < text.length; i++) {
    if (text[i] !== ',') continue;
    const prev = text[i - 1] ?? '';
    const next = text[i + 1] ?? '';
    if (/\d/.test(prev) && /\d/.test(next)) continue;
    return i;
  }
  return -1;
}

/** Çok satırlı metni ayrıştırır, boş satırları atlar. */
export function parseIngredientLines(text: string): ParsedIngredientLine[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map(parseIngredientLine);
}

/** Miktar + birimi gösterim için birleştirir. */
export function formatAmount(amount: string | null | undefined, unit: string | null | undefined): string {
  return [amount?.trim(), unit?.trim()].filter(Boolean).join(' ');
}
