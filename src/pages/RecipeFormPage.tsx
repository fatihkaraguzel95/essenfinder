import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import IngredientEntry, { newRowKey, type IngredientRow } from '../components/IngredientEntry';
import ImageInput, { type ImageValue } from '../components/ImageInput';
import { ErrorBox, Spinner } from '../components/States';
import { getRecipe, imageUrl, removeImage, saveRecipe, uploadImage } from '../lib/api';
import { DIFFICULTIES, RECIPE_CATEGORIES, type Difficulty, type RecipeInput } from '../lib/types';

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

  const [form, setForm] = useState<FormState>(EMPTY);
  const [rows, setRows] = useState<IngredientRow[]>([]);
  const [image, setImage] = useState<ImageValue>({ kind: 'none' });
  const [originalImagePath, setOriginalImagePath] = useState<string | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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
          setLoadError('Tarif bulunamadı.');
          return;
        }
        setForm({
          title: r.title,
          category: r.category ?? '',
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
      .catch((e: unknown) => active && setLoadError(e instanceof Error ? e.message : 'Tarif yüklenemedi'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [isEdit, editId]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const savingRef = useRef(false);
  const submit = async () => {
    if (savingRef.current) return;
    if (!form.title.trim()) {
      setSaveError('Lütfen tarif adını yazın.');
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
        category: emptyToNull(form.category),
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
      setSaveError(e instanceof Error ? e.message : 'Kaydedilemedi');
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

  if (loading) return <Spinner label="Tarif yükleniyor…" />;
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
      className="space-y-6 max-w-4xl mx-auto"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold flex-1">{isEdit ? 'Tarifi düzenle' : 'Yeni tarif'}</h1>
        <span className="text-xs text-stone-400 hidden sm:inline">Ctrl+Enter ile kaydet</span>
      </div>

      <div className="card p-5 space-y-4">
        <div>
          <label className="label" htmlFor="title">
            Tarif adı *
          </label>
          <input
            id="title"
            className="input text-lg"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="ör. Mercimek Çorbası"
            autoFocus={!isEdit}
            required
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="col-span-2 sm:col-span-2">
            <label className="label" htmlFor="category">
              Kategori
            </label>
            <input
              id="category"
              className="input"
              list="recipe-categories"
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              placeholder="ör. Çorba"
            />
            <datalist id="recipe-categories">
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label" htmlFor="difficulty">
              Zorluk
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
                  {d}
                </option>
              ))}
            </select>
          </div>
          <NumberField id="servings" label="Kişi" value={form.servings} onChange={(v) => set('servings', v)} />
          <div className="grid grid-cols-2 gap-3 col-span-2 sm:col-span-1">
            <NumberField id="prep" label="Hazırlık dk" value={form.prep} onChange={(v) => set('prep', v)} />
            <NumberField id="cook" label="Pişirme dk" value={form.cook} onChange={(v) => set('cook', v)} />
          </div>
        </div>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-xl font-bold">Malzemeler</h2>
        <IngredientEntry rows={rows} onChange={setRows} />
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-xl font-bold">Fotoğraf</h2>
        <ImageInput value={image} onChange={setImage} />
      </div>

      <div className="card p-5 space-y-4">
        <div>
          <label className="label" htmlFor="steps">
            Yapılışı <span className="font-normal text-stone-400">(her satıra bir adım)</span>
          </label>
          <textarea
            id="steps"
            className="input min-h-[180px]"
            value={form.steps}
            onChange={(e) => set('steps', e.target.value)}
            placeholder={'Soğanları doğrayın.\nYağda kavurun.\n…'}
          />
        </div>
        <div>
          <label className="label" htmlFor="description">
            Kısa açıklama
          </label>
          <textarea
            id="description"
            className="input min-h-[70px]"
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="İsteğe bağlı"
          />
        </div>
      </div>

      {saveError && <ErrorBox message={saveError} />}

      <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-cream/95 backdrop-blur border-t border-stone-100 flex gap-3 justify-end">
        <Link to={isEdit ? `/tarif/${editId}` : '/'} className="btn-ghost">
          Vazgeç
        </Link>
        <button type="submit" className="btn-primary min-w-[8rem]" disabled={saving}>
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </form>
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
        className="input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
