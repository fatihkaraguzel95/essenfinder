import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, Flame, Info, Pencil, Timer, Trash2, Users } from 'lucide-react';
import { deleteRecipe, getRecipe } from '../lib/api';
import type { RecipeWithIngredients } from '../lib/types';
import { totalMinutes } from '../lib/hooks';
import { DifficultyBadge, RecipeImage } from '../components/RecipeCard';
import { EmptyState, ErrorBox, Spinner } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';

export default function RecipeDetailPage() {
  const { id } = useParams();
  const recipeId = Number(id);
  const { user } = useAuth();
  const { t, lang, ingName, unitLabel, recipeCategoryLabel, formatMinutes } = useI18n();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<RecipeWithIngredients | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(() => new Set());

  const load = useCallback(() => {
    if (!Number.isFinite(recipeId)) {
      setRecipe(null);
      return;
    }
    setError(null);
    setRecipe(undefined);
    setChecked(new Set());
    getRecipe(recipeId)
      .then(setRecipe)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : t('err.recipe')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeId]);

  useEffect(load, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (recipe === undefined) return <Spinner label={t('detail.loading')} />;
  if (recipe === null)
    return (
      <EmptyState title={t('detail.notFound')}>
        <Link to="/tarifler" className="btn-secondary mt-3">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {t('detail.back')}
        </Link>
      </EmptyState>
    );

  const steps = (recipe.steps ?? '')
    .split(/\r?\n/)
    .map((s) => s.replace(/^\s*\d+[.)-]\s*/, '').trim())
    .filter(Boolean);
  const total = formatMinutes(totalMinutes(recipe.prep_minutes, recipe.cook_minutes));

  const onDelete = async () => {
    if (!window.confirm(t('detail.confirmDelete', { title: recipe.title }))) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id, recipe.image_path);
      navigate('/', { replace: true });
    } catch (e) {
      setDeleting(false);
      window.alert(e instanceof Error ? e.message : t('detail.deleteFailed'));
    }
  };

  const toggle = (ingredientId: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(ingredientId)) next.delete(ingredientId);
      else next.add(ingredientId);
      return next;
    });

  const stats: { icon: typeof Clock; label: string; value: string }[] = [];
  if (recipe.prep_minutes) stats.push({ icon: Timer, label: t('detail.prep'), value: formatMinutes(recipe.prep_minutes) ?? '' });
  if (recipe.cook_minutes) stats.push({ icon: Flame, label: t('detail.cook'), value: formatMinutes(recipe.cook_minutes) ?? '' });
  if (total) stats.push({ icon: Clock, label: t('detail.total'), value: total });
  if (recipe.servings) stats.push({ icon: Users, label: t('form.servings'), value: t('detail.servings', { n: recipe.servings }) });

  return (
    <article className="space-y-8">
      <Link to="/tarifler" className="inline-flex min-h-11 items-center gap-2 rounded-xl text-[15px] font-semibold text-stone-700 hover:text-brand-800">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t('detail.back')}
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-10">
        <div className="overflow-hidden rounded-3xl bg-muted shadow-soft ring-1 ring-line">
          <RecipeImage path={recipe.image_path} alt={recipe.title} className="aspect-[4/3] w-full" />
        </div>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {recipe.category && <span className="eyebrow">{recipeCategoryLabel(recipe.category)}</span>}
            {recipe.difficulty && <DifficultyBadge value={recipe.difficulty} />}
          </div>
          <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">{recipe.title}</h1>
          {recipe.description && <p className="text-lg leading-relaxed text-stone-700">{recipe.description}</p>}
          {stats.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {stats.map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-2xl bg-white p-3 ring-1 ring-line">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-600">
                    <Icon className="h-4 w-4 text-brand-700" aria-hidden />
                    {label}
                  </dt>
                  <dd className="mt-1 font-semibold tabular-nums text-stone-900">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {user && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Link to={`/tarif/${recipe.id}/duzenle`} className="btn-secondary">
                <Pencil className="h-4 w-4" aria-hidden />
                {t('detail.edit')}
              </Link>
              <button type="button" className="btn-danger" onClick={onDelete} disabled={deleting}>
                <Trash2 className="h-4 w-4" aria-hidden />
                {deleting ? t('detail.deleting') : t('detail.delete')}
              </button>
            </div>
          )}
          {lang === 'de' && (
            <p className="flex items-center gap-2 text-sm text-stone-600">
              <Info className="h-4 w-4 shrink-0" aria-hidden />
              {t('detail.contentNote')}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <section className="card h-fit p-5 sm:p-6 md:sticky md:top-24">
          <h2 className="text-2xl font-bold">{t('detail.ingredients')}</h2>
          {recipe.ingredients.length === 0 ? (
            <p className="mt-3 text-[15px] text-stone-600">{t('detail.noIngredients')}</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-stone-600">{t('detail.checkHint')}</p>
              <ul className="mt-4 space-y-1">
                {recipe.ingredients.map((ri) => {
                  const done = checked.has(ri.ingredient_id);
                  const amount = [ri.amount?.trim(), unitLabel(ri.unit?.trim())].filter(Boolean).join(' ');
                  return (
                    <li key={ri.ingredient_id}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={done}
                        onClick={() => toggle(ri.ingredient_id)}
                        className="flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-xl px-2 py-2 text-left transition duration-200 hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md ring-1 transition ${
                            done ? 'bg-herb-700 text-white ring-herb-700' : 'bg-white ring-stone-300'
                          }`}
                        >
                          {done && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />}
                        </span>
                        <span className={`flex flex-wrap items-baseline gap-x-2 ${done ? 'text-stone-500 line-through' : ''}`}>
                          {amount && <span className="font-bold tabular-nums text-brand-800">{amount}</span>}
                          <span className="text-stone-900">{ingName(ri.ingredient)}</span>
                          {ri.note && <span className="text-sm text-stone-600">({ri.note})</span>}
                          {ri.is_optional && (
                            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-stone-600">
                              {t('common.optional')}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <h2 className="text-2xl font-bold">{t('detail.steps')}</h2>
          {steps.length === 0 ? (
            <p className="mt-3 text-[15px] text-stone-600">{t('detail.noSteps')}</p>
          ) : (
            <ol className="mt-5 space-y-5">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-4">
                  <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-brand-700 font-display text-base font-bold text-white">
                    {i + 1}
                  </span>
                  <p className="max-w-prose pt-1 text-[17px] leading-relaxed text-stone-800">{s}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </article>
  );
}

