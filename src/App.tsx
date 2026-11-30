import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import RequireAuth from './components/RequireAuth';
import RecipesPage from './pages/RecipesPage';
import RecipeDetailPage from './pages/RecipeDetailPage';
import PantryPage from './pages/PantryPage';
import RecipeFormPage from './pages/RecipeFormPage';
import LoginPage from './pages/LoginPage';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<RecipesPage />} />
          <Route path="/tarif/:id" element={<RecipeDetailPage />} />
          <Route path="/elimdekiler" element={<PantryPage />} />
          <Route path="/giris" element={<LoginPage />} />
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
      <footer className="text-center text-xs text-stone-400 py-6">
        EssenFinder · Elindekiyle ne pişirsem?
      </footer>
    </div>
  );
}
