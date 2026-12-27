import {
  CartLine,
  CartMap,
  CategoryGroupId,
  CategoryId,
  MenuCategory,
  MenuItem,
  OrderFormState,
  OrderValidationResult,
} from '../types/menu';
import { CLOSE_HOUR, DELIVERY_MIN_FEE, OPEN_HOUR, WHATSAPP_NUMBER } from '../data/menu';

export function buildCartLines(menu: MenuItem[], cart: CartMap): CartLine[] {
  return menu
    .filter((item) => (cart[item.id] ?? 0) > 0)
    .map((item) => ({
      ...item,
      qty: cart[item.id],
    }));
}

export function getTotalItemCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export function calculateSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.price * line.qty, 0);
}

export function calculateTotal(subtotal: number, deliveryFee = DELIVERY_MIN_FEE): number {
  return subtotal > 0 ? subtotal + deliveryFee : 0;
}

export function formatPrice(price: number): string {
  return `${price} دج`;
}

export function validateOrderForm(
  lines: CartLine[],
  form: OrderFormState,
  options?: { requireWilaya?: boolean; requireZone?: boolean }
): OrderValidationResult {
  if (!lines.length) {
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
  if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
    return { valid: false, error: 'املأ الاسم ورقم الهاتف والعنوان.' };
  }
  return { valid: true };
}

export function buildWhatsAppOrderMessage(
  lines: CartLine[],
  form: OrderFormState,
  deliveryFee = DELIVERY_MIN_FEE
): string {
  const subtotal = calculateSubtotal(lines);
  const total = calculateTotal(subtotal, deliveryFee);
  const rows = ['*طلب جديد - أشكيم فود*'];
  if (form.wilayaName?.trim()) {
    rows.push(`الولاية: ${form.wilayaName.trim()}`);
  }
  rows.push(`الفرع: ${form.branch.trim()}`);
  if (form.zoneName?.trim()) {
    rows.push(`المنطقة: ${form.zoneName.trim()}`);
  }
  rows.push(
    '',
    ...lines.map((m) => `• ${m.qty} × ${m.ar} (${m.fr}) = ${m.price * m.qty} دج`),
    '',
    `المجموع الفرعي: ${subtotal} دج`,
    `تكلفة التوصيل: ${deliveryFee} دج`,
    `المجموع الإجمالي: ${total} دج`,
    '',
    `الاسم: ${form.name.trim()}`,
    `الهاتف: ${form.phone.trim()}`,
    `العنوان: ${form.address.trim()}`
  );
  if (form.location) {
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
  const message = buildWhatsAppOrderMessage(lines, form, deliveryFee);
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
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
