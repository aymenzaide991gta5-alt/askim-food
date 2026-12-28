import { useEffect } from 'react';
import { ExternalLink, MapPin, Phone, X } from 'lucide-react';
import { BranchInfo } from '../types/menu';
import { getBranchPhones } from '../utils/analytics';
import { isValidCoordinates, sanitizeExternalUrl, sanitizeTelHref } from '../utils/security';
import { LeafletSatelliteMap } from './LeafletSatelliteMap';

interface BranchMapModalProps {
  branch: BranchInfo | null;
  onClose: () => void;
}

export function BranchMapModal({ branch, onClose }: BranchMapModalProps) {
  useEffect(() => {
    if (!branch) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [branch, onClose]);

  if (!branch) return null;

  const loc = isValidCoordinates(branch.location) ? branch.location : null;
  const mapsUrl = sanitizeExternalUrl(
    loc
      ? `https://www.google.com/maps/dir/?api=1&destination=${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Askim Food ${branch.name} ${branch.address} Algeria`)}`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="branch-map-title"
      data-testid="branch-map-modal"
      onClick={onClose}
    >
      <div
        className="filter-panel-enter w-full max-w-lg rounded-2xl border border-[#f7e300]/45 bg-[#141414] p-5 text-white shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-[#f7e300] shrink-0" aria-hidden="true" />
              <h2 id="branch-map-title" className="text-lg font-black text-white truncate">
                فرع {branch.name}
              </h2>
            </div>
            <p className="text-xs text-neutral-300 mt-1">{branch.address}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              {getBranchPhones(branch).map((phone) => (
                <a
                  key={phone}
                  dir="ltr"
                  href={sanitizeTelHref(phone) || undefined}
                  className="inline-flex items-center gap-1.5 font-latin text-sm font-bold text-[#f7e300] hover:underline tabular-nums"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {phone}
                </a>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق خريطة الفرع"
            data-testid="branch-map-close"
            className="rounded-lg p-2 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {loc ? (
          <LeafletSatelliteMap
            center={loc}
            zoom={17}
            pin={loc}
            interactive={false}
            draggablePin={false}
            pinTitle={`Askim Food - ${branch.name}`}
            heightClassName="h-72"
            testId="branch-leaflet-satellite-map"
          />
        ) : (
          <div className="rounded-xl border border-dashed border-white/20 bg-[#1a1a1a] p-6 text-center space-y-1.5">
            <p className="text-sm font-bold text-white">لم يُحدد موقع هذا الفرع بعد على الخريطة</p>
            <p className="text-xs text-neutral-400">
              يمكن لصاحب المطعم تحديد نقطة الوقوف داخل المحل من لوحة الإدارة.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {loc ? (
            <span dir="ltr" className="text-[11px] text-neutral-400 tabular-nums">
              {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
            </span>
          ) : (
            <span />
          )}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#f7e300] px-4 py-2 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29]"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loc ? 'الاتجاهات في خرائط جوجل' : 'فتح في خرائط جوجل'}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
