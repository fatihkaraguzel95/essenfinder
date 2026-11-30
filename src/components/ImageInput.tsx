import { useEffect, useRef, useState, type DragEvent } from 'react';
import { firstImageFile, resizeImage } from '../lib/image';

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
      setError(e instanceof Error ? e.message : 'Görsel işlenemedi');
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
        className={`relative flex aspect-[16/9] w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition ${
          dragOver ? 'border-brand-500 bg-brand-50' : 'border-stone-300 bg-stone-50 hover:border-brand-300'
        }`}
        aria-label="Fotoğraf seç"
      >
        {preview ? (
          <img src={preview} alt="Tarif fotoğrafı önizleme" className="h-full w-full object-cover" />
        ) : (
          <div className="text-center text-stone-500 p-4">
            <div className="text-4xl mb-1" aria-hidden>
              📷
            </div>
            <p className="font-medium">Fotoğrafı sürükleyip bırakın, tıklayın ya da yapıştırın (Ctrl+V)</p>
            <p className="text-xs mt-1">Otomatik olarak 1600 px JPEG'e küçültülür</p>
          </div>
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-medium text-stone-700">
            Görsel hazırlanıyor…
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
        <div className="flex gap-2">
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
            Değiştir
          </button>
          <button
            type="button"
            className="btn-ghost text-red-700"
            onClick={() => {
              if (value.kind === 'new') URL.revokeObjectURL(value.previewUrl);
              onChange({ kind: 'none' });
            }}
          >
            Fotoğrafı kaldır
          </button>
          {value.kind === 'new' && (
            <span className="self-center text-xs text-stone-500">{Math.round(value.blob.size / 1024)} KB</span>
          )}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
