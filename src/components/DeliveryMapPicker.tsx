import { useCallback, useState } from 'react';
import {
  ExternalLink,
  Link2,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { CustomerLocation } from '../types/menu';
import {
  ANNABA_AREAS,
  GeolocationFailureReason,
  parseLocationInput,
  requestCurrentPosition,
} from '../utils/geolocation';
import { isValidCoordinates, sanitizeExternalUrl } from '../utils/security';
import { LeafletSatelliteMap } from './LeafletSatelliteMap';

const DEFAULT_CENTER: CustomerLocation = { lat: 36.842, lng: 7.721 };

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface DeliveryMapPickerProps {
  value: CustomerLocation | null;
  onChange: (loc: CustomerLocation | null) => void;
  wilayaName?: string;
  onPlaceAddress?: (address: string) => void;
  label?: string;
  locateLabel?: string;
  helperText?: string;
  defaultExpanded?: boolean;
}

export function DeliveryMapPicker({
  value,
  onChange,
  wilayaName,
  onPlaceAddress,
  label = 'موقعك على خريطة الأقمار الصناعية (اختياري)',
  locateLabel = 'تحديد موقعي',
  helperText = 'ابحث عن أي عنوان أو بلدية في الجزائر، أو اضغط/اسحب الدبوس على صور الأقمار الصناعية لتحديد المبنى بدقة، أو الصق رابط الموقع.',
  defaultExpanded = false,
}: DeliveryMapPickerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsReason, setGpsReason] = useState<GeolocationFailureReason | null>(null);
  const [gpsHint, setGpsHint] = useState<string | null>(null);
  const [blockedInFrame, setBlockedInFrame] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);

  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const [cameraCenter, setCameraCenter] = useState<CustomerLocation>(value ?? DEFAULT_CENTER);
  const [cameraZoom, setCameraZoom] = useState<number>(value ? 17 : 13);
  const [cameraMoveNonce, setCameraMoveNonce] = useState<number>(0);

  const showAnnabaChips = !wilayaName || wilayaName.trim() === 'عنابة';

  const moveCameraTo = useCallback((loc: CustomerLocation, zoom: number) => {
    setCameraCenter(loc);
    setCameraZoom(zoom);
    setCameraMoveNonce((n) => n + 1);
  }, []);

  const handleLocateMe = useCallback(async () => {
    setLocating(true);
    setGpsError(null);
    setGpsReason(null);
    setGpsHint(null);
    setBlockedInFrame(false);

    const result = await requestCurrentPosition({ highAccuracy: true });
    if (result.ok) {
      moveCameraTo(result.location, result.accuracy === 'coarse' ? 16 : 18);
      onChange(result.location);
      if (result.accuracy === 'coarse') {
        setGpsHint('تم تحديد موقعك التقريبي — يمكنك سحب الدبوس لتحديد المبنى بدقة.');
      }
      setExpanded(true);
      setLocating(false);
      return;
    }

    setBlockedInFrame(result.reason === 'blocked_in_frame');
    setGpsReason(result.reason);
    setGpsError(result.message);
    setExpanded(true);
    setLocating(false);
  }, [moveCameraTo, onChange]);

  async function handleSearchSubmit() {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    setSearching(true);
    setSearchError(null);
    setSearchResults([]);

    try {
      const fullQuery =
        wilayaName && !q.includes(wilayaName) ? `${q} ${wilayaName} الجزائر` : `${q} الجزائر`;
      const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=dz&accept-language=ar&limit=5&q=${encodeURIComponent(fullQuery)}`;
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('search_failed');
      const data = (await res.json()) as NominatimResult[];
      if (!Array.isArray(data) || data.length === 0) {
        setSearchError('لم يتم العثور على نتائج — جرّب اسم البلدية أو اضغط مباشرة على الخريطة.');
      } else {
        setSearchResults(data);
      }
    } catch {
      setSearchError('تعذّر البحث الآن — يمكنك تحريك الخريطة وتثبيت الدبوس يدوياً.');
    } finally {
      setSearching(false);
    }
  }

  function handlePickSearchResult(item: NominatimResult) {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const loc: CustomerLocation = {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
    moveCameraTo(loc, 17);
    onChange(loc);
    setSearchResults([]);
    setSearchQuery('');
    setSearchError(null);
    setGpsError(null);
    onPlaceAddress?.(item.display_name);
  }

  function handleSelectArea(loc: CustomerLocation) {
    moveCameraTo(loc, 16);
    onChange(loc);
    setGpsError(null);
    setLinkError(null);
  }

  function applyLinkInput(raw: string) {
    const parsed = parseLocationInput(raw);
    if (!parsed) {
      setLinkError('الصق رابط خريطة يحتوي على الإحداثيات أو اكتب الإحداثيات مثل 36.7986, 7.7373');
      return;
    }
    moveCameraTo(parsed, 18);
    onChange(parsed);
    setLinkInput('');
    setLinkError(null);
    setGpsError(null);
    setExpanded(true);
  }

  const standaloneUrl =
    typeof window !== 'undefined' ? sanitizeExternalUrl(window.location.href) || '/' : '/';

  return (
    <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#181818] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-neutral-200">
          <MapPin className="h-3.5 w-3.5 text-[#f7e300] shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleLocateMe()}
            disabled={locating}
            data-testid="picker-locate-btn"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#f7e300] px-2.5 py-1.5 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-60 cursor-pointer"
          >
            <LocateFixed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{locating ? 'جاري التحديد...' : locateLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            data-testid="picker-toggle-map-btn"
            className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-bold text-neutral-200 hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
          >
            {expanded ? 'إخفاء الخريطة' : 'فتح الخريطة'}
          </button>
        </div>
      </div>

      {gpsHint && !gpsError && (
        <p
          role="status"
          className="rounded-md border border-emerald-500/35 bg-emerald-950/40 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200"
        >
          {gpsHint}
        </p>
      )}

      {gpsError && (
        <div
          role="status"
          data-testid="picker-gps-error"
          className="rounded-md bg-amber-950/60 border border-amber-500/35 px-2.5 py-2 text-[11px] font-medium text-amber-200 space-y-2"
        >
          <p className="leading-relaxed">{gpsError}</p>
          <div className="flex flex-wrap items-center gap-2">
            {(gpsReason === 'permission_denied' ||
              gpsReason === 'unavailable' ||
              gpsReason === 'timeout') && (
              <button
                type="button"
                disabled={locating}
                data-testid="picker-retry-gps-btn"
                onClick={() => void handleLocateMe()}
                className="inline-flex items-center gap-1 rounded bg-[#f7e300] px-2.5 py-1 text-[11px] font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-60 cursor-pointer"
              >
                <LocateFixed className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>إعادة طلب إذن الموقع</span>
              </button>
            )}
            {blockedInFrame && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded bg-[#f7e300] px-2 py-1 text-[11px] font-black text-[#0a0a0a] hover:bg-[#ffed29]"
              >
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>فتح في نافذة مستقلة لتفعيل GPS</span>
              </a>
            )}
          </div>
        </div>
      )}

      {isValidCoordinates(value) && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#f7e300]/30 bg-black/30 px-2.5 py-1.5 text-[11px]">
          <a
            href={`https://www.google.com/maps?q=${value.lat.toFixed(6)},${value.lng.toFixed(6)}`}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="picker-selected-coords"
            className="text-[#f7e300] font-bold hover:underline truncate tabular-nums"
            dir="ltr"
          >
            {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
          </a>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="إزالة الموقع المحدد"
            className="text-neutral-400 hover:text-red-400 cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {expanded && (
        <div className="space-y-2.5">
          {/* Free Algeria search via OpenStreetMap Nominatim (no API key) */}
          <div className="relative space-y-1">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#f7e300]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  data-testid="picker-search-input"
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleSearchSubmit();
                    } else if (e.key === 'Escape') {
                      setSearchResults([]);
                    }
                  }}
                  placeholder={
                    wilayaName
                      ? `ابحث عن شارع أو حي في ${wilayaName} أو أي ولاية...`
                      : 'ابحث عن أي حي أو بلدية في الجزائر...'
                  }
                  aria-label="البحث عن موقع في الجزائر"
                  className="w-full rounded-lg border border-white/20 bg-[#121212] py-2 pr-8 pl-3 text-xs text-white placeholder:text-neutral-400 focus:border-[#f7e300] focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={searching || searchQuery.trim().length < 2}
                onClick={() => void handleSearchSubmit()}
                data-testid="picker-search-btn"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#f7e300] px-3 py-2 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] disabled:opacity-50 cursor-pointer shrink-0"
              >
                {searching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <span>بحث</span>
                )}
              </button>
            </div>

            {searchError && (
              <p role="status" className="text-[11px] text-amber-300">
                {searchError}
              </p>
            )}

            {searchResults.length > 0 && (
              <ul
                role="listbox"
                data-testid="picker-search-results"
                className="absolute inset-x-0 top-full z-[500] mt-1 max-h-48 overflow-y-auto rounded-lg border border-[#f7e300]/35 bg-[#121212] shadow-2xl divide-y divide-white/10"
              >
                {searchResults.map((item) => (
                  <li key={item.place_id}>
                    <button
                      type="button"
                      role="option"
                      onClick={() => handlePickSearchResult(item)}
                      className="w-full flex items-start gap-2 px-3 py-2 text-right text-xs text-neutral-100 hover:bg-[#f7e300]/15 hover:text-[#f7e300] cursor-pointer"
                    >
                      <MapPin
                        className="h-3.5 w-3.5 text-[#f7e300] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="leading-snug">{item.display_name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <LeafletSatelliteMap
            center={cameraCenter}
            zoom={cameraZoom}
            pin={value}
            interactive
            draggablePin
            moveNonce={cameraMoveNonce}
            heightClassName="h-64"
            onSelectLocation={(loc) => {
              onChange(loc);
              setGpsError(null);
            }}
            testId="picker-leaflet-satellite-map"
          />

          {showAnnabaChips && (
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-neutral-300">
                اختيار سريع لمناطق عنابة:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ANNABA_AREAS.map((area) => {
                  const isSelected =
                    value &&
                    Math.abs(value.lat - area.location.lat) < 0.002 &&
                    Math.abs(value.lng - area.location.lng) < 0.002;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      data-testid={`picker-area-${area.id}`}
                      onClick={() => handleSelectArea(area.location)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                          : 'border-white/15 bg-[#121212] text-neutral-300 hover:border-[#f7e300]/60 hover:text-[#f7e300]'
                      }`}
                    >
                      {area.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Paste map link or coordinates */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-neutral-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  dir="ltr"
                  data-testid="picker-link-input"
                  value={linkInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyLinkInput(linkInput);
                    }
                  }}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setLinkInput(nextVal);
                    setLinkError(null);
                    const auto = parseLocationInput(nextVal);
                    if (auto) {
                      moveCameraTo(auto, 18);
                      onChange(auto);
                    }
                  }}
                  placeholder="https://maps.google.com/?q=36.798,7.737"
                  aria-label="رابط خرائط جوجل أو الإحداثيات"
                  className="w-full rounded-md border border-white/15 bg-[#121212] py-1.5 pr-8 pl-2.5 text-[11px] text-white text-right placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => applyLinkInput(linkInput)}
                data-testid="picker-link-apply-btn"
                className="rounded-md border border-[#f7e300]/60 bg-[#1c1908] px-2.5 py-1.5 text-[11px] font-black text-[#f7e300] hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer shrink-0"
              >
                تثبيت
              </button>
            </div>
            {linkError && <p className="text-[11px] text-amber-300">{linkError}</p>}
          </div>

          <p className="text-[11px] text-neutral-400">{helperText}</p>
        </div>
      )}
    </div>
  );
}
