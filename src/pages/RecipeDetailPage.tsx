import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteRecipe, getRecipe } from '../lib/api';
import type { RecipeWithIngredients } from '../lib/types';
import { formatAmount } from '../lib/parseIngredientLine';
import { formatMinutes, totalMinutes } from '../lib/hooks';
import { RecipeImage } from '../components/RecipeCard';
import { EmptyState, ErrorBox, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';

export default function RecipeDetailPage() {
  const { id } = useParams();
  const recipeId = Number(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<RecipeWithIngredients | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    if (!Number.isFinite(recipeId)) {
      setRecipe(null);
      return;
    }
    setError(null);
    setRecipe(undefined);
    getRecipe(recipeId)
      .then(setRecipe)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Tarif yüklenemedi'));
  }, [recipeId]);

  useEffect(load, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (recipe === undefined) return <Spinner label="Tarif yükleniyor…" />;
  if (recipe === null)
    return (
      <EmptyState icon="🤷" title="Tarif bulunamadı">
        <Link to="/" className="btn-secondary mt-2">
          Tariflere dön
        </Link>
      </EmptyState>
    );

  const steps = (recipe.steps ?? '')
    .split(/\r?\n/)
    .map((s) => s.replace(/^\s*\d+[.)-]\s*/, '').trim())
    .filter(Boolean);
  const total = formatMinutes(totalMinutes(recipe.prep_minutes, recipe.cook_minutes));

  const onDelete = async () => {
    if (!window.confirm(`“${recipe.title}” tarifini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`)) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id, recipe.image_path);
      navigate('/', { replace: true });
    } catch (e) {
      setDeleting(false);
      window.alert(e instanceof Error ? e.message : 'Silinemedi');
    }
  };

  return (
    <article className="space-y-6">
      <div className="card overflow-hidden">
        <RecipeImage path={recipe.image_path} alt={recipe.title} className="w-full aspect-[16/9] max-h-[480px]" />
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-start gap-3">
            <h1 className="text-3xl font-bold text-stone-800 flex-1">{recipe.title}</h1>
            {user && (
              <div className="flex gap-2">
                <Link to={`/tarif/${recipe.id}/duzenle`} className="btn-secondary">
                  ✏️ Düzenle
                </Link>
                <button type="button" className="btn-danger" onClick={onDelete} disabled={deleting}>
                  {deleting ? 'Siliniyor…' : '🗑 Sil'}
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            {recipe.category && <Badge>{recipe.category}</Badge>}
            {recipe.difficulty && <Badge>🔥 {recipe.difficulty}</Badge>}
            {recipe.servings && <Badge>🍽 {recipe.servings} kişilik</Badge>}
            {recipe.prep_minutes ? <Badge>🔪 Hazırlık {formatMinutes(recipe.prep_minutes)}</Badge> : null}
            {recipe.cook_minutes ? <Badge>🍳 Pişirme {formatMinutes(recipe.cook_minutes)}</Badge> : null}
            {total && <Badge>⏱ Toplam {total}</Badge>}
          </div>
          {recipe.description && <p className="text-stone-600">{recipe.description}</p>}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section className="card p-5">
          <h2 className="text-xl font-bold mb-3">Malzemeler</h2>
          {recipe.ingredients.length === 0 ? (
            <p className="text-sm text-stone-500">Malzeme eklenmemiş.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {recipe.ingredients.map((ri) => (
                <li key={ri.ingredient_id} className="py-2 flex flex-wrap gap-x-2 items-baseline">
                  <span className="font-semibold text-brand-700 min-w-[4.5rem]">{formatAmount(ri.amount, ri.unit)}</span>
                  <span className="text-stone-800">{ri.ingredient.name}</span>
                  {ri.note && <span className="text-sm text-stone-500">({ri.note})</span>}
                  {ri.is_optional && (
                    <span className="text-xs rounded-full bg-stone-100 px-2 py-0.5 text-stone-500">isteğe bağlı</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="text-xl font-bold mb-3">Yapılışı</h2>
          {steps.length === 0 ? (
            <p className="text-sm text-stone-500">Adım eklenmemiş.</p>
          ) : (
            <ol className="space-y-3">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex-none h-7 w-7 rounded-full bg-brand-600 text-white text-sm font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 text-stone-700 leading-relaxed">{s}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </article>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-brand-50 text-brand-800 px-3 py-1">{children}</span>;
}
