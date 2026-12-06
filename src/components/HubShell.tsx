import { useEffect, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { BRAND, BRAND_SHORT } from '../brand';
import { LanguageSwitch } from './Header';

export function BrandMark({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl bg-slate-900 font-jakarta font-extrabold tracking-tight text-white shadow-sm ${
        size === 'lg' ? 'h-14 w-14 text-xl' : 'h-9 w-9 text-sm'
      }`}
      aria-hidden
    >
      {BRAND_SHORT}
    </span>
  );
}

/** Ana sayfa, giriş ve ayarlar için ortak, uygulamadan bağımsız kabuk. */
export default function HubShell({ title, children }: { title?: string; children: ReactNode }) {
  const { user, signOut } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  useEffect(() => {
    document.title = title ? `${title} · ${BRAND}` : BRAND;
  }, [title]);

  return (
    <div className="hub-bg flex min-h-dvh flex-col font-jakarta text-slate-900">
      <a
        href="#hub-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        {t('app.skip')}
      </a>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900">
          <BrandMark />
          <span className="text-lg font-extrabold tracking-tight">{BRAND}</span>
        </Link>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <LanguageSwitch />
          <Link to="/ayarlar" className="hub-btn-ghost w-11 px-0" aria-label={t('nav.settings')} title={t('nav.settings')}>
            <Settings className="h-5 w-5" aria-hidden />
          </Link>
          {user ? (
            <button
              type="button"
              className="hub-btn-ghost w-11 px-0"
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
            <Link to="/giris" className="hub-btn-primary px-3.5">
              <LogIn className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">{t('nav.login')}</span>
            </Link>
          )}
        </div>
      </header>
      <main id="hub-main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-8 text-sm text-slate-500 sm:px-6">
        © {new Date().getFullYear()} {BRAND}
      </footer>
    </div>
  );
}
