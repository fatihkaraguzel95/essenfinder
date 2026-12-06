import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Header, { MobileNav } from './components/Header';
import RequireAuth from './components/RequireAuth';
import RecipesPage from './pages/RecipesPage';
import RecipeDetailPage from './pages/RecipeDetailPage';
import PantryPage from './pages/PantryPage';
import RecipeFormPage from './pages/RecipeFormPage';
import LoginPage from './pages/LoginPage';
import SettingsPage from './pages/SettingsPage';
import AppsPage from './pages/AppsPage';
import { Spinner } from './components/States';
import { IngredientsProvider } from './context/IngredientsContext';
import { rememberApp } from './apps/registry';
import { useI18n } from './i18n';

const HandwerkerApp = lazy(() => import('./apps/handwerker/HandwerkerApp'));
const CartApp = lazy(() => import('./apps/cart/CartApp'));
const TimelineApp = lazy(() => import('./apps/timeline/TimelineApp'));

/** Uygulama seçici ve her uygulama kendi kabuğunda çalışır; giriş ortak. */
export default function App() {
  return (
    <Routes>
      <Route path="/uygulamalar" element={<AppsPage />} />
      <Route
        path="/handwerker"
        element={
          <Remember id="handwerker">
            <Suspense fallback={<Spinner />}>
              <HandwerkerApp />
            </Suspense>
          </Remember>
        }
      />
      <Route
        path="/zeitplan"
        element={
          <Remember id="timeline">
            <Suspense fallback={<Spinner />}>
              <TimelineApp />
            </Suspense>
          </Remember>
        }
      />
      <Route
        path="/einkauf/*"
        element={
          <Remember id="cart">
            <Suspense fallback={<Spinner />}>
              <CartApp />
            </Suspense>
          </Remember>
        }
      />
      <Route
        path="*"
        element={
          <Remember id="essenfinder">
            <IngredientsProvider>
              <EssenFinderShell />
            </IngredientsProvider>
          </Remember>
        }
      />
    </Routes>
  );
}

function Remember({ id, children }: { id: string; children: JSX.Element }) {
  useEffect(() => rememberApp(id), [id]);
  return children;
}

function EssenFinderShell() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift"
      >
        {t('app.skip')}
      </a>
      <Header />
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 sm:pb-12">
        <Routes>
          <Route path="/" element={<RecipesPage />} />
          <Route path="/tarif/:id" element={<RecipeDetailPage />} />
          <Route path="/elimdekiler" element={<PantryPage />} />
          <Route path="/giris" element={<LoginPage />} />
          <Route path="/ayarlar" element={<SettingsPage />} />
          <Route
            path="/tarif-ekle"
            element={
              <RequireAuth>
                <RecipeFormPage />
              </RequireAuth>
            }
          />
          <Route
            path="/tarif/:id/duzenle"
            element={
              <RequireAuth>
                <RecipeFormPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="hidden border-t border-line py-6 text-center text-sm text-stone-600 sm:block">
        <span className="font-display font-semibold text-stone-800">EssenFinder</span> · {t('app.tagline')}
      </footer>
      <MobileNav />
    </div>
  );
}
