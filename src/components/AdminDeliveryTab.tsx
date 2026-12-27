import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Copy, MapPin, Plus, Save, Search, Trash2, Truck } from 'lucide-react';
import { BranchInfo, DeliveryZone, Wilaya } from '../types/menu';
import { formatPrice } from '../utils/cart';
import { getBranchesForWilaya, getZonesForBranch } from '../utils/delivery';

interface AdminDeliveryTabProps {
  wilayas: Wilaya[];
  branches: BranchInfo[];
  deliveryZones: DeliveryZone[];
  onAddWilaya: (name: string) => void;
  onDeleteWilaya: (wilayaId: string) => void;
  onAddZone: (zone: Omit<DeliveryZone, 'id'>) => void;
  onUpdateZone: (id: string, patch: Partial<Omit<DeliveryZone, 'id'>>) => void;
  onDeleteZone: (id: string) => void;
  onCloneWilayaZones: (targetBranchId: string, wilayaId: string, sourceBranchId?: string) => void;
  onNotify: (msg: string) => void;
}

export function AdminDeliveryTab({
  wilayas,
  branches,
  deliveryZones,
  onAddWilaya,
  onDeleteWilaya,
  onAddZone,
  onUpdateZone,
  onDeleteZone,
  onCloneWilayaZones,
  onNotify,
}: AdminDeliveryTabProps) {
  const [newWilayaName, setNewWilayaName] = useState('');
  const [confirmDeleteWilayaId, setConfirmDeleteWilayaId] = useState<string | null>(null);

  const [selectedWilayaId, setSelectedWilayaId] = useState<string>(wilayas[0]?.id ?? 'annaba');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [zoneSearch, setZoneSearch] = useState('');

  const [newZoneName, setNewZoneName] = useState('');
  const [newZonePrice, setNewZonePrice] = useState('');

  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [confirmDeleteZoneId, setConfirmDeleteZoneId] = useState<string | null>(null);

  const wilayaBranches = useMemo(
    () => getBranchesForWilaya(branches, selectedWilayaId),
    [branches, selectedWilayaId]
  );

  useEffect(() => {
    if (!wilayas.some((w) => w.id === selectedWilayaId) && wilayas[0]) {
      setSelectedWilayaId(wilayas[0].id);
    }
  }, [wilayas, selectedWilayaId]);

  useEffect(() => {
    if (wilayaBranches.length === 0) {
      if (selectedBranchId) setSelectedBranchId('');
      return;
    }
    if (!wilayaBranches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(wilayaBranches[0].id);
    }
  }, [wilayaBranches, selectedBranchId]);

  const activeBranch = useMemo(
    () => wilayaBranches.find((b) => b.id === selectedBranchId) ?? null,
    [wilayaBranches, selectedBranchId]
  );

  const branchZones = useMemo(
    () => getZonesForBranch(deliveryZones, activeBranch?.id, selectedWilayaId),
    [deliveryZones, activeBranch?.id, selectedWilayaId]
  );

  const filteredZones = useMemo(() => {
    const q = zoneSearch.trim().toLowerCase();
    if (!q) return branchZones;
    return branchZones.filter((z) => z.name.toLowerCase().includes(q));
  }, [branchZones, zoneSearch]);

  const templateSourceBranches = useMemo(
    () =>
      wilayaBranches.filter(
        (b) => b.id !== activeBranch?.id && deliveryZones.some((z) => z.branchId === b.id && z.wilayaId === selectedWilayaId)
      ),
    [wilayaBranches, activeBranch?.id, deliveryZones, selectedWilayaId]
  );

  function handleAddWilayaSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = newWilayaName.trim();
    if (!cleaned) {
      onNotify('أدخل اسم الولاية أولاً');
      return;
    }
    if (wilayas.some((w) => w.name.trim().toLowerCase() === cleaned.toLowerCase())) {
      onNotify('هذه الولاية مضافة مسبقاً');
      return;
    }
    onAddWilaya(cleaned);
    setNewWilayaName('');
  }

  function handleAddZoneSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeBranch) {
      onNotify('اختر فرعاً أولاً أو أضف فرعاً لهذه الولاية');
      return;
    }
    const name = newZoneName.trim();
    const price = Number(newZonePrice);
    if (!name || !Number.isFinite(price) || price < 0 || newZonePrice.trim() === '') {
      onNotify('أدخل اسم المنطقة وسعر توصيل صحيح بالدينار');
      return;
    }
    onAddZone({
      wilayaId: selectedWilayaId,
      branchId: activeBranch.id,
      name,
      price: Math.round(price),
    });
    setNewZoneName('');
    setNewZonePrice('');
  }

  function handleSaveZoneRow(zone: DeliveryZone) {
    const rawName = draftNames[zone.id] ?? zone.name;
    const rawPrice = draftPrices[zone.id] ?? String(zone.price);
    const parsedPrice = Number(rawPrice);
    if (!rawName.trim() || !Number.isFinite(parsedPrice) || parsedPrice < 0 || rawPrice.trim() === '') {
      onNotify('أدخل اسماً وسعراً صحيحاً للمنطقة');
      return;
    }
    onUpdateZone(zone.id, {
      name: rawName.trim(),
      price: Math.round(parsedPrice),
    });
    setDraftNames((prev) => {
      const next = { ...prev };
      delete next[zone.id];
      return next;
    });
    setDraftPrices((prev) => {
      const next = { ...prev };
      delete next[zone.id];
      return next;
    });
  }

  return (
    <div className="space-y-6" data-testid="admin-delivery-tab">
      {/* ==================== 1. WILAYAS MANAGEMENT ==================== */}
      <section className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-[#f7e300] flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>إدارة الولايات ({wilayas.length})</span>
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              تظهر كل ولاية تضاف هنا تلقائياً لزبائنك أعلى القائمة وفي سلة الطلبات.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddWilayaSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newWilayaName}
            onChange={(e) => setNewWilayaName(e.target.value)}
            placeholder="إضافة ولاية جديدة (مثال: الطارف، قالمة...)"
            aria-label="اسم الولاية الجديدة"
            data-testid="admin-new-wilaya-input"
            className="flex-1 rounded-lg border border-white/15 bg-[#111111] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
          />
          <button
            type="submit"
            data-testid="admin-add-wilaya-btn"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#f7e300] px-4 py-2 text-xs sm:text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة ولاية</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {wilayas.map((wilaya) => {
            const branchCount = getBranchesForWilaya(branches, wilaya.id).length;
            const zoneCount = deliveryZones.filter((z) => z.wilayaId === wilaya.id).length;
            const active = wilaya.id === selectedWilayaId;
            return (
              <div
                key={wilaya.id}
                data-testid={`admin-wilaya-chip-${wilaya.id}`}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[#f7e300] bg-[#1e1b09] text-white'
                    : 'border-white/10 bg-[#121212] text-neutral-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedWilayaId(wilaya.id)}
                  className="inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="font-black text-white">{wilaya.name}</span>
                  <span className="text-[11px] text-[#f7e300] tabular-nums">
                    ({branchCount} فرع · {zoneCount} منطقة)
                  </span>
                </button>
                {wilayas.length > 1 && branchCount === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteWilayaId === wilaya.id) {
                        onDeleteWilaya(wilaya.id);
                        setConfirmDeleteWilayaId(null);
                      } else {
                        setConfirmDeleteWilayaId(wilaya.id);
                      }
                    }}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-black cursor-pointer ${
                      confirmDeleteWilayaId === wilaya.id
                        ? 'bg-red-600 text-white'
                        : 'text-red-400 hover:bg-red-950/60'
                    }`}
                  >
                    {confirmDeleteWilayaId === wilaya.id ? 'تأكيد' : 'حذف'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== 2. PER-BRANCH DELIVERY ZONES & PRICING ==================== */}
      <section className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-black text-[#f7e300] flex items-center gap-2">
            <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>إدارة المناطق وأسعار التوصيل لكل فرع</span>
          </h3>
          <p className="text-xs text-neutral-400">
            اختر الولاية ثم الفرع لتعديل أسعار كل منطقة أو إضافة مناطق جديدة.
          </p>
        </div>

        {/* Wilaya & Branch selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="admin-delivery-wilaya"
              className="block text-xs font-bold text-neutral-300 mb-1"
            >
              1. اختر الولاية
            </label>
            <select
              id="admin-delivery-wilaya"
              data-testid="admin-delivery-wilaya-select"
              value={selectedWilayaId}
              onChange={(e) => setSelectedWilayaId(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#111111] px-3 py-2 text-sm text-white focus:border-[#f7e300] focus:outline-none"
            >
              {wilayas.map((w) => (
                <option key={w.id} value={w.id}>
                  ولاية {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-delivery-branch"
              className="block text-xs font-bold text-neutral-300 mb-1"
            >
              2. اختر الفرع
            </label>
            <select
              id="admin-delivery-branch"
              data-testid="admin-delivery-branch-select"
              value={activeBranch?.id ?? ''}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#111111] px-3 py-2 text-sm text-white focus:border-[#f7e300] focus:outline-none"
            >
              {wilayaBranches.length === 0 ? (
                <option value="">لا توجد فروع في هذه الولاية</option>
              ) : (
                wilayaBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({getZonesForBranch(deliveryZones, b.id, selectedWilayaId).length} منطقة)
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {!activeBranch ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-4 text-xs font-bold text-amber-200">
            أضف فرعاً لهذه الولاية أولاً من تبويب «الفروع والموقع» لتتمكن من ضبط مناطق وأسعار التوصيل الخاصة به.
          </div>
        ) : (
          <>
            {/* Optional quick clone helper for empty/new branches */}
            {branchZones.length === 0 && (templateSourceBranches.length > 0 || selectedWilayaId === 'annaba') && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f7e300]/35 bg-[#1e1b09] p-3">
                <p className="text-xs font-bold text-[#fff4a3]">
                  لا توجد مناطق مضافة بعد لفرع «{activeBranch.name}». يمكنك استيراد مناطق الولاية دفعة واحدة ثم تعديل أسعارها:
                </p>
                <button
                  type="button"
                  data-testid="admin-clone-wilaya-zones-btn"
                  onClick={() =>
                    onCloneWilayaZones(
                      activeBranch.id,
                      selectedWilayaId,
                      templateSourceBranches[0]?.id
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#f7e300] px-3 py-1.5 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>نسخ مناطق الولاية لهذا الفرع</span>
                </button>
              </div>
            )}

            {/* Add new zone form */}
            <form
              onSubmit={handleAddZoneSubmit}
              className="rounded-xl border border-white/10 bg-[#141414] p-3 space-y-2.5"
            >
              <p className="text-xs font-black text-white">
                إضافة منطقة جديدة لفرع: <span className="text-[#f7e300]">{activeBranch.name}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  placeholder="اسم البلدية أو الحي (مثال: شبيطة مختار)"
                  aria-label="اسم المنطقة الجديدة"
                  data-testid="admin-new-zone-name"
                  className="sm:col-span-2 rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    step="10"
                    value={newZonePrice}
                    onChange={(e) => setNewZonePrice(e.target.value)}
                    placeholder="السعر (دج)"
                    aria-label="سعر التوصيل بالدينار"
                    data-testid="admin-new-zone-price"
                    className="w-full rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="admin-add-zone-btn"
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#f7e300] px-3.5 py-2 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Zone search + count */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-neutral-300">
                المناطق المفعّلة لفرع{' '}
                <span className="text-[#f7e300]">{activeBranch.name}</span>:{' '}
                <strong className="text-white tabular-nums">{branchZones.length}</strong>
              </p>
              <div className="relative flex-1 max-w-xs">
                <Search
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={zoneSearch}
                  onChange={(e) => setZoneSearch(e.target.value)}
                  placeholder="ابحث عن بلدية أو حي..."
                  aria-label="ابحث في المناطق"
                  className="w-full rounded-lg border border-white/15 bg-[#111111] pr-8 pl-3 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                />
              </div>
            </div>

            {/* Editable zones list */}
            <div className="max-h-96 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-[#121212] px-3">
              {filteredZones.length === 0 ? (
                <p className="py-6 text-center text-xs text-neutral-400">
                  لا توجد مناطق مطابقة للبحث.
                </p>
              ) : (
                filteredZones.map((zone) => {
                  const editedName = draftNames[zone.id] ?? zone.name;
                  const editedPrice = draftPrices[zone.id] ?? String(zone.price);
                  const isDirty =
                    editedName.trim() !== zone.name || Number(editedPrice) !== zone.price;
                  return (
                    <div
                      key={zone.id}
                      data-testid={`admin-zone-row-${zone.id}`}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="flex-1 min-w-[160px]">
                        <input
                          type="text"
                          value={editedName}
                          onChange={(e) =>
                            setDraftNames((prev) => ({ ...prev, [zone.id]: e.target.value }))
                          }
                          aria-label={`اسم منطقة ${zone.name}`}
                          className="w-full rounded-md border border-white/10 bg-[#1a1a1a] px-2.5 py-1.5 text-xs font-bold text-white focus:border-[#f7e300] focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-1 rounded-md border border-white/15 bg-[#1a1a1a] px-2 py-1">
                          <input
                            type="number"
                            min="0"
                            step="10"
                            value={editedPrice}
                            onChange={(e) =>
                              setDraftPrices((prev) => ({ ...prev, [zone.id]: e.target.value }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveZoneRow(zone);
                              }
                            }}
                            aria-label={`سعر توصيل ${zone.name}`}
                            data-testid={`admin-zone-price-${zone.id}`}
                            className="w-20 bg-transparent text-xs font-black text-[#f7e300] tabular-nums focus:outline-none"
                          />
                          <span className="text-[11px] font-bold text-neutral-400">دج</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSaveZoneRow(zone)}
                          data-testid={`admin-zone-save-${zone.id}`}
                          title={`حفظ (${formatPrice(Number(editedPrice) || 0)})`}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                            isDirty
                              ? 'bg-[#f7e300] text-[#0a0a0a] hover:bg-[#ffed29]'
                              : 'bg-white/10 text-neutral-200 hover:bg-[#f7e300] hover:text-[#0a0a0a]'
                          }`}
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>حفظ</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`admin-zone-delete-${zone.id}`}
                          onClick={() => {
                            if (confirmDeleteZoneId === zone.id) {
                              onDeleteZone(zone.id);
                              setConfirmDeleteZoneId(null);
                            } else {
                              setConfirmDeleteZoneId(zone.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-bold cursor-pointer ${
                            confirmDeleteZoneId === zone.id
                              ? 'bg-red-600 text-white'
                              : 'text-red-400 hover:bg-red-950/60'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{confirmDeleteZoneId === zone.id ? 'تأكيد' : 'حذف'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
