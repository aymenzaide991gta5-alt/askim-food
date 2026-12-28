import {
  BranchInfo,
  BranchStatusOverride,
  CustomerLocation,
  EvaluatedBranchStatus,
  EvaluatedStoreStatus,
  MenuItem,
  StoreSettings,
  Wilaya,
} from '../types/menu';
import { CLOSE_HOUR, DELIVERY_MIN_FEE, OPEN_HOUR, WHATSAPP_NUMBER } from '../data/menu';
import { isSafeObjectKey, isValidCoordinates, sanitizeExternalUrl, sanitizePlainText } from './security';

export const DEFAULT_ADMIN_PASSWORD = 'askim2026';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  openTime: `${String(OPEN_HOUR).padStart(2, '0')}:00`,
  closeTime: `${String(CLOSE_HOUR).padStart(2, '0')}:00`,
  mode: 'auto',
  reason: '',
  whatsappNumber: WHATSAPP_NUMBER,
  deliveryFee: DELIVERY_MIN_FEE,
  branchOverrides: {},
};

export const WILAYA_OVERRIDE_PREFIX = '__wilaya__:';

export function getWilayaOverrideKey(wilayaId: string): string {
  return `${WILAYA_OVERRIDE_PREFIX}${wilayaId}`;
}

export function getWilayaStatusOverride(
  settings: Pick<StoreSettings, 'branchOverrides'>,
  wilayaId?: string | null
): BranchStatusOverride {
  if (!wilayaId) return { mode: 'auto', reason: '' };
  const entry = settings.branchOverrides?.[getWilayaOverrideKey(wilayaId)];
  if (!entry || typeof entry !== 'object') {
    return { mode: 'auto', reason: '' };
  }
  const mode =
    entry.mode === 'open' || entry.mode === 'closed' || entry.mode === 'auto'
      ? entry.mode
      : 'auto';
  const reason = typeof entry.reason === 'string' ? entry.reason : '';
  return { mode, reason };
}

export function isItemAvailable(item: Pick<MenuItem, 'available'>): boolean {
  return item.available !== false;
}

/**
 * Checks whether a meal or drink is available in a specific branch.
 * - If globally unavailable (`item.available === false`), returns false for all branches.
 * - If a per-branch override exists in `item.branchAvailability[branchId]`, respects it.
 * - Otherwise defaults to true.
 */
export function isItemAvailableInBranch(
  item: Pick<MenuItem, 'available' | 'branchAvailability'>,
  branchId?: string | null
): boolean {
  if (item.available === false) return false;
  if (
    branchId &&
    item.branchAvailability &&
    typeof item.branchAvailability === 'object' &&
    typeof item.branchAvailability[branchId] === 'boolean'
  ) {
    return item.branchAvailability[branchId];
  }
  return true;
}

export function getItemAvailabilitySummary(
  item: Pick<MenuItem, 'available' | 'branchAvailability'>,
  branches: BranchInfo[]
): { status: 'all' | 'none' | 'partial'; availableCount: number; totalCount: number } {
  const totalCount = branches.length;
  if (totalCount === 0) {
    const ok = isItemAvailable(item);
    return { status: ok ? 'all' : 'none', availableCount: ok ? 1 : 0, totalCount: 1 };
  }
  let availableCount = 0;
  for (const branch of branches) {
    if (isItemAvailableInBranch(item, branch.id)) {
      availableCount += 1;
    }
  }
  if (availableCount === 0) return { status: 'none', availableCount, totalCount };
  if (availableCount === totalCount) return { status: 'all', availableCount, totalCount };
  return { status: 'partial', availableCount, totalCount };
}

/**
 * Calculates distance in kilometers between two coordinates using Haversine formula.
 */
export function haversineDistanceKm(a: CustomerLocation, b: CustomerLocation): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function sortBranchesByDistance(
  branches: BranchInfo[],
  userLocation: CustomerLocation | null
): { branch: BranchInfo; distanceKm: number | null }[] {
  const withDist = branches.map((branch) => ({
    branch,
    distanceKm:
      userLocation && branch.location
        ? haversineDistanceKm(userLocation, branch.location)
        : null,
  }));
  if (!userLocation) return withDist;
  return withDist.sort((x, y) => {
    if (x.distanceKm === null && y.distanceKm === null) return 0;
    if (x.distanceKm === null) return 1;
    if (y.distanceKm === null) return -1;
    return x.distanceKm - y.distanceKm;
  });
}

export function sanitizeWhatsappNumber(raw: unknown): string {
  if (typeof raw !== 'string') return WHATSAPP_NUMBER;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return WHATSAPP_NUMBER;
  if (digits.startsWith('0') && digits.length === 10) {
    return `213${digits.slice(1)}`;
  }
  return digits;
}

export function formatWhatsappDisplay(whatsappNumber: string): string {
  const digits = whatsappNumber.replace(/\D/g, '');
  if (digits.startsWith('213') && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits || whatsappNumber;
}

export function buildBranchGoogleMapsUrl(
  branch: Pick<BranchInfo, 'location' | 'googleMapsUrl'>
): string | null {
  if (isValidCoordinates(branch.location)) {
    return `https://www.google.com/maps?q=${branch.location.lat.toFixed(6)},${branch.location.lng.toFixed(6)}`;
  }
  const safeExisting = sanitizeExternalUrl(branch.googleMapsUrl);
  return safeExisting || null;
}

export function getStoreWhatsappNumber(settings?: Pick<StoreSettings, 'whatsappNumber'> | null): string {
  return sanitizeWhatsappNumber(settings?.whatsappNumber);
}

export function getStoreDeliveryFee(settings?: Pick<StoreSettings, 'deliveryFee'> | null): number {
  const fee = settings?.deliveryFee;
  return typeof fee === 'number' && Number.isFinite(fee) && fee >= 0 ? Math.round(fee) : DELIVERY_MIN_FEE;
}

export function normalizeStoreSettings(raw: unknown): StoreSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_STORE_SETTINGS, branchOverrides: {} };
  }
  const obj = raw as Partial<StoreSettings>;
  const openTime =
    typeof obj.openTime === 'string' && parseTimeToMinutes(obj.openTime) !== null
      ? obj.openTime
      : DEFAULT_STORE_SETTINGS.openTime;
  const closeTime =
    typeof obj.closeTime === 'string' && parseTimeToMinutes(obj.closeTime) !== null
      ? obj.closeTime
      : DEFAULT_STORE_SETTINGS.closeTime;
  const mode = obj.mode === 'open' || obj.mode === 'closed' || obj.mode === 'auto' ? obj.mode : 'auto';
  const reason = sanitizePlainText(obj.reason, 200);
  const whatsappNumber = sanitizeWhatsappNumber(obj.whatsappNumber);
  const parsedFee = Number(obj.deliveryFee);
  const deliveryFee =
    typeof obj.deliveryFee === 'number' && Number.isFinite(obj.deliveryFee) && obj.deliveryFee >= 0
      ? Math.round(obj.deliveryFee)
      : Number.isFinite(parsedFee) && parsedFee >= 0 && obj.deliveryFee !== undefined && obj.deliveryFee !== null && String(obj.deliveryFee).trim() !== ''
        ? Math.round(parsedFee)
        : DELIVERY_MIN_FEE;
  const branchOverrides: Record<string, { mode: 'auto' | 'open' | 'closed'; reason: string }> = {};

  if (obj.branchOverrides && typeof obj.branchOverrides === 'object' && !Array.isArray(obj.branchOverrides)) {
    for (const [key, value] of Object.entries(obj.branchOverrides)) {
      if (!isSafeObjectKey(key) || !value || typeof value !== 'object') continue;
      const ovMode = value.mode === 'open' || value.mode === 'closed' || value.mode === 'auto' ? value.mode : 'auto';
      const ovReason = sanitizePlainText(value.reason, 200);
      branchOverrides[key] = { mode: ovMode, reason: ovReason };
    }
  }

  const adminPassword =
    typeof obj.adminPassword === 'string' && obj.adminPassword.trim()
      ? obj.adminPassword.trim()
      : undefined;

  return {
    openTime,
    closeTime,
    mode,
    reason,
    whatsappNumber,
    deliveryFee,
    ...(adminPassword ? { adminPassword } : {}),
    branchOverrides,
  };
}

/**
 * Parses "HH:MM" into minutes since midnight (0..1439). Returns null if invalid.
 */
export function parseTimeToMinutes(value: string): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function getAlgiersMinutes(date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Africa/Algiers',
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return hour * 60 + minute;
  } catch {
    return date.getHours() * 60 + date.getMinutes();
  }
}

function isWithinSchedule(openTime: string, closeTime: string, currentMinutes: number): boolean {
  const openMin = parseTimeToMinutes(openTime) ?? OPEN_HOUR * 60;
  const closeMin = parseTimeToMinutes(closeTime) ?? CLOSE_HOUR * 60;
  if (openMin === closeMin) return true;
  return openMin < closeMin
    ? currentMinutes >= openMin && currentMinutes < closeMin
    : currentMinutes >= openMin || currentMinutes < closeMin;
}

export function evaluateStoreStatus(
  settings: StoreSettings,
  currentMinutes = getAlgiersMinutes()
): EvaluatedStoreStatus {
  const safe = normalizeStoreSettings(settings);
  const safeOpen = safe.openTime;
  const safeClose = safe.closeTime;
  const hoursLabel = `${safeOpen} إلى ${safeClose}`;
  const reason = safe.reason.trim();
  const safeSettings = safe;

  if (safeSettings.mode === 'open') {
    return {
      isOpen: true,
      label: 'مفتوح الآن',
      reason,
      hoursLabel,
      mode: 'open',
    };
  }

  if (safeSettings.mode === 'closed') {
    return {
      isOpen: false,
      label: 'مغلق الآن',
      reason,
      hoursLabel,
      mode: 'closed',
    };
  }

  const isOpen = isWithinSchedule(safeOpen, safeClose, currentMinutes);

  return {
    isOpen,
    label: isOpen ? 'مفتوح الآن' : 'مغلق الآن',
    reason,
    hoursLabel,
    mode: 'auto',
  };
}

/**
 * Evaluates a single branch's live open/closed status respecting:
 * 1) Explicit per-branch override ('open' / 'closed') when global isn't forcing 'closed'
 * 2) Global manual mode ('open' / 'closed')
 * 3) Scheduled operating hours in Africa/Algiers timezone
 */
export function evaluateBranchStatus(
  settings: StoreSettings,
  branch: Pick<BranchInfo, 'id' | 'name' | 'wilayaId'>,
  currentMinutes = getAlgiersMinutes(),
  wilayas?: Wilaya[]
): EvaluatedBranchStatus {
  const safe = normalizeStoreSettings(settings);
  const wilaya =
    wilayas && branch.wilayaId
      ? wilayas.find((w) => w.id === branch.wilayaId) ?? null
      : null;
  const effectiveOpen =
    wilaya?.openTime && parseTimeToMinutes(wilaya.openTime) !== null
      ? wilaya.openTime
      : safe.openTime;
  const effectiveClose =
    wilaya?.closeTime && parseTimeToMinutes(wilaya.closeTime) !== null
      ? wilaya.closeTime
      : safe.closeTime;
  const base = evaluateStoreStatus(
    { ...safe, openTime: effectiveOpen, closeTime: effectiveClose },
    currentMinutes
  );
  const override = safe.branchOverrides?.[branch.id];
  const branchReason = typeof override?.reason === 'string' ? override.reason.trim() : '';
  const wilayaOverride = getWilayaStatusOverride(safe, branch.wilayaId);
  const wilayaReason = wilayaOverride.reason.trim();

  if (override?.mode === 'closed') {
    return {
      branchId: branch.id,
      branchName: branch.name,
      isOpen: false,
      label: 'مغلق',
      reason: branchReason || wilayaReason || base.reason,
      hoursLabel: base.hoursLabel,
      mode: 'closed',
      source: 'branch',
    };
  }

  if (override?.mode === 'open') {
    return {
      branchId: branch.id,
      branchName: branch.name,
      isOpen: true,
      label: 'مفتوح',
      reason: branchReason,
      hoursLabel: base.hoursLabel,
      mode: 'open',
      source: 'branch',
    };
  }

  if (wilayaOverride.mode === 'closed') {
    return {
      branchId: branch.id,
      branchName: branch.name,
      isOpen: false,
      label: 'مغلق',
      reason: wilayaReason || branchReason || base.reason,
      hoursLabel: base.hoursLabel,
      mode: 'closed',
      source: 'wilaya',
    };
  }

  if (wilayaOverride.mode === 'open') {
    return {
      branchId: branch.id,
      branchName: branch.name,
      isOpen: true,
      label: 'مفتوح',
      reason: wilayaReason || branchReason,
      hoursLabel: base.hoursLabel,
      mode: 'open',
      source: 'wilaya',
    };
  }

  return {
    branchId: branch.id,
    branchName: branch.name,
    isOpen: base.isOpen,
    label: base.isOpen ? 'مفتوح' : 'مغلق',
    reason: base.reason || wilayaReason || branchReason,
    hoursLabel: base.hoursLabel,
    mode: base.mode,
    source: base.mode === 'auto' ? 'schedule' : 'global',
  };
}

export function evaluateAllBranchStatuses(
  settings: StoreSettings,
  branches: BranchInfo[],
  currentMinutes = getAlgiersMinutes(),
  wilayas?: Wilaya[]
): Record<string, EvaluatedBranchStatus> {
  const map: Record<string, EvaluatedBranchStatus> = {};
  for (const branch of branches) {
    map[branch.id] = evaluateBranchStatus(settings, branch, currentMinutes, wilayas);
  }
  return map;
}

/**
 * Computes overall open/closed state for the selected wilaya (or global store)
 * from global settings, optional per-wilaya override, and branch statuses.
 */
export function summarizeOverallStoreStatus(
  settings: StoreSettings,
  branches: BranchInfo[],
  branchStatuses: Record<string, EvaluatedBranchStatus>,
  currentMinutes = getAlgiersMinutes(),
  wilaya?: Wilaya | null
): EvaluatedStoreStatus {
  const safe = normalizeStoreSettings(settings);
  const effectiveOpen =
    wilaya?.openTime && parseTimeToMinutes(wilaya.openTime) !== null
      ? wilaya.openTime
      : safe.openTime;
  const effectiveClose =
    wilaya?.closeTime && parseTimeToMinutes(wilaya.closeTime) !== null
      ? wilaya.closeTime
      : safe.closeTime;
  const wilayaOverride = getWilayaStatusOverride(safe, wilaya?.id);
  const effectiveMode =
    wilayaOverride.mode === 'open' || wilayaOverride.mode === 'closed'
      ? wilayaOverride.mode
      : safe.mode;
  const effectiveReason = wilayaOverride.reason.trim() || safe.reason;
  const base = evaluateStoreStatus(
    {
      ...safe,
      openTime: effectiveOpen,
      closeTime: effectiveClose,
      mode: effectiveMode,
      reason: effectiveReason,
    },
    currentMinutes
  );

  if (branches.length === 0) return base;

  const list = branches.map((b) => branchStatuses[b.id]).filter(Boolean);
  const anyOpen = list.some((s) => s.isOpen);
  const allClosed = list.length > 0 && !anyOpen;

  if (allClosed) {
    const firstReason = wilayaOverride.reason.trim() || list.find((s) => s.reason)?.reason || base.reason || '';
    return {
      isOpen: false,
      label: 'مغلق الآن',
      reason: firstReason,
      hoursLabel: base.hoursLabel,
      mode: base.mode,
    };
  }

  return {
    isOpen: true,
    label: 'مفتوح الآن',
    reason: base.reason,
    hoursLabel: base.hoursLabel,
    mode: base.mode,
  };
}

export function getClosedReasonText(status: Pick<EvaluatedStoreStatus, 'reason' | 'hoursLabel'>): string {
  const safeReason = typeof status?.reason === 'string' ? status.reason.trim() : '';
  const safeHours = typeof status?.hoursLabel === 'string' && status.hoursLabel ? status.hoursLabel : `${DEFAULT_STORE_SETTINGS.openTime} إلى ${DEFAULT_STORE_SETTINGS.closeTime}`;
  return safeReason ? safeReason : `بسبب انتهاء أوقات العمل (${safeHours})`;
}

const BASE_INGREDIENTS_BY_CATEGORY: Record<string, string> = {
  petit_pain: 'خبز صغير طازج، {flavor}، بطاطا مقلية، خس، طماطم، صوص أشكيم الخاصة',
  pain_maison: 'خبز الدار محمّر، {flavor}، بطاطا مقلية، جبن ذائب، سلطة طازجة، صوص',
  panini: 'خبز بانيني محمّص، {flavor}، جبن موزاريلا ذائب، صوص جبن أو ثومية',
  grec: 'خبز غريك، {flavor}، بطاطا مقلية، جبن شيدر، سلطة طازجة، صوص بيضاء',
  egyptien: 'خبز إيجيبسيان طري، {flavor}، بطاطا مقلية، جبن ذائب، صوص خاصة',
  sous_marin: 'خبز سوماران طويل، {flavor}، بطاطا مقلية، جبن، خس، طماطم، صوص أشكيم',
  burger: 'خبز برغر بالسمسم، {flavor}، جبن شيدر، خس، طماطم، مخلل، صوص برغر خاصة',
  tacos_classic: 'خبز تورتيلا، {flavor}، بطاطا مقلية، صوص جبن كريمية، صوص اختيارية',
  maxy_tacos: 'خبز تورتيلا كبير (XL)، {flavor} مضاعف، بطاطا مقلية، صوص جبن غنية، صوص',
  crunchy_tacos: 'خبز تورتيلا محمّص بالجبن، {flavor} مقرمش، بطاطا مقلية، صوص جبن، صوص خاصة',
  crespy_tacos: 'خبز تورتيلا، دجاج كريسبي مقرمش ({flavor})، بطاطا مقلية، صوص جبن، صوص',
  askim_tacos: 'خبز تورتيلا، {flavor}، خلطات أشكيم السرية، بطاطا مقلية، أجبان ذائبة، صوص خاصة',
  fajitas: 'خبز فاهيتاس، {flavor} متبل، فلفل حلو وبصل مشوي، جبن ذائب، صوص مكسيكان',
  galette: 'عجينة غاليت طرية، {flavor}، بطاطا مقلية، جبن ذائب، سلطة، صوص خاصة',
  salade: 'خس طازج، طماطم كرزية، خيار، ذرة، زيتون، {flavor}، تتبيلة ليمون وزيت زيتون',
  cheese_fries: 'بطاطا مقلية ذهبية، {flavor}، طبقة سخية من صوص الشيدر والجبن الذائب',
  gratin: 'بطاطا مقلية، {flavor}، كريمة طبخ، صوص جبن، طبقة موزاريلا محمّرة في الفرن',
  panuzzo: 'عجينة بيتزا مخبوزة طازجة، {flavor}، جبن موزاريلا، طماطم، خس، صوص إيطالية',
  tasty_crousty: 'قطع دجاج مقرمشة ({flavor})، بطاطا مقلية، جبن ذائب، صوص تايستي كروستي',
  crespy_fromage: 'دجاج كريسبي مقرمش، {flavor}، بطاطا مقلية، صوص جبن غنية ومتعددة الأجبان',
  crespy_chicken: 'قطع دجاج كريسبي متبلة ومقرمشة ({flavor})، بطاطا مقلية، صوصات أشكيم',
  pizza_rouge: 'عجينة بيتزا إيطالية خفيفة، صوص طماطم، {flavor}، جبن موزاريلا، زيتون أسود وأعشاب',
  pizza_blanche: 'عجينة بيتزا خفيفة، كريمة بيضاء، {flavor}، جبن موزاريلا ذائب، فطر أو زيتون حسب الاختيار',
  souffle: 'عجينة سوفلي مخبوزة ذهبية، {flavor}، جبن موزاريلا ذائب، صوص طماطم أو كريمة',
  makloub: 'عجينة مقلوب محشوة ومحمّرة، {flavor}، جبن ذائب، بطاطا مقلية، سلطة وصوص',
  frites: 'بطاطا طازجة مقلية ذهبية ({flavor}) مع رشة ملح خفيفة',
  supplements: 'إضافة طازجة ({flavor}) تُضاف مباشرة إلى وجبتك حسب الرغبة',
  sauces: 'صوص محضّرة بعناية ({flavor}) تقدم في علبة مرافقة للوجبة',
  drinks: 'مشروب بارد ومنعش ({flavor}) يقدم بحجم مناسب للطلب الفردي أو الثنائي (1 لتر فأقل)',
};

function cleanFlavorLabel(item: MenuItem): string {
  const ar = item.ar.trim();
  const prefixes = [
    'بوتي بان ',
    'بان ميزون ',
    'بانيني ',
    'غريك ',
    'إيجيبسيان ',
    'سوماران ',
    'برغر ',
    'طاكوس كلاسيك ',
    'ماكسي طاكوس ',
    'كرانشي طاكوس ',
    'كريسبي طاكوس ',
    'أشكيم طاكوس ',
    'فاهيتاس ',
    'غاليت ',
    'سلطة ',
    'تشيز فرايز ',
    'غراتان ',
    'بانوزو ',
    'تايستي كروستي ',
    'كريسبي فروماج ',
    'كريسبي تشيكن ',
    'بيتزا صوص روج ',
    'بيتزا صوص بلونش ',
    'بيتزا ',
    'سوفلي ',
    'مقلوب ',
    'فريت ',
    'صوص ',
  ];
  for (const prefix of prefixes) {
    if (ar.startsWith(prefix) && ar.length > prefix.length) {
      return ar.slice(prefix.length).trim();
    }
  }
  return ar;
}

/**
 * Returns admin-configured ingredients when present, otherwise generates a rich,
 * accurate default ingredient description for the meal or drink.
 */
export function getMealIngredients(item: MenuItem): string {
  const custom = item.ingredients?.trim();
  if (custom) return custom;

  if (item.cat === 'offers' && item.note?.trim()) {
    return `${item.note.trim()} — يُحضر طازجاً عند الطلب مع صوصات أشكيم المميزة`;
  }

  const template = BASE_INGREDIENTS_BY_CATEGORY[item.cat];
  const flavor = cleanFlavorLabel(item);
  if (template) {
    return template.replace('{flavor}', flavor);
  }

  if (item.note?.trim()) {
    return item.note.trim();
  }

  return `${item.ar} — يُحضر طازجاً بمكونات مختارة من مطعم أشكيم فود`;
}
