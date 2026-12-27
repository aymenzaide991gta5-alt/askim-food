import { useEffect } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Phone, X } from 'lucide-react';
import { BranchInfo } from '../types/menu';
import { getBranchPhones } from '../utils/analytics';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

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

  const loc = branch.location ?? null;
  const mapsUrl = loc
    ? `https://www.google.com/maps/dir/?api=1&destination=${loc.lat.toFixed(6)},${loc.lng.toFixed(6)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Askim Food ${branch.name} ${branch.address} Algeria`)}`;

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
                  href={`tel:${phone}`}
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
          MAPS_API_KEY ? (
            <div className="h-72 w-full overflow-hidden rounded-xl border border-white/15">
              <APIProvider apiKey={MAPS_API_KEY} language="ar" region="DZ">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={loc}
                  defaultZoom={16}
                  gestureHandling="greedy"
                  mapTypeControl
                  streetViewControl={false}
                  fullscreenControl={false}
                  className="h-full w-full"
                >
                  <AdvancedMarker position={loc} title={`Askim Food - ${branch.name}`}>
                    <Pin
                      background="#f7e300"
                      borderColor="#0a0a0a"
                      glyphColor="#0a0a0a"
                    />
                  </AdvancedMarker>
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="h-64 w-full overflow-hidden rounded-xl border border-white/15 bg-[#1a1a1a]">
                <iframe
                  title={`خريطة فرع ${branch.name}`}
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${(loc.lng - 0.008).toFixed(6)}%2C${(loc.lat - 0.006).toFixed(6)}%2C${(loc.lng + 0.008).toFixed(6)}%2C${(loc.lat + 0.006).toFixed(6)}&layer=mapnik&marker=${loc.lat.toFixed(6)}%2C${loc.lng.toFixed(6)}`}
                  className="h-full w-full border-0"
                  loading="lazy"
                />
              </div>
              <p dir="ltr" className="text-center text-xs text-[#f7e300] tabular-nums">
                {loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}
              </p>
            </div>
          )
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
