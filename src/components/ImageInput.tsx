import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { firstImageFile, resizeImage } from '../lib/image';
import { useI18n } from '../i18n';

export type ImageValue =
  | { kind: 'none' }
  | { kind: 'existing'; path: string; url: string }
  | { kind: 'new'; blob: Blob; previewUrl: string };

interface Props {
  value: ImageValue;
  onChange: (value: ImageValue) => void;
}

/** Sürükle-bırak / tıkla / panodan yapıştır ile fotoğraf seçimi; seçilen görsel 1600px JPEG'e küçültülür. */
export default function ImageInput({ value, onChange }: Props) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const blob = await resizeImage(file, 1600, 0.85);
      const prev = valueRef.current;
      if (prev.kind === 'new') URL.revokeObjectURL(prev.previewUrl);
      onChange({ kind: 'new', blob, previewUrl: URL.createObjectURL(blob) });
    } catch (e) {
      setError(e instanceof Error ? e.message : t('image.failed'));
    } finally {
      setBusy(false);
    }
  };

  // Sayfanın herhangi bir yerinde panodan görsel yapıştırma (metin yapıştırmayı engellemez)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = firstImageFile(e.clipboardData?.items);
      if (file) {
        e.preventDefault();
        void handleFile(file);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bileşen kalkarken önizleme URL'sini serbest bırak
  useEffect(
    () => () => {
      const v = valueRef.current;
      if (v.kind === 'new') URL.revokeObjectURL(v.previewUrl);
    },
    [],
  );

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    void handleFile(firstImageFile(e.dataTransfer.files) ?? firstImageFile(e.dataTransfer.items));
  };

  const preview = value.kind === 'existing' ? value.url : value.kind === 'new' ? value.previewUrl : null;

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={0}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`relative flex aspect-[16/9] w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
          dragOver ? 'border-brand-500 bg-brand-50' : 'border-line bg-muted hover:border-brand-300 hover:bg-brand-50/50'
        }`}
        aria-label={t('image.select')}
      >
        {preview ? (
          <img src={preview} alt={t('image.previewAlt')} className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center p-4 text-center text-stone-600">
            <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-white text-brand-700 shadow-soft">
              <ImagePlus className="h-7 w-7" aria-hidden />
            </span>
            <p className="font-semibold text-stone-800">{t('image.drop')}</p>
            <p className="mt-1 text-sm">{t('image.hint')}</p>
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-white/80 text-sm font-semibold text-stone-800">
            <Loader2 className="h-5 w-5 animate-spin text-brand-700" aria-hidden />
            {t('image.preparing')}
          </div>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
      {preview && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            {t('image.change')}
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={() => {
              if (value.kind === 'new') URL.revokeObjectURL(value.previewUrl);
              onChange({ kind: 'none' });
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            {t('image.remove')}
          </button>
          {value.kind === 'new' && (
            <span className="self-center text-sm tabular-nums text-stone-600">{Math.round(value.blob.size / 1024)} KB</span>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
