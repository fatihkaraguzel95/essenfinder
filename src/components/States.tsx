import type { ReactNode } from 'react';

export function Spinner({ label = 'Yükleniyor…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-stone-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({
  icon = '🥣',
  title,
  children,
}: {
  icon?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="card p-8 text-center">
      <div className="text-4xl mb-2" aria-hidden>
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-stone-700">{title}</h3>
      {children && <div className="mt-2 text-sm text-stone-500">{children}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex flex-wrap items-center gap-3" role="alert">
      <span className="flex-1">⚠️ {message}</span>
      {onRetry && (
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Tekrar dene
        </button>
      )}
    </div>
  );
}
