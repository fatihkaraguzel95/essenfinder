import { ChefHat, Hammer, type LucideIcon } from 'lucide-react';
import type { MessageKey } from '../i18n';

/** Uygulama seçme ekranında gösterilen uygulamalar. Yeni uygulama buraya eklenir. */
export interface AppEntry {
  id: string;
  path: string;
  icon: LucideIcon;
  name: string;
  descKey: MessageKey;
  /** Kart simgesinin arka planı (Tailwind sınıfları). */
  tone: string;
  /** Supabase'deki tablo öneki (aynı proje, ayrı tablolar). */
  tablePrefix: string;
}

export const APPS: AppEntry[] = [
  {
    id: 'essenfinder',
    path: '/',
    icon: ChefHat,
    name: 'EssenFinder',
    descKey: 'apps.essenfinder.desc',
    tone: 'bg-brand-700 text-white',
    tablePrefix: '—',
  },
  {
    id: 'handwerker',
    path: '/handwerker',
    icon: Hammer,
    name: 'Handwerker Wolfsburg',
    descKey: 'apps.handwerker.desc',
    tone: 'bg-cobalt-700 text-white',
    tablePrefix: 'hw_',
  },
];

const LAST_APP_KEY = 'apps:last';

export function rememberApp(id: string): void {
  try {
    window.localStorage.setItem(LAST_APP_KEY, id);
  } catch {
    // depolama kapalı: yoksay
  }
}

export function lastApp(): string | null {
  try {
    return window.localStorage.getItem(LAST_APP_KEY);
  } catch {
    return null;
  }
}
