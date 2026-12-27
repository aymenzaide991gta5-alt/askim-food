import { ANNABA_ZONE_SEEDS, DEFAULT_WILAYA_ID } from '../data/delivery';
import { BranchInfo, DeliveryZone, Wilaya } from '../types/menu';

export function getBranchWilayaId(branch: Pick<BranchInfo, 'wilayaId'>): string {
  const id = typeof branch.wilayaId === 'string' ? branch.wilayaId.trim() : '';
  return id || DEFAULT_WILAYA_ID;
}

export function normalizeBranchesWithWilaya(branches: BranchInfo[]): BranchInfo[] {
  return branches.map((b) => ({
    ...b,
    wilayaId: getBranchWilayaId(b),
  }));
}

export function getBranchesForWilaya(branches: BranchInfo[], wilayaId?: string | null): BranchInfo[] {
  if (!wilayaId) return normalizeBranchesWithWilaya(branches);
  return normalizeBranchesWithWilaya(branches).filter((b) => b.wilayaId === wilayaId);
}

export function getZonesForBranch(
  zones: DeliveryZone[],
  branchId?: string | null,
  wilayaId?: string | null
): DeliveryZone[] {
  if (!branchId) return [];
  return zones.filter(
    (z) => z.branchId === branchId && (!wilayaId || z.wilayaId === wilayaId)
  );
}

export function resolveDeliveryFee(
  zones: DeliveryZone[],
  branchId: string | null | undefined,
  zoneId: string | null | undefined,
  fallbackFee: number
): number {
  if (branchId && zoneId) {
    const matched = zones.find((z) => z.id === zoneId && z.branchId === branchId);
    if (matched && Number.isFinite(matched.price) && matched.price >= 0) {
      return Math.round(matched.price);
    }
  }
  return Math.max(0, Math.round(fallbackFee));
}

export function slugifyDeliveryId(prefix: string, name: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${clean || 'item'}_${Date.now().toString(36)}_${suffix}`;
}

/**
 * Clones delivery zone templates for a newly added branch inside a Wilaya:
 * 1) Prefers copying existing zones from a source branch in the same Wilaya (or the first branch with zones in that Wilaya).
 * 2) If none exist yet and wilayaId is 'annaba', seeds the 17 standard Annaba municipalities at fallbackFee.
 */
export function cloneZonesForNewBranch(
  targetBranchId: string,
  wilayaId: string,
  existingZones: DeliveryZone[],
  sourceBranchId?: string | null,
  defaultPrice = 200
): DeliveryZone[] {
  const alreadyHas = existingZones.some((z) => z.branchId === targetBranchId);
  if (alreadyHas) return [];

  const wilayaZones = existingZones.filter((z) => z.wilayaId === wilayaId);
  let templateSourceId = sourceBranchId ?? '';
  if (!templateSourceId) {
    templateSourceId = wilayaZones[0]?.branchId ?? '';
  }

  const templateZones = templateSourceId
    ? wilayaZones.filter((z) => z.branchId === templateSourceId)
    : [];

  if (templateZones.length > 0) {
    const seenNames = new Set<string>();
    const cloned: DeliveryZone[] = [];
    for (const src of templateZones) {
      const normalized = src.name.trim();
      if (!normalized || seenNames.has(normalized)) continue;
      seenNames.add(normalized);
      cloned.push({
        id: `${targetBranchId}__${slugifyDeliveryId('zone', normalized)}`,
        wilayaId,
        branchId: targetBranchId,
        name: normalized,
        price: Math.max(0, Math.round(src.price)),
      });
    }
    return cloned;
  }

  if (wilayaId === DEFAULT_WILAYA_ID) {
    return ANNABA_ZONE_SEEDS.map((z) => ({
      id: `${targetBranchId}__${z.slug}`,
      wilayaId,
      branchId: targetBranchId,
      name: z.name,
      price: Math.max(0, Math.round(defaultPrice)),
    }));
  }

  return [];
}

export function normalizeWilayaWhatsapp(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `213${digits.slice(1)}`;
  }
  return digits;
}

export function resolveWilayaWhatsapp(
  wilaya: Pick<Wilaya, 'whatsappNumber'> | null | undefined,
  fallbackWhatsapp: string
): { number: string; isFallback: boolean } {
  const custom = normalizeWilayaWhatsapp(wilaya?.whatsappNumber);
  if (custom) {
    return { number: custom, isFallback: false };
  }
  return { number: fallbackWhatsapp, isFallback: true };
}

export function resolveWilayaMinDeliveryFee(
  wilaya: Pick<Wilaya, 'minDeliveryFee'> | null | undefined,
  fallbackFee: number
): number {
  const raw = wilaya?.minDeliveryFee;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }
  return Math.max(0, Math.round(fallbackFee));
}

export function resolveWilayaHours(
  wilaya: Pick<Wilaya, 'openTime' | 'closeTime'> | null | undefined,
  fallbackOpenTime: string,
  fallbackCloseTime: string
): { openTime: string; closeTime: string; isCustom: boolean } {
  const open = typeof wilaya?.openTime === 'string' ? wilaya.openTime.trim() : '';
  const close = typeof wilaya?.closeTime === 'string' ? wilaya.closeTime.trim() : '';
  if (open && close) {
    return { openTime: open, closeTime: close, isCustom: true };
  }
  return { openTime: fallbackOpenTime, closeTime: fallbackCloseTime, isCustom: false };
}

export function normalizeWilayasList(raw: unknown, fallback: Wilaya[]): Wilaya[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const cleaned = raw
    .filter((w): w is Wilaya => Boolean(w && typeof w.id === 'string' && typeof w.name === 'string' && w.name.trim()))
    .map((w) => {
      const entry: Wilaya = { id: w.id.trim(), name: w.name.trim() };
      if (typeof w.openTime === 'string') entry.openTime = w.openTime.trim();
      if (typeof w.closeTime === 'string') entry.closeTime = w.closeTime.trim();
      if (typeof w.whatsappNumber === 'string') {
        entry.whatsappNumber = normalizeWilayaWhatsapp(w.whatsappNumber);
      }
      if (
        w.minDeliveryFee !== undefined &&
        w.minDeliveryFee !== null &&
        String(w.minDeliveryFee).trim() !== '' &&
        Number.isFinite(Number(w.minDeliveryFee)) &&
        Number(w.minDeliveryFee) >= 0
      ) {
        entry.minDeliveryFee = Math.round(Number(w.minDeliveryFee));
      }
      return entry;
    });
  return cleaned.length > 0 ? cleaned : fallback;
}

export function normalizeDeliveryZonesList(raw: unknown, fallback: DeliveryZone[]): DeliveryZone[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter(
      (z): z is DeliveryZone =>
        Boolean(
          z &&
            typeof z.id === 'string' &&
            typeof z.wilayaId === 'string' &&
            typeof z.branchId === 'string' &&
            typeof z.name === 'string' &&
            z.name.trim() &&
            Number.isFinite(Number(z.price)) &&
            Number(z.price) >= 0
        )
    )
    .map((z) => ({
      id: z.id.trim(),
      wilayaId: z.wilayaId.trim(),
      branchId: z.branchId.trim(),
      name: z.name.trim(),
      price: Math.round(Number(z.price)),
    }));
  return cleaned.length > 0 ? cleaned : fallback;
}
