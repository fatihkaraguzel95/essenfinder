import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Languages, LayoutGrid, LogIn, LogOut, UserRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LanguageSwitch } from '../components/Header';
import { useI18n } from '../i18n';

export default function SettingsPage() {
  const { t } = useI18n();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-bold sm:text-4xl">{t('settings.title')}</h1>
      <p className="mt-2 text-stone-600">{t('settings.lead')}</p>

      <div className="mt-8 space-y-4">
        <Section icon={LayoutGrid} title={t('settings.apps')} lead={t('settings.appsLead')}>
          <Link
            to="/uygulamalar"
            className="group flex min-h-14 items-center gap-3 rounded-2xl bg-brand-700 px-5 text-white shadow-sm transition duration-200 hover:bg-brand-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <LayoutGrid className="h-5 w-5" aria-hidden />
            <span className="flex-1 text-base font-bold">{t('settings.switch')}</span>
            <ChevronRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </Section>

        <Section icon={Languages} title={t('settings.language')} lead={t('settings.languageLead')}>
          <LanguageSwitch />
        </Section>

        <Section icon={UserRound} title={t('settings.account')}>
          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-stone-600">{t('settings.signedInAs')}</p>
                <p className="truncate font-semibold text-stone-900">{user.email}</p>
              </div>
              <button
                type="button"
                className="btn-danger"
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden />
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex-1 text-[15px] text-stone-600">{t('settings.notSignedIn')}</p>
              <Link to="/giris" state={{ from: '/ayarlar' }} className="btn-primary">
                <LogIn className="h-4 w-4" aria-hidden />
                {t('nav.login')}
              </Link>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, lead, children }: { icon: LucideIcon; title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-xl font-bold">{title}</h2>
          {lead && <p className="text-[15px] text-stone-600">{lead}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
