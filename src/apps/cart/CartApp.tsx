import { useEffect } from 'react';
import { BRAND } from '../../brand';
import { Link, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import CartDashboard from './CartDashboard';
import CartList from './CartList';

/** Einkaufsliste (cartapp): ortak giriş, cart_ tabloları. */
export default function CartApp() {
  const { user, loading } = useAuth();

  useEffect(() => {
    document.title = 'Einkaufsliste';
    return () => {
      document.title = BRAND;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-dvh bg-slate-950 flex items-center justify-center">
        <div className="text-slate-400 text-lg">Yükleniyor...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center">
          <div className="text-5xl mb-3">🛒</div>
          <h1 className="text-xl font-bold text-white">Einkaufsliste</h1>
          <p className="text-slate-400 text-sm mt-2">Listelerini görmek ve paylaşmak için giriş yap.</p>
          <Link
            to="/giris"
            state={{ from: '/einkauf' }}
            className="mt-5 block w-full bg-green-600 hover:bg-green-500 text-white font-bold rounded-2xl py-3.5 active:scale-95 transition-all"
          >
            Giriş yap
          </Link>
          <Link to="/" className="mt-3 block text-sm text-slate-400 hover:text-white py-2">
            ← Uygulamalar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route index element={<CartDashboard user={user} />} />
      <Route path=":id" element={<CartList />} />
    </Routes>
  );
}
