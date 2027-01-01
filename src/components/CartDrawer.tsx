import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Dices, MapPin, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import { DEFAULT_WILAYA_ID } from '../data/delivery';
import { DELIVERY_MIN_FEE, WHATSAPP_NUMBER } from '../data/menu';
import {
  BranchInfo,
  CartLine,
  DeliveryZone,
  EvaluatedBranchStatus,
  EvaluatedStoreStatus,
  OrderFormState,
  OrderRecord,
  RandomCartBatchView,
  Wilaya,
} from '../types/menu';
import {
  SAUCE_OPTIONS,
  appendSauceNoteToAddress,
  buildWhatsAppUrl,
  calculateSubtotal,
  calculateTotal,
  formatPrice,
  validateOrderForm,
} from '../utils/cart';
import {
  getBranchWilayaId,
  getBranchesForWilaya,
  getZonesForBranch,
  resolveDeliveryFee,
  resolveWilayaMinDeliveryFee,
  resolveWilayaWhatsapp,
} from '../utils/delivery';
import { formatWhatsappDisplay, getClosedReasonText } from '../utils/store';
import { OrderSubmitResult, fetchAuthoritativeCatalogForCheckout } from '../utils/supabaseSync';
import {
  MAX_ORDER_ADDRESS_LENGTH,
  MAX_ORDER_NAME_LENGTH,
  MAX_ORDER_PHONE_LENGTH,
  sanitizeExternalUrl,
  sanitizePlainText,
  sanitizePrice,
  sanitizeQuantity,
} from '../utils/security';
import { DeliveryMapPicker } from './DeliveryMapPicker';

interface CartDrawerProps {
  open: boolean;
  lines: CartLine[];
  regularLines: CartLine[];
  randomBatches: RandomCartBatchView[];
  wilayas: Wilaya[];
  deliveryZones: DeliveryZone[];
  branches: BranchInfo[];
  storeStatus: EvaluatedStoreStatus;
  branchStatuses: Record<string, EvaluatedBranchStatus>;
  defaultWilayaId?: string;
  defaultBranchName?: string;
  whatsappNumber?: string;
  deliveryFee?: number;
  onClose: () => void;
  onUpdateQty: (id: number, delta: number) => void;
  onRemoveItem: (id: number) => void;
  onUpdateBatchItemQty: (batchId: string, itemId: number, delta: number) => void;
  onRemoveBatchItem: (batchId: string, itemId: number) => void;
  onRemoveBatch: (batchId: string) => void;
  onClearCart: (silent?: boolean) => void;
  onOrderSubmitted: (
    order: OrderRecord,
    zoneId?: string | null
  ) => Promise<OrderSubmitResult> | OrderSubmitResult | void;
  onNotify: (msg: string) => void;
}

export function CartDrawer({
  open,
  lines,
  regularLines,
  randomBatches,
  wilayas,
  deliveryZones,
  branches,
  storeStatus,
  branchStatuses,
  defaultWilayaId = DEFAULT_WILAYA_ID,
  defaultBranchName,
  whatsappNumber = WHATSAPP_NUMBER,
  deliveryFee = DELIVERY_MIN_FEE,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onUpdateBatchItemQty,
  onRemoveBatchItem,
  onRemoveBatch,
  onClearCart,
  onOrderSubmitted,
  onNotify,
}: CartDrawerProps) {
  const [form, setForm] = useState<OrderFormState>({
    wilayaId: defaultWilayaId,
    wilayaName: wilayas.find((w) => w.id === defaultWilayaId)?.name ?? 'عنابة',
    branch: '',
    zoneId: '',
    zoneName: '',
    name: '',
    phone: '',
    address: '',
    saucePreference: undefined,
    location: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const wasOpenRef = useRef(false);
  const lastDefaultBranchRef = useRef<string | undefined>(undefined);
  const lastDefaultWilayaRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    const matchedDefaultBranch = defaultBranchName
      ? branches.find((b) => b.name === defaultBranchName)
      : undefined;
    const targetWilayaId = matchedDefaultBranch
      ? getBranchWilayaId(matchedDefaultBranch)
      : defaultWilayaId || wilayas[0]?.id || DEFAULT_WILAYA_ID;
    const targetWilayaName = wilayas.find((w) => w.id === targetWilayaId)?.name ?? '';

    const branchChanged = defaultBranchName !== lastDefaultBranchRef.current;
    const wilayaChanged = targetWilayaId !== lastDefaultWilayaRef.current;

    if (branchChanged) {
      lastDefaultBranchRef.current = defaultBranchName;
      lastDefaultWilayaRef.current = targetWilayaId;
      if (defaultBranchName) {
        setForm((prev) => ({
          ...prev,
          wilayaId: targetWilayaId,
          wilayaName: targetWilayaName,
          branch: defaultBranchName,
          zoneId: prev.branch === defaultBranchName ? prev.zoneId : '',
          zoneName: prev.branch === defaultBranchName ? prev.zoneName : '',
        }));
      }
    } else if (wilayaChanged) {
      lastDefaultWilayaRef.current = targetWilayaId;
      setForm((prev) => {
        const existingBranch = prev.branch
          ? branches.find((b) => b.name === prev.branch)
          : undefined;
        const keepBranch =
          existingBranch && getBranchWilayaId(existingBranch) === targetWilayaId;
        return {
          ...prev,
          wilayaId: targetWilayaId,
          wilayaName: targetWilayaName,
          branch: keepBranch ? prev.branch : '',
          zoneId: keepBranch ? prev.zoneId : '',
          zoneName: keepBranch ? prev.zoneName : '',
        };
      });
    } else if (open && !wasOpenRef.current) {
      setForm((prev) => ({
        ...prev,
        wilayaId: prev.wilayaId || targetWilayaId,
        wilayaName: prev.wilayaName || targetWilayaName,
        branch: prev.branch || defaultBranchName || '',
      }));
    }
    wasOpenRef.current = open;
  }, [open, defaultBranchName, defaultWilayaId, branches, wilayas]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const activeWilayaId = form.wilayaId || wilayas[0]?.id || DEFAULT_WILAYA_ID;
  const activeWilaya = useMemo(
    () => wilayas.find((w) => w.id === activeWilayaId) ?? wilayas[0] ?? null,
    [wilayas, activeWilayaId]
  );
  const wilayaBranches = useMemo(
    () => getBranchesForWilaya(branches, activeWilayaId),
    [branches, activeWilayaId]
  );

  const selectedBranch = useMemo(
    () => branches.find((b) => b.name === form.branch.trim()) ?? null,
    [branches, form.branch]
  );

  const branchZones = useMemo(
    () =>
      selectedBranch
        ? getZonesForBranch(deliveryZones, selectedBranch.id, activeWilayaId)
        : [],
    [deliveryZones, selectedBranch, activeWilayaId]
  );

  const selectedZone = useMemo(
    () => branchZones.find((z) => z.id === form.zoneId) ?? null,
    [branchZones, form.zoneId]
  );

  if (!open) return null;

  const cartWhatsapp = resolveWilayaWhatsapp(activeWilaya, whatsappNumber);
  const cartFallbackFee = resolveWilayaMinDeliveryFee(activeWilaya, deliveryFee);
  const subtotal = calculateSubtotal(lines);
  const effectiveDeliveryFee = resolveDeliveryFee(
    deliveryZones,
    selectedBranch?.id,
    selectedZone?.id,
    cartFallbackFee
  );
  const total = calculateTotal(subtotal, effectiveDeliveryFee);
  const hasAnyItems = regularLines.length > 0 || randomBatches.length > 0;
  const selectedBranchStatus = selectedBranch ? branchStatuses[selectedBranch.id] ?? null : null;
  const openBranches = wilayaBranches.filter((b) =>
    branchStatuses[b.id] ? branchStatuses[b.id].isOpen : true
  );
  const allClosed = wilayaBranches.length > 0 ? openBranches.length === 0 : !storeStatus.isOpen;
  const cartClosedStatus =
    (selectedBranchStatus && !selectedBranchStatus.isOpen
      ? selectedBranchStatus
      : wilayaBranches.map((b) => branchStatuses[b.id]).find((s) => s && !s.isOpen)) ??
    storeStatus;
  const selectedBranchClosed = Boolean(
    !allClosed && selectedBranch && selectedBranchStatus && !selectedBranchStatus.isOpen
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (allClosed) {
      setError(`المحل مغلق حالياً — ${getClosedReasonText(cartClosedStatus)}`);
      return;
    }
    if (selectedBranchClosed && selectedBranch) {
      setError(
        `الفرع الأقرب إليك (${selectedBranch.name}) مغلق حالياً. جرّب الفروع الأخرى المفتوحة لإكمال طلبك.`
      );
      return;
    }
    const normalizedForm: OrderFormState = {
      ...form,
      name: sanitizePlainText(form.name, MAX_ORDER_NAME_LENGTH),
      phone: sanitizePlainText(form.phone, MAX_ORDER_PHONE_LENGTH),
      address: sanitizePlainText(form.address, MAX_ORDER_ADDRESS_LENGTH),
      wilayaId: activeWilayaId,
      wilayaName: activeWilaya?.name ?? form.wilayaName ?? '',
      zoneId: selectedZone?.id ?? '',
      zoneName: selectedZone?.name ?? '',
    };
    const validation = validateOrderForm(lines, normalizedForm, {
      requireWilaya: wilayas.length > 0,
      requireZone: branchZones.length > 0,
    });
    if (!validation.valid) {
      setError(validation.error ?? 'يرجى التحقق من البيانات.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const matchedBranch = branches.find((b) => b.name === normalizedForm.branch.trim());
      // Re-fetch authoritative live prices from Supabase to block localStorage price tampering
      const authCatalog = await fetchAuthoritativeCatalogForCheckout();
      const liveMenuById = authCatalog.menu
        ? new Map(authCatalog.menu.map((m) => [m.id, m]))
        : null;
      const liveZones = authCatalog.deliveryZones ?? deliveryZones;
      const liveWilaya =
        (authCatalog.wilayas ?? wilayas).find((w) => w.id === activeWilayaId) ?? activeWilaya;
      const liveFallbackFee = resolveWilayaMinDeliveryFee(liveWilaya, deliveryFee);

      let priceChanged = false;
      const authoritativeLines = lines
        .map((line) => {
          const qty = sanitizeQuantity(line.qty);
          if (qty <= 0) return null;
          const remoteItem = liveMenuById?.get(line.id);
          const verifiedPrice = remoteItem
            ? sanitizePrice(remoteItem.price, line.price)
            : sanitizePrice(line.price, 0);
          if (remoteItem && verifiedPrice !== line.price) {
            priceChanged = true;
          }
          return {
            ...line,
            ar: remoteItem?.ar ?? line.ar,
            fr: remoteItem?.fr ?? line.fr,
            price: verifiedPrice,
            qty,
          };
        })
        .filter((l): l is CartLine => l !== null);

      const finalSubtotal = calculateSubtotal(authoritativeLines);
      const finalFee = resolveDeliveryFee(
        liveZones,
        matchedBranch?.id,
        selectedZone?.id,
        liveFallbackFee
      );
      if (finalFee !== effectiveDeliveryFee) {
        priceChanged = true;
      }
      const finalTotal = calculateTotal(finalSubtotal, finalFee);
      const storedAddress = appendSauceNoteToAddress(
        normalizedForm.address,
        normalizedForm.saucePreference
      );
      const orderRecord: OrderRecord = {
        id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        wilayaName: liveWilaya?.name || undefined,
        zoneName: selectedZone?.name || undefined,
        branchId: matchedBranch?.id ?? `custom_${normalizedForm.branch.trim()}`,
        branchName: matchedBranch?.name ?? normalizedForm.branch.trim(),
        customerName: normalizedForm.name,
        customerPhone: normalizedForm.phone,
        address: storedAddress,
        saucePreference: normalizedForm.saucePreference,
        items: authoritativeLines.map((l) => ({
          id: l.id,
          ar: l.ar,
          fr: l.fr,
          price: l.price,
          qty: l.qty,
        })),
        subtotal: finalSubtotal,
        deliveryFee: finalFee,
        total: finalTotal,
      };
      const submitRes = await onOrderSubmitted(orderRecord, selectedZone?.id ?? null);
      const liveWhatsapp = resolveWilayaWhatsapp(liveWilaya, whatsappNumber);
      const rawUrl = buildWhatsAppUrl(authoritativeLines, normalizedForm, liveWhatsapp.number, finalFee);
      const safeUrl = sanitizeExternalUrl(rawUrl);
      if (submitRes && !submitRes.ok) {
        onNotify(
          submitRes.error ||
            'تم فتح واتساب لكن تعذّر تسجيل الطلب في قاعدة البيانات — تحقق من الاتصال'
        );
      } else {
        onNotify(
          priceChanged
            ? `تم تحديث الأسعار الرسمية وتسجيل الطلب — المجموع الفعلي: ${formatPrice(finalTotal)}`
            : liveWhatsapp.isFallback
              ? `تم تسجيل الطلب وإرساله إلى الرقم الافتراضي (${formatWhatsappDisplay(liveWhatsapp.number)})`
              : `تم تسجيل الطلب وتجهيزه لواتساب ولاية ${liveWilaya?.name ?? ''}`
        );
      }
      if (safeUrl) {
        const a = document.createElement('a');
        a.href = safeUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
      onClearCart(true);
      setForm((prev) => ({
        ...prev,
        saucePreference: undefined,
      }));
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-[#121212] text-white border-r border-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 id="cart-drawer-title" className="text-xl font-black text-white">
            سلة الطلبات
          </h2>
          <div className="flex items-center gap-2">
            {hasAnyItems && (
              <button
                type="button"
                onClick={() => onClearCart(false)}
                className="text-xs font-bold text-neutral-400 hover:text-red-400 cursor-pointer"
              >
                تفريغ السلة
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق السلة"
              className="rounded-lg p-2 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!hasAnyItems ? (
            <div className="rounded-xl border border-white/10 bg-[#181818] p-8 text-center space-y-2">
              <p className="font-bold text-white">السلة فارغة حالياً</p>
              <p className="text-sm text-neutral-400">
                أضف وجبتك المفضلة أو عرض 100 ألف من القائمة للبدء.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {regularLines.length > 0 && (
                <ul className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#181818] px-4">
                  {regularLines.map((line) => (
                    <li key={line.id} className="py-3.5 flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white truncate">{line.ar}</p>
                        <p className="text-xs text-[#f7e300] font-bold tabular-nums mt-0.5">
                          {formatPrice(line.price * line.qty)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(line.id, -1)}
                          aria-label={`إنقاص كمية ${line.ar}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-5 text-center text-sm font-black tabular-nums">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(line.id, 1)}
                          aria-label={`زيادة كمية ${line.ar}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md bg-[#f7e300] text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(line.id)}
                          aria-label={`حذف ${line.ar}`}
                          className="p-1.5 text-neutral-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {randomBatches.map((batch) => (
                <div
                  key={batch.batchId}
                  data-testid="cart-random-batch"
                  className="overflow-hidden rounded-xl border border-[#f7e300]/35 bg-[#181818]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#f7e300]/20 bg-[#1f1c0b] px-4 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <Dices className="h-4 w-4 text-[#f7e300] shrink-0" aria-hidden="true" />
                      <span className="text-xs font-black text-[#f7e300] truncate">
                        اختيار عشوائي #{batch.number}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-latin text-xs font-black text-white tabular-nums">
                        {formatPrice(batch.subtotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveBatch(batch.batchId)}
                        aria-label={`حذف اختيار عشوائي #${batch.number}`}
                        className="p-1 text-neutral-400 hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <ul className="divide-y divide-white/10 px-4">
                    {batch.lines.map((line) => (
                      <li key={`${batch.batchId}-${line.id}`} className="py-3 flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-white truncate">{line.ar}</p>
                          <p className="text-xs text-[#f7e300] font-bold tabular-nums mt-0.5">
                            {formatPrice(line.price * line.qty)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateBatchItemQty(batch.batchId, line.id, -1)}
                            aria-label={`إنقاص كمية ${line.ar}`}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span className="w-5 text-center text-xs font-black tabular-nums">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateBatchItemQty(batch.batchId, line.id, 1)}
                            aria-label={`زيادة كمية ${line.ar}`}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-[#f7e300] text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveBatchItem(batch.batchId, line.id)}
                            aria-label={`حذف ${line.ar}`}
                            className="p-1.5 text-neutral-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Totals */}
          <div className="rounded-xl border border-white/10 bg-[#181818] p-4 space-y-2 text-sm">
            <div className="flex justify-between text-neutral-300">
              <span>المجموع الفرعي</span>
              <span className="font-bold tabular-nums">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-neutral-300">
              <span>
                تكلفة التوصيل
                {selectedZone ? ` (${selectedZone.name})` : ''}
              </span>
              <span data-testid="cart-delivery-fee" className="font-bold tabular-nums text-[#f7e300]">
                {subtotal > 0 ? formatPrice(effectiveDeliveryFee) : formatPrice(0)}
              </span>
            </div>
            <div className="flex justify-between items-baseline border-t border-white/10 pt-2.5 text-base font-black text-white">
              <span>المجموع الإجمالي</span>
              <span data-testid="cart-total-price" className="text-xl text-[#f7e300] tabular-nums">
                {formatPrice(total)}
              </span>
            </div>
          </div>

          {/* Checkout Form */}
          <form id="whatsapp-order-form" onSubmit={handleSubmit} className="space-y-3" noValidate>
            {/* 1. Wilaya Selection */}
            <div>
              <label htmlFor="order-wilaya" className="block text-xs font-bold text-neutral-300 mb-1">
                1. الولاية
              </label>
              <select
                id="order-wilaya"
                data-testid="cart-wilaya-select"
                value={activeWilayaId}
                onChange={(e) => {
                  const nextWilayaId = e.target.value;
                  const nextWilayaName = wilayas.find((w) => w.id === nextWilayaId)?.name ?? '';
                  setForm((prev) => ({
                    ...prev,
                    wilayaId: nextWilayaId,
                    wilayaName: nextWilayaName,
                    branch: '',
                    zoneId: '',
                    zoneName: '',
                  }));
                  setError(null);
                }}
                className="w-full rounded-lg border border-white/15 bg-[#181818] px-3 py-2.5 text-sm text-white focus:border-[#f7e300] focus:outline-none"
              >
                {wilayas.map((w) => (
                  <option key={w.id} value={w.id}>
                    ولاية {w.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Nearest Branch filtered by Wilaya */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="order-branch" className="block text-xs font-bold text-neutral-300">
                  2. الفرع الأقرب إليك
                </label>
                {form.branch && (
                  <button
                    type="button"
                    data-testid="cart-branch-clear-btn"
                    onClick={() => {
                      setForm((prev) => ({ ...prev, branch: '', zoneId: '', zoneName: '' }));
                      setError(null);
                    }}
                    aria-label="إلغاء الفرع المختار"
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold text-neutral-400 hover:bg-white/10 hover:text-[#f7e300] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>إلغاء</span>
                  </button>
                )}
              </div>
              <select
                id="order-branch"
                data-testid="cart-branch-select"
                value={form.branch}
                onChange={(e) => {
                  setForm((prev) => ({
                    ...prev,
                    branch: e.target.value,
                    zoneId: '',
                    zoneName: '',
                  }));
                  setError(null);
                }}
                className="w-full rounded-lg border border-white/15 bg-[#181818] px-3 py-2.5 text-sm text-white focus:border-[#f7e300] focus:outline-none"
              >
                <option value="">
                  {wilayaBranches.length > 0
                    ? 'اختر الفرع الأقرب'
                    : 'لا توجد فروع متاحة في هذه الولاية'}
                </option>
                {wilayaBranches.map((branch) => {
                  const st = branchStatuses[branch.id];
                  const isClosed = st ? !st.isOpen : false;
                  return (
                    <option key={branch.id} value={branch.name}>
                      {branch.name} — {branch.address}
                      {isClosed ? ' (مغلق)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 3. Delivery Zone for Selected Branch */}
            {selectedBranch && (
              <div>
                <label htmlFor="order-zone" className="block text-xs font-bold text-neutral-300 mb-1">
                  3. منطقتك / حيك (لحساب سعر التوصيل)
                </label>
                {branchZones.length > 0 ? (
                  <>
                    <select
                      id="order-zone"
                      data-testid="cart-zone-select"
                      value={form.zoneId ?? ''}
                      onChange={(e) => {
                        const zone = branchZones.find((z) => z.id === e.target.value);
                        setForm((prev) => ({
                          ...prev,
                          zoneId: zone?.id ?? '',
                          zoneName: zone?.name ?? '',
                        }));
                        setError(null);
                      }}
                      className="w-full rounded-lg border border-[#f7e300]/45 bg-[#181818] px-3 py-2.5 text-sm text-white focus:border-[#f7e300] focus:outline-none"
                    >
                      <option value="">اختر البلدية أو الحي</option>
                      {branchZones.map((zone) => (
                        <option key={zone.id} value={zone.id}>
                          {zone.name} — {formatPrice(zone.price)}
                        </option>
                      ))}
                    </select>
                    {selectedZone && (
                      <div
                        data-testid="cart-zone-price-badge"
                        className="mt-1.5 flex items-center justify-between rounded-lg border border-[#f7e300]/35 bg-[#1c1908] px-3 py-1.5 text-xs font-bold text-[#f7e300]"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>توصيل إلى {selectedZone.name}:</span>
                        </span>
                        <span className="font-latin font-black">{formatPrice(selectedZone.price)}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="rounded-lg border border-white/10 bg-[#181818] px-3 py-2 text-xs text-neutral-400">
                    التوصيل لهذا الفرع وفق التعريفة الابتدائية للولاية ({formatPrice(cartFallbackFee)}).
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="order-name" className="block text-xs font-bold text-neutral-300 mb-1">
                الاسم الكامل
              </label>
              <input
                id="order-name"
                type="text"
                maxLength={MAX_ORDER_NAME_LENGTH}
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }));
                  setError(null);
                }}
                placeholder="مثال: أحمد بن علي"
                className="w-full rounded-lg border border-white/15 bg-[#181818] px-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="order-phone" className="block text-xs font-bold text-neutral-300 mb-1">
                رقم هاتفك
              </label>
              <input
                id="order-phone"
                type="tel"
                dir="ltr"
                maxLength={MAX_ORDER_PHONE_LENGTH}
                value={form.phone}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, phone: e.target.value }));
                  setError(null);
                }}
                placeholder="0550 00 00 00"
                className="w-full rounded-lg border border-white/15 bg-[#181818] px-3 py-2.5 text-sm text-white text-right placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="order-address" className="block text-xs font-bold text-neutral-300 mb-1">
                العنوان التفصيلي
              </label>
              <textarea
                id="order-address"
                rows={2}
                maxLength={MAX_ORDER_ADDRESS_LENGTH}
                value={form.address}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, address: e.target.value }));
                  setError(null);
                }}
                placeholder="اسم الشارع، العمارة، معلم قريب"
                className="w-full rounded-lg border border-white/15 bg-[#181818] px-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
              />
            </div>

            {/* Optional Spicy & Mayonnaise Selector */}
            <div className="rounded-xl border border-white/10 bg-[#181818] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-white">
                  الحار والمايونيز <span className="text-[11px] font-bold text-neutral-400">(اختياري)</span>
                </span>
                {form.saucePreference && (
                  <button
                    type="button"
                    data-testid="cart-sauce-clear-btn"
                    onClick={() => setForm((prev) => ({ ...prev, saucePreference: undefined }))}
                    className="text-[11px] font-bold text-neutral-400 hover:text-[#f7e300] cursor-pointer"
                  >
                    إلغاء الاختيار
                  </button>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label="اختيار الحار والمايونيز"
                className="grid grid-cols-2 gap-2"
              >
                {SAUCE_OPTIONS.map((opt) => {
                  const active = form.saucePreference === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`cart-sauce-${opt.id}`}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          saucePreference: prev.saucePreference === opt.id ? undefined : opt.id,
                        }))
                      }
                      className={`rounded-lg border px-2.5 py-2 text-xs font-black transition-colors cursor-pointer text-center ${
                        active
                          ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                          : 'border-white/15 bg-[#121212] text-neutral-200 hover:border-[#f7e300]/50'
                      }`}
                    >
                      {opt.id === 'both' ? 'نعم مع بعض (حار + مايونيز)' : opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <DeliveryMapPicker
              value={form.location ?? null}
              onChange={(loc) => setForm((prev) => ({ ...prev, location: loc }))}
              wilayaName={activeWilaya?.name}
              onPlaceAddress={(addr) =>
                setForm((prev) => ({
                  ...prev,
                  address: prev.address.trim() ? prev.address : addr,
                }))
              }
            />

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs font-bold text-red-200"
              >
                {error}
              </p>
            )}
          </form>
        </div>

        {/* Sticky submit footer */}
        <div className="border-t border-white/10 p-5 bg-[#0e0e0e]">
          {allClosed ? (
            <div
              role="alert"
              data-testid="cart-closed-all-notice"
              className="rounded-xl border border-red-500/50 bg-red-950/70 p-4 text-center space-y-1.5"
            >
              <div className="inline-flex items-center justify-center gap-2 text-sm font-black text-red-200">
                <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
                <span>المحل مغلق حالياً</span>
              </div>
              <p className="text-xs font-bold text-red-100 leading-relaxed">
                {getClosedReasonText(cartClosedStatus)}
              </p>
            </div>
          ) : selectedBranchClosed && selectedBranch ? (
            <div
              role="alert"
              data-testid="cart-closed-branch-notice"
              className="relative rounded-xl border border-amber-500/50 bg-amber-950/60 p-4 text-center space-y-2.5"
            >
              <button
                type="button"
                data-testid="cart-closed-branch-dismiss-btn"
                onClick={() => {
                  setForm((prev) => ({ ...prev, branch: '', zoneId: '', zoneName: '' }));
                  setError(null);
                }}
                aria-label="إغلاق التنبيه وإلغاء اختيار الفرع المغلق"
                className="absolute top-2.5 left-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-amber-400/40 bg-black/40 text-amber-200 transition-colors hover:border-[#f7e300] hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="inline-flex items-center justify-center gap-2 px-7 text-sm font-black text-amber-200">
                <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                <span>الفرع الأقرب إليك ({selectedBranch.name}) مغلق حالياً</span>
              </div>
              {selectedBranchStatus?.reason && (
                <p className="text-xs font-bold text-red-200 leading-relaxed">
                  السبب: {selectedBranchStatus.reason}
                </p>
              )}
              <p className="text-xs font-bold text-amber-100 leading-relaxed">
                جرّب الفروع الأخرى المفتوحة لإكمال طلبك.
              </p>
              {openBranches.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                  {openBranches.map((openBranch) => (
                    <button
                      key={openBranch.id}
                      type="button"
                      onClick={() => {
                        const brWilayaId = getBranchWilayaId(openBranch);
                        const brWilayaName = wilayas.find((w) => w.id === brWilayaId)?.name ?? '';
                        setForm((prev) => ({
                          ...prev,
                          wilayaId: brWilayaId,
                          wilayaName: brWilayaName,
                          branch: openBranch.name,
                          zoneId: '',
                          zoneName: '',
                        }));
                        setError(null);
                      }}
                      className="rounded-lg border border-emerald-400/60 bg-emerald-600/25 px-3 py-1.5 text-xs font-black text-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                    >
                      اختر {openBranch.name} (مفتوح)
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {cartWhatsapp.isFallback && activeWilaya && (
                <p
                  data-testid="cart-whatsapp-fallback-note"
                  className="rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-[11px] font-bold text-amber-200 text-center"
                >
                  لا يوجد رقم واتساب خاص بولاية {activeWilaya.name} — سيتم الإرسال إلى الرقم الافتراضي ({formatWhatsappDisplay(cartWhatsapp.number)}).
                </p>
              )}
              <button
                type="submit"
                form="whatsapp-order-form"
                disabled={submitting}
                data-testid="cart-whatsapp-submit-btn"
                data-whatsapp-number={cartWhatsapp.number}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#22c55e] px-5 py-3.5 text-sm font-black text-white transition-colors hover:bg-[#16a34a] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2 cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'جاري التحقق من الأسعار...'
                    : `إرسال الطلب عبر واتساب ${activeWilaya ? `(${activeWilaya.name})` : ''}`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
