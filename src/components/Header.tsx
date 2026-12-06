import { BookOpen, ChefHat, LayoutGrid, LogIn, LogOut, Plus, Settings, ShoppingBasket, type LucideIcon } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n, type Lang } from '../i18n';

const desktopLink = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-[15px] font-semibold transition duration-200 ${
    isActive ? 'bg-brand-100 text-brand-800' : 'text-stone-700 hover:bg-muted hover:text-stone-900'
  }`;

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  const options: { value: Lang; label: string; title: string }[] = [
    { value: 'de', label: 'DE', title: 'Deutsch' },
    { value: 'tr', label: 'TR', title: 'Türkçe' },
  ];
  return (
    <div role="group" aria-label={t('lang.label')} className="inline-flex rounded-xl bg-muted p-1 ring-1 ring-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          lang={o.value}
          title={o.title}
          aria-pressed={lang === o.value}
          onClick={() => setLang(o.value)}
          className={`min-h-9 min-w-10 cursor-pointer rounded-lg px-2.5 text-sm font-bold transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
            lang === o.value ? 'bg-white text-brand-800 shadow-sm' : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Header() {
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link to="/tarifler" className="flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-700 text-white shadow-sm">
            <ChefHat className="h-5 w-5" aria-hidden />
          </span>
          <span className="font-display text-xl font-bold text-stone-900">EssenFinder</span>
        </Link>

        <nav aria-label={t('nav.main')} className="ml-4 hidden items-center gap-1 sm:flex">
          <NavLink to="/tarifler" end className={desktopLink}>
            <BookOpen className="h-4 w-4" aria-hidden />
            {t('nav.recipes')}
          </NavLink>
          <NavLink to="/elimdekiler" className={desktopLink}>
            <ShoppingBasket className="h-4 w-4" aria-hidden />
            {t('nav.pantry')}
          </NavLink>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user && (
            <Link to="/tarif-ekle" className="btn-primary hidden sm:inline-flex">
              <Plus className="h-4 w-4" aria-hidden />
              {t('nav.add')}
            </Link>
          )}
          <Link to="/" className="btn-icon hidden sm:inline-flex" title={t('nav.tools')} aria-label={t('nav.tools')}>
            <LayoutGrid className="h-5 w-5" aria-hidden />
          </Link>
          <LanguageSwitch />
          <NavLink
            to="/ayarlar"
            className={({ isActive }) => `btn-icon hidden sm:inline-flex ${isActive ? 'bg-brand-100 text-brand-800' : ''}`}
            title={t('nav.settings')}
            aria-label={t('nav.settings')}
          >
            <Settings className="h-5 w-5" aria-hidden />
          </NavLink>
          {user ? (
            <button
              type="button"
              className="btn-icon"
              title={`${t('nav.logout')}${user.email ? ` (${user.email})` : ''}`}
              aria-label={t('nav.logout')}
              onClick={async () => {
                await signOut();
                navigate('/');
              }}
            >
              <LogOut className="h-5 w-5" aria-hidden />
            </button>
          ) : (
            <NavLink to="/giris" className={({ isActive }) => `${desktopLink({ isActive })} hidden sm:inline-flex`}>
              <LogIn className="h-4 w-4" aria-hidden />
              {t('nav.login')}
            </NavLink>
          )}
        </div>
      </div>
    </header>
  );
}

/** Mobilde alt gezinme çubuğu (sm altı). */
export function MobileNav() {
  const { user } = useAuth();
  const { t } = useI18n();
  const items: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
    { to: '/tarifler', label: t('nav.recipes'), icon: BookOpen, end: true },
    { to: '/elimdekiler', label: t('nav.pantry'), icon: ShoppingBasket },
    user ? { to: '/tarif-ekle', label: t('nav.addShort'), icon: Plus } : { to: '/giris', label: t('nav.login'), icon: LogIn },
    { to: '/', label: t('nav.tools'), icon: LayoutGrid, end: true },
  ];
  return (
    <nav
      aria-label={t('nav.main')}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition duration-200 ${
                  isActive ? 'text-brand-800' : 'text-stone-600'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`grid h-8 w-14 place-items-center rounded-full transition ${isActive ? 'bg-brand-100' : ''}`}>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
