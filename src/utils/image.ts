const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8MB

/**
 * Compresses a user-selected raster image file into a lightweight JPEG data URL.
 * Explicitly blocks SVG uploads (potential embedded script / XSS) and oversized files.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 640,
  quality = 0.78
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('يرجى اختيار صورة صالحة بصيغة JPG أو PNG أو WEBP أو GIF فقط (ملفات SVG غير مسموحة لأسباب أمنية).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('حجم الصورة كبير جداً (الحد الأقصى 8 ميغابايت).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('تعذرت قراءة الصورة المختارة.'));
    reader.readAsDataURL(file);
  });

  // Load into an Image element and resize onto a canvas
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('تعذر تحميل الصورة المختارة.'));
    el.src = rawDataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذرت معالجة الصورة في المتصفح.');
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}
