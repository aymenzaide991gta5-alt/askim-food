import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Satellite } from 'lucide-react';
import { CustomerLocation } from '../types/menu';

const ESRI_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS_URL =
  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

function createAskimPinIcon() {
  return L.divIcon({
    className: 'askim-leaflet-pin',
    html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;position:relative;transform:translate(-50%,-100%);">
      <div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#f7e300;border:2.5px solid #0a0a0a;box-shadow:0 4px 12px rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;">
        <div style="width:10px;height:10px;border-radius:9999px;background:#0a0a0a;transform:rotate(45deg);"></div>
      </div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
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
 * Uses `maxNativeZoom: 18` with `maxZoom: 20` so zooming deep in Algeria smoothly
 * upscales the highest-resolution real satellite tile instead of showing Esri's
 * grey "Map data not yet available" tile at z>=19.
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
  const lastMoveNonceRef = useRef<number>(0);
  const onSelectRef = useRef(onSelectLocation);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  // Initialize Leaflet satellite map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [center.lat, center.lng],
      zoom: Math.min(zoom, 18),
      minZoom: 5,
      maxZoom: 20,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer(ESRI_SATELLITE_URL, {
      maxNativeZoom: 18,
      maxZoom: 20,
      attribution: 'Tiles &copy; Esri',
    }).addTo(map);

    L.tileLayer(ESRI_LABELS_URL, {
      maxNativeZoom: 16,
      maxZoom: 20,
      opacity: 0.9,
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

    // Ensure proper tile sizing when mounted inside modals/drawers
    const invalidate = () => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false });
      }
    };
    const timer = window.setTimeout(invalidate, 120);
    const timer2 = window.setTimeout(invalidate, 400);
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

  // Sync camera strictly when moveNonce explicitly increments (never fights manual pan/zoom)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || moveNonce === 0 || moveNonce === lastMoveNonceRef.current) return;
    lastMoveNonceRef.current = moveNonce;
    map.setView([center.lat, center.lng], Math.min(zoom, 18), { animate: true });
  }, [center.lat, center.lng, zoom, moveNonce]);

  // Sync marker position and draggable handler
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
        icon: createAskimPinIcon(),
        title: pinTitle,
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
      markerRef.current.setLatLng([pin.lat, pin.lng]);
    }
  }, [pin, interactive, draggablePin, pinTitle]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg border border-white/15 bg-[#0e1419] ${heightClassName}`}
      data-testid={testId}
      data-layer-mode="satellite"
    >
      <div
        ref={containerRef}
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

      {interactive && (
        <span className="pointer-events-none absolute bottom-1.5 right-2 z-[400] rounded bg-black/80 px-2 py-0.5 text-[10px] font-bold text-neutral-100 shadow">
          اضغط أو اسحب الدبوس لتثبيت الموقع
        </span>
      )}
    </div>
  );
}
