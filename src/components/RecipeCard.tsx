import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../lib/api';

const DIFF_COLOR: Record<string, string> = {
  Kolay: 'bg-olive-100 text-olive-600',
  Orta: 'bg-amber-100 text-amber-700',
  Zor: 'bg-red-100 text-red-700',
};

export function RecipeImage({ path, alt, className = '' }: { path: string | null; alt: string; className?: string }) {
  const url = imageUrl(path);
  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-brand-100 to-amber-50 text-5xl ${className}`} aria-hidden>
        🍽️
      </div>
    );
  }
  return <img src={url} alt={alt} loading="lazy" className={`object-cover ${className}`} />;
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
  return (
    <Link
      to={`/tarif/${id}`}
      className="card overflow-hidden group flex flex-col hover:shadow-md hover:-translate-y-0.5 transition"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <RecipeImage path={imagePath} alt={title} className="h-full w-full group-hover:scale-105 transition duration-300" />
        {category && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-stone-700">
            {category}
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col gap-2 flex-1">
        <h3 className="font-semibold text-stone-800 leading-snug">{title}</h3>
        {(time || difficulty) && (
          <div className="flex items-center gap-2 text-xs text-stone-500">
            {time && <span>⏱ {time}</span>}
            {difficulty && (
              <span className={`rounded-full px-2 py-0.5 font-medium ${DIFF_COLOR[difficulty] ?? 'bg-stone-100'}`}>
                {difficulty}
              </span>
            )}
          </div>
        )}
        {footer && <div className="mt-auto">{footer}</div>}
      </div>
    </Link>
  );
}
