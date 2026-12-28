import { ChangeEvent, useId, useState } from 'react';
import { ImageOff, Plus, RefreshCw } from 'lucide-react';
import { compressImageFileToDataUrl } from '../utils/image';
import { sanitizeImageSrc } from '../utils/security';

interface ImageUploadFieldProps {
  value: string;
  onChange: (dataUrl: string) => void;
  onError?: (msg: string) => void;
  label?: string;
  compact?: boolean;
  circular?: boolean;
}

export function ImageUploadField({
  value,
  onChange,
  onError,
  label = 'إضافة صورة',
  compact = false,
  circular = false,
}: ImageUploadFieldProps) {
  const inputId = useId();
  const [loading, setLoading] = useState(false);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input value so picking the same image again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setLoading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onChange(dataUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر تحميل الصورة المختارة.';
      onError?.(message);
    } finally {
      setLoading(false);
    }
  }

  const shapeClass = circular ? 'rounded-full' : 'rounded-xl';
  const boxSizeClass = compact ? 'h-14 w-14' : 'h-20 w-20';

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="sr-only"
      />

      {value ? (
        <div className="flex items-center gap-3">
          <div
            className={`${boxSizeClass} ${shapeClass} shrink-0 overflow-hidden border-2 border-[#f7e300]/75 bg-[#101010]`}
          >
            <img
              src={sanitizeImageSrc(value)}
              alt="معاينة الصورة المختارة"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor={inputId}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-bold text-white hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{loading ? 'جاري التحميل...' : 'تغيير الصورة'}</span>
            </label>
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-900/60 cursor-pointer"
            >
              <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>حذف الصورة</span>
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          data-testid="gallery-upload-trigger"
          className={`inline-flex items-center gap-2.5 rounded-xl border border-dashed border-[#f7e300]/60 bg-[#1d1d1d] px-3.5 py-2.5 text-xs sm:text-sm font-bold text-[#f7e300] transition-colors hover:border-[#f7e300] hover:bg-[#252525] cursor-pointer ${
            loading ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          <span
            className={`flex ${compact ? 'h-8 w-8' : 'h-10 w-10'} ${shapeClass} shrink-0 items-center justify-center bg-[#f7e300] text-[#0a0a0a]`}
          >
            <Plus className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} stroke-[2.8]`} aria-hidden="true" />
          </span>
          <span className="flex flex-col text-right">
            <span>{loading ? 'جاري تجهيز الصورة...' : label}</span>
            <span className="text-[11px] font-medium text-neutral-400">
              اختر من المعرض أو الجهاز
            </span>
          </span>
        </label>
      )}
    </div>
  );
}
