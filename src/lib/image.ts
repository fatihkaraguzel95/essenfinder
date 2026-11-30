/**
 * Görseli tarayıcıda yeniden boyutlandırıp JPEG'e çevirir.
 * Uzun kenar en fazla `maxSize` piksel olur; küçük görseller büyütülmez.
 */
export async function resizeImage(
  file: Blob,
  maxSize = 1600,
  quality = 0.85,
): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Lütfen bir görsel dosyası seçin.');
  }
  const source = await loadImage(file);
  try {
    const { width, height } = source;
    if (!width || !height) throw new Error('Görsel okunamadı.');
    const scale = Math.min(1, maxSize / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Tarayıcınız görsel işlemeyi desteklemiyor.');
    // Şeffaf PNG'ler için beyaz zemin
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source.drawable, 0, 0, w, h);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Görsel dönüştürülemedi.'))),
        'image/jpeg',
        quality,
      );
    });
  } finally {
    source.close();
  }
}

interface LoadedImage {
  drawable: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function loadImage(file: Blob): Promise<LoadedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      // EXIF yönünü uygula (telefon fotoğrafları)
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { drawable: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // Bazı formatlar (ör. eski Safari) için <img> ile dene
    }
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Görsel açılamadı. Desteklenmeyen bir format olabilir.'));
      el.src = objectUrl;
    });
    return {
      drawable: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (e) {
    URL.revokeObjectURL(objectUrl);
    throw e;
  }
}

/** Panodaki/sürüklenen öğelerden ilk görsel dosyasını bulur. */
export function firstImageFile(items: DataTransferItemList | FileList | null | undefined): File | null {
  if (!items) return null;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (!it) continue;
    if (it instanceof File) {
      if (it.type.startsWith('image/')) return it;
    } else if (it.kind === 'file' && it.type.startsWith('image/')) {
      const f = it.getAsFile();
      if (f) return f;
    }
  }
  return null;
}
