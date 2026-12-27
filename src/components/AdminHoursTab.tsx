import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  DoorClosed,
  DoorOpen,
  MapPin,
  MessageCircle,
  Save,
  Truck,
} from 'lucide-react';
import { DELIVERY_MIN_FEE, WHATSAPP_NUMBER } from '../data/menu';
import {
  BranchInfo,
  BranchStatusOverride,
  StoreSettings,
  StoreStatusMode,
} from '../types/menu';
import {
  evaluateAllBranchStatuses,
  getStoreDeliveryFee,
  getStoreWhatsappNumber,
  sanitizeWhatsappNumber,
  summarizeOverallStoreStatus,
} from '../utils/store';

interface AdminHoursTabProps {
  settings: StoreSettings;
  branches: BranchInfo[];
  onSave: (next: StoreSettings) => void;
}

const GLOBAL_MODE_OPTIONS: {
  id: StoreStatusMode;
  label: string;
  desc: string;
}[] = [
  { id: 'auto', label: 'تلقائي حسب الأوقات', desc: 'يفتح ويغلق تلقائياً حسب توقيت عنابة' },
  { id: 'open', label: 'مفتوح للكل', desc: 'يفتح جميع الفروع دفعة واحدة' },
  { id: 'closed', label: 'مغلق للكل', desc: 'يغلق جميع الفروع ويوقف الطلبات' },
];

const BRANCH_MODE_OPTIONS: {
  id: StoreStatusMode;
  label: string;
}[] = [
  { id: 'auto', label: 'تلقائي' },
  { id: 'open', label: 'مفتوح' },
  { id: 'closed', label: 'مغلق' },
];

export function AdminHoursTab({ settings, branches, onSave }: AdminHoursTabProps) {
  const [draft, setDraft] = useState<StoreSettings>({
    ...settings,
    whatsappNumber: getStoreWhatsappNumber(settings),
    deliveryFee: getStoreDeliveryFee(settings),
    branchOverrides: settings.branchOverrides ?? {},
  });
  const [whatsappInput, setWhatsappInput] = useState<string>(() => getStoreWhatsappNumber(settings));
  const [deliveryFeeInput, setDeliveryFeeInput] = useState<string>(() => String(getStoreDeliveryFee(settings)));

  useEffect(() => {
    setDraft({
      ...settings,
      whatsappNumber: getStoreWhatsappNumber(settings),
      deliveryFee: getStoreDeliveryFee(settings),
      branchOverrides: settings.branchOverrides ?? {},
    });
    setWhatsappInput(getStoreWhatsappNumber(settings));
    setDeliveryFeeInput(String(getStoreDeliveryFee(settings)));
  }, [settings]);

  const branchPreviewMap = evaluateAllBranchStatuses(draft, branches);
  const overallPreview = summarizeOverallStoreStatus(draft, branches, branchPreviewMap);

  function handleGlobalModeChange(mode: StoreStatusMode) {
    setDraft((prev) => {
      if (mode === 'open' || mode === 'closed') {
        // Sync all branches together when forcing open/closed globally
        const clearedOverrides: Record<string, BranchStatusOverride> = {};
        return {
          ...prev,
          mode,
          branchOverrides: clearedOverrides,
        };
      }
      return {
        ...prev,
        mode,
      };
    });
  }

  function updateBranchOverride(branchId: string, patch: Partial<BranchStatusOverride>) {
    setDraft((prev) => {
      const current = prev.branchOverrides?.[branchId] ?? { mode: 'auto', reason: '' };
      const nextEntry: BranchStatusOverride = {
        mode: patch.mode ?? current.mode,
        reason: patch.reason !== undefined ? patch.reason : current.reason,
      };
      return {
        ...prev,
        branchOverrides: {
          ...(prev.branchOverrides ?? {}),
          [branchId]: nextEntry,
        },
      };
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanedOverrides: Record<string, BranchStatusOverride> = {};
    const rawOverrides = draft.branchOverrides ?? {};
    for (const [branchId, ov] of Object.entries(rawOverrides)) {
      const trimmedReason = ov.reason.trim();
      if (ov.mode !== 'auto' || trimmedReason) {
        cleanedOverrides[branchId] = {
          mode: ov.mode,
          reason: trimmedReason,
        };
      }
    }
    const parsedFee = Number(deliveryFeeInput);
    const safeFee = Number.isFinite(parsedFee) && parsedFee >= 0 ? Math.round(parsedFee) : DELIVERY_MIN_FEE;
    const safeWa = sanitizeWhatsappNumber(whatsappInput || WHATSAPP_NUMBER);

    onSave({
      openTime: draft.openTime || '11:00',
      closeTime: draft.closeTime || '22:00',
      mode: draft.mode,
      reason: draft.reason.trim(),
      whatsappNumber: safeWa,
      deliveryFee: safeFee,
      branchOverrides: cleanedOverrides,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" data-testid="admin-hours-form">
      <div className="space-y-1">
        <h3 className="text-sm font-black text-[#f7e300]">الإعدادات العامة وأوقات العمل وحالة المحلات</h3>
        <p className="text-xs text-neutral-400">
          عدّل رقم الواتساب الرئيسي وتكلفة التوصيل وأوقات الفتح والإغلاق العامة وحالة كل فرع ليتم حفظها ومزامنتها فوراً لجميع الزبائن.
        </p>
      </div>

      {/* General Settings: WhatsApp & Delivery Fee */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#f7e300]/25 bg-[#18170e] p-3.5">
        <div className="space-y-1.5">
          <label htmlFor="store-whatsapp-input" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f7e300]">
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>رقم الواتساب الرئيسي (دولي أو 05/06/07)</span>
          </label>
          <input
            id="store-whatsapp-input"
            data-testid="store-whatsapp-input"
            type="text"
            dir="ltr"
            value={whatsappInput}
            onChange={(e) => setWhatsappInput(e.target.value)}
            placeholder="213557005094"
            className="w-full rounded-lg border border-white/15 bg-[#141414] px-3 py-2.5 text-sm font-bold text-white text-right tabular-nums focus:border-[#f7e300] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="store-delivery-fee-input" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#f7e300]">
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تكلفة التوصيل (دج)</span>
          </label>
          <input
            id="store-delivery-fee-input"
            data-testid="store-delivery-fee-input"
            type="number"
            min="0"
            value={deliveryFeeInput}
            onChange={(e) => setDeliveryFeeInput(e.target.value)}
            placeholder="100"
            className="w-full rounded-lg border border-white/15 bg-[#141414] px-3 py-2.5 text-sm font-bold text-white tabular-nums focus:border-[#f7e300] focus:outline-none"
          />
        </div>
      </div>

      {/* Opening / closing hours */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="store-open-time" className="block text-xs font-bold text-neutral-200">
            من الساعة (وقت الفتح)
          </label>
          <input
            id="store-open-time"
            data-testid="store-open-time-input"
            type="time"
            value={draft.openTime}
            onChange={(e) => setDraft((d) => ({ ...d, openTime: e.target.value }))}
            className="w-full rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2.5 text-sm font-bold text-white tabular-nums focus:border-[#f7e300] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="store-close-time" className="block text-xs font-bold text-neutral-200">
            إلى الساعة (وقت الإغلاق)
          </label>
          <input
            id="store-close-time"
            data-testid="store-close-time-input"
            type="time"
            value={draft.closeTime}
            onChange={(e) => setDraft((d) => ({ ...d, closeTime: e.target.value }))}
            className="w-full rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2.5 text-sm font-bold text-white tabular-nums focus:border-[#f7e300] focus:outline-none"
          />
        </div>
      </div>

      {/* Global Status Mode */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-neutral-200">الحالة العامة لجميع المحلات</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {GLOBAL_MODE_OPTIONS.map((opt) => {
            const active = draft.mode === opt.id;
            const Icon = opt.id === 'open' ? DoorOpen : opt.id === 'closed' ? DoorClosed : Clock;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                data-testid={`store-mode-${opt.id}`}
                onClick={() => handleGlobalModeChange(opt.id)}
                className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                  active
                    ? opt.id === 'closed'
                      ? 'border-red-500 bg-red-950/60 text-white'
                      : opt.id === 'open'
                        ? 'border-emerald-500 bg-emerald-950/50 text-white'
                        : 'border-[#f7e300] bg-[#1e1b08] text-white'
                    : 'border-white/15 bg-[#1a1a1a] text-neutral-300 hover:border-white/30'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-xs font-black">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? opt.id === 'closed'
                          ? 'text-red-400'
                          : opt.id === 'open'
                            ? 'text-emerald-400'
                            : 'text-[#f7e300]'
                        : 'text-neutral-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </span>
                <span className="text-[11px] text-neutral-400 leading-snug">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional global reason */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="store-status-reason" className="block text-xs font-bold text-neutral-200">
            السبب العام أو الملاحظة (اختياري)
          </label>
          {draft.reason && (
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, reason: '' }))}
              className="text-[11px] font-bold text-neutral-400 hover:text-red-400 cursor-pointer"
            >
              مسح السبب
            </button>
          )}
        </div>
        <textarea
          id="store-status-reason"
          data-testid="store-status-reason-input"
          rows={2}
          value={draft.reason}
          onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))}
          placeholder="مثال: عطلة أسبوعية، صيانة سريعة، نعود بعد قليل..."
          className="w-full rounded-lg border border-white/15 bg-[#1d1d1d] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
        />
      </div>

      {/* Per-branch individual status controls */}
      <div className="space-y-3 border-t border-white/10 pt-5">
        <div className="space-y-0.5">
          <h4 className="text-xs font-black text-[#f7e300]">حالة كل فرع على حدة</h4>
          <p className="text-[11px] text-neutral-400">
            يمكنك إغلاق فرع واحد مع بقاء بقية الفروع مفتوحة مع سبب خاص بكل فرع (اختياري).
          </p>
        </div>

        <div className="space-y-3">
          {branches.map((branch) => {
            const ov = draft.branchOverrides?.[branch.id] ?? { mode: 'auto' as StoreStatusMode, reason: '' };
            const status = branchPreviewMap[branch.id];
            return (
              <div
                key={branch.id}
                data-testid={`admin-branch-status-card-${branch.id}`}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  status?.isOpen
                    ? 'border-emerald-500/30 bg-[#161a17]'
                    : 'border-red-500/35 bg-[#1c1313]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="h-4 w-4 text-[#f7e300] shrink-0" aria-hidden="true" />
                    <span className="text-sm font-black text-white truncate">{branch.name}</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black whitespace-nowrap ${
                      status?.isOpen
                        ? 'bg-emerald-600 text-white'
                        : 'bg-red-600 text-white'
                    }`}
                  >
                    {status?.isOpen ? 'مفتوح' : 'مغلق'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {BRANCH_MODE_OPTIONS.map((opt) => {
                    const active = ov.mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`branch-mode-${branch.id}-${opt.id}`}
                        onClick={() => updateBranchOverride(branch.id, { mode: opt.id })}
                        className={`rounded-lg border px-2 py-2 text-xs font-black transition-colors cursor-pointer ${
                          active
                            ? opt.id === 'closed'
                              ? 'border-red-500 bg-red-600 text-white'
                              : opt.id === 'open'
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                            : 'border-white/15 bg-[#1d1d1d] text-neutral-300 hover:border-white/30'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`branch-reason-${branch.id}`}
                      className="text-[11px] font-bold text-neutral-300"
                    >
                      سبب غلق أو ملاحظة فرع {branch.name} (اختياري)
                    </label>
                    {ov.reason && (
                      <button
                        type="button"
                        onClick={() => updateBranchOverride(branch.id, { reason: '' })}
                        className="text-[10px] font-bold text-neutral-400 hover:text-red-400 cursor-pointer"
                      >
                        مسح
                      </button>
                    )}
                  </div>
                  <input
                    id={`branch-reason-${branch.id}`}
                    data-testid={`branch-reason-${branch.id}`}
                    type="text"
                    value={ov.reason}
                    onChange={(e) => updateBranchOverride(branch.id, { reason: e.target.value })}
                    placeholder="مثال: أشغال صيانة في هذا الفرع، نفتح مساءً..."
                    className="w-full rounded-lg border border-white/15 bg-[#111111] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live overall preview */}
      <div
        className={`rounded-xl border p-4 space-y-2 ${
          overallPreview.isOpen
            ? 'border-emerald-500/40 bg-emerald-950/20'
            : 'border-red-500/45 bg-red-950/25'
        }`}
      >
        <p className="text-[11px] font-bold text-neutral-400">معاينة كيف سيظهر للزبائن في الموقع:</p>
        <div className="flex flex-wrap items-center gap-2 text-sm font-black">
          {overallPreview.isOpen ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" aria-hidden="true" />
          )}
          <span className={overallPreview.isOpen ? 'text-emerald-400' : 'text-red-400'}>
            {overallPreview.label}
          </span>
          <span className="text-neutral-400">·</span>
          <span className="text-white tabular-nums">{overallPreview.hoursLabel}</span>
        </div>
        {overallPreview.reason && (
          <p className="text-xs font-bold text-neutral-200 leading-relaxed">
            {overallPreview.isOpen ? `ملاحظة: ${overallPreview.reason}` : `السبب: ${overallPreview.reason}`}
          </p>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          {branches.map((branch) => {
            const st = branchPreviewMap[branch.id];
            return (
              <span
                key={branch.id}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  st?.isOpen
                    ? 'border-emerald-500/45 bg-emerald-950/40 text-emerald-300'
                    : 'border-red-500/45 bg-red-950/40 text-red-300'
                }`}
              >
                <span>{branch.name}:</span>
                <span>{st?.isOpen ? 'مفتوح' : 'مغلق'}</span>
              </span>
            );
          })}
        </div>
      </div>

      <button
        type="submit"
        data-testid="save-store-hours-btn"
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#f7e300] px-5 py-2.5 text-sm font-black text-[#0a0a0a] hover:bg-[#ffed29] cursor-pointer"
      >
        <Save className="h-4 w-4" aria-hidden="true" />
        <span>حفظ الأوقات وحالة المحلات</span>
      </button>
    </form>
  );
}
