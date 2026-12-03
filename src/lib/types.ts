export type Difficulty = 'Kolay' | 'Orta' | 'Zor';

export const DIFFICULTIES: readonly Difficulty[] = ['Kolay', 'Orta', 'Zor'];

export interface IngredientCategory {
  id: number;
  name: string;
  name_de: string | null;
  sort_order: number;
}

export interface Ingredient {
  id: number;
  name: string;
  name_de: string | null;
  category_id: number | null;
  is_staple: boolean;
}

export interface RecipeSummary {
  id: number;
  title: string;
  description: string | null;
  image_path: string | null;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  difficulty: Difficulty | null;
  category: string | null;
  created_at: string;
}

export interface Recipe extends RecipeSummary {
  steps: string | null;
  created_by: string | null;
  updated_at: string;
}

export interface RecipeIngredient {
  ingredient_id: number;
  amount: string | null;
  unit: string | null;
  note: string | null;
  is_optional: boolean;
  sort_order: number;
  ingredient: Ingredient;
}

export interface RecipeWithIngredients extends Recipe {
  ingredients: RecipeIngredient[];
}

/** Kaydetme için tarif alanları. */
export interface RecipeInput {
  title: string;
  description: string | null;
  steps: string | null;
  image_path: string | null;
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  difficulty: Difficulty | null;
  category: string | null;
}

export interface RecipeIngredientInput {
  ingredient_id: number;
  amount: string | null;
  unit: string | null;
  note: string | null;
  is_optional: boolean;
}

export interface MatchResult {
  recipe_id: number;
  title: string;
  image_path: string | null;
  total_required: number;
  matched: number;
  missing: number;
  missing_names: string[];
}

export const RECIPE_CATEGORIES = [
  'Kahvaltı',
  'Çorba',
  'Ana Yemek',
  'Et Yemeği',
  'Tavuk',
  'Balık',
  'Sebze Yemeği',
  'Zeytinyağlı',
  'Bakliyat',
  'Pilav',
  'Makarna',
  'Hamur İşi',
  'Salata',
  'Meze',
  'Tatlı',
  'Atıştırmalık',
  'İçecek',
] as const;
