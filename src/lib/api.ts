import { getSupabase, IMAGE_BUCKET } from './supabase';
import type {
  Ingredient,
  IngredientCategory,
  MatchResult,
  Recipe,
  RecipeIngredient,
  RecipeIngredientInput,
  RecipeInput,
  RecipeSummary,
  RecipeWithIngredients,
} from './types';

function fail(error: { message: string } | null, fallback: string): never {
  throw new Error(error?.message ? `${fallback}: ${error.message}` : fallback);
}

const SUMMARY_COLUMNS =
  'id,title,description,image_path,servings,prep_minutes,cook_minutes,difficulty,category,created_at';

// ---------------------------------------------------------------------------
// Malzemeler
// ---------------------------------------------------------------------------

export async function fetchCategories(): Promise<IngredientCategory[]> {
  const { data, error } = await getSupabase()
    .from('ingredient_categories')
    .select('id,name,sort_order')
    .order('sort_order');
  if (error) fail(error, 'Kategoriler yüklenemedi');
  return (data ?? []) as IngredientCategory[];
}

/** Tüm malzeme kataloğunu sayfalayarak çeker (Supabase varsayılan 1000 satır sınırı). */
export async function fetchIngredients(): Promise<Ingredient[]> {
  const pageSize = 1000;
  const all: Ingredient[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await getSupabase()
      .from('ingredients')
      .select('id,name,category_id,is_staple')
      .order('id')
      .range(from, from + pageSize - 1);
    if (error) fail(error, 'Malzemeler yüklenemedi');
    const rows = (data ?? []) as Ingredient[];
    all.push(...rows);
    if (rows.length < pageSize) break;
  }
  return all;
}

export async function createIngredient(
  name: string,
  categoryId: number | null,
): Promise<Ingredient> {
  const { data, error } = await getSupabase()
    .from('ingredients')
    .insert({ name: name.trim(), category_id: categoryId })
    .select('id,name,category_id,is_staple')
    .single();
  if (error) {
    if (error.code === '23505') {
      // Zaten var: mevcut kaydı bul
      const { data: existing } = await getSupabase()
        .from('ingredients')
        .select('id,name,category_id,is_staple')
        .ilike('name', name.trim())
        .limit(1)
        .maybeSingle();
      if (existing) return existing as Ingredient;
    }
    fail(error, 'Malzeme eklenemedi');
  }
  return data as Ingredient;
}

// ---------------------------------------------------------------------------
// Tarifler
// ---------------------------------------------------------------------------

export async function listRecipes(): Promise<RecipeSummary[]> {
  const { data, error } = await getSupabase()
    .from('recipes')
    .select(SUMMARY_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) fail(error, 'Tarifler yüklenemedi');
  return (data ?? []) as RecipeSummary[];
}

interface RawRecipeIngredient extends Omit<RecipeIngredient, 'ingredient'> {
  ingredient: Ingredient | Ingredient[] | null;
}

export async function getRecipe(id: number): Promise<RecipeWithIngredients | null> {
  const { data, error } = await getSupabase()
    .from('recipes')
    .select(
      `*, recipe_ingredients(ingredient_id,amount,unit,note,is_optional,sort_order,
        ingredient:ingredients(id,name,category_id,is_staple))`,
    )
    .eq('id', id)
    .maybeSingle();
  if (error) fail(error, 'Tarif yüklenemedi');
  if (!data) return null;
  const raw = data as Recipe & { recipe_ingredients: RawRecipeIngredient[] | null };
  const ingredients: RecipeIngredient[] = (raw.recipe_ingredients ?? [])
    .map((ri) => {
      const ing = Array.isArray(ri.ingredient) ? ri.ingredient[0] : ri.ingredient;
      return ing ? { ...ri, ingredient: ing } : null;
    })
    .filter((x): x is RecipeIngredient => x !== null)
    .sort((a, b) => a.sort_order - b.sort_order);
  const { recipe_ingredients: _omit, ...recipe } = raw;
  void _omit;
  return { ...recipe, ingredients };
}

/**
 * Tarifi kaydeder (yeni ya da güncelleme) ve malzeme listesini tamamen değiştirir.
 * Not: İstemci tarafında iki adımlı işlemdir; tek bir veritabanı işlemi (transaction) değildir.
 */
export async function saveRecipe(
  id: number | null,
  input: RecipeInput,
  ingredients: RecipeIngredientInput[],
): Promise<number> {
  const sb = getSupabase();
  let recipeId: number;
  if (id === null) {
    const { data, error } = await sb.from('recipes').insert(input).select('id').single();
    if (error) fail(error, 'Tarif kaydedilemedi');
    recipeId = (data as { id: number }).id;
  } else {
    const { error } = await sb.from('recipes').update(input).eq('id', id);
    if (error) fail(error, 'Tarif güncellenemedi');
    recipeId = id;
    const { error: delErr } = await sb.from('recipe_ingredients').delete().eq('recipe_id', id);
    if (delErr) fail(delErr, 'Malzemeler güncellenemedi');
  }

  // Aynı malzeme iki kez eklenmişse ilkini koru (birincil anahtar recipe_id+ingredient_id)
  const seen = new Set<number>();
  const rows = ingredients
    .filter((r) => (seen.has(r.ingredient_id) ? false : (seen.add(r.ingredient_id), true)))
    .map((r, idx) => ({ ...r, recipe_id: recipeId, sort_order: idx + 1 }));
  if (rows.length > 0) {
    const { error } = await sb.from('recipe_ingredients').insert(rows);
    if (error) fail(error, 'Malzemeler kaydedilemedi');
  }
  return recipeId;
}

export async function deleteRecipe(id: number, imagePath: string | null): Promise<void> {
  const { error } = await getSupabase().from('recipes').delete().eq('id', id);
  if (error) fail(error, 'Tarif silinemedi');
  if (imagePath) await removeImage(imagePath).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Eşleştirme
// ---------------------------------------------------------------------------

export async function matchRecipes(
  ingredientIds: number[],
  ignoreStaples: boolean,
  maxMissing: number,
): Promise<MatchResult[]> {
  const { data, error } = await getSupabase().rpc('match_recipes', {
    p_ingredient_ids: ingredientIds,
    p_ignore_staples: ignoreStaples,
    p_max_missing: maxMissing,
  });
  if (error) fail(error, 'Eşleşen tarifler getirilemedi');
  return ((data ?? []) as MatchResult[]).map((r) => ({
    ...r,
    missing_names: r.missing_names ?? [],
  }));
}

// ---------------------------------------------------------------------------
// Görseller
// ---------------------------------------------------------------------------

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** JPEG blob'u yükler, depodaki yolunu döner ("<uuid>.jpg"). */
export async function uploadImage(blob: Blob): Promise<string> {
  const path = `${randomId()}.jpg`;
  const { error } = await getSupabase()
    .storage.from(IMAGE_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false });
  if (error) fail(error, 'Fotoğraf yüklenemedi');
  return path;
}

export async function removeImage(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from(IMAGE_BUCKET).remove([path]);
  if (error) fail(error, 'Fotoğraf silinemedi');
}

export function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return getSupabase().storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}
