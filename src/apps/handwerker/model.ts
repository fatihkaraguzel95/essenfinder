import { FIRMS_RAW, type FirmRaw } from './firms';

/** Wolfsburg şehir merkezi (mesafeler kuş uçuşu buraya göre). */
const CENTER: [number, number] = [52.4227, 10.7865];
const MAPS_CID = 'https://maps.google.com/maps?cid=';

export const JOB_CODES = ['f', 't', 'b', 'z', 'm', 'a', 'k'] as const;
export type JobCode = (typeof JOB_CODES)[number];

export const STATUSES = ['open', 'to_call', 'called', 'offer', 'rejected'] as const;
export type FirmStatus = (typeof STATUSES)[number];

export const NOTE_KINDS = ['note', 'call', 'offer', 'appointment', 'impression'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

/** Genel notlar için firma anahtarı yerine null kullanılır. */
export type FirmKey = string;

export interface Firm extends FirmRaw {
  key: FirmKey;
  km: number;
  mapUrl: string;
  routeUrl: string;
  /** Arama için küçük harfli, aksansız metin. */
  haystack: string;
}

export interface HwNote {
  id: string;
  firm_key: FirmKey | null;
  kind: NoteKind;
  body: string;
  amount: number | null;
  due_at: string | null;
  rating: number | null;
  pinned: boolean;
  done: boolean;
  created_at: string;
  updated_at: string;
}

export interface HwFirmState {
  firm_key: FirmKey;
  status: FirmStatus;
  favorite: boolean;
  updated_at: string;
}

export type NoteDraft = Pick<HwNote, 'kind' | 'body' | 'amount' | 'due_at' | 'rating'>;

export const firmKey = (name: string): FirmKey => name.replace(/[^A-Za-z0-9]+/g, '-');

/** Aramada aksan ve Türkçe ı farkını yok sayar. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i');
}

function toFirm(d: FirmRaw): Firm {
  const y = (d.l[0] - CENTER[0]) * 111.2;
  const x = (d.l[1] - CENTER[1]) * 67.8;
  const q = encodeURIComponent(`${d.n}, ${d.a}`);
  return {
    ...d,
    key: firmKey(d.n),
    km: Math.max(1, Math.round(Math.hypot(x, y))),
    mapUrl: d.g ? MAPS_CID + d.g : `https://www.google.com/maps/search/?api=1&query=${q}`,
    routeUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.a)}`,
    haystack: fold([d.n, d.o ?? '', d.a, d.d].join(' ')),
  };
}

export const FIRMS: Firm[] = FIRMS_RAW.map(toFirm);
export const FIRM_BY_KEY = new Map(FIRMS.map((f) => [f.key, f]));

/** Alman sabit hat / cep numarasını tel: bağlantısına çevirir. */
export const telHref = (phone: string) => `tel:+49${phone.replace(/\D/g, '').slice(1)}`;

/** Notları sıralar: sabitlenenler önce, sonra en yeni. */
export function sortNotes(notes: HwNote[]): HwNote[] {
  return [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.created_at.localeCompare(a.created_at),
  );
}
