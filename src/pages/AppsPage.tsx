import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Plus, Settings } from 'lucide-react';
import { APPS, lastApp, type AppEntry } from '../apps/registry';
import { LanguageSwitch } from '../components/Header';
import { useI18n } from '../i18n';

/** Uygulama seçme ekranı: tüm uygulamalar aynı Supabase hesabını kullanır. */
export default function AppsPage() {
  const { t } = useI18n();
  const last = lastApp();
  const back = APPS.find((a) => a.id === last && !a.external) ?? APPS[0]!;

  useEffect(() => {
    document.title = t('apps.title');
    return () => {
      document.title = 'EssenFinder';
    };
  }, [t]);

  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,#eef3ff_0%,#fffaf3_60%)] font-jakarta">
      <header className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 sm:px-6">
        <Link to={back.path} className="btn-ghost -ml-2 px-3">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {back.name}
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch />
          <Link to="/ayarlar" className="btn-icon" aria-label={t('nav.settings')} title={t('nav.settings')}>
            <Settings className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-12">
        <h1 className="font-jakarta text-4xl font-extrabold tracking-tight text-stone-900 sm:text-5xl">{t('apps.title')}</h1>
        <p className="mt-3 max-w-xl text-lg text-stone-600">{t('apps.lead')}</p>

        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {APPS.map((app) => (
            <li key={app.id}>
              {app.external ? (
                <a href={app.path} className={CARD}>
                  <AppCard app={app} current={app.id === last} />
                </a>
              ) : (
                <Link to={app.path} className={CARD}>
                  <AppCard app={app} current={app.id === last} />
                </Link>
              )}
            </li>
          ))}
          <li className="flex flex-col items-start rounded-3xl border-2 border-dashed border-stone-200 p-6 text-stone-500">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-stone-100">
              <Plus className="h-7 w-7" aria-hidden />
            </span>
            <h2 className="mt-5 font-jakarta text-xl font-bold text-stone-700">{t('apps.soon')}</h2>
            <p className="mt-1.5 text-[15px]">{t('apps.soonDesc')}</p>
          </li>
        </ul>
      </main>
    </div>
  );
}

const CARD =
  'group flex h-full flex-col rounded-3xl bg-white p-6 shadow-soft ring-1 ring-stone-200 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-500';

function AppCard({ app, current }: { app: AppEntry; current: boolean }) {
  const { t } = useI18n();
  const Icon = app.icon;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-14 w-14 place-items-center rounded-2xl shadow-sm ${app.tone}`}>
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        {current && <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-700">{t('apps.current')}</span>}
      </div>
      <h2 className="mt-5 font-jakarta text-xl font-bold tracking-tight text-stone-900">{app.name}</h2>
      <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-stone-600">{t(app.descKey)}</p>
      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-stone-900">
        {t('apps.open')}
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
      </span>
    </>
  );
}
