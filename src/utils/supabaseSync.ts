import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  BranchInfo,
  BranchStatusOverride,
  CategoryGroupId,
  CategoryId,
  CommentsMap,
  CustomerLocation,
  DeliveryZone,
  ItemComment,
  LikesMap,
  MenuCategory,
  MenuItem,
  OrderLineSnapshot,
  OrderRecord,
  StoreSettings,
  StoreStatusMode,
  Wilaya,
} from '../types/menu';
import { DEFAULT_WILAYA_ID } from '../data/delivery';
import {
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_STORE_SETTINGS,
  buildBranchGoogleMapsUrl,
  evaluateBranchStatus,
  getStoreDeliveryFee,
  getStoreWhatsappNumber,
  normalizeStoreSettings,
} from './store';
import { normalizeWilayaWhatsapp } from './delivery';
import {
  isSafeObjectKey,
  sanitizeExternalUrl,
  sanitizeImageSrc,
  sanitizeOrderRecord,
  sanitizePrice,
  sanitizeQuantity,
  timingSafeEqualStrings,
} from './security';
import { supabase } from './supabaseClient';

export interface CategoryRow {
  id: string;
  ar: string;
  fr: string;
  image: string;
  group_id: string;
  sort_order?: number | null;
}

export interface MenuItemRow {
  id: number;
  cat: string;
  ar: string;
  fr: string;
  price: number;
  img: string;
  note?: string | null;
  volume_ml?: number | null;
  ingredients?: string | null;
  available?: boolean | null;
  branch_availability?: Record<string, boolean> | null;
  sort_order?: number | null;
}

export interface WilayaRow {
  id: string;
  name: string;
  sort_order?: number | null;
  open_time?: string | null;
  close_time?: string | null;
  whatsapp_number?: string | null;
  min_delivery_fee?: number | null;
}

export interface DeliveryZoneRow {
  id: string;
  wilaya_id: string;
  branch_id: string;
  name: string;
  price: number;
  sort_order?: number | null;
}

export interface BranchRow {
  id: string;
  wilaya_id?: string | null;
  name: string;
  address: string;
  phone: string;
  phones?: string[] | null;
  google_maps_url?: string | null;
  location?: CustomerLocation | null;
  open_time?: string | null;
  close_time?: string | null;
  is_open?: boolean | null;
  status_mode?: string | null;
  closed_reason?: string | null;
  created_at?: string | null;
}

export interface StoreSettingsRow {
  id: string;
  whatsapp_number: string;
  delivery_fee: number;
  open_time: string;
  close_time: string;
  mode: string;
  reason?: string | null;
  admin_password?: string | null;
  branch_overrides?: Record<string, BranchStatusOverride> | null;
}

export interface OrderRow {
  id: string;
  created_at: string;
  wilaya_name?: string | null;
  zone_name?: string | null;
  branch_id: string;
  branch_name: string;
  customer_name: string;
  customer_phone: string;
  address: string;
  items: OrderLineSnapshot[];
  subtotal: number;
  delivery_fee: number;
  total: number;
}

export interface ItemLikeRow {
  item_id: number;
  count: number;
}

export interface ItemCommentRow {
  item_id: number;
  comments: ItemComment[];
}

export function parseLocationFromGoogleMapsUrl(url?: string | null): CustomerLocation | null {
  if (!url || typeof url !== 'string') return null;
  const match = /[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(url);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function categoryRowToModel(row: CategoryRow): MenuCategory {
  const validGroups: Exclude<CategoryGroupId, 'all'>[] = [
    'offers',
    'tacos',
    'sandwiches',
    'burgers',
    'pizzas',
    'crispy',
    'extras',
    'drinks',
  ];
  const group = validGroups.includes(row.group_id as Exclude<CategoryGroupId, 'all'>)
    ? (row.group_id as Exclude<CategoryGroupId, 'all'>)
    : 'extras';

  return {
    id: row.id,
    ar: row.ar,
    fr: row.fr,
    image: sanitizeImageSrc(row.image ?? ''),
    group,
  };
}

export function categoryModelToRow(cat: MenuCategory, sortOrder = 0): CategoryRow {
  return {
    id: cat.id,
    ar: cat.ar,
    fr: cat.fr,
    image: sanitizeImageSrc(cat.image ?? ''),
    group_id: cat.group,
    sort_order: sortOrder,
  };
}

export function menuItemRowToModel(row: MenuItemRow): MenuItem {
  const item: MenuItem = {
    id: Number(row.id),
    cat: row.cat,
    ar: row.ar,
    fr: row.fr,
    price: sanitizePrice(row.price, 0),
    img: sanitizeImageSrc(row.img ?? ''),
    available: row.available !== false,
  };
  if (row.note) item.note = row.note;
  if (typeof row.volume_ml === 'number' && Number.isFinite(row.volume_ml)) {
    item.volumeMl = row.volume_ml;
  }
  if (row.ingredients) item.ingredients = row.ingredients;
  if (
    row.branch_availability &&
    typeof row.branch_availability === 'object' &&
    !Array.isArray(row.branch_availability) &&
    Object.keys(row.branch_availability).length > 0
  ) {
    const cleaned: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(row.branch_availability)) {
      if (isSafeObjectKey(k) && typeof v === 'boolean') cleaned[k] = v;
    }
    if (Object.keys(cleaned).length > 0) {
      item.branchAvailability = cleaned;
    }
  }
  return item;
}

export function menuItemModelToRow(item: MenuItem, sortOrder = 0): MenuItemRow {
  return {
    id: item.id,
    cat: item.cat,
    ar: item.ar,
    fr: item.fr,
    price: item.price,
    img: item.img ?? '',
    note: item.note ?? null,
    volume_ml: typeof item.volumeMl === 'number' ? item.volumeMl : null,
    ingredients: item.ingredients ?? null,
    available: item.available !== false,
    branch_availability:
      item.branchAvailability && Object.keys(item.branchAvailability).length > 0
        ? item.branchAvailability
        : {},
    sort_order: sortOrder,
  };
}

export function wilayaRowToModel(row: WilayaRow): Wilaya {
  const model: Wilaya = {
    id: row.id,
    name: row.name,
  };
  if (typeof row.open_time === 'string') {
    model.openTime = row.open_time.trim();
  }
  if (typeof row.close_time === 'string') {
    model.closeTime = row.close_time.trim();
  }
  if (typeof row.whatsapp_number === 'string') {
    model.whatsappNumber = normalizeWilayaWhatsapp(row.whatsapp_number);
  }
  if (
    row.min_delivery_fee !== undefined &&
    row.min_delivery_fee !== null &&
    Number.isFinite(Number(row.min_delivery_fee)) &&
    Number(row.min_delivery_fee) >= 0
  ) {
    model.minDeliveryFee = Math.round(Number(row.min_delivery_fee));
  }
  return model;
}

export function wilayaModelToRow(wilaya: Wilaya, sortOrder = 0): WilayaRow {
  return {
    id: wilaya.id,
    name: wilaya.name,
    sort_order: sortOrder,
    open_time: typeof wilaya.openTime === 'string' ? wilaya.openTime.trim() : '',
    close_time: typeof wilaya.closeTime === 'string' ? wilaya.closeTime.trim() : '',
    whatsapp_number: normalizeWilayaWhatsapp(wilaya.whatsappNumber),
    min_delivery_fee:
      typeof wilaya.minDeliveryFee === 'number' &&
      Number.isFinite(wilaya.minDeliveryFee) &&
      wilaya.minDeliveryFee >= 0
        ? Math.round(wilaya.minDeliveryFee)
        : null,
  };
}

export function deliveryZoneRowToModel(row: DeliveryZoneRow): DeliveryZone {
  return {
    id: row.id,
    wilayaId: row.wilaya_id || DEFAULT_WILAYA_ID,
    branchId: row.branch_id,
    name: row.name,
    price: Math.max(0, Math.round(Number(row.price) || 0)),
  };
}

export function deliveryZoneModelToRow(zone: DeliveryZone, sortOrder = 0): DeliveryZoneRow {
  return {
    id: zone.id,
    wilaya_id: zone.wilayaId || DEFAULT_WILAYA_ID,
    branch_id: zone.branchId,
    name: zone.name,
    price: Math.max(0, Math.round(zone.price)),
    sort_order: sortOrder,
  };
}

export function branchRowToModel(row: BranchRow): BranchInfo {
  const phones =
    Array.isArray(row.phones) && row.phones.length > 0
      ? row.phones.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : row.phone
        ? [row.phone]
        : [];
  const location =
    row.location &&
    typeof row.location === 'object' &&
    Number.isFinite(Number(row.location.lat)) &&
    Number.isFinite(Number(row.location.lng))
      ? { lat: Number(row.location.lat), lng: Number(row.location.lng) }
      : parseLocationFromGoogleMapsUrl(row.google_maps_url);

  const googleMapsUrl =
    sanitizeExternalUrl(row.google_maps_url) ||
    buildBranchGoogleMapsUrl({ location }) ||
    undefined;

  return {
    id: row.id,
    wilayaId: typeof row.wilaya_id === 'string' && row.wilaya_id.trim() ? row.wilaya_id.trim() : DEFAULT_WILAYA_ID,
    name: row.name,
    address: row.address ?? '',
    phone: row.phone || phones[0] || '',
    phones: phones.length > 0 ? phones : undefined,
    location,
    googleMapsUrl,
  };
}

export function branchModelToRow(branch: BranchInfo, settings?: StoreSettings): BranchRow {
  const phones =
    Array.isArray(branch.phones) && branch.phones.length > 0
      ? branch.phones
      : branch.phone
        ? [branch.phone]
        : [];
  const googleMapsUrl = buildBranchGoogleMapsUrl(branch);
  const effectiveSettings = settings ? normalizeStoreSettings(settings) : DEFAULT_STORE_SETTINGS;
  const evaluated = evaluateBranchStatus(effectiveSettings, branch);
  const override = effectiveSettings.branchOverrides?.[branch.id];

  return {
    id: branch.id,
    wilaya_id: branch.wilayaId || DEFAULT_WILAYA_ID,
    name: branch.name,
    address: branch.address ?? '',
    phone: branch.phone || phones[0] || '',
    phones,
    google_maps_url: googleMapsUrl,
    location: branch.location ?? null,
    open_time: effectiveSettings.openTime,
    close_time: effectiveSettings.closeTime,
    is_open: evaluated.isOpen,
    status_mode: override?.mode ?? 'auto',
    closed_reason: override?.reason ?? '',
  };
}

export function storeSettingsRowToModel(
  row: StoreSettingsRow,
  branchRows?: BranchRow[]
): StoreSettings {
  const baseOverrides: Record<string, BranchStatusOverride> =
    row.branch_overrides && typeof row.branch_overrides === 'object'
      ? { ...row.branch_overrides }
      : {};

  // Merge any explicit status_mode/closed_reason edited directly in Supabase branches table
  if (Array.isArray(branchRows)) {
    for (const br of branchRows) {
      if (!br || !br.id) continue;
      if (baseOverrides[br.id]) continue;
      const mode: StoreStatusMode =
        br.status_mode === 'open' || br.status_mode === 'closed' || br.status_mode === 'auto'
          ? br.status_mode
          : br.is_open === false
            ? 'closed'
            : 'auto';
      const reason = typeof br.closed_reason === 'string' ? br.closed_reason.trim() : '';
      if (mode !== 'auto' || reason) {
        baseOverrides[br.id] = { mode, reason };
      }
    }
  }

  return normalizeStoreSettings({
    openTime: row.open_time,
    closeTime: row.close_time,
    mode: row.mode,
    reason: row.reason ?? '',
    whatsappNumber: row.whatsapp_number,
    deliveryFee: row.delivery_fee,
    adminPassword:
      typeof row.admin_password === 'string' && row.admin_password.trim()
        ? row.admin_password.trim()
        : undefined,
    branchOverrides: baseOverrides,
  });
}

export function storeSettingsModelToRow(settings: StoreSettings): StoreSettingsRow {
  const safe = normalizeStoreSettings(settings);
  const row: StoreSettingsRow = {
    id: 'default',
    whatsapp_number: getStoreWhatsappNumber(safe),
    delivery_fee: getStoreDeliveryFee(safe),
    open_time: safe.openTime,
    close_time: safe.closeTime,
    mode: safe.mode,
    reason: safe.reason ?? '',
    branch_overrides: safe.branchOverrides ?? {},
  };
  if (safe.adminPassword && safe.adminPassword.trim()) {
    row.admin_password = safe.adminPassword.trim();
  }
  return row;
}

export function buildPublicStoreSettingsPatch(
  settings: StoreSettings
): Omit<StoreSettingsRow, 'id' | 'admin_password'> {
  const {
    id: _omittedId,
    admin_password: _omittedPass,
    ...patch
  } = storeSettingsModelToRow(settings);
  return patch;
}

export function orderRowToModel(row: OrderRow): OrderRecord {
  const order: OrderRecord = {
    id: row.id,
    createdAt: row.created_at,
    branchId: row.branch_id,
    branchName: row.branch_name,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    address: row.address,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal) || 0,
    deliveryFee: Number(row.delivery_fee) || 0,
    total: Number(row.total) || 0,
  };
  if (row.wilaya_name) order.wilayaName = row.wilaya_name;
  if (row.zone_name) order.zoneName = row.zone_name;
  return sanitizeOrderRecord(order);
}

export function orderModelToRow(order: OrderRecord): OrderRow {
  const safe = sanitizeOrderRecord(order);
  return {
    id: safe.id,
    created_at: safe.createdAt,
    wilaya_name: safe.wilayaName ?? null,
    zone_name: safe.zoneName ?? null,
    branch_id: safe.branchId,
    branch_name: safe.branchName,
    customer_name: safe.customerName,
    customer_phone: safe.customerPhone,
    address: safe.address,
    items: safe.items,
    subtotal: safe.subtotal,
    delivery_fee: safe.deliveryFee,
    total: safe.total,
  };
}

export function mergeRemoteLikesWithLocal(localLikes: LikesMap, rows: ItemLikeRow[]): LikesMap {
  const next: LikesMap = { ...localLikes };
  for (const row of rows) {
    const id = Number(row.item_id);
    if (!Number.isFinite(id)) continue;
    next[id] = {
      count: Math.max(0, Number(row.count) || 0),
      likedByMe: Boolean(localLikes[id]?.likedByMe),
    };
  }
  return next;
}

export function mergeRemoteCommentsWithLocal(
  localComments: CommentsMap,
  rows: ItemCommentRow[]
): CommentsMap {
  const next: CommentsMap = { ...localComments };
  for (const row of rows) {
    const id = Number(row.item_id);
    if (!Number.isFinite(id) || !Array.isArray(row.comments)) continue;
    const localList = localComments[id] ?? [];
    const localCommentMap = new Map(localList.map((c) => [c.id, c]));
    next[id] = row.comments.map((remoteComment) => {
      const localComment = localCommentMap.get(remoteComment.id);
      const localReplies = new Map((localComment?.replies ?? []).map((r) => [r.id, r]));
      return {
        ...remoteComment,
        heartedByMe: Boolean(localComment?.heartedByMe),
        replies: Array.isArray(remoteComment.replies)
          ? remoteComment.replies.map((rep) => ({
              ...rep,
              heartedByMe: Boolean(localReplies.get(rep.id)?.heartedByMe),
            }))
          : [],
      };
    });
  }
  return next;
}

export interface SupabaseHydrationPayload {
  categories: MenuCategory[] | null;
  menu: MenuItem[] | null;
  menuRowCount: number | null;
  wilayas: Wilaya[] | null;
  deliveryZones: DeliveryZone[] | null;
  branches: BranchInfo[] | null;
  storeSettings: StoreSettings | null;
  orders: OrderRecord[] | null;
  likeRows: ItemLikeRow[] | null;
  commentRows: ItemCommentRow[] | null;
}

function withTimeout<T>(promise: Promise<T>, ms = 8000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('supabase_timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function fetchAllSupabaseData(options?: {
  includeOrders?: boolean;
}): Promise<SupabaseHydrationPayload> {
  const includeOrders = options?.includeOrders === true;
  const empty: SupabaseHydrationPayload = {
    categories: null,
    menu: null,
    menuRowCount: null,
    wilayas: null,
    deliveryZones: null,
    branches: null,
    storeSettings: null,
    orders: null,
    likeRows: null,
    commentRows: null,
  };

  try {
    const [
      catRes,
      menuRes,
      wilayaRes,
      zoneRes,
      branchRes,
      settingsRes,
      ordersRes,
      likesRes,
      commentsRes,
    ] = await withTimeout(
      Promise.all([
        supabase.from('menu_categories').select('*').order('sort_order', { ascending: true }),
        supabase
          .from('menu_items')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('id', { ascending: true }),
        supabase.from('wilayas').select('*').order('sort_order', { ascending: true }),
        supabase.from('delivery_zones').select('*').order('sort_order', { ascending: true }),
        supabase.from('branches').select('*').order('created_at', { ascending: true }),
        // Explicit public columns: NEVER download admin_password on storefront load
        supabase
          .from('store_settings')
          .select('id,whatsapp_number,delivery_fee,open_time,close_time,mode,reason,branch_overrides')
          .eq('id', 'default')
          .maybeSingle(),
        includeOrders
          ? supabase.from('orders').select('*').order('created_at', { ascending: false })
          : Promise.resolve({ data: null, error: null }),
        supabase.from('item_likes').select('*'),
        supabase.from('item_comments').select('*'),
      ]),
      9000
    );

    if (!catRes.error && Array.isArray(catRes.data) && catRes.data.length > 0) {
      empty.categories = (catRes.data as CategoryRow[]).map(categoryRowToModel);
    }
    if (!menuRes.error && Array.isArray(menuRes.data)) {
      empty.menuRowCount = menuRes.data.length;
      if (menuRes.data.length > 0) {
        empty.menu = (menuRes.data as MenuItemRow[]).map(menuItemRowToModel);
      }
    }
    if (!wilayaRes.error && Array.isArray(wilayaRes.data) && wilayaRes.data.length > 0) {
      empty.wilayas = (wilayaRes.data as WilayaRow[]).map(wilayaRowToModel);
    }
    if (!zoneRes.error && Array.isArray(zoneRes.data) && zoneRes.data.length > 0) {
      empty.deliveryZones = (zoneRes.data as DeliveryZoneRow[]).map(deliveryZoneRowToModel);
    }
    const branchRows =
      !branchRes.error && Array.isArray(branchRes.data) ? (branchRes.data as BranchRow[]) : null;
    if (branchRows && branchRows.length > 0) {
      empty.branches = branchRows.map(branchRowToModel);
    }
    if (!settingsRes.error && settingsRes.data) {
      empty.storeSettings = storeSettingsRowToModel(
        settingsRes.data as StoreSettingsRow,
        branchRows ?? undefined
      );
    }
    if (includeOrders && !ordersRes.error && Array.isArray(ordersRes.data)) {
      empty.orders = (ordersRes.data as OrderRow[]).map(orderRowToModel);
    }
    if (!likesRes.error && Array.isArray(likesRes.data)) {
      empty.likeRows = likesRes.data as ItemLikeRow[];
    }
    if (!commentsRes.error && Array.isArray(commentsRes.data)) {
      empty.commentRows = commentsRes.data as ItemCommentRow[];
    }
  } catch {
    // Graceful fallback to local/default state when tables are not yet provisioned, slow, or offline
  }

  return empty;
}

/**
 * Fetches live authoritative menu items, delivery zones, and wilayas straight from Supabase
 * right before checkout so tampered localStorage prices can never alter order totals.
 */
export async function fetchAuthoritativeCatalogForCheckout(): Promise<{
  menu: MenuItem[] | null;
  deliveryZones: DeliveryZone[] | null;
  wilayas: Wilaya[] | null;
}> {
  try {
    const [menuRes, zoneRes, wilayaRes] = await withTimeout(
      Promise.all([
        supabase.from('menu_items').select('id,cat,ar,fr,price,available,branch_availability'),
        supabase.from('delivery_zones').select('id,wilaya_id,branch_id,name,price'),
        supabase.from('wilayas').select('id,name,min_delivery_fee,whatsapp_number,open_time,close_time'),
      ]),
      4500
    );
    return {
      menu:
        !menuRes.error && Array.isArray(menuRes.data) && menuRes.data.length > 0
          ? (menuRes.data as MenuItemRow[]).map((r) => menuItemRowToModel({ ...r, img: '' }))
          : null,
      deliveryZones:
        !zoneRes.error && Array.isArray(zoneRes.data) && zoneRes.data.length > 0
          ? (zoneRes.data as DeliveryZoneRow[]).map(deliveryZoneRowToModel)
          : null,
      wilayas:
        !wilayaRes.error && Array.isArray(wilayaRes.data) && wilayaRes.data.length > 0
          ? (wilayaRes.data as WilayaRow[]).map(wilayaRowToModel)
          : null,
    };
  } catch {
    return { menu: null, deliveryZones: null, wilayas: null };
  }
}

export async function fetchOrdersRemote(adminPassword?: string): Promise<OrderRecord[] | null> {
  if (adminPassword) {
    try {
      const rpcRes = await withTimeout(
        Promise.resolve(
          supabase.rpc('get_admin_orders', { input_password: adminPassword })
        ),
        7000
      );
      if (!rpcRes.error && Array.isArray(rpcRes.data)) {
        return (rpcRes.data as OrderRow[]).map(orderRowToModel);
      }
      if (!isRpcMissingError(rpcRes.error)) {
        return null;
      }
    } catch {
      // Fallback below only if RPC is not deployed yet
    }
  }
  try {
    const { data, error } = await withTimeout(
      Promise.resolve(
        supabase.from('orders').select('*').order('created_at', { ascending: false })
      ),
      7000
    );
    if (!error && Array.isArray(data)) {
      return (data as OrderRow[]).map(orderRowToModel);
    }
  } catch {
    // Ignore
  }
  return null;
}

/**
 * Protects the storefront menu when Supabase `menu_items` is empty or only
 * partially seeded (e.g. 1 test row while 30 categories exist). Preserves any
 * saved remote edits/custom items on top of the default catalog until the full
 * menu is actually populated in the database.
 */
export function reconcileMenuWithDefaults(
  remoteMenu: MenuItem[] | null,
  defaultMenu: MenuItem[],
  categoriesCount: number
): MenuItem[] {
  if (!remoteMenu || remoteMenu.length === 0) {
    return defaultMenu;
  }
  const looksPartiallySeeded =
    remoteMenu.length < 5 && categoriesCount >= 10 && defaultMenu.length >= 20;
  if (!looksPartiallySeeded) {
    return remoteMenu;
  }

  const remoteById = new Map<number, MenuItem>();
  for (const item of remoteMenu) {
    remoteById.set(item.id, item);
  }
  const merged = defaultMenu.map((item) => remoteById.get(item.id) ?? item);
  const defaultIds = new Set(defaultMenu.map((m) => m.id));
  const extraCustom = remoteMenu.filter((item) => !defaultIds.has(item.id));
  return [...extraCustom, ...merged];
}

function isRpcMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    /could not find the function|does not exist/i.test(error.message || '')
  );
}

/**
 * Verifies the admin password via server-side Supabase RPC (`verify_admin_password`)
 * so the stored hash/password is NEVER sent back to the browser. Falls back cleanly
 * with constant-time comparison only if the owner has not yet applied the hardened SQL.
 */
export async function verifyAdminPasswordRemote(
  candidatePassword: string,
  fallback = DEFAULT_ADMIN_PASSWORD
): Promise<{ ok: boolean; mode: 'rpc' | 'legacy' }> {
  const input = candidatePassword;
  if (!input) return { ok: false, mode: 'rpc' };

  try {
    const rpcRes = await withTimeout(
      Promise.resolve(
        supabase.rpc('verify_admin_password', { input_password: input })
      ),
      6000
    );
    if (!rpcRes.error && typeof rpcRes.data === 'boolean') {
      return { ok: rpcRes.data, mode: 'rpc' };
    }
    if (!isRpcMissingError(rpcRes.error)) {
      return { ok: false, mode: 'rpc' };
    }
  } catch {
    // Network error — fall through safely to legacy check below
  }

  const currentPass = await fetchAdminPasswordRemote(fallback);
  return {
    ok: timingSafeEqualStrings(input, currentPass),
    mode: 'legacy',
  };
}

export async function changeAdminPasswordSecureRemote(
  oldPassword: string,
  newPassword: string,
  fallback = DEFAULT_ADMIN_PASSWORD
): Promise<{ ok: boolean; error?: string; mode: 'rpc' | 'legacy' }> {
  const oldVal = oldPassword.trim();
  const newVal = newPassword.trim();
  if (!oldVal || !newVal) {
    return { ok: false, error: 'يرجى إدخال كلمة السر القديمة والجديدة', mode: 'rpc' };
  }
  if (newVal.length < 6) {
    return { ok: false, error: 'كلمة السر الجديدة يجب أن تتكون من 6 أحرف على الأقل', mode: 'rpc' };
  }

  try {
    const rpcRes = await withTimeout(
      Promise.resolve(
        supabase.rpc('change_admin_password', {
          old_password: oldVal,
          new_password: newVal,
        })
      ),
      6000
    );
    if (!rpcRes.error) {
      if (rpcRes.data === true) {
        return { ok: true, mode: 'rpc' };
      }
      return { ok: false, error: 'كلمة السر القديمة غير صحيحة', mode: 'rpc' };
    }
    if (!isRpcMissingError(rpcRes.error)) {
      return {
        ok: false,
        error: rpcRes.error.message || 'تعذر تغيير كلمة السر في Supabase',
        mode: 'rpc',
      };
    }
  } catch {
    // Fall through to legacy update only when RPC isn't deployed yet
  }

  const currentRemotePass = await fetchAdminPasswordRemote(fallback);
  if (!timingSafeEqualStrings(oldVal, currentRemotePass)) {
    return { ok: false, error: 'كلمة السر القديمة غير صحيحة', mode: 'legacy' };
  }
  const legacyResult = await updateAdminPasswordRemote(newVal);
  return { ...legacyResult, mode: 'legacy' };
}

export async function fetchAdminPasswordRemote(fallback = DEFAULT_ADMIN_PASSWORD): Promise<string> {
  try {
    const { data, error } = await withTimeout(
      Promise.resolve(
        supabase.from('store_settings').select('admin_password').eq('id', 'default').maybeSingle()
      ),
      6000
    );
    if (!error && data && typeof data.admin_password === 'string' && data.admin_password.trim()) {
      return data.admin_password.trim();
    }
  } catch {
    // Fallback below
  }
  return fallback;
}

export async function updateAdminPasswordRemote(
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const cleaned = newPassword.trim();
  if (!cleaned) {
    return { ok: false, error: 'كلمة السر الجديدة لا يمكن أن تكون فارغة' };
  }
  try {
    const { error } = await supabase
      .from('store_settings')
      .update({ admin_password: cleaned })
      .eq('id', 'default');
    if (error) {
      return { ok: false, error: error.message || 'تعذر حفظ كلمة السر في Supabase' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر الاتصال بـ Supabase',
    };
  }
}

export async function upsertMenuItem(item: MenuItem, sortOrder = 0): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('menu_items')
      .upsert(menuItemModelToRow(item, sortOrder), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteMenuItemRemote(id: number): Promise<boolean> {
  try {
    const { error } = await supabase.from('menu_items').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertCategoryRemote(cat: MenuCategory, sortOrder = 0): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('menu_categories')
      .upsert(categoryModelToRow(cat, sortOrder), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCategoryRemote(id: CategoryId): Promise<boolean> {
  try {
    await supabase.from('menu_items').delete().eq('cat', id);
    const { error } = await supabase.from('menu_categories').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertWilayaRemote(wilaya: Wilaya, sortOrder = 0): Promise<boolean> {
  try {
    const row = wilayaModelToRow(wilaya, sortOrder);
    const { error } = await supabase
      .from('wilayas')
      .upsert(row, { onConflict: 'id' });
    if (
      error &&
      /open_time|close_time|whatsapp_number|min_delivery_fee/i.test(error.message || '')
    ) {
      const retry = await supabase
        .from('wilayas')
        .upsert({ id: row.id, name: row.name, sort_order: row.sort_order }, { onConflict: 'id' });
      return !retry.error;
    }
    return !error;
  } catch {
    return false;
  }
}

export async function deleteWilayaRemote(id: string): Promise<boolean> {
  try {
    await supabase.from('delivery_zones').delete().eq('wilaya_id', id);
    const { error } = await supabase.from('wilayas').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertDeliveryZoneRemote(
  zone: DeliveryZone,
  sortOrder = 0
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('delivery_zones')
      .upsert(deliveryZoneModelToRow(zone, sortOrder), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function upsertDeliveryZonesBatchRemote(zones: DeliveryZone[]): Promise<boolean> {
  if (zones.length === 0) return true;
  try {
    const { error } = await supabase
      .from('delivery_zones')
      .upsert(
        zones.map((z, idx) => deliveryZoneModelToRow(z, idx)),
        { onConflict: 'id' }
      );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteDeliveryZoneRemote(id: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('delivery_zones').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertBranchRemote(
  branch: BranchInfo,
  settings?: StoreSettings
): Promise<boolean> {
  try {
    const row = branchModelToRow(branch, settings);
    const { error } = await supabase
      .from('branches')
      .upsert(row, { onConflict: 'id' });
    if (error && error.message?.includes('wilaya_id')) {
      const { wilaya_id: _omitted, ...legacyRow } = row;
      const retry = await supabase
        .from('branches')
        .upsert(legacyRow, { onConflict: 'id' });
      return !retry.error;
    }
    return !error;
  } catch {
    return false;
  }
}

export async function deleteBranchRemote(id: string): Promise<boolean> {
  try {
    await supabase.from('delivery_zones').delete().eq('branch_id', id);
    const { error } = await supabase.from('branches').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function upsertStoreSettingsRemote(
  settings: StoreSettings,
  branches: BranchInfo[]
): Promise<boolean> {
  try {
    const publicSettingsPatch = buildPublicStoreSettingsPatch(settings);
    const { error } = await supabase
      .from('store_settings')
      .update(publicSettingsPatch)
      .eq('id', 'default');

    if (branches.length > 0) {
      const rows = branches.map((b) => branchModelToRow(b, settings));
      const brRes = await supabase
        .from('branches')
        .upsert(rows, { onConflict: 'id' });
      if (brRes.error && brRes.error.message?.includes('wilaya_id')) {
        const legacyRows = rows.map(({ wilaya_id: _omitted, ...rest }) => rest);
        await supabase.from('branches').upsert(legacyRows, { onConflict: 'id' });
      }
    }
    return !error;
  } catch {
    return false;
  }
}

export interface OrderSubmitResult {
  ok: boolean;
  order: OrderRecord;
  serverValidated: boolean;
  error?: string;
  missingMenuItem?: boolean;
}

/**
 * Submits an order using PostgreSQL server-side price verification (`create_validated_order` RPC)
 * so unit prices, delivery fee, and grand total are recomputed on the database server and
 * cannot be tampered with by editing browser storage or intercepting HTTP requests.
 */
export async function submitOrderSecureRemote(
  order: OrderRecord,
  zoneId?: string | null
): Promise<OrderSubmitResult> {
  const safeOrder = sanitizeOrderRecord(order);
  try {
    const rpcRes = await withTimeout(
      Promise.resolve(
        supabase.rpc('create_validated_order', {
          p_id: safeOrder.id,
          p_wilaya_name: safeOrder.wilayaName ?? null,
          p_zone_id: zoneId ?? null,
          p_branch_id: safeOrder.branchId,
          p_branch_name: safeOrder.branchName,
          p_customer_name: safeOrder.customerName,
          p_customer_phone: safeOrder.customerPhone,
          p_address: safeOrder.address,
          p_items: safeOrder.items.map((it) => ({
            id: it.id,
            qty: sanitizeQuantity(it.qty),
          })),
        })
      ),
      8000
    );
    if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
      const serverRow = rpcRes.data as OrderRow;
      return { ok: true, order: orderRowToModel(serverRow), serverValidated: true };
    }
    if (!isRpcMissingError(rpcRes.error)) {
      const msg = rpcRes.error?.message || 'تعذّر تسجيل الطلب في قاعدة البيانات';
      const missingMenuItem = /menu item .* does not exist|unavailable or does not exist/i.test(msg);
      return {
        ok: false,
        order: safeOrder,
        serverValidated: true,
        error: missingMenuItem
          ? 'بعض الوجبات في السلة غير مضافة بعد في جدول menu_items في Supabase — اضغط «مزامنة الوجبات الناقصة» في لوحة الإدارة'
          : msg,
        missingMenuItem,
      };
    }
  } catch (err) {
    return {
      ok: false,
      order: safeOrder,
      serverValidated: true,
      error: err instanceof Error ? err.message : 'تعذّر الاتصال بقاعدة البيانات',
    };
  }

  const ok = await insertOrderRemote(safeOrder);
  return {
    ok,
    order: safeOrder,
    serverValidated: false,
    ...(ok ? {} : { error: 'تعذّر حفظ الطلب في Supabase — تحقق من الاتصال' }),
  };
}

export async function insertOrderRemote(order: OrderRecord): Promise<boolean> {
  try {
    const row = orderModelToRow(order);
    const { error } = await supabase
      .from('orders')
      .upsert(row, { onConflict: 'id' });
    if (error && (error.message?.includes('wilaya_name') || error.message?.includes('zone_name'))) {
      const { wilaya_name: _w, zone_name: _z, ...legacyOrder } = row;
      const retry = await supabase
        .from('orders')
        .upsert(legacyOrder, { onConflict: 'id' });
      return !retry.error;
    }
    return !error;
  } catch {
    return false;
  }
}

export async function deleteOrderRemote(
  orderId: string,
  adminPassword?: string
): Promise<{ ok: boolean; error?: string; rpcMissing?: boolean }> {
  const cleanId = orderId.trim();
  if (!cleanId) return { ok: false, error: 'معرّف الطلب غير صالح' };

  if (adminPassword) {
    try {
      const rpcRes = await withTimeout(
        Promise.resolve(
          supabase.rpc('delete_admin_order', {
            input_password: adminPassword,
            target_order_id: cleanId,
          })
        ),
        7000
      );
      if (!rpcRes.error) {
        return { ok: rpcRes.data === true };
      }
      if (isRpcMissingError(rpcRes.error)) {
        return {
          ok: false,
          rpcMissing: true,
          error: 'دالة حذف الطلب الفردي غير مضافة بعد في SQL — نفّذ كود SQL المحدّث مرة واحدة',
        };
      }
      return {
        ok: false,
        error: rpcRes.error.message || 'تعذّر حذف الطلب من قاعدة البيانات',
      };
    } catch {
      return { ok: false, error: 'تعذّر الاتصال بقاعدة البيانات لحذف الطلب' };
    }
  }

  try {
    const { error } = await supabase.from('orders').delete().eq('id', cleanId);
    return error
      ? { ok: false, error: error.message || 'تعذّر حذف الطلب من قاعدة البيانات' }
      : { ok: true };
  } catch {
    return { ok: false, error: 'تعذّر الاتصال بقاعدة البيانات' };
  }
}

export async function clearOrdersRemote(adminPassword?: string): Promise<boolean> {
  if (adminPassword) {
    try {
      const rpcRes = await withTimeout(
        Promise.resolve(
          supabase.rpc('clear_admin_orders', { input_password: adminPassword })
        ),
        7000
      );
      if (!rpcRes.error) {
        return rpcRes.data === true;
      }
      if (!isRpcMissingError(rpcRes.error)) {
        return false;
      }
    } catch {
      // Fallback below only if RPC is not deployed yet
    }
  }
  try {
    const { error } = await supabase.from('orders').delete().neq('id', '');
    return !error;
  } catch {
    return false;
  }
}

/**
 * Safely inserts any missing default menu items into `public.menu_items` (with `ignoreDuplicates: true`)
 * so existing owner edits in Supabase are never overwritten and all 299 meals pass `create_validated_order`.
 */
export async function syncMissingDefaultMenuItemsRemote(
  categories: MenuCategory[],
  defaultMenu: MenuItem[]
): Promise<{ ok: boolean; inserted: number; error?: string }> {
  try {
    const { data: existingRows, error: fetchErr } = await withTimeout(
      Promise.resolve(supabase.from('menu_items').select('id')),
      8000
    );
    if (fetchErr) {
      return { ok: false, inserted: 0, error: fetchErr.message };
    }
    const existingIds = new Set<number>(
      Array.isArray(existingRows) ? existingRows.map((r) => Number((r as { id: number }).id)) : []
    );
    const missing = defaultMenu.filter((item) => !existingIds.has(item.id));
    if (missing.length === 0) {
      return { ok: true, inserted: 0 };
    }

    if (categories.length > 0) {
      await supabase
        .from('menu_categories')
        .upsert(
          categories.map((c, idx) => categoryModelToRow(c, idx)),
          { onConflict: 'id', ignoreDuplicates: true }
        );
    }

    const chunkSize = 50;
    for (let i = 0; i < missing.length; i += chunkSize) {
      const chunk = missing.slice(i, i + chunkSize);
      const rows = chunk.map((m, offset) => menuItemModelToRow(m, i + offset));
      const { error } = await supabase
        .from('menu_items')
        .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
      if (error) {
        return { ok: false, inserted: i, error: error.message };
      }
    }
    return { ok: true, inserted: missing.length };
  } catch (err) {
    return {
      ok: false,
      inserted: 0,
      error: err instanceof Error ? err.message : 'تعذّر الاتصال بـ Supabase',
    };
  }
}

export async function upsertItemLikeRemote(itemId: number, count: number): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('item_likes')
      .upsert({ item_id: itemId, count: Math.max(0, count) }, { onConflict: 'item_id' });
    return !error;
  } catch {
    return false;
  }
}

export async function upsertItemCommentsRemote(
  itemId: number,
  comments: ItemComment[]
): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('item_comments')
      .upsert({ item_id: itemId, comments }, { onConflict: 'item_id' });
    return !error;
  } catch {
    return false;
  }
}

export async function seedDefaultsToSupabase(
  categories: MenuCategory[],
  menu: MenuItem[],
  branches: BranchInfo[],
  settings: StoreSettings,
  wilayas: Wilaya[] = [],
  deliveryZones: DeliveryZone[] = []
): Promise<boolean> {
  try {
    const branchRows = branches.map((b) => branchModelToRow(b, settings));
    const tasks: PromiseLike<{ error: { message?: string } | null }>[] = [
      supabase
        .from('menu_categories')
        .upsert(
          categories.map((c, idx) => categoryModelToRow(c, idx)),
          { onConflict: 'id' }
        ),
      supabase
        .from('menu_items')
        .upsert(
          menu.map((m, idx) => menuItemModelToRow(m, idx)),
          { onConflict: 'id' }
        ),
      supabase
        .from('branches')
        .upsert(branchRows, { onConflict: 'id' }),
      (() => {
        const publicSettingsPatch = buildPublicStoreSettingsPatch(settings);
        return supabase
          .from('store_settings')
          .update(publicSettingsPatch)
          .eq('id', 'default');
      })(),
    ];
    if (wilayas.length > 0) {
      tasks.push(
        supabase
          .from('wilayas')
          .upsert(
            wilayas.map((w, idx) => wilayaModelToRow(w, idx)),
            { onConflict: 'id' }
          )
      );
    }
    if (deliveryZones.length > 0) {
      tasks.push(
        supabase
          .from('delivery_zones')
          .upsert(
            deliveryZones.map((z, idx) => deliveryZoneModelToRow(z, idx)),
            { onConflict: 'id' }
          )
      );
    }
    const results = await Promise.all(tasks);
    return results.every((r) => !r.error);
  } catch {
    return false;
  }
}

export function subscribeToSupabaseChanges(onRefreshNeeded: () => void): () => void {
  let channel: RealtimeChannel | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const scheduleRefresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      onRefreshNeeded();
    }, 250);
  };

  try {
    channel = supabase
      .channel('askim-food-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_categories' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wilayas' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_zones' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branches' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'item_likes' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'item_comments' }, scheduleRefresh)
      .subscribe();
  } catch {
    return () => {};
  }

  return () => {
    if (timer) clearTimeout(timer);
    if (channel) {
      supabase.removeChannel(channel).catch(() => {});
    }
  };
}
