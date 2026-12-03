import { Clock, CookingPot } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../lib/api';
import { useI18n } from '../i18n';

const DIFF_STYLE: Record<string, string> = {
  Kolay: 'bg-herb-50 text-herb-800 ring-herb-200',
  Orta: 'bg-amber-50 text-amber-800 ring-amber-200',
  Zor: 'bg-red-50 text-red-800 ring-red-200',
};

export function RecipeImage({ path, alt, className = '' }: { path: string | null; alt: string; className?: string }) {
  const url = imageUrl(path);
  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-brand-100 via-brand-50 to-amber-50 ${className}`} aria-hidden>
        <CookingPot className="h-12 w-12 text-brand-300" strokeWidth={1.5} />
      </div>
    );
  }
  return <img src={url} alt={alt} loading="lazy" decoding="async" className={`object-cover ${className}`} />;
}

export function DifficultyBadge({ value }: { value: string }) {
  const { difficultyLabel } = useI18n();
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${DIFF_STYLE[value] ?? 'bg-muted text-stone-700 ring-line'}`}>
      {difficultyLabel(value)}
    </span>
  );
}

export default function RecipeCard({
  id,
  title,
  imagePath,
  time,
  difficulty,
  category,
  footer,
}: {
  id: number;
  title: string;
  imagePath: string | null;
  time?: string | null;
  difficulty?: string | null;
  category?: string | null;
  footer?: ReactNode;
}) {
  const { recipeCategoryLabel } = useI18n();
  return (
    <Link
      to={`/tarif/${id}`}
      className="card group flex flex-col overflow-hidden transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <RecipeImage path={imagePath} alt={title} className="h-full w-full transition duration-300 ease-out group-hover:scale-[1.04]" />
        {category && (
          <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-stone-800 shadow-sm">
            {recipeCategoryLabel(category)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <h3 className="text-lg font-bold leading-snug text-stone-900 group-hover:text-brand-800">{title}</h3>
        {(time || difficulty) && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600">
            {time && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-4 w-4" aria-hidden />
                {time}
              </span>
            )}
            {difficulty && <DifficultyBadge value={difficulty} />}
          </div>
        )}
        {footer && <div className="mt-auto pt-1">{footer}</div>}
      </div>
    </Link>
  );
}
