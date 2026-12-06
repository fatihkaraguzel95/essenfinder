import { Link } from 'react-router-dom';
import { ArrowUpRight, LogIn } from 'lucide-react';
import { APPS, lastApp, type AppEntry } from '../apps/registry';
import { useAuth } from '../context/AuthContext';
import HubShell from '../components/HubShell';
import { useI18n } from '../i18n';
import { BRAND } from '../brand';

/** Ana sayfa: tüm uygulamalar listelenir, buradan istenen uygulamaya girilir. */
export default function HomePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const last = lastApp();
  const name = user?.email?.split('@')[0];

  return (
    <HubShell>
      <section className="max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500">
          {name ? t('home.hello', { name }) : t('home.welcome')}
        </p>
        <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight text-slate-900 sm:text-6xl">{BRAND}</h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600">{t('home.lead')}</p>
      </section>

      {!user && (
        <div className="mt-8 flex flex-wrap items-center gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <p className="min-w-0 flex-1 text-[15px] text-slate-700">{t('home.loginHint')}</p>
          <Link to="/giris" className="hub-btn-primary">
            <LogIn className="h-4 w-4" aria-hidden />
            {t('nav.login')}
          </Link>
        </div>
      )}

      <h2 className="mt-12 text-sm font-bold uppercase tracking-[0.18em] text-slate-500">
        {t('apps.title')} <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs tabular-nums text-slate-700">{APPS.length}</span>
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      </ul>
    </HubShell>
  );
}

const CARD =
  'group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5 hover:ring-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900';

function AppCard({ app, current }: { app: AppEntry; current: boolean }) {
  const { t } = useI18n();
  const Icon = app.icon;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-14 w-14 place-items-center rounded-2xl shadow-sm ${app.tone}`}>
          <Icon className="h-7 w-7" aria-hidden />
        </span>
        <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-500 transition duration-200 group-hover:bg-slate-900 group-hover:text-white">
          <ArrowUpRight className="h-5 w-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
      <h3 className="mt-6 flex flex-wrap items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
        {app.name}
        {current && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">{t('apps.current')}</span>}
      </h3>
      <p className="mt-2 flex-1 text-[15px] leading-relaxed text-slate-600">{t(app.descKey)}</p>
      <span className="mt-5 text-sm font-bold text-slate-900">{t('apps.open')}</span>
    </>
  );
}
