import { CalendarRange, ChefHat, GraduationCap, Hammer, ShoppingCart, type LucideIcon } from 'lucide-react';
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
  /** public/ altındaki bağımsız sayfa: React Router dışında tam sayfa açılır. */
  external?: boolean;
}

export const APPS: AppEntry[] = [
  {
    id: 'essenfinder',
    path: '/tarifler',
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
  {
    id: 'timeline',
    path: '/zeitplan',
    icon: CalendarRange,
    name: 'Zeitplan',
    descKey: 'apps.timeline.desc',
    tone: 'bg-blue-600 text-white',
    tablePrefix: 'tl_',
  },
  {
    // github.com/fatihkaraguzel95/cartapp uygulamasından taşındı (Next.js -> React Router)
    id: 'cart',
    path: '/einkauf',
    icon: ShoppingCart,
    name: 'Einkaufsliste',
    descKey: 'apps.cart.desc',
    tone: 'bg-slate-900 text-white',
    tablePrefix: 'cart_',
  },
  {
    // Ayrı depodan olduğu gibi alındı: github.com/fatihkaraguzel95/lebensindeutschland (public/lid)
    id: 'lebensindeutschland',
    path: '/lid/index.html',
    icon: GraduationCap,
    name: 'Leben in Deutschland',
    descKey: 'apps.lid.desc',
    tone: 'bg-herb-700 text-white',
    tablePrefix: '—',
    external: true,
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
