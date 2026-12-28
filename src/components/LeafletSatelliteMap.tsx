import { useCallback, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Satellite } from 'lucide-react';
import { CustomerLocation } from '../types/menu';

const ESRI_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS_URL =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

/**
 * Exact SVG teardrop pin whose tip coordinate sits precisely at (17, 43)
 * matching `iconSize: [34, 44]` and `iconAnchor: [17, 43]`.
 * Zero CSS translate/rotate hacks -> zero drift across every zoom level (5..20).
 */
function createAskimPinIcon() {
  return L.divIcon({
    className: 'askim-leaflet-pin',
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="44" viewBox="0 0 34 44" style="display:block;overflow:visible;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.65));">
  <ellipse cx="17" cy="43" rx="5" ry="2.2" fill="rgba(0,0,0,0.45)" />
  <path d="M17 1.5C8.99 1.5 2.5 7.99 2.5 16c0 10.35 12.15 24.45 13.78 26.28a1 1 0 0 0 1.44 0C19.35 40.45 31.5 26.35 31.5 16 31.5 7.99 25.01 1.5 17 1.5Z" fill="#f7e300" stroke="#0a0a0a" stroke-width="2.5" stroke-linejoin="round" />
  <circle cx="17" cy="15.5" r="6" fill="#0a0a0a" />
  <circle cx="17" cy="15.5" r="2.2" fill="#f7e300" />
</svg>`,
    iconSize: [34, 44],
    iconAnchor: [17, 43],
    popupAnchor: [0, -40],
  });
}

interface LeafletSatelliteMapProps {
  center: CustomerLocation;
  zoom: number;
  pin: CustomerLocation | null;
  interactive?: boolean;
  draggablePin?: boolean;
  moveNonce?: number;
  pinTitle?: string;
  heightClassName?: string;
  onSelectLocation?: (loc: CustomerLocation) => void;
  testId?: string;
}

/**
 * Free, zero-API-key Leaflet map locked to Esri World Imagery Satellite tiles.
 * - Isolated to `dir="ltr"` so RTL Arabic pages never shift pins, drag deltas, or zoom anchors.
 * - Exact pixel-anchored SVG pin (`[17, 43]`) locks permanently onto the selected rooftop across all zoom levels.
 * - `maxNativeZoom: 18` + `maxZoom: 20` avoids Esri's grey missing-tile error when zooming deeply in Algeria.
 * - Tuned inertia, fractional zoom (`zoomSnap: 0.25`), and `keepBuffer: 4` provide silky-smooth panning & zooming.
 */
export function LeafletSatelliteMap({
  center,
  zoom,
  pin,
  interactive = true,
  draggablePin = true,
  moveNonce = 0,
  pinTitle = 'الموقع المحدد',
  heightClassName = 'h-64',
  onSelectLocation,
  testId = 'leaflet-satellite-map',
}: LeafletSatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const lastMoveNonceRef = useRef<number>(moveNonce);
  const onSelectRef = useRef(onSelectLocation);
  const pinRef = useRef<CustomerLocation | null>(pin);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    pinRef.current = pin;
  }, [pin]);

  // Initialize Leaflet satellite map once with smooth inertia & LTR anchor math
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialTarget = pinRef.current ?? center;
    const initialZoom = Math.min(zoom, 18);

    const map = L.map(el, {
      center: [initialTarget.lat, initialTarget.lng],
      zoom: initialZoom,
      minZoom: 5,
      maxZoom: 20,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
      inertia: true,
      inertiaDeceleration: 2800,
      wheelDebounceTime: 35,
      wheelPxPerZoomLevel: 65,
      touchZoom: true,
      bounceAtZoomLimits: false,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer(ESRI_SATELLITE_URL, {
      maxNativeZoom: 18,
      maxZoom: 20,
      updateWhenIdle: false,
      keepBuffer: 4,
      attribution: 'Tiles &copy; Esri',
    }).addTo(map);

    L.tileLayer(ESRI_LABELS_URL, {
      maxNativeZoom: 16,
      maxZoom: 20,
      opacity: 0.9,
      updateWhenIdle: false,
      keepBuffer: 3,
      pane: 'overlayPane',
    }).addTo(map);

    mapRef.current = map;

    if (interactive) {
      map.on('click', (ev: L.LeafletMouseEvent) => {
        const next: CustomerLocation = {
          lat: Number(ev.latlng.lat.toFixed(6)),
          lng: Number(ev.latlng.lng.toFixed(6)),
        };
        onSelectRef.current?.(next);
      });
    }

    // Recalculate tile dimensions without ever shifting the map center
    const invalidate = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false, pan: false });
      }
    };
    const timer = window.setTimeout(invalidate, 100);
    const timer2 = window.setTimeout(invalidate, 350);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(invalidate) : null;
    resizeObserver?.observe(el);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(timer2);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Intentionally initialize map once on mount; subsequent updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  // Smooth camera transition strictly when moveNonce explicitly increments (never fights manual pan/zoom)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || moveNonce === 0 || moveNonce === lastMoveNonceRef.current) return;
    lastMoveNonceRef.current = moveNonce;
    const targetZoom = Math.min(zoom, 18);
    map.stop();
    map.flyTo([center.lat, center.lng], targetZoom, {
      animate: true,
      duration: 0.5,
      easeLinearity: 0.25,
    });
  }, [center.lat, center.lng, zoom, moveNonce]);

  // Sync pixel-locked marker position and draggable handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pin) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([pin.lat, pin.lng], {
        draggable: interactive && draggablePin,
        autoPan: true,
        autoPanPadding: [40, 40],
        icon: createAskimPinIcon(),
        title: pinTitle,
        riseOnHover: true,
      }).addTo(map);

      if (interactive && draggablePin) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onSelectRef.current?.({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });
      }
      markerRef.current = marker;
    } else {
      const cur = markerRef.current.getLatLng();
      if (Math.abs(cur.lat - pin.lat) > 1e-7 || Math.abs(cur.lng - pin.lng) > 1e-7) {
        markerRef.current.setLatLng([pin.lat, pin.lng]);
      }
    }
  }, [pin, interactive, draggablePin, pinTitle]);

  const handleRecenterPin = useCallback(() => {
    const map = mapRef.current;
    const target = pinRef.current;
    if (!map || !target) return;
    map.stop();
    const nextZoom = Math.max(map.getZoom(), 17);
    map.flyTo([target.lat, target.lng], Math.min(nextZoom, 18), {
      animate: true,
      duration: 0.45,
    });
  }, []);

  return (
    <div
      dir="ltr"
      className={`relative w-full overflow-hidden rounded-lg border border-white/15 bg-[#0e1419] ${heightClassName}`}
      data-testid={testId}
      data-layer-mode="satellite"
    >
      <div
        ref={containerRef}
        dir="ltr"
        className="h-full w-full z-0"
        style={{ background: '#0e1419' }}
      />

      {/* Satellite-only indicator badge */}
      <div
        data-testid="map-satellite-badge"
        className="pointer-events-none absolute top-2 right-2 z-[400] inline-flex items-center gap-1 rounded-md border border-[#f7e300]/50 bg-[#0a0a0a]/85 px-2 py-1 text-[10px] font-black text-[#f7e300] shadow-lg backdrop-blur-xs"
      >
        <Satellite className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>أقمار صناعية</span>
      </div>

      {/* Smooth recenter-on-pin button */}
      {pin && (
        <button
          type="button"
          onClick={handleRecenterPin}
          data-testid="map-recenter-btn"
          title="العودة إلى الموقع المحدد"
          aria-label="العودة إلى الموقع المحدد"
          className="absolute bottom-7 left-2 z-[400] inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#f7e300]/60 bg-[#0a0a0a]/90 text-[#f7e300] shadow-lg transition-colors hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer"
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {interactive && (
        <span
          dir="rtl"
          className="pointer-events-none absolute bottom-1.5 right-2 z-[400] rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold text-neutral-100 shadow"
        >
          اضغط أو اسحب الدبوس لتثبيت الموقع
        </span>
      )}
    </div>
  );
}
