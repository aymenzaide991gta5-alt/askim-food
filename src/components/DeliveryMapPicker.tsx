import { MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  MapMouseEvent,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Link2, LocateFixed, MapPin, Minus, Plus, X } from 'lucide-react';
import { CustomerLocation } from '../types/menu';
import {
  ANNABA_AREAS,
  latLngToMercatorWorld,
  parseLocationInput,
  pixelClickOnMapToLatLng,
  requestCurrentPosition,
} from '../utils/geolocation';

const DEFAULT_CENTER: CustomerLocation = { lat: 36.842, lng: 7.721 };
const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

interface DeliveryMapPickerProps {
  value: CustomerLocation | null;
  onChange: (loc: CustomerLocation | null) => void;
  label?: string;
  locateLabel?: string;
  helperText?: string;
  defaultExpanded?: boolean;
}

function MapCameraSync({ center, zoom }: { center: CustomerLocation; zoom: number }) {
  const map = useMap();
  const lat = center.lat;
  const lng = center.lng;
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
    map.setZoom(zoom);
  }, [map, lat, lng, zoom]);
  return null;
}

interface OsmInteractivePickerProps {
  center: CustomerLocation;
  zoom: number;
  pin: CustomerLocation | null;
  onSelect: (loc: CustomerLocation) => void;
  onZoomChange: (nextZoom: number) => void;
}

function OsmInteractivePicker({
  center,
  zoom,
  pin,
  onSelect,
  onZoomChange,
}: OsmInteractivePickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tilesFailed, setTilesFailed] = useState(0);

  const centerWorld = useMemo(
    () => latLngToMercatorWorld(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom]
  );

  const tileCount = Math.pow(2, zoom);
  const baseTileX = Math.floor(centerWorld.x / 256);
  const baseTileY = Math.floor(centerWorld.y / 256);

  const tiles = useMemo(() => {
    const items: Array<{ key: string; url: string; leftPx: number; topPx: number }> = [];
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const ty = baseTileY + dy;
        if (ty < 0 || ty >= tileCount) continue;
        const rawTx = baseTileX + dx;
        const tx = ((rawTx % tileCount) + tileCount) % tileCount;
        items.push({
          key: `${zoom}-${rawTx}-${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`,
          leftPx: rawTx * 256 - centerWorld.x,
          topPx: ty * 256 - centerWorld.y,
        });
      }
    }
    return items;
  }, [baseTileX, baseTileY, centerWorld.x, centerWorld.y, tileCount, zoom]);

  const pinOffset = useMemo(() => {
    if (!pin) return null;
    const p = latLngToMercatorWorld(pin.lat, pin.lng, zoom);
    return {
      leftPx: p.x - centerWorld.x,
      topPx: p.y - centerWorld.y,
    };
  }, [centerWorld.x, centerWorld.y, pin, zoom]);

  function handleClick(e: MouseEvent<HTMLDivElement>) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;
    const loc = pixelClickOnMapToLatLng(center, zoom, rect.width, rect.height, offsetX, offsetY);
    onSelect(loc);
  }

  return (
    <div className="space-y-1.5">
      <div
        ref={containerRef}
        role="application"
        aria-label="خريطة تفاعلية لتحديد الموقع بالضغط"
        data-testid="osm-interactive-map"
        onClick={handleClick}
        className="relative h-56 w-full overflow-hidden rounded-lg border border-white/15 bg-[#10151c] cursor-crosshair select-none"
      >
        {/* Subtle coordinate grid backdrop if tiles are loading/blocked */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(247,227,0,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(247,227,0,0.22) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />

        {/* OpenStreetMap tiles */}
        {tilesFailed < 8 &&
          tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.url}
              alt=""
              draggable={false}
              onError={() => setTilesFailed((c) => c + 1)}
              className="pointer-events-none absolute h-[256px] w-[256px] max-w-none opacity-90 brightness-95 contrast-105"
              style={{
                left: `calc(50% + ${tile.leftPx}px)`,
                top: `calc(50% + ${tile.topPx}px)`,
              }}
            />
          ))}

        {/* Quick Annaba district markers rendered directly on map */}
        {ANNABA_AREAS.map((area) => {
          const areaWorld = latLngToMercatorWorld(area.location.lat, area.location.lng, zoom);
          const dx = areaWorld.x - centerWorld.x;
          const dy = areaWorld.y - centerWorld.y;
          return (
            <button
              key={area.id}
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                onSelect(area.location);
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-md border border-black/60 bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-[#f7e300] shadow-md hover:bg-[#f7e300] hover:text-black cursor-pointer whitespace-nowrap"
              style={{
                left: `calc(50% + ${dx}px)`,
                top: `calc(50% + ${dy}px)`,
              }}
            >
              {area.name}
            </button>
          );
        })}

        {/* Selected yellow pin */}
        {pinOffset && (
          <div
            aria-hidden="true"
            data-testid="osm-selected-pin"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]"
            style={{
              left: `calc(50% + ${pinOffset.leftPx}px)`,
              top: `calc(50% + ${pinOffset.topPx}px)`,
            }}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0a0a0a] bg-[#f7e300] text-[#0a0a0a] shadow-lg">
              <MapPin className="h-4 w-4 fill-[#0a0a0a]/20" />
            </span>
          </div>
        )}

        {/* Zoom controls */}
        <div
          className="absolute top-2 left-2 z-20 flex flex-col gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="تكبير الخريطة"
            onClick={() => onZoomChange(Math.min(17, zoom + 1))}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-[#0a0a0a]/90 text-white hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="تصغير الخريطة"
            onClick={() => onZoomChange(Math.max(11, zoom - 1))}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-white/20 bg-[#0a0a0a]/90 text-white hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <span className="pointer-events-none absolute bottom-1.5 right-2 rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-neutral-200">
          اضغط في أي مكان على الخريطة لتثبيت الموقع
        </span>
      </div>
    </div>
  );
}

export function DeliveryMapPicker({
  value,
  onChange,
  label = 'موقعك على خرائط جوجل (اختياري)',
  locateLabel = 'تحديد موقعي',
  helperText = 'انقر على الخريطة، أو اختر منطقتك، أو الصق رابط خرائط جوجل لتثبيت الموقع بدقة.',
  defaultExpanded = false,
}: DeliveryMapPickerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [blockedInFrame, setBlockedInFrame] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [cameraCenter, setCameraCenter] = useState<CustomerLocation>(value ?? DEFAULT_CENTER);
  const [cameraZoom, setCameraZoom] = useState<number>(value ? 15 : 12);

  useEffect(() => {
    if (value) {
      setCameraCenter(value);
    }
  }, [value]);

  const handleLocateMe = useCallback(async () => {
    setLocating(true);
    setGpsError(null);
    setBlockedInFrame(false);

    const result = await requestCurrentPosition({ highAccuracy: true });
    if (result.ok) {
      setCameraCenter(result.location);
      setCameraZoom(16);
      onChange(result.location);
      setExpanded(true);
      setLocating(false);
      return;
    }

    setBlockedInFrame(result.reason === 'blocked_in_frame');
    setGpsError(result.message);
    setExpanded(true);
    setLocating(false);
  }, [onChange]);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      const latLng = e.detail.latLng;
      if (!latLng) return;
      const next: CustomerLocation = {
        lat: Number(latLng.lat.toFixed(6)),
        lng: Number(latLng.lng.toFixed(6)),
      };
      onChange(next);
      setGpsError(null);
    },
    [onChange]
  );

  const handleMarkerDragEnd = useCallback(
    (e: { latLng?: { lat: () => number; lng: () => number } | null }) => {
      if (!e.latLng) return;
      onChange({
        lat: Number(e.latLng.lat().toFixed(6)),
        lng: Number(e.latLng.lng().toFixed(6)),
      });
    },
    [onChange]
  );

  function handleSelectArea(loc: CustomerLocation) {
    setCameraCenter(loc);
    setCameraZoom(14);
    onChange(loc);
    setGpsError(null);
    setLinkError(null);
  }

  function applyLinkInput(raw: string) {
    const parsed = parseLocationInput(raw);
    if (!parsed) {
      setLinkError('الصق رابط خرائط جوجل يحتوي على الإحداثيات أو اكتب الإحداثيات مثل 36.7986, 7.7373');
      return;
    }
    setCameraCenter(parsed);
    setCameraZoom(16);
    onChange(parsed);
    setLinkInput('');
    setLinkError(null);
    setGpsError(null);
    setExpanded(true);
  }

  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '/';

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

      {gpsError && (
        <div
          role="status"
          data-testid="picker-gps-error"
          className="rounded-md bg-amber-950/60 border border-amber-500/35 px-2.5 py-2 text-[11px] font-medium text-amber-200 space-y-1.5"
        >
          <p>{gpsError}</p>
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
      )}

      {value && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#f7e300]/30 bg-black/30 px-2.5 py-1.5 text-[11px]">
          <a
            href={`https://www.google.com/maps?q=${value.lat},${value.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="picker-selected-coords"
            className="text-[#f7e300] font-bold hover:underline truncate tabular-nums"
            dir="ltr"
          >
            {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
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
          {MAPS_API_KEY ? (
            <div className="h-56 w-full overflow-hidden rounded-lg border border-white/15">
              <APIProvider apiKey={MAPS_API_KEY} language="ar" region="DZ">
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  defaultCenter={cameraCenter}
                  defaultZoom={cameraZoom}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  mapTypeControl={false}
                  streetViewControl={false}
                  onClick={handleMapClick}
                  className="h-full w-full"
                >
                  <MapCameraSync center={cameraCenter} zoom={cameraZoom} />
                  {value && (
                    <AdvancedMarker
                      position={value}
                      draggable
                      onDragEnd={handleMarkerDragEnd}
                      title="موقع التوصيل"
                    >
                      <Pin
                        background="#f7e300"
                        borderColor="#0a0a0a"
                        glyphColor="#0a0a0a"
                      />
                    </AdvancedMarker>
                  )}
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <OsmInteractivePicker
              center={cameraCenter}
              zoom={cameraZoom}
              pin={value}
              onSelect={(loc) => {
                setCameraCenter(loc);
                onChange(loc);
                setGpsError(null);
              }}
              onZoomChange={setCameraZoom}
            />
          )}

          {/* Quick Annaba Communes */}
          <div className="space-y-1">
            <p className="text-[11px] font-bold text-neutral-300">
              أو اختر المنطقة مباشرة (عنابة):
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

          {/* Paste Google Maps link or coordinates */}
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
                      setCameraCenter(auto);
                      setCameraZoom(16);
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
