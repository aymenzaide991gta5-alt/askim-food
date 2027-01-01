import {
  CartLine,
  CartMap,
  CategoryGroupId,
  CategoryId,
  MenuCategory,
  MenuItem,
  OrderFormState,
  OrderValidationResult,
  SaucePreference,
} from '../types/menu';
import { CLOSE_HOUR, DELIVERY_MIN_FEE, OPEN_HOUR, WHATSAPP_NUMBER } from '../data/menu';
import {
  MAX_ORDER_ADDRESS_LENGTH,
  MAX_ORDER_NAME_LENGTH,
  MAX_ORDER_PHONE_LENGTH,
  isValidCoordinates,
  isValidPhoneNumber,
  sanitizeDigitsOnly,
  sanitizePlainText,
  sanitizePrice,
  sanitizeQuantity,
} from './security';

export const SAUCE_OPTIONS: { id: SaucePreference; label: string; shortLabel: string }[] = [
  { id: 'both', label: 'نعم مع بعض (حار + مايونيز)', shortLabel: 'حار + مايونيز' },
  { id: 'spicy', label: 'الحار فقط', shortLabel: 'الحار فقط' },
  { id: 'mayo', label: 'المايونيز فقط', shortLabel: 'المايونيز فقط' },
  { id: 'none', label: 'لا للاثنين (بدون حار وبدون مايونيز)', shortLabel: 'لا للاثنين' },
];

const SAUCE_NOTE_PREFIX = 'الحار والمايونيز: ';

export function getSaucePreferenceLabel(pref?: SaucePreference | null): string {
  if (!pref) return '';
  return SAUCE_OPTIONS.find((opt) => opt.id === pref)?.label ?? '';
}

export function getSaucePreferenceShortLabel(pref?: SaucePreference | null): string {
  if (!pref) return '';
  return SAUCE_OPTIONS.find((opt) => opt.id === pref)?.shortLabel ?? '';
}

export function appendSauceNoteToAddress(
  address: string,
  pref?: SaucePreference | null
): string {
  const cleanAddr = sanitizePlainText(address, MAX_ORDER_ADDRESS_LENGTH);
  const label = getSaucePreferenceShortLabel(pref);
  if (!label) return cleanAddr;
  const tag = `[${SAUCE_NOTE_PREFIX}${label}]`;
  const maxBase = Math.max(1, MAX_ORDER_ADDRESS_LENGTH - tag.length - 1);
  return `${cleanAddr.slice(0, maxBase).trim()} ${tag}`.trim();
}

export function extractSauceFromAddress(address: string): {
  cleanAddress: string;
  sauceLabel: string | null;
} {
  const raw = typeof address === 'string' ? address : '';
  const match = /\s*\[الحار والمايونيز:\s*([^\]]+)\]\s*$/.exec(raw);
  if (!match) {
    return { cleanAddress: raw.trim(), sauceLabel: null };
  }
  return {
    cleanAddress: raw.slice(0, match.index).trim(),
    sauceLabel: match[1].trim() || null,
  };
}

export function buildCartLines(menu: MenuItem[], cart: CartMap): CartLine[] {
  return menu
    .map((item) => {
      const qty = sanitizeQuantity(cart[item.id] ?? 0);
      if (qty <= 0) return null;
      return {
        ...item,
        price: sanitizePrice(item.price, 0),
        qty,
      };
    })
    .filter((line): line is CartLine => line !== null);
}

export function getTotalItemCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + sanitizeQuantity(line.qty), 0);
}

export function calculateSubtotal(lines: CartLine[]): number {
  return lines.reduce(
    (sum, line) => sum + sanitizePrice(line.price, 0) * sanitizeQuantity(line.qty),
    0
  );
}

export function calculateTotal(subtotal: number, deliveryFee = DELIVERY_MIN_FEE): number {
  const safeSubtotal = sanitizePrice(subtotal, 0);
  const safeFee = sanitizePrice(deliveryFee, 0);
  return safeSubtotal > 0 ? safeSubtotal + safeFee : 0;
}

export function formatPrice(price: number): string {
  return `${sanitizePrice(price, 0)} دج`;
}

export function validateOrderForm(
  lines: CartLine[],
  form: OrderFormState,
  options?: { requireWilaya?: boolean; requireZone?: boolean }
): OrderValidationResult {
  const validLines = lines.filter((l) => sanitizeQuantity(l.qty) > 0 && sanitizePrice(l.price, -1) >= 0);
  if (!validLines.length) {
    return { valid: false, error: 'السلة فارغة، أضف وجبة من القائمة أولاً.' };
  }
  if (options?.requireWilaya && !form.wilayaId?.trim()) {
    return { valid: false, error: 'اختر الولاية أولاً.' };
  }
  if (!form.branch.trim()) {
    return { valid: false, error: 'اختر الفرع الأقرب أولاً.' };
  }
  if (options?.requireZone && !form.zoneId?.trim() && !form.zoneName?.trim()) {
    return { valid: false, error: 'اختر منطقتك أو حيك لحساب تكلفة التوصيل بدقة.' };
  }
  const cleanName = sanitizePlainText(form.name, MAX_ORDER_NAME_LENGTH);
  const cleanPhone = sanitizePlainText(form.phone, MAX_ORDER_PHONE_LENGTH);
  const cleanAddress = sanitizePlainText(form.address, MAX_ORDER_ADDRESS_LENGTH);
  if (!cleanName || !cleanPhone || !cleanAddress) {
    return { valid: false, error: 'املأ الاسم ورقم الهاتف والعنوان.' };
  }
  if (!isValidPhoneNumber(cleanPhone)) {
    return { valid: false, error: 'أدخل رقم هاتف جزائري أو دولي صحيح (9 إلى 15 رقماً).' };
  }
  return { valid: true };
}

export function buildWhatsAppOrderMessage(
  lines: CartLine[],
  form: OrderFormState,
  deliveryFee = DELIVERY_MIN_FEE
): string {
  const safeLines = lines
    .map((m) => ({
      ...m,
      price: sanitizePrice(m.price, 0),
      qty: sanitizeQuantity(m.qty),
      ar: sanitizePlainText(m.ar, 160),
      fr: sanitizePlainText(m.fr, 160),
    }))
    .filter((m) => m.qty > 0);
  const safeFee = sanitizePrice(deliveryFee, 0);
  const subtotal = calculateSubtotal(safeLines);
  const total = calculateTotal(subtotal, safeFee);
  const rows = ['*طلب جديد - أشكيم فود*'];
  const wilayaName = sanitizePlainText(form.wilayaName, 80);
  if (wilayaName) {
    rows.push(`الولاية: ${wilayaName}`);
  }
  rows.push(`الفرع: ${sanitizePlainText(form.branch, 100)}`);
  const zoneName = sanitizePlainText(form.zoneName, 100);
  if (zoneName) {
    rows.push(`المنطقة: ${zoneName}`);
  }
  rows.push(
    '',
    ...safeLines.map((m) => `• ${m.qty} × ${m.ar} (${m.fr}) = ${m.price * m.qty} دج`),
    '',
    `المجموع الفرعي: ${subtotal} دج`,
    `تكلفة التوصيل: ${safeFee} دج`,
    `المجموع الإجمالي: ${total} دج`
  );
  const sauceLabel = getSaucePreferenceLabel(form.saucePreference);
  if (sauceLabel) {
    rows.push(`الحار والمايونيز: ${sauceLabel}`);
  }
  rows.push(
    '',
    `الاسم: ${sanitizePlainText(form.name, MAX_ORDER_NAME_LENGTH)}`,
    `الهاتف: ${sanitizePlainText(form.phone, MAX_ORDER_PHONE_LENGTH)}`,
    `العنوان: ${sanitizePlainText(form.address, MAX_ORDER_ADDRESS_LENGTH)}`
  );
  if (isValidCoordinates(form.location)) {
    rows.push(
      `الموقع على خرائط جوجل: https://www.google.com/maps?q=${form.location.lat.toFixed(6)},${form.location.lng.toFixed(6)}`
    );
  }
  return rows.join('\n');
}

export function buildWhatsAppUrl(
  lines: CartLine[],
  form: OrderFormState,
  phoneNumber = WHATSAPP_NUMBER,
  deliveryFee = DELIVERY_MIN_FEE
): string {
  const safePhone = sanitizeDigitsOnly(phoneNumber, WHATSAPP_NUMBER);
  const message = buildWhatsAppOrderMessage(lines, form, deliveryFee);
  return `https://wa.me/${safePhone}?text=${encodeURIComponent(message)}`;
}

export function getAlgiersHour(date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Africa/Algiers',
    }).format(date)
  );
}

export function isRestaurantOpen(hour = getAlgiersHour()): boolean {
  return hour >= OPEN_HOUR && hour < CLOSE_HOUR;
}

export function isValidDrinkSize(item: MenuItem): boolean {
  if (item.cat !== 'drinks') return true;
  if (typeof item.volumeMl !== 'number') return false;
  return item.volumeMl > 0 && item.volumeMl <= 1000;
}

export function toggleCategorySelection(
  current: CategoryId[],
  catId: CategoryId
): CategoryId[] {
  if (current.includes(catId)) {
    return current.filter((id) => id !== catId);
  }
  return [...current, catId];
}

export function filterMenuItems(
  menu: MenuItem[],
  categories: MenuCategory[],
  selectedGroup: CategoryGroupId,
  selectedCategories: CategoryId[],
  query: string
): MenuItem[] {
  const allowedCategoryIds =
    selectedCategories.length > 0
      ? new Set<CategoryId>(selectedCategories)
      : selectedGroup === 'all'
        ? null
        : new Set<CategoryId>(categories.filter((c) => c.group === selectedGroup).map((c) => c.id));

  const normalizedQuery = query.trim().toLowerCase();

  return menu.filter((item) => {
    if (allowedCategoryIds && !allowedCategoryIds.has(item.cat)) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      item.ar.toLowerCase().includes(normalizedQuery) ||
      item.fr.toLowerCase().includes(normalizedQuery) ||
      (item.note ?? '').toLowerCase().includes(normalizedQuery)
    );
  });
}

export function getVisibleCategories(
  categories: MenuCategory[],
  filteredItems: MenuItem[],
  selectedGroup: CategoryGroupId,
  selectedCategories: CategoryId[],
  query: string
): { category: MenuCategory; items: MenuItem[] }[] {
  const byCat = new Map<CategoryId, MenuItem[]>();
  for (const item of filteredItems) {
    const existing = byCat.get(item.cat);
    if (existing) {
      existing.push(item);
    } else {
      byCat.set(item.cat, [item]);
    }
  }

  const normalizedQuery = query.trim().toLowerCase();
  const selectedSet = selectedCategories.length > 0 ? new Set(selectedCategories) : null;

  return categories
    .filter((category) => {
      if (normalizedQuery) {
        if (selectedSet && !selectedSet.has(category.id)) return false;
        if (!selectedSet && selectedGroup !== 'all' && category.group !== selectedGroup) {
          return false;
        }
        return (
          byCat.has(category.id) ||
          category.ar.toLowerCase().includes(normalizedQuery) ||
          category.fr.toLowerCase().includes(normalizedQuery)
        );
      }

      if (selectedSet) {
        return selectedSet.has(category.id);
      }
      if (selectedGroup !== 'all') {
        return category.group === selectedGroup;
      }
      return true;
    })
    .map((category) => ({
      category,
      items: byCat.get(category.id) ?? [],
    }));
}

export function safeLoadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    if (
      typeof fallback === 'object' &&
      fallback !== null &&
      !Array.isArray(fallback) &&
      (typeof parsed !== 'object' || Array.isArray(parsed))
    ) {
      return fallback;
    }
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function safeSaveStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
