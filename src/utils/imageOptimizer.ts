export interface OptimizedImageResult {
  blob: Blob;
  previewDataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

const MAX_DIMENSION_ITEM = 1080;
const MAX_DIMENSION_LOGO = 512;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للمعالجة.'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Resizes and compresses an uploaded image to WebP in the browser before upload.
 * Keeps free-tier storage & customer bandwidth minimal.
 */
export async function optimizeImageToWebP(
  file: File,
  variant: 'item' | 'logo' | 'cover' = 'item',
): Promise<OptimizedImageResult> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('يرجى اختيار صورة بصيغة JPG أو PNG أو WebP.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جدًا (الحد الأقصى 12 ميجابايت قبل الضغط).');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const maxDim = variant === 'logo' ? MAX_DIMENSION_LOGO : MAX_DIMENSION_ITEM;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('المتصفح لا يدعم معالجة الصور.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const quality = variant === 'logo' ? 0.88 : 0.80;
  let blob = await canvasToBlob(canvas, 'image/webp', quality);
  let mimeType = 'image/webp';

  if (!blob || blob.type !== 'image/webp') {
    blob = await canvasToBlob(canvas, 'image/jpeg', 0.82);
    mimeType = 'image/jpeg';
  }

  if (!blob) {
    throw new Error('فشل ضغط الصورة.');
  }

  const previewDataUrl = canvas.toDataURL(mimeType, quality);

  return {
    blob,
    previewDataUrl,
    mimeType,
    width,
    height,
    originalBytes: file.size,
    compressedBytes: blob.size,
  };
}

export function formatBytesKB(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}
