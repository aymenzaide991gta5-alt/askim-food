import { CartMap, MenuItem, OrderRecord, RandomCartBatch } from '../types/menu';

/**
 * Shared input bounds and security sanitization helpers for Askim Food.
 * Defends against XSS (unsafe URL schemes / SVG data URLs), prototype pollution,
 * price/quantity tampering in localStorage or checkout, and payload flooding.
 */

export const MAX_QTY_PER_ITEM = 99;
export const MAX_UNIT_PRICE_DZD = 1_000_000;
export const MAX_COMMENT_LENGTH = 600;
export const MAX_AUTHOR_NAME_LENGTH = 60;
export const MAX_ORDER_NAME_LENGTH = 80;
export const MAX_ORDER_PHONE_LENGTH = 24;
export const MAX_ORDER_ADDRESS_LENGTH = 240;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeObjectKey(key: string): boolean {
  return typeof key === 'string' && key.length > 0 && !DANGEROUS_KEYS.has(key);
}

/**
 * Strips invisible control characters and enforces a safe maximum character length.
 */
export function sanitizePlainText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Allows only safe http/https URLs (or safe same-origin relative paths starting with `/` or `./`).
 * Blocks `javascript:`, `vbscript:`, `data:`, `blob:`, and protocol-relative `//` URLs.
 */
export function sanitizeExternalUrl(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (trimmed.startsWith('./') || trimmed.startsWith('../')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Safe image source validator: allows http/https, relative local asset paths,
 * and raster data URLs only (JPEG, PNG, WEBP, GIF). Explicitly blocks SVG data URLs
 * (`data:image/svg+xml`) and script schemes (`javascript:`).
 */
export function sanitizeImageSrc(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed);
}

/**
 * Safe `tel:` link formatter allowing digits, `+`, `-`, spaces, and parentheses only.
 */
export function sanitizeTelHref(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  if (/[a-zA-Z:]/.test(raw)) return '';
  const cleaned = raw.replace(/[^\d+\-() ]/g, '').trim().slice(0, 24);
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 6) return '';
  return `tel:${cleaned.replace(/\s+/g, '')}`;
}

/**
 * Validates that a phone number contains an acceptable Algerian or international digit count.
 */
export function isValidPhoneNumber(raw?: string | null): boolean {
  if (typeof raw !== 'string') return false;
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

/**
 * Strips everything except digits for WhatsApp `wa.me/<digits>` links.
 */
export function sanitizeDigitsOnly(raw?: string | null, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  if (/[a-zA-Z<>]/.test(raw)) return fallback;
  const digits = raw.replace(/\D/g, '').slice(0, 15);
  return digits.length >= 8 ? digits : fallback;
}

/**
 * Ensures latitude/longitude are finite real-world coordinates (blocks NaN/Infinity/out-of-range injection).
 */
export function isValidCoordinates(
  loc?: { lat: number; lng: number } | null
): loc is { lat: number; lng: number } {
  if (!loc || typeof loc !== 'object') return false;
  const lat = Number(loc.lat);
  const lng = Number(loc.lng);
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Sanitizes a single unit/delivery price to a safe integer in [0, MAX_UNIT_PRICE_DZD].
 */
export function sanitizePrice(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return Math.max(0, Math.round(fallback));
  return Math.min(MAX_UNIT_PRICE_DZD, Math.round(num));
}

/**
 * Sanitizes a cart item quantity to a safe integer in [0, MAX_QTY_PER_ITEM].
 */
export function sanitizeQuantity(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const floored = Math.floor(num);
  if (floored <= 0) return 0;
  return Math.min(MAX_QTY_PER_ITEM, floored);
}

/**
 * Guards cart objects read from localStorage against negative, fractional, NaN, or prototype keys.
 */
export function sanitizeCartMap(raw: unknown): CartMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: CartMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isSafeObjectKey(k)) continue;
    const id = Number(k);
    if (!Number.isInteger(id) || id <= 0) continue;
    const qty = sanitizeQuantity(v);
    if (qty > 0) clean[id] = qty;
  }
  return clean;
}

/**
 * Guards random cart batches loaded from localStorage against tampered quantities.
 */
export function sanitizeRandomBatches(raw: unknown): RandomCartBatch[] {
  if (!Array.isArray(raw)) return [];
  const clean: RandomCartBatch[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Partial<RandomCartBatch>;
    if (typeof obj.batchId !== 'string' || !obj.batchId.trim()) continue;
    if (!Array.isArray(obj.items)) continue;
    const safeItems = obj.items
      .map((it) => {
        if (!it || typeof it !== 'object') return null;
        const id = Number((it as { id?: unknown }).id);
        const qty = sanitizeQuantity((it as { qty?: unknown }).qty);
        if (!Number.isInteger(id) || id <= 0 || qty <= 0) return null;
        return { id, qty };
      })
      .filter((x): x is { id: number; qty: number } => x !== null);
    if (safeItems.length === 0) continue;
    clean.push({
      batchId: sanitizePlainText(obj.batchId, 64),
      number: Math.max(1, Math.min(9999, Math.floor(Number(obj.number) || 1))),
      createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
      items: safeItems,
    });
  }
  return clean;
}

/**
 * Ensures cached menu items loaded from localStorage never carry negative/NaN prices
 * or dangerous image URLs.
 */
export function sanitizeMenuList(raw: unknown, fallback: MenuItem[]): MenuItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const clean: MenuItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const obj = item as Partial<MenuItem>;
    const id = Number(obj.id);
    if (!Number.isInteger(id) || id <= 0) continue;
    if (typeof obj.ar !== 'string' || !obj.ar.trim()) continue;
    if (typeof obj.cat !== 'string' || !obj.cat.trim()) continue;
    const safePrice = sanitizePrice(obj.price, -1);
    if (safePrice < 0 || !Number.isFinite(Number(obj.price)) || Number(obj.price) < 0) continue;
    const safeBranchAvail: Record<string, boolean> = {};
    if (
      obj.branchAvailability &&
      typeof obj.branchAvailability === 'object' &&
      !Array.isArray(obj.branchAvailability)
    ) {
      for (const [k, v] of Object.entries(obj.branchAvailability)) {
        if (isSafeObjectKey(k) && typeof v === 'boolean') {
          safeBranchAvail[k] = v;
        }
      }
    }
    clean.push({
      id,
      cat: sanitizePlainText(obj.cat, 64),
      ar: sanitizePlainText(obj.ar, 160),
      fr: sanitizePlainText(obj.fr || obj.ar, 160),
      price: safePrice,
      img: sanitizeImageSrc(obj.img),
      ...(typeof obj.note === 'string' && obj.note.trim()
        ? { note: sanitizePlainText(obj.note, 240) }
        : {}),
      ...(typeof obj.volumeMl === 'number' && Number.isFinite(obj.volumeMl) && obj.volumeMl > 0
        ? { volumeMl: Math.round(obj.volumeMl) }
        : {}),
      ...(typeof obj.ingredients === 'string' && obj.ingredients.trim()
        ? { ingredients: sanitizePlainText(obj.ingredients, 500) }
        : {}),
      available: obj.available !== false,
      ...(Object.keys(safeBranchAvail).length > 0 ? { branchAvailability: safeBranchAvail } : {}),
    });
  }
  return clean.length > 0 ? clean : fallback;
}

/**
 * Strips any tampered math from cached order records loaded from storage or database.
 */
export function sanitizeOrderRecord(order: OrderRecord): OrderRecord {
  const safeItems = Array.isArray(order.items)
    ? order.items
        .map((it) => {
          const qty = sanitizeQuantity(it.qty);
          const price = sanitizePrice(it.price, 0);
          if (qty <= 0) return null;
          return {
            id: Number(it.id),
            ar: sanitizePlainText(it.ar, 160),
            fr: sanitizePlainText(it.fr, 160),
            price,
            qty,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [];
  const recomputedSubtotal = safeItems.reduce((sum, l) => sum + l.price * l.qty, 0);
  const safeDeliveryFee = sanitizePrice(order.deliveryFee, 0);
  const recomputedTotal = recomputedSubtotal > 0 ? recomputedSubtotal + safeDeliveryFee : 0;
  return {
    ...order,
    customerName: sanitizePlainText(order.customerName, MAX_ORDER_NAME_LENGTH),
    customerPhone: sanitizePlainText(order.customerPhone, MAX_ORDER_PHONE_LENGTH),
    address: sanitizePlainText(order.address, MAX_ORDER_ADDRESS_LENGTH),
    items: safeItems,
    subtotal: recomputedSubtotal,
    deliveryFee: safeDeliveryFee,
    total: recomputedTotal,
  };
}

/**
 * Constant-time string comparison to reduce timing leaks during fallback password verification.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let mismatch = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    mismatch |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return mismatch === 0;
}

/**
 * Strips `adminPassword` before persisting `storeSettings` into browser `localStorage`.
 */
export function stripSensitiveSettings<T extends { adminPassword?: string }>(
  settings: T
): Omit<T, 'adminPassword'> {
  const copy = { ...settings };
  delete copy.adminPassword;
  return copy;
}
