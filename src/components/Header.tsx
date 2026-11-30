import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap ${
    isActive ? 'bg-brand-100 text-brand-800' : 'text-stone-600 hover:bg-stone-100'
  }`;

export default function Header() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-stone-100">
      <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center gap-2">
        <Link to="/" className="flex items-center gap-2 mr-auto py-1">
          <span className="text-2xl" aria-hidden>
            🍲
          </span>
          <span className="font-display text-xl font-bold text-brand-700">EssenFinder</span>
        </Link>
        <nav className="flex items-center gap-1 overflow-x-auto -mx-1 px-1 order-last w-full sm:order-none sm:w-auto">
          <NavLink to="/" end className={linkClass}>
            Tarifler
          </NavLink>
          <NavLink to="/elimdekiler" className={linkClass}>
            Elimde Ne Var?
          </NavLink>
          {user && (
            <NavLink to="/tarif-ekle" className={linkClass}>
              + Tarif Ekle
            </NavLink>
          )}
        </nav>
        {user ? (
          <button
            type="button"
            className="btn-ghost"
            title={user.email ?? undefined}
            onClick={async () => {
              await signOut();
              navigate('/');
            }}
          >
            Çıkış
          </button>
        ) : (
          <NavLink to="/giris" className={linkClass}>
            Giriş
          </NavLink>
        )}
      </div>
    </header>
  );
}
