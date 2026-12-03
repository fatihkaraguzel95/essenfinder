import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Camera, ClipboardList, ListChecks, NotebookPen, type LucideIcon } from 'lucide-react';
import IngredientEntry, { newRowKey, type IngredientRow } from '../components/IngredientEntry';
import ImageInput, { type ImageValue } from '../components/ImageInput';
import { ErrorBox, Spinner } from '../components/States';
import { getRecipe, imageUrl, removeImage, saveRecipe, uploadImage } from '../lib/api';
import { DIFFICULTIES, RECIPE_CATEGORIES, type Difficulty, type RecipeInput } from '../lib/types';
import { canonicalRecipeCategory, useI18n } from '../i18n';

interface FormState {
  title: string;
  category: string;
  difficulty: Difficulty | '';
  servings: string;
  prep: string;
  cook: string;
  description: string;
  steps: string;
}

const EMPTY: FormState = {
  title: '',
  category: '',
  difficulty: '',
  servings: '',
  prep: '',
  cook: '',
  description: '',
  steps: '',
};

function toInt(v: string): number | null {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function emptyToNull(v: string): string | null {
  const t = v.trim();
  return t ? t : null;
}

export default function RecipeFormPage() {
  const { id } = useParams();
  const editId = id ? Number(id) : null;
  const isEdit = editId !== null && Number.isFinite(editId);
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const { t, lang, recipeCategoryLabel, difficultyLabel } = useI18n();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [rows, setRows] = useState<IngredientRow[]>([]);
  const [image, setImage] = useState<ImageValue>({ kind: 'none' });
  const [originalImagePath, setOriginalImagePath] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState(false);

  useEffect(() => {
    if (!isEdit || editId === null) {
      setForm(EMPTY);
      setRows([]);
      setImage({ kind: 'none' });
      setOriginalImagePath(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    getRecipe(editId)
      .then((r) => {
        if (!active) return;
        if (!r) {
          setLoadError(t('form.notFound'));
          return;
        }
        setForm({
          title: r.title,
          category: recipeCategoryLabel(r.category),
          difficulty: r.difficulty ?? '',
          servings: r.servings?.toString() ?? '',
          prep: r.prep_minutes?.toString() ?? '',
          cook: r.cook_minutes?.toString() ?? '',
          description: r.description ?? '',
          steps: r.steps ?? '',
        });
        setRows(
          r.ingredients.map((ri) => ({
            key: newRowKey(),
            ingredientId: ri.ingredient_id,
            name: ri.ingredient.name,
            amount: ri.amount ?? '',
            unit: ri.unit ?? '',
            note: ri.note ?? '',
            isOptional: ri.is_optional,
          })),
        );
        setOriginalImagePath(r.image_path);
        const url = imageUrl(r.image_path);
        setImage(r.image_path && url ? { kind: 'existing', path: r.image_path, url } : { kind: 'none' });
      })
      .catch((e: unknown) => active && setLoadError(e instanceof Error ? e.message : t('err.recipe')))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, editId]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const savingRef = useRef(false);
  const submit = async () => {
    if (savingRef.current) return;
    if (!form.title.trim()) {
      setTitleError(true);
      formRef.current?.querySelector<HTMLInputElement>('#title')?.focus();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    let uploadedPath: string | null = null;
    try {
      let imagePath: string | null = image.kind === 'existing' ? image.path : null;
      if (image.kind === 'new') {
        uploadedPath = await uploadImage(image.blob);
        imagePath = uploadedPath;
      }
      const input: RecipeInput = {
        title: form.title.trim(),
        category: emptyToNull(lang === 'de' ? canonicalRecipeCategory(form.category) : form.category),
        difficulty: form.difficulty || null,
        servings: toInt(form.servings) || null,
        prep_minutes: toInt(form.prep),
        cook_minutes: toInt(form.cook),
        description: emptyToNull(form.description),
        steps: emptyToNull(form.steps),
        image_path: imagePath,
      };
      const savedId = await saveRecipe(
        isEdit ? editId : null,
        input,
        rows.map((r) => ({
          ingredient_id: r.ingredientId,
          amount: emptyToNull(r.amount),
          unit: emptyToNull(r.unit),
          note: emptyToNull(r.note),
          is_optional: r.isOptional,
        })),
      );
      // Eski fotoğraf değiştirildiyse ya da kaldırıldıysa depodan sil
      if (originalImagePath && originalImagePath !== imagePath) {
        await removeImage(originalImagePath).catch(() => undefined);
      }
      navigate(`/tarif/${savedId}`);
    } catch (e) {
      if (uploadedPath) await removeImage(uploadedPath).catch(() => undefined);
      setSaveError(e instanceof Error ? e.message : t('form.saveFailed'));
      savingRef.current = false;
      setSaving(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  // Ctrl+Enter (Cmd+Enter) ile kaydet
  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        void submitRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (loading) return <Spinner label={t('detail.loading')} />;
  if (loadError) return <ErrorBox message={loadError} />;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onKeyDown={(e) => {
        // Tek satırlık alanlarda Enter formu yanlışlıkla göndermesin (Ctrl+Enter kaydeder)
        if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && e.target instanceof HTMLInputElement) {
          e.preventDefault();
        }
      }}
      className="mx-auto max-w-4xl space-y-6"
      noValidate
    >
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="flex-1 text-4xl font-extrabold">{isEdit ? t('form.titleEdit') : t('form.titleNew')}</h1>
        <kbd className="hidden rounded-lg bg-white px-2 py-1 font-sans text-xs font-semibold text-stone-600 ring-1 ring-line sm:inline">
          {t('form.shortcut')}
        </kbd>
      </div>

      <Section icon={NotebookPen} title={t('form.basics')}>
        <div>
          <label className="label" htmlFor="title">
            {t('form.name')} <span className="text-brand-700" aria-hidden>*</span>
            <span className="sr-only"> ({t('form.required')})</span>
          </label>
          <input
            id="title"
            className={`input !min-h-12 text-lg ${titleError ? '!border-red-500 focus:!ring-red-100' : ''}`}
            value={form.title}
            onChange={(e) => {
              set('title', e.target.value);
              if (e.target.value.trim()) setTitleError(false);
            }}
            placeholder={t('form.namePlaceholder')}
            autoFocus={!isEdit}
            required
            aria-invalid={titleError}
            aria-describedby={titleError ? 'title-error' : undefined}
          />
          {titleError && (
            <p id="title-error" className="mt-1.5 text-sm font-medium text-red-700" role="alert">
              {t('form.nameRequired')}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
          <div className="col-span-2 sm:col-span-3">
            <label className="label" htmlFor="category">
              {t('form.category')}
            </label>
            <input
              id="category"
              className="input"
              list="recipe-categories"
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              placeholder={t('form.categoryPlaceholder')}
            />
            <datalist id="recipe-categories">
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c} value={recipeCategoryLabel(c)} />
              ))}
            </datalist>
          </div>
          <div className="col-span-2 sm:col-span-3">
            <label className="label" htmlFor="difficulty">
              {t('form.difficulty')}
            </label>
            <select
              id="difficulty"
              className="input"
              value={form.difficulty}
              onChange={(e) => set('difficulty', e.target.value as Difficulty | '')}
            >
              <option value="">—</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {difficultyLabel(d)}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-2">
            <NumberField id="servings" label={t('form.servings')} value={form.servings} onChange={(v) => set('servings', v)} />
          </div>
          <div className="sm:col-span-2">
            <NumberField id="prep" label={t('form.prep')} value={form.prep} onChange={(v) => set('prep', v)} />
          </div>
          <div className="sm:col-span-2">
            <NumberField id="cook" label={t('form.cook')} value={form.cook} onChange={(v) => set('cook', v)} />
          </div>
        </div>
      </Section>

      <Section icon={ListChecks} title={t('form.ingredients')}>
        <IngredientEntry rows={rows} onChange={setRows} />
      </Section>

      <Section icon={Camera} title={t('form.photo')}>
        <ImageInput value={image} onChange={setImage} />
      </Section>

      <Section icon={ClipboardList} title={t('form.steps')}>
        <div>
          <label className="label" htmlFor="steps">
            {t('form.steps')}
          </label>
          <textarea
            id="steps"
            className="input min-h-[200px] leading-relaxed"
            value={form.steps}
            onChange={(e) => set('steps', e.target.value)}
            placeholder={t('form.stepsPlaceholder')}
            aria-describedby="steps-help"
          />
          <p id="steps-help" className="help">
            {t('form.stepsHelp')}
          </p>
        </div>
        <div>
          <label className="label" htmlFor="description">
            {t('form.description')}
          </label>
          <textarea
            id="description"
            className="input min-h-[80px]"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder={t('form.descriptionPlaceholder')}
          />
        </div>
      </Section>

      {saveError && <ErrorBox message={saveError} />}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 flex justify-end gap-3 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur-md sm:bottom-0 sm:mx-0 sm:rounded-2xl sm:border sm:px-4">
        <Link to={isEdit ? `/tarif/${editId}` : '/'} className="btn-ghost">
          {t('common.cancel')}
        </Link>
        <button type="submit" className="btn-primary min-w-[9rem]" disabled={saving}>
          {saving ? t('form.saving') : t('form.save')}
        </button>
      </div>
    </form>
  );
}

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="card space-y-5 p-5 sm:p-6">
      <h2 className="flex items-center gap-2.5 text-2xl font-bold">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="label whitespace-nowrap" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        className="input tabular-nums"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
