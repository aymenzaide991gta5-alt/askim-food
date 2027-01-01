import { CustomerLocation } from '../types/menu';

export interface AnnabaAreaOption {
  id: string;
  name: string;
  location: CustomerLocation;
}

export const ANNABA_AREAS: AnnabaAreaOption[] = [
  { id: 'elhadjar', name: 'الحجار', location: { lat: 36.798662, lng: 7.737328 } },
  { id: 'sidiammar', name: 'سيدي عمار', location: { lat: 36.8175, lng: 7.71778 } },
  { id: 'elbouni', name: 'البوني', location: { lat: 36.8542, lng: 7.7428 } },
  { id: 'annaba_center', name: 'عنابة وسط', location: { lat: 36.9006, lng: 7.7556 } },
  { id: 'chaba', name: 'الشعيبة / سيدي عاشور', location: { lat: 36.8355, lng: 7.7055 } },
  { id: 'sidisalem', name: 'سيدي سالم', location: { lat: 36.8678, lng: 7.7819 } },
  { id: 'ouedelkebba', name: 'واد القبة / خرازة', location: { lat: 36.8832, lng: 7.7215 } },
  { id: 'berrahal', name: 'برحال', location: { lat: 36.8352, lng: 7.4526 } },
  { id: 'seraidi', name: 'سرايدي', location: { lat: 36.9114, lng: 7.6694 } },
  { id: 'drean', name: 'الذرعان / البسباس', location: { lat: 36.685, lng: 7.7511 } },
];

export type GeolocationFailureReason =
  | 'unsupported'
  | 'insecure_context'
  | 'permission_denied'
  | 'blocked_in_frame'
  | 'unavailable'
  | 'timeout';

export type GeolocationAttemptResult =
  | {
      ok: true;
      location: CustomerLocation;
      accuracy?: 'high' | 'coarse';
    }
  | {
      ok: false;
      reason: GeolocationFailureReason;
      message: string;
      inIframe: boolean;
      isStandaloneApp?: boolean;
    };

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

/**
 * Parses Google Maps URLs, geo: URIs, or raw "lat, lng" coordinate strings.
 */
export function parseLocationInput(raw: string): CustomerLocation | null {
  const input = raw.trim();
  if (!input) return null;

  const patterns: RegExp[] = [
    /[?&](?:q|query|ll|center)=(-?\d{1,3}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)/i,
    /@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    /!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /^geo:(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/i,
    /(-?\d{1,2}\.\d{3,})[,\s;]+(-?\d{1,3}\.\d{3,})/,
  ];

  for (const regex of patterns) {
    const match = input.match(regex);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (isValidLatLng(lat, lng)) {
        return {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        };
      }
    }
  }

  return null;
}

export interface GeolocationLike {
  getCurrentPosition: (
    success: (pos: { coords: { latitude: number; longitude: number } }) => void,
    error?: (err: { code: number; message?: string }) => void,
    options?: PositionOptions
  ) => void;
}

export interface RequestPositionOptions {
  highAccuracy?: boolean;
  geolocation?: GeolocationLike | null;
  inIframe?: boolean;
  isSecureContext?: boolean;
  isStandaloneApp?: boolean;
}

function getPositionPromise(
  geo: GeolocationLike,
  options: PositionOptions
): Promise<CustomerLocation> {
  return new Promise((resolve, reject) => {
    geo.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => reject(err),
      options
    );
  });
}

function detectInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function detectEmbeddedApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const standaloneMatch =
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ua = window.navigator.userAgent || '';
    const webViewMatch = /;\s*wv\)|FBAN|FBAV|Instagram|WhatsApp|Snapchat|TikTok/i.test(ua);
    return standaloneMatch || webViewMatch;
  } catch {
    return false;
  }
}

/**
 * Attempts geolocation directly in the click gesture so mobile browsers & WebViews
 * display the native permission prompt. Falls back to coarse network location when
 * GPS times out, is unavailable, or only approximate location permission is granted.
 */
export async function requestCurrentPosition(
  opts: RequestPositionOptions = {}
): Promise<GeolocationAttemptResult> {
  const geo =
    opts.geolocation !== undefined
      ? opts.geolocation
      : typeof navigator !== 'undefined' && navigator.geolocation
        ? navigator.geolocation
        : null;
  const inIframe = opts.inIframe !== undefined ? opts.inIframe : detectInIframe();
  const isStandaloneApp =
    opts.isStandaloneApp !== undefined ? opts.isStandaloneApp : detectEmbeddedApp();
  const secureContext =
    opts.isSecureContext !== undefined
      ? opts.isSecureContext
      : typeof window !== 'undefined'
        ? window.isSecureContext !== false
        : true;

  if (!secureContext) {
    return {
      ok: false,
      reason: 'insecure_context',
      inIframe,
      isStandaloneApp,
      message:
        'تحديد الموقع التلقائي يتطلب فتح الموقع عبر رابط آمن (HTTPS) — افتح الرابط الرسمي أو اختر منطقتك / حدد النقطة على الخريطة أدناه.',
    };
  }

  if (!geo) {
    return {
      ok: false,
      reason: 'unsupported',
      inIframe,
      isStandaloneApp,
      message: isStandaloneApp
        ? 'هذا التطبيق لا يتيح ميزة الموقع التلقائي — فعّل إذن الموقع للتطبيق أو اختر منطقتك / حدد النقطة على الخريطة أدناه.'
        : 'المتصفح لا يدعم تحديد الموقع التلقائي — اختر منطقتك أو حدد النقطة على الخريطة أدناه.',
    };
  }

  const preferHigh = opts.highAccuracy ?? true;

  try {
    const location = await getPositionPromise(geo, {
      enableHighAccuracy: preferHigh,
      timeout: preferHigh ? 10000 : 12000,
      maximumAge: preferHigh ? 15000 : 60000,
    });
    return { ok: true, location, accuracy: preferHigh ? 'high' : 'coarse' };
  } catch (firstErr) {
    const errObj = (firstErr ?? {}) as { code?: number; message?: string };
    const code = typeof errObj.code === 'number' ? errObj.code : 2;
    const rawMsg = String(errObj.message ?? '').toLowerCase();
    const blockedByPolicy =
      rawMsg.includes('permissions policy') ||
      rawMsg.includes('secure origin') ||
      rawMsg.includes('only secure') ||
      (inIframe && code === 1);

    // Retry once with lower accuracy (Wi-Fi / cell / Android 12+ Approximate location)
    if (preferHigh && !blockedByPolicy && (code === 1 || code === 2 || code === 3)) {
      try {
        const fallbackLocation = await getPositionPromise(geo, {
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 300000,
        });
        return { ok: true, location: fallbackLocation, accuracy: 'coarse' };
      } catch (secondErr) {
        const secondObj = (secondErr ?? {}) as { code?: number; message?: string };
        return buildErrorResult(
          typeof secondObj.code === 'number' ? secondObj.code : code,
          String(secondObj.message ?? rawMsg),
          inIframe,
          isStandaloneApp
        );
      }
    }

    return buildErrorResult(code, rawMsg, inIframe, isStandaloneApp);
  }
}

function buildErrorResult(
  code: number,
  rawMsg: string,
  inIframe: boolean,
  isStandaloneApp: boolean
): Extract<GeolocationAttemptResult, { ok: false }> {
  const lower = rawMsg.toLowerCase();
  if (lower.includes('secure origin') || lower.includes('only secure')) {
    return {
      ok: false,
      reason: 'insecure_context',
      inIframe,
      isStandaloneApp,
      message:
        'تحديد الموقع التلقائي يتطلب رابط HTTPS آمن — اختر منطقتك أو حدد النقطة على الخريطة أدناه.',
    };
  }

  if (lower.includes('permissions policy') || (inIframe && code === 1)) {
    return {
      ok: false,
      reason: 'blocked_in_frame',
      inIframe,
      isStandaloneApp,
      message:
        'نافذة المعاينة الحالية تمنع إذن GPS — افتح الموقع في نافذة جديدة أو اختر منطقتك / انقر على الخريطة مباشرة أدناه.',
    };
  }

  if (code === 1) {
    return {
      ok: false,
      reason: 'permission_denied',
      inIframe,
      isStandaloneApp,
      message: isStandaloneApp
        ? 'إذن الموقع غير مفعّل داخل التطبيق — افتح إعدادات الهاتف ← التطبيقات ← أشكيم فود ← الأذونات ← الموقع ← سماح، ثم اضغط «إعادة طلب إذن الموقع».'
        : 'تم رفض إذن الموقع في المتصفح — اسمح بالموقع من إعدادات المتصفح أو أيقونة القفل بجانب الرابط، ثم اضغط «إعادة طلب إذن الموقع».',
    };
  }

  if (code === 3) {
    return {
      ok: false,
      reason: 'timeout',
      inIframe,
      isStandaloneApp,
      message:
        'استغرق تحديد الموقع وقتاً طويلاً — تأكد من تشغيل GPS واضغط «إعادة طلب إذن الموقع» أو حدد النقطة مباشرة على الخريطة.',
    };
  }

  return {
    ok: false,
    reason: 'unavailable',
    inIframe,
    isStandaloneApp,
    message: isStandaloneApp
      ? 'خدمة الموقع (GPS) غير مفعّلة في الجهاز — شغّل الموقع من شريط الإشعارات ثم اضغط «إعادة طلب إذن الموقع» أو اختر منطقتك أدناه.'
      : 'إشارة الموقع غير متوفرة حالياً في جهازك — فعّل GPS واضغط «إعادة طلب إذن الموقع» أو اختر منطقتك / حدد النقطة على الخريطة.',
  };
}

// Web Mercator projection helpers for interactive OpenStreetMap fallback picker
export function latLngToMercatorWorld(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = 256 * Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export function mercatorWorldToLatLng(x: number, y: number, zoom: number): CustomerLocation {
  const scale = 256 * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {
    lat: Number(Math.max(-85, Math.min(85, lat)).toFixed(6)),
    lng: Number((((lng + 540) % 360) - 180).toFixed(6)),
  };
}

export function pixelClickOnMapToLatLng(
  center: CustomerLocation,
  zoom: number,
  width: number,
  height: number,
  offsetX: number,
  offsetY: number
): CustomerLocation {
  const centerWorld = latLngToMercatorWorld(center.lat, center.lng, zoom);
  const dx = offsetX - width / 2;
  const dy = offsetY - height / 2;
  return mercatorWorldToLatLng(centerWorld.x + dx, centerWorld.y + dy, zoom);
}
