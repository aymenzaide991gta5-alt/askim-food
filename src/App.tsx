import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_DELIVERY_ZONES,
  DEFAULT_WILAYAS,
  DEFAULT_WILAYA_ID,
} from './data/delivery';
import { BRANCHES, DEFAULT_MENU, MENU_CATEGORIES } from './data/menu';
import {
  BranchInfo,
  CartMap,
  CategoryGroupId,
  CategoryId,
  CommentsMap,
  DeliveryZone,
  LikesMap,
  MenuCategory,
  MenuItem,
  OrderRecord,
  RandomCartBatch,
  StoreSettings,
  Wilaya,
} from './types/menu';
import {
  addCommentReply,
  addItemComment,
  deleteCommentReply,
  deleteItemComment,
  toggleCommentHeart,
  toggleCommentOwnerHeart,
  toggleItemLike,
  toggleReplyHeart,
  toggleReplyOwnerHeart,
} from './utils/analytics';
import {
  buildCartLines,
  getTotalItemCount,
  safeLoadStorage,
  safeSaveStorage,
  toggleCategorySelection,
} from './utils/cart';
import {
  DEFAULT_STORE_SETTINGS,
  buildBranchGoogleMapsUrl,
  evaluateAllBranchStatuses,
  getClosedReasonText,
  getStoreDeliveryFee,
  getStoreWhatsappNumber,
  isItemAvailableInBranch,
  normalizeStoreSettings,
  summarizeOverallStoreStatus,
} from './utils/store';
import {
  cloneZonesForNewBranch,
  getBranchesForWilaya,
  normalizeBranchesWithWilaya,
  normalizeDeliveryZonesList,
  normalizeWilayasList,
  resolveWilayaHours,
  resolveWilayaMinDeliveryFee,
  resolveWilayaWhatsapp,
  slugifyDeliveryId,
} from './utils/delivery';
import {
  OrderSubmitResult,
  clearOrdersRemote,
  deleteBranchRemote,
  deleteCategoryRemote,
  deleteDeliveryZoneRemote,
  deleteMenuItemRemote,
  deleteOrderRemote,
  deleteWilayaRemote,
  fetchAllSupabaseData,
  fetchOrdersRemote,
  mergeRemoteCommentsWithLocal,
  mergeRemoteLikesWithLocal,
  reconcileMenuWithDefaults,
  seedDefaultsToSupabase,
  submitOrderSecureRemote,
  subscribeToSupabaseChanges,
  syncMissingDefaultMenuItemsRemote,
  upsertBranchRemote,
  upsertCategoryRemote,
  upsertDeliveryZoneRemote,
  upsertDeliveryZonesBatchRemote,
  upsertItemCommentsRemote,
  upsertItemLikeRemote,
  upsertMenuItem,
  upsertStoreSettingsRemote,
  upsertWilayaRemote,
} from './utils/supabaseSync';
import {
  MAX_QTY_PER_ITEM,
  sanitizeCartMap,
  sanitizeMenuList,
  sanitizeOrderRecord,
  sanitizeRandomBatches,
  stripSensitiveSettings,
} from './utils/security';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { MenuSection } from './components/MenuSection';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AdminModal } from './components/AdminModal';
import { BranchMapModal } from './components/BranchMapModal';
import { ItemCommentsModal } from './components/ItemCommentsModal';
import { RandomPickerModal } from './components/RandomPickerModal';
import { FloatingMascot } from './components/FloatingMascot';
import { MascotEvent } from './data/mascotReactions';
import {
  RandomComboResult,
  appendRandomBatch,
  buildRandomBatchViews,
  mergeCartWithBatches,
  pruneDeletedItemFromBatches,
  removeRandomBatch,
  removeRandomBatchItem,
  updateRandomBatchItemQty,
} from './utils/randomPicker';

const MENU_STORAGE_KEY = 'askimMenu_v6';
const CATEGORIES_STORAGE_KEY = 'askimCategories_v1';
const WILAYAS_STORAGE_KEY = 'askimWilayas_v1';
const DELIVERY_ZONES_STORAGE_KEY = 'askimDeliveryZones_v1';
const BRANCHES_STORAGE_KEY = 'askimBranches_v2';
const CART_STORAGE_KEY = 'askimCart_v2';
const RANDOM_BATCHES_STORAGE_KEY = 'askimRandomBatches_v1';
const ORDERS_STORAGE_KEY = 'askimOrders_v1';
const LIKES_STORAGE_KEY = 'askimLikes_v1';
const COMMENTS_STORAGE_KEY = 'askimComments_v1';
const STORE_SETTINGS_STORAGE_KEY = 'askimStoreSettings_v1';

export default function App() {
  const [menu, setMenu] = useState<MenuItem[]>(() =>
    sanitizeMenuList(safeLoadStorage<MenuItem[]>(MENU_STORAGE_KEY, DEFAULT_MENU), DEFAULT_MENU)
  );
  const [categories, setCategories] = useState<MenuCategory[]>(() =>
    safeLoadStorage<MenuCategory[]>(CATEGORIES_STORAGE_KEY, MENU_CATEGORIES)
  );
  const [wilayas, setWilayas] = useState<Wilaya[]>(() =>
    normalizeWilayasList(
      safeLoadStorage<Wilaya[]>(WILAYAS_STORAGE_KEY, DEFAULT_WILAYAS),
      DEFAULT_WILAYAS
    )
  );
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(() =>
    normalizeDeliveryZonesList(
      safeLoadStorage<DeliveryZone[]>(DELIVERY_ZONES_STORAGE_KEY, DEFAULT_DELIVERY_ZONES),
      DEFAULT_DELIVERY_ZONES
    )
  );
  const [branches, setBranches] = useState<BranchInfo[]>(() =>
    normalizeBranchesWithWilaya(safeLoadStorage<BranchInfo[]>(BRANCHES_STORAGE_KEY, BRANCHES))
  );
  const [cart, setCart] = useState<CartMap>(() =>
    sanitizeCartMap(safeLoadStorage<CartMap>(CART_STORAGE_KEY, {}))
  );
  const [randomBatches, setRandomBatches] = useState<RandomCartBatch[]>(() =>
    sanitizeRandomBatches(safeLoadStorage<RandomCartBatch[]>(RANDOM_BATCHES_STORAGE_KEY, []))
  );
  // Customer orders contain PII (names, phones, addresses) — keep strictly in memory for authenticated admin only
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [remoteMenuCount, setRemoteMenuCount] = useState<number | null>(null);
  const [likes, setLikes] = useState<LikesMap>(() =>
    safeLoadStorage<LikesMap>(LIKES_STORAGE_KEY, {})
  );
  const [comments, setComments] = useState<CommentsMap>(() =>
    safeLoadStorage<CommentsMap>(COMMENTS_STORAGE_KEY, {})
  );
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() =>
    normalizeStoreSettings(
      stripSensitiveSettings(
        safeLoadStorage<StoreSettings>(STORE_SETTINGS_STORAGE_KEY, DEFAULT_STORE_SETTINGS)
      )
    )
  );
  const [selectedGroup, setSelectedGroup] = useState<CategoryGroupId>('all');
  const [selectedCategories, setSelectedCategories] = useState<CategoryId[]>([]);
  const [selectedWilayaId, setSelectedWilayaId] = useState<string>(DEFAULT_WILAYA_ID);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [randomOpen, setRandomOpen] = useState(false);
  const [mascotEvent, setMascotEvent] = useState<MascotEvent | null>(null);
  const mascotSeqRef = useRef(0);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const adminSessionPasswordRef = useRef('');
  const [activeCommentItemId, setActiveCommentItemId] = useState<number | null>(null);
  const [viewingBranch, setViewingBranch] = useState<BranchInfo | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const checkAdminHash = () => {
      const hash = window.location.hash.trim().toLowerCase();
      if (hash === '#admin' || hash.startsWith('#admin?')) {
        setAdminOpen(true);
      }
    };
    checkAdminHash();
    window.addEventListener('hashchange', checkAdminHash);
    return () => window.removeEventListener('hashchange', checkAdminHash);
  }, []);

  function handleCloseAdmin() {
    setAdminOpen(false);
    const hash = window.location.hash.trim().toLowerCase();
    if (hash === '#admin' || hash.startsWith('#admin?')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  useEffect(() => {
    let active = true;
    const syncFromCloud = async () => {
      const payload = await fetchAllSupabaseData({ includeOrders: false });
      if (!active) return;
      if (payload.categories) setCategories(payload.categories);
      if (payload.menuRowCount !== null) setRemoteMenuCount(payload.menuRowCount);
      if (payload.menu) {
        const catsCount = payload.categories?.length ?? categories.length;
        setMenu(reconcileMenuWithDefaults(payload.menu, DEFAULT_MENU, catsCount));
      }
      if (payload.wilayas) setWilayas(normalizeWilayasList(payload.wilayas, DEFAULT_WILAYAS));
      if (payload.deliveryZones) {
        setDeliveryZones(normalizeDeliveryZonesList(payload.deliveryZones, DEFAULT_DELIVERY_ZONES));
      }
      if (payload.branches) setBranches(normalizeBranchesWithWilaya(payload.branches));
      if (payload.storeSettings) {
        setStoreSettings(normalizeStoreSettings(stripSensitiveSettings(payload.storeSettings)));
      }
      if (payload.likeRows) {
        setLikes((prev) => mergeRemoteLikesWithLocal(prev, payload.likeRows!));
      }
      if (payload.commentRows) {
        setComments((prev) => mergeRemoteCommentsWithLocal(prev, payload.commentRows!));
      }
      if (adminAuthenticated) {
        const remoteOrders = await fetchOrdersRemote(adminSessionPasswordRef.current);
        if (active && remoteOrders) setOrders(remoteOrders);
      }
    };

    void syncFromCloud();
    const unsubscribe = subscribeToSupabaseChanges(() => {
      void syncFromCloud();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [adminAuthenticated]);

  useEffect(() => {
    if (!adminAuthenticated) return;
    let active = true;
    void fetchOrdersRemote(adminSessionPasswordRef.current).then((remoteOrders) => {
      if (active && remoteOrders) setOrders(remoteOrders);
    });
    return () => {
      active = false;
    };
  }, [adminAuthenticated]);

  // Scrub any legacy customer orders cache from visitor browsers
  useEffect(() => {
    try {
      localStorage.removeItem(ORDERS_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const activeWilaya = useMemo(
    () => wilayas.find((w) => w.id === selectedWilayaId) ?? wilayas[0] ?? null,
    [wilayas, selectedWilayaId]
  );
  const effectiveWilayaId = activeWilaya?.id ?? selectedWilayaId;
  const activeWilayaName = activeWilaya?.name ?? 'عنابة';
  const activeWilayaBranches = useMemo(
    () => getBranchesForWilaya(branches, effectiveWilayaId),
    [branches, effectiveWilayaId]
  );
  const branchStatuses = useMemo(
    () => evaluateAllBranchStatuses(storeSettings, branches, undefined, wilayas),
    [storeSettings, branches, wilayas]
  );
  const storeStatus = useMemo(
    () =>
      summarizeOverallStoreStatus(
        storeSettings,
        activeWilayaBranches.length > 0 ? activeWilayaBranches : branches,
        branchStatuses,
        undefined,
        activeWilaya
      ),
    [storeSettings, activeWilayaBranches, branches, branchStatuses, activeWilaya]
  );
  const activeBranch = useMemo(
    () => (selectedBranchId ? branches.find((b) => b.id === selectedBranchId) ?? null : null),
    [branches, selectedBranchId]
  );
  const activeBranchStatus = activeBranch ? branchStatuses[activeBranch.id] ?? null : null;
  const effectiveMenuStatus = activeBranchStatus ?? storeStatus;
  const liveWhatsappNumber = useMemo(() => getStoreWhatsappNumber(storeSettings), [storeSettings]);
  const liveDeliveryFee = useMemo(() => getStoreDeliveryFee(storeSettings), [storeSettings]);
  const activeWilayaWhatsapp = useMemo(
    () => resolveWilayaWhatsapp(activeWilaya, liveWhatsappNumber),
    [activeWilaya, liveWhatsappNumber]
  );
  const activeWilayaMinDeliveryFee = useMemo(
    () => resolveWilayaMinDeliveryFee(activeWilaya, liveDeliveryFee),
    [activeWilaya, liveDeliveryFee]
  );
  const activeWilayaHours = useMemo(
    () => resolveWilayaHours(activeWilaya, storeSettings.openTime, storeSettings.closeTime),
    [activeWilaya, storeSettings.openTime, storeSettings.closeTime]
  );
  const activeWilayaHoursLabel = `${activeWilayaHours.openTime} إلى ${activeWilayaHours.closeTime}`;
  const effectiveCart = useMemo(
    () => mergeCartWithBatches(cart, randomBatches),
    [cart, randomBatches]
  );
  const regularCartLines = useMemo(() => buildCartLines(menu, cart), [menu, cart]);
  const randomBatchViews = useMemo(
    () => buildRandomBatchViews(menu, randomBatches),
    [menu, randomBatches]
  );
  const cartLines = useMemo(() => buildCartLines(menu, effectiveCart), [menu, effectiveCart]);
  const cartCount = useMemo(() => getTotalItemCount(cartLines), [cartLines]);
  const offersList = useMemo(() => menu.filter((m) => m.cat === 'offers'), [menu]);
  const activeCommentItem = useMemo(
    () => (activeCommentItemId === null ? null : menu.find((m) => m.id === activeCommentItemId) ?? null),
    [activeCommentItemId, menu]
  );

  useEffect(() => {
    safeSaveStorage(CART_STORAGE_KEY, cart);
  }, [cart]);

  useEffect(() => {
    safeSaveStorage(RANDOM_BATCHES_STORAGE_KEY, randomBatches);
  }, [randomBatches]);

  useEffect(() => {
    safeSaveStorage(MENU_STORAGE_KEY, menu);
  }, [menu]);

  useEffect(() => {
    safeSaveStorage(CATEGORIES_STORAGE_KEY, categories);
  }, [categories]);

  useEffect(() => {
    safeSaveStorage(WILAYAS_STORAGE_KEY, wilayas);
  }, [wilayas]);

  useEffect(() => {
    safeSaveStorage(DELIVERY_ZONES_STORAGE_KEY, deliveryZones);
  }, [deliveryZones]);

  useEffect(() => {
    safeSaveStorage(BRANCHES_STORAGE_KEY, branches);
  }, [branches]);

  useEffect(() => {
    safeSaveStorage(LIKES_STORAGE_KEY, likes);
  }, [likes]);

  useEffect(() => {
    safeSaveStorage(COMMENTS_STORAGE_KEY, comments);
  }, [comments]);

  useEffect(() => {
    safeSaveStorage(STORE_SETTINGS_STORAGE_KEY, stripSensitiveSettings(storeSettings));
  }, [storeSettings]);

  function notify(message: string) {
    setToast(message);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 2400);
  }

  function handleAddToCart(id: number) {
    const item = menu.find((m) => m.id === id);
    if (!effectiveMenuStatus.isOpen) {
      mascotSeqRef.current += 1;
      setMascotEvent({
        type: 'unavailable_item',
        seq: mascotSeqRef.current,
        itemName: item?.ar ?? 'الطلب',
        isOffer: item?.cat === 'offers',
      });
      notify(
        activeBranch
          ? `فرع ${activeBranch.name} مغلق حالياً — ${getClosedReasonText(effectiveMenuStatus)}`
          : `المحل مغلق حالياً — ${getClosedReasonText(effectiveMenuStatus)}`
      );
      return;
    }
    if (!item) {
      notify('هذه الوجبة غير متوفرة حالياً');
      return;
    }
    if (!isItemAvailableInBranch(item, selectedBranchId)) {
      mascotSeqRef.current += 1;
      setMascotEvent({
        type: 'unavailable_item',
        seq: mascotSeqRef.current,
        itemName: item.ar,
        isOffer: item.cat === 'offers',
      });
      notify(
        activeBranch
          ? `الوجبة انتهت في فرع ${activeBranch.name} — عذراً لنفاذ "${item.ar}" حالياً`
          : `الوجبة انتهت — عذراً لنفاذ "${item.ar}" حالياً`
      );
      return;
    }
    setCart((prev) => ({
      ...prev,
      [id]: (prev[id] ?? 0) + 1,
    }));
    const cat = categories.find((c) => c.id === item.cat);
    mascotSeqRef.current += 1;
    setMascotEvent({
      type: 'add_item',
      seq: mascotSeqRef.current,
      item,
      categoryGroup: cat?.group,
    });
    notify(`أضيفت "${item.ar}" إلى السلة`);
  }

  function handleUpdateStoreSettings(next: StoreSettings) {
    const normalized = normalizeStoreSettings(stripSensitiveSettings(next));
    setStoreSettings(normalized);
    void upsertStoreSettingsRemote(normalized, branches).then((ok) => {
      if (ok) {
        notify('تم تحديث الإعدادات وأوقات العمل وحالة المحلات وحفظها في السحابة');
      } else {
        notify('حُفظ محلياً لكن تعذّر الحفظ في Supabase — تحقق من الاتصال');
      }
    });
  }

  function handleAdminPasswordChange(newPassword: string) {
    // Keep verified password strictly in memory so order RPCs continue working after password change
    if (adminAuthenticated && newPassword.trim()) {
      adminSessionPasswordRef.current = newPassword.trim();
    }
    setStoreSettings((prev) => normalizeStoreSettings(stripSensitiveSettings(prev)));
  }

  function handleOpenCart() {
    setCartOpen(true);
    mascotSeqRef.current += 1;
    setMascotEvent({
      type: 'open_cart',
      seq: mascotSeqRef.current,
      cartCount,
      sampleItemName: cartLines[0]?.ar,
    });
  }

  function handleRandomComboGenerated(combo: RandomComboResult) {
    mascotSeqRef.current += 1;
    setMascotEvent({
      type: 'random_pick',
      seq: mascotSeqRef.current,
      mealNames: combo.meals.map((m) => m.ar),
      drinkName: combo.drink?.ar,
    });
  }

  function handleAddRandomItems(items: MenuItem[]) {
    if (!effectiveMenuStatus.isOpen) {
      notify(
        activeBranch
          ? `فرع ${activeBranch.name} مغلق حالياً — ${getClosedReasonText(effectiveMenuStatus)}`
          : `المحل مغلق حالياً — ${getClosedReasonText(effectiveMenuStatus)}`
      );
      return;
    }
    const availableItems = items.filter((i) => isItemAvailableInBranch(i, selectedBranchId));
    if (availableItems.length === 0) {
      notify('هذه العناصر غير متوفرة في الفرع المختار حالياً');
      return;
    }
    const nextNumber =
      randomBatches.length > 0
        ? Math.max(...randomBatches.map((b) => b.number)) + 1
        : 1;
    setRandomBatches((prev) => appendRandomBatch(prev, availableItems));
    mascotSeqRef.current += 1;
    setMascotEvent({
      type: 'random_add',
      seq: mascotSeqRef.current,
      itemNames: availableItems.map((i) => i.ar),
    });
    notify(`تمت إضافة اختيار عشوائي #${nextNumber} (${availableItems.length} عناصر) إلى السلة`);
  }

  function handleUpdateBatchItemQty(batchId: string, itemId: number, delta: number) {
    setRandomBatches((prev) => updateRandomBatchItemQty(prev, batchId, itemId, delta));
  }

  function handleRemoveBatchItem(batchId: string, itemId: number) {
    setRandomBatches((prev) => removeRandomBatchItem(prev, batchId, itemId));
  }

  function handleRemoveBatch(batchId: string) {
    setRandomBatches((prev) => removeRandomBatch(prev, batchId));
  }

  function handleUpdateQty(id: number, delta: number) {
    setCart((prev) => {
      const nextQty = Math.min(MAX_QTY_PER_ITEM, (prev[id] ?? 0) + delta);
      if (nextQty < 1) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: nextQty };
    });
  }

  function handleRemoveFromCart(id: number) {
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }

  function handleClearCart(silent = false) {
    setCart({});
    setRandomBatches([]);
    if (!silent) {
      notify('تم تفريغ السلة');
    }
  }

  function handleAddAdminItem(itemData: Omit<MenuItem, 'id'>) {
    const newItem: MenuItem = { ...itemData, id: Date.now() };
    setMenu((prev) => [newItem, ...prev]);
    void upsertMenuItem(newItem, 0).then((ok) => {
      if (ok) {
        notify('تمت إضافة الصنف إلى القائمة وحفظه في السحابة');
      } else {
        notify('أضيف محلياً لكن تعذّر الحفظ في Supabase — تحقق من الاتصال');
      }
    });
  }

  function handleUpdateItem(id: number, patch: Partial<Omit<MenuItem, 'id'>>) {
    const targetIdx = menu.findIndex((m) => m.id === id);
    if (targetIdx < 0) return;
    const updatedItem: MenuItem = { ...menu[targetIdx], ...patch };
    setMenu((prev) => prev.map((m) => (m.id === id ? updatedItem : m)));
    void upsertMenuItem(updatedItem, targetIdx).then((ok) => {
      if (ok) {
        notify('تم تحديث بيانات الصنف وحفظها في Supabase');
      } else {
        notify('تم التحديث محلياً لكن تعذّر الحفظ في Supabase');
      }
    });
  }

  function handleDeleteItem(id: number) {
    setMenu((prev) => prev.filter((m) => m.id !== id));
    setCart((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setRandomBatches((prev) => pruneDeletedItemFromBatches(prev, id));
    void deleteMenuItemRemote(id);
    notify('تم حذف الصنف من القائمة');
  }

  function handleAddCategory(catData: Omit<MenuCategory, 'id'>) {
    const slug = `cat_${Date.now()}`;
    const newCategory: MenuCategory = { ...catData, id: slug };
    setCategories((prev) => {
      const next = [...prev, newCategory];
      void upsertCategoryRemote(newCategory, next.length - 1);
      return next;
    });
    notify(`تمت إضافة قسم "${catData.ar}" إلى القائمة`);
  }

  function handleUpdateCategory(id: CategoryId, patch: Partial<Omit<MenuCategory, 'id'>>) {
    setCategories((prev) =>
      prev.map((c, idx) => {
        if (c.id !== id) return c;
        const updated = { ...c, ...patch };
        void upsertCategoryRemote(updated, idx);
        return updated;
      })
    );
    notify('تم تحديث بيانات القسم بنجاح');
  }

  function handleDeleteCategory(id: CategoryId) {
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setSelectedCategories((prev) => prev.filter((cid) => cid !== id));
    setMenu((prev) => prev.filter((m) => m.cat !== id));
    void deleteCategoryRemote(id);
    notify('تم حذف القسم من القائمة');
  }

  function handleAddBranch(
    branchData: Omit<BranchInfo, 'id'>,
    options?: { copyWilayaZones?: boolean }
  ) {
    const wilayaId = branchData.wilayaId || DEFAULT_WILAYA_ID;
    const newBranch: BranchInfo = {
      ...branchData,
      wilayaId,
      id: `branch_${Date.now()}`,
      googleMapsUrl: buildBranchGoogleMapsUrl(branchData) ?? undefined,
    };
    setBranches((prev) => [...prev, newBranch]);
    void upsertBranchRemote(newBranch, storeSettings);

    if (options?.copyWilayaZones !== false) {
      setDeliveryZones((prev) => {
        const cloned = cloneZonesForNewBranch(newBranch.id, wilayaId, prev, undefined, liveDeliveryFee);
        if (cloned.length > 0) {
          void upsertDeliveryZonesBatchRemote(cloned);
          return [...prev, ...cloned];
        }
        return prev;
      });
    }

    notify(`تمت إضافة فرع "${branchData.name}" إلى الموقع`);
  }

  function handleUpdateBranch(id: string, patch: Partial<Omit<BranchInfo, 'id'>>) {
    setBranches((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const merged = { ...b, ...patch };
        const updated: BranchInfo = {
          ...merged,
          wilayaId: merged.wilayaId || DEFAULT_WILAYA_ID,
          googleMapsUrl: buildBranchGoogleMapsUrl(merged) ?? undefined,
        };
        void upsertBranchRemote(updated, storeSettings);
        return updated;
      })
    );
    notify('تم تحديث بيانات وموقع الفرع بنجاح');
  }

  function handleDeleteBranch(id: string) {
    if (branches.length <= 1) return;
    setBranches((prev) => (prev.length <= 1 ? prev : prev.filter((b) => b.id !== id)));
    setDeliveryZones((prev) => prev.filter((z) => z.branchId !== id));
    if (selectedBranchId === id) {
      setSelectedBranchId(null);
    }
    void deleteBranchRemote(id);
    notify('تم حذف الفرع من الموقع');
  }

  function handleAddWilaya(name: string) {
    const cleaned = name.trim();
    if (!cleaned) return;
    // Newly added wilayas intentionally leave whatsappNumber, openTime, closeTime, minDeliveryFee blank until owner fills them
    const newWilaya: Wilaya = {
      id: slugifyDeliveryId('wilaya', cleaned),
      name: cleaned,
      whatsappNumber: '',
      openTime: '',
      closeTime: '',
    };
    const nextSort = wilayas.length;
    setWilayas((prev) => [...prev, newWilaya]);
    void upsertWilayaRemote(newWilaya, nextSort).then((ok) => {
      if (ok) {
        notify(`تمت إضافة ولاية "${cleaned}" وحفظها في Supabase`);
      } else {
        notify(`أضيفت ولاية "${cleaned}" محلياً لكن تعذّر الحفظ في Supabase`);
      }
    });
  }

  function handleUpdateWilaya(id: string, patch: Partial<Omit<Wilaya, 'id'>>) {
    const targetIdx = wilayas.findIndex((w) => w.id === id);
    if (targetIdx < 0) return;
    const updatedWilaya: Wilaya = { ...wilayas[targetIdx], ...patch };
    setWilayas((prev) => prev.map((w) => (w.id === id ? updatedWilaya : w)));
    void upsertWilayaRemote(updatedWilaya, targetIdx).then((ok) => {
      if (!ok) {
        notify('تعذّر حفظ بيانات الولاية في Supabase — تحقق من الاتصال');
      }
    });
  }

  function handleDeleteWilaya(id: string) {
    if (wilayas.length <= 1) return;
    setWilayas((prev) => prev.filter((w) => w.id !== id));
    setDeliveryZones((prev) => prev.filter((z) => z.wilayaId !== id));
    if (selectedWilayaId === id) {
      setSelectedWilayaId(DEFAULT_WILAYA_ID);
    }
    void deleteWilayaRemote(id);
    notify('تم حذف الولاية');
  }

  function handleAddZone(zoneData: Omit<DeliveryZone, 'id'>) {
    const newZone: DeliveryZone = {
      ...zoneData,
      id: `${zoneData.branchId}__${slugifyDeliveryId('zone', zoneData.name)}`,
      price: Math.max(0, Math.round(zoneData.price)),
    };
    setDeliveryZones((prev) => {
      const next = [...prev, newZone];
      void upsertDeliveryZoneRemote(newZone, next.length - 1);
      return next;
    });
    notify(`تمت إضافة منطقة "${zoneData.name}" بسعر ${newZone.price} دج`);
  }

  function handleUpdateZone(id: string, patch: Partial<Omit<DeliveryZone, 'id'>>) {
    setDeliveryZones((prev) =>
      prev.map((z, idx) => {
        if (z.id !== id) return z;
        const updated: DeliveryZone = {
          ...z,
          ...patch,
          price:
            typeof patch.price === 'number' && Number.isFinite(patch.price)
              ? Math.max(0, Math.round(patch.price))
              : z.price,
        };
        void upsertDeliveryZoneRemote(updated, idx);
        return updated;
      })
    );
    notify('تم حفظ سعر التوصيل للمنطقة');
  }

  function handleDeleteZone(id: string) {
    setDeliveryZones((prev) => prev.filter((z) => z.id !== id));
    void deleteDeliveryZoneRemote(id);
    notify('تم حذف منطقة التوصيل');
  }

  function handleCloneWilayaZones(
    targetBranchId: string,
    wilayaId: string,
    sourceBranchId?: string
  ) {
    const cloned = cloneZonesForNewBranch(
      targetBranchId,
      wilayaId,
      deliveryZones,
      sourceBranchId,
      liveDeliveryFee
    );
    if (cloned.length === 0) {
      notify('لا توجد مناطق قوالب جاهزة للنسخ في هذه الولاية بعد — أضف مناطق يدوياً');
      return;
    }
    setDeliveryZones((prev) => [...prev, ...cloned]);
    void upsertDeliveryZonesBatchRemote(cloned);
    notify(`تم نسخ ${cloned.length} منطقة توصيل لهذا الفرع — يمكنك تعديل الأسعار الآن`);
  }

  function handleResetDefaults() {
    setMenu(DEFAULT_MENU);
    setCategories(MENU_CATEGORIES);
    setWilayas(DEFAULT_WILAYAS);
    setDeliveryZones(DEFAULT_DELIVERY_ZONES);
    setBranches(BRANCHES);
    setSelectedWilayaId(DEFAULT_WILAYA_ID);
    setSelectedCategories([]);
    void seedDefaultsToSupabase(
      MENU_CATEGORIES,
      DEFAULT_MENU,
      BRANCHES,
      storeSettings,
      DEFAULT_WILAYAS,
      DEFAULT_DELIVERY_ZONES
    );
    notify('تمت استعادة القائمة والأقسام والفروع ومناطق التوصيل الأصلية');
  }

  function handleHeaderSelectGroup(group: 'offers' | 'drinks' | 'all') {
    setSelectedGroup(group);
    setSelectedCategories([]);
    setSearchQuery('');
  }

  function handleToggleCategory(catId: CategoryId) {
    setSelectedCategories((prev) => toggleCategorySelection(prev, catId));
  }

  async function handleOrderSubmitted(
    order: OrderRecord,
    zoneId?: string | null
  ): Promise<OrderSubmitResult> {
    const safeOrder = sanitizeOrderRecord(order);
    const res = await submitOrderSecureRemote(safeOrder, zoneId);
    if (res.ok && adminAuthenticated) {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === res.order.id);
        return exists
          ? prev.map((o) => (o.id === res.order.id ? res.order : o))
          : [res.order, ...prev];
      });
    }
    return res;
  }

  async function handleRefreshOrders(): Promise<void> {
    if (!adminAuthenticated) return;
    const remoteOrders = await fetchOrdersRemote(adminSessionPasswordRef.current);
    if (remoteOrders) {
      setOrders(remoteOrders);
    }
  }

  async function handleDeleteOrder(orderId: string): Promise<void> {
    if (!adminAuthenticated) return;
    const previous = orders;
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    const res = await deleteOrderRemote(orderId, adminSessionPasswordRef.current);
    if (!res.ok) {
      setOrders(previous);
      notify(res.error || 'تعذّر حذف الطلب من Supabase');
      return;
    }
    notify('تم حذف الطلب وتحديث المداخيل وعدد الطلبات');
  }

  async function handleSyncMissingMenuItems(): Promise<void> {
    const res = await syncMissingDefaultMenuItemsRemote(MENU_CATEGORIES, DEFAULT_MENU);
    if (!res.ok) {
      notify(res.error || 'تعذّرت مزامنة الوجبات في Supabase');
      return;
    }
    const payload = await fetchAllSupabaseData({ includeOrders: false });
    if (payload.menuRowCount !== null) setRemoteMenuCount(payload.menuRowCount);
    if (payload.menu) {
      setMenu(
        reconcileMenuWithDefaults(payload.menu, DEFAULT_MENU, payload.categories?.length ?? categories.length)
      );
    }
    notify(
      res.inserted > 0
        ? `تمت مزامنة ${res.inserted} وجبة في Supabase — تسجيل جميع الطلبات مفعّل الآن`
        : 'جميع الوجبات متزامنة بالفعل في Supabase'
    );
  }

  function handleClearOrders() {
    if (!adminAuthenticated) return;
    const previous = orders;
    setOrders([]);
    void clearOrdersRemote(adminSessionPasswordRef.current).then((ok) => {
      if (!ok) {
        setOrders(previous);
        notify('تعذّر تصفير سجل الطلبات من Supabase');
      } else {
        notify('تم تصفير سجل الطلبات');
      }
    });
  }

  function handleToggleLike(itemId: number) {
    setLikes((prev) => {
      const next = toggleItemLike(prev, itemId);
      void upsertItemLikeRemote(itemId, next[itemId]?.count ?? 0);
      return next;
    });
  }

  function handleAddComment(itemId: number, authorName: string, text: string) {
    const wilayaTag = activeWilaya ? { id: activeWilaya.id, name: activeWilaya.name } : null;
    setComments((prev) => {
      const next = addItemComment(prev, itemId, authorName, text, undefined, undefined, wilayaTag);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
    notify('تم نشر تعليقك بنجاح');
  }

  function handleToggleCommentHeart(itemId: number, commentId: string) {
    setComments((prev) => {
      const next = toggleCommentHeart(prev, itemId, commentId);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
  }

  function handleToggleCommentOwnerHeart(itemId: number, commentId: string) {
    if (!adminAuthenticated) return;
    setComments((prev) => {
      const next = toggleCommentOwnerHeart(prev, itemId, commentId);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
  }

  function handleAddReply(
    itemId: number,
    commentId: string,
    authorName: string,
    text: string,
    asOwner: boolean
  ) {
    const verifiedAsOwner = Boolean(adminAuthenticated && asOwner);
    setComments((prev) => {
      const next = addCommentReply(prev, itemId, commentId, authorName, text, verifiedAsOwner);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
    notify(verifiedAsOwner ? 'تم نشر رد المطعم' : 'تم نشر ردك');
  }

  function handleToggleReplyHeart(itemId: number, commentId: string, replyId: string) {
    setComments((prev) => {
      const next = toggleReplyHeart(prev, itemId, commentId, replyId);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
  }

  function handleToggleReplyOwnerHeart(itemId: number, commentId: string, replyId: string) {
    if (!adminAuthenticated) return;
    setComments((prev) => {
      const next = toggleReplyOwnerHeart(prev, itemId, commentId, replyId);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
  }

  function handleDeleteComment(itemId: number, commentId: string) {
    if (!adminAuthenticated) return;
    setComments((prev) => {
      const next = deleteItemComment(prev, itemId, commentId);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
    notify('تم حذف التعليق');
  }

  function handleDeleteReply(itemId: number, commentId: string, replyId: string) {
    if (!adminAuthenticated) return;
    setComments((prev) => {
      const next = deleteCommentReply(prev, itemId, commentId, replyId);
      void upsertItemCommentsRemote(itemId, next[itemId] ?? []);
      return next;
    });
    notify('تم حذف الرد');
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <Header
        cartCount={cartCount}
        onOpenCart={handleOpenCart}
        onSelectGroup={handleHeaderSelectGroup}
      />

      <Hero
        storeStatus={storeStatus}
        branchStatuses={branchStatuses}
        selectedBranchId={selectedBranchId}
        selectedBranchStatus={activeBranchStatus}
        wilayaName={activeWilayaName}
        whatsappNumber={activeWilayaWhatsapp.number}
        whatsappIsFallback={activeWilayaWhatsapp.isFallback}
        deliveryFee={activeWilayaMinDeliveryFee}
        hoursLabel={activeWilayaHoursLabel}
        offers={offersList}
        branches={activeWilayaBranches}
        onAddOffer={handleAddToCart}
        onViewBranchMap={(branch) => setViewingBranch(branch)}
      />

      <div className="flex-1">
        <MenuSection
          menu={menu}
          categories={categories}
          wilayas={wilayas}
          selectedWilayaId={selectedWilayaId}
          branches={branches}
          branchStatuses={branchStatuses}
          selectedBranchId={selectedBranchId}
          cart={effectiveCart}
          likes={likes}
          comments={comments}
          selectedGroup={selectedGroup}
          selectedCategories={selectedCategories}
          searchQuery={searchQuery}
          storeClosed={!storeStatus.isOpen}
          onSelectWilaya={(wilayaId) => {
            setSelectedWilayaId(wilayaId);
            setSelectedBranchId(null);
            setRandomOpen(false);
          }}
          onSelectBranch={(branchId) => {
            setSelectedBranchId(branchId);
            if (!branchId) {
              setRandomOpen(false);
            }
          }}
          onViewBranchMap={(branch) => setViewingBranch(branch)}
          onSelectGroup={setSelectedGroup}
          onToggleCategory={handleToggleCategory}
          onClearCategories={() => setSelectedCategories([])}
          onSearchChange={setSearchQuery}
          onAddToCart={handleAddToCart}
          onToggleLike={handleToggleLike}
          onOpenComments={(item) => setActiveCommentItemId(item.id)}
          onOpenRandomPicker={() => setRandomOpen(true)}
        />
      </div>

      <Footer
        branches={activeWilayaBranches}
        branchStatuses={branchStatuses}
        wilayaName={activeWilayaName}
        whatsappNumber={activeWilayaWhatsapp.number}
        onViewBranchMap={(branch) => setViewingBranch(branch)}
      />

      <CartDrawer
        open={cartOpen}
        lines={cartLines}
        regularLines={regularCartLines}
        randomBatches={randomBatchViews}
        wilayas={wilayas}
        deliveryZones={deliveryZones}
        branches={branches}
        storeStatus={storeStatus}
        branchStatuses={branchStatuses}
        defaultWilayaId={selectedWilayaId}
        defaultBranchName={activeBranch?.name}
        whatsappNumber={liveWhatsappNumber}
        deliveryFee={liveDeliveryFee}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveFromCart}
        onUpdateBatchItemQty={handleUpdateBatchItemQty}
        onRemoveBatchItem={handleRemoveBatchItem}
        onRemoveBatch={handleRemoveBatch}
        onClearCart={handleClearCart}
        onOrderSubmitted={handleOrderSubmitted}
        onNotify={notify}
      />

      <RandomPickerModal
        open={randomOpen}
        menu={menu}
        categories={categories}
        storeStatus={effectiveMenuStatus}
        activeBranchId={selectedBranchId}
        activeBranchName={activeBranch?.name}
        commentsOpen={activeCommentItem !== null}
        likes={likes}
        comments={comments}
        onClose={() => setRandomOpen(false)}
        onComboGenerated={handleRandomComboGenerated}
        onAddSelected={handleAddRandomItems}
        onToggleLike={handleToggleLike}
        onOpenComments={(item) => setActiveCommentItemId(item.id)}
      />

      <AdminModal
        open={adminOpen}
        menu={menu}
        categories={categories}
        wilayas={wilayas}
        deliveryZones={deliveryZones}
        branches={branches}
        orders={orders}
        likes={likes}
        comments={comments}
        storeSettings={storeSettings}
        onClose={handleCloseAdmin}
        onAuthenticatedChange={(auth, verifiedPassword) => {
          adminSessionPasswordRef.current = auth ? (verifiedPassword ?? '') : '';
          setAdminAuthenticated(auth);
        }}
        onAddItem={handleAddAdminItem}
        onUpdateItem={handleUpdateItem}
        onDeleteItem={handleDeleteItem}
        onAddCategory={handleAddCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        onAddBranch={handleAddBranch}
        onUpdateBranch={handleUpdateBranch}
        onDeleteBranch={handleDeleteBranch}
        onAddWilaya={handleAddWilaya}
        onUpdateWilaya={handleUpdateWilaya}
        onDeleteWilaya={handleDeleteWilaya}
        onAddZone={handleAddZone}
        onUpdateZone={handleUpdateZone}
        onDeleteZone={handleDeleteZone}
        onCloneWilayaZones={handleCloneWilayaZones}
        onUpdateStoreSettings={handleUpdateStoreSettings}
        onAdminPasswordChange={handleAdminPasswordChange}
        onOpenItemComments={(item) => setActiveCommentItemId(item.id)}
        onToggleCommentOwnerHeart={handleToggleCommentOwnerHeart}
        onDeleteOrder={handleDeleteOrder}
        onRefreshOrders={handleRefreshOrders}
        onClearOrders={handleClearOrders}
        remoteMenuCount={remoteMenuCount}
        expectedMenuCount={DEFAULT_MENU.length}
        onSyncMissingMenuItems={handleSyncMissingMenuItems}
        onResetDefaults={handleResetDefaults}
        onNotify={notify}
      />

      <ItemCommentsModal
        item={activeCommentItem}
        comments={activeCommentItem ? (comments[activeCommentItem.id] ?? []) : []}
        likesCount={activeCommentItem ? (likes[activeCommentItem.id]?.count ?? 0) : 0}
        likedByMe={activeCommentItem ? (likes[activeCommentItem.id]?.likedByMe ?? false) : false}
        isOwnerMode={adminAuthenticated}
        onClose={() => setActiveCommentItemId(null)}
        onToggleLike={handleToggleLike}
        onAddComment={handleAddComment}
        onToggleCommentHeart={handleToggleCommentHeart}
        onToggleCommentOwnerHeart={handleToggleCommentOwnerHeart}
        onAddReply={handleAddReply}
        onToggleReplyHeart={handleToggleReplyHeart}
        onToggleReplyOwnerHeart={handleToggleReplyOwnerHeart}
        onDeleteComment={handleDeleteComment}
        onDeleteReply={handleDeleteReply}
      />

      <BranchMapModal
        branch={viewingBranch}
        onClose={() => setViewingBranch(null)}
      />

      <FloatingMascot cartCount={cartCount} mascotEvent={mascotEvent} />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 inset-x-4 mx-auto max-w-xs z-50 rounded-xl border border-[#f7e300]/50 bg-[#141414] px-4 py-3 text-center text-sm font-bold text-[#f7e300] shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
