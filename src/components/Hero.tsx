import { useEffect, useState } from 'react';
import { AlertCircle, Ban, ChevronLeft, ChevronRight, Clock, MapPin, MessageCircle, Phone, Truck } from 'lucide-react';
import {
  DELIVERY_MIN_FEE,
  WHATSAPP_NUMBER,
} from '../data/menu';
import { BranchInfo, EvaluatedBranchStatus, EvaluatedStoreStatus, MenuItem } from '../types/menu';
import { getBranchPhones } from '../utils/analytics';
import { formatWhatsappDisplay, getClosedReasonText, isItemAvailableInBranch } from '../utils/store';
import { sanitizeDigitsOnly, sanitizeImageSrc, sanitizeTelHref } from '../utils/security';

interface HeroProps {
  storeStatus: EvaluatedStoreStatus;
  branchStatuses: Record<string, EvaluatedBranchStatus>;
  selectedBranchId?: string | null;
  selectedBranchStatus?: EvaluatedBranchStatus | null;
  wilayaName?: string;
  whatsappNumber?: string;
  whatsappIsFallback?: boolean;
  deliveryFee?: number;
  hoursLabel?: string;
  offers: MenuItem[];
  branches: BranchInfo[];
  onAddOffer: (offerId: number) => void;
  onViewBranchMap: (branch: BranchInfo) => void;
}

const OFFER_VISUALS: Record<string, { kicker: string; headline: string; badge: string }> = {
  'Galette mexicaine + galette poulet + boisson 1L': {
    kicker: 'العرض الأكثر طلباً',
    headline: 'عرض 100 ألف يشبّعك',
    badge: '2 غاليت + مشروب 1 لتر',
  },
  'Crespy Box (2 Personnes)': {
    kicker: 'عرض خاص لشخصين',
    headline: 'كريسبي بوكس لشخصين',
    badge: 'تشكيلة كريسبي + فريت + صوصات',
  },
  'Spécial Crespy Box (Familial 4 Personnes)': {
    kicker: 'العرض العائلي الكبير',
    headline: 'سباسيال كريسبي بوكس عائلي',
    badge: 'يكفي 4 أشخاص مع فريت وصوصات',
  },
};

export function Hero({
  storeStatus,
  branchStatuses,
  selectedBranchId = null,
  selectedBranchStatus = null,
  wilayaName = 'عنابة',
  whatsappNumber = WHATSAPP_NUMBER,
  whatsappIsFallback = false,
  deliveryFee = DELIVERY_MIN_FEE,
  hoursLabel,
  offers,
  branches,
  onAddOffer,
  onViewBranchMap,
}: HeroProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  const safeOffers = offers.length > 0 ? offers : [];
  const currentOffer = safeOffers[activeIndex % Math.max(1, safeOffers.length)];
  const currentOfferAvailable = currentOffer
    ? isItemAvailableInBranch(currentOffer, selectedBranchId)
    : true;
  const storeClosed = selectedBranchStatus ? !selectedBranchStatus.isOpen : !storeStatus.isOpen;
  const canOrderOffer = currentOfferAvailable && !storeClosed;

  useEffect(() => {
    if (safeOffers.length <= 1) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => {
        if (safeOffers.length <= 1) return 0;
        let next = Math.floor(Math.random() * safeOffers.length);
        while (next === prev) {
          next = Math.floor(Math.random() * safeOffers.length);
        }
        return next;
      });
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [activeIndex, safeOffers.length]);

  const offerMeta = currentOffer
    ? (OFFER_VISUALS[currentOffer.fr] ?? {
        kicker: 'عرض خاص من أشكيم فود',
        headline: currentOffer.ar,
        badge: currentOffer.note ?? currentOffer.fr,
      })
    : null;

  function stepOffer(dir: -1 | 1) {
    if (safeOffers.length <= 1) return;
    setActiveIndex((prev) => (prev + dir + safeOffers.length) % safeOffers.length);
  }

  return (
    <section id="top" className="relative bg-[#0a0a0a]">
      {/* Main hero split with rotating real offers behind copy and buttons */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          {safeOffers.map((offer, idx) => (
            <img
              key={offer.id}
              src={sanitizeImageSrc(offer.img)}
              alt={offer.ar}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-700 ${
                idx === activeIndex ? 'opacity-45' : 'opacity-0'
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-l from-[#0a0a0a] via-[#0a0a0a]/85 to-[#0a0a0a]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-[#0a0a0a]/40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 md:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-bold tracking-wide">
              <span className="text-[#f7e300]">أشكيم فود {wilayaName}</span> ·{' '}
              <span
                data-testid="hero-store-status"
                className={storeStatus.isOpen ? 'text-emerald-400' : 'text-red-400'}
              >
                {storeStatus.label}
              </span>
              {offerMeta ? <span className="text-[#f7e300]"> · {offerMeta.kicker}</span> : null}
            </p>

            {/* Notice ribbon when store is closed OR when seller entered a custom reason */}
            {(!storeStatus.isOpen || storeStatus.reason) && (
              <div
                role="status"
                data-testid="store-status-banner"
                className={`inline-flex items-start gap-2.5 rounded-xl border px-4 py-2.5 text-sm max-w-2xl ${
                  storeStatus.isOpen
                    ? 'border-[#f7e300]/45 bg-[#f7e300]/10 text-[#fff6a1]'
                    : 'border-red-500/50 bg-red-950/70 text-red-100'
                }`}
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-bold leading-relaxed">
                  {storeStatus.isOpen
                    ? `ملاحظة من المحل: ${storeStatus.reason}`
                    : `جميع الفروع مغلقة حالياً — ${getClosedReasonText(storeStatus)}`}
                </p>
              </div>
            )}

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.15] text-white text-balance min-h-[1.2em]">
              {offerMeta ? offerMeta.headline : 'مرحباً بكم في أشكيم فود'}
            </h1>

            <p className="text-lg sm:text-xl text-neutral-200 max-w-2xl leading-relaxed min-h-[3.2rem]">
              {currentOffer ? (
                <>
                  {currentOffer.note ?? currentOffer.fr} فقط بـ{' '}
                  <strong className="text-[#f7e300] tabular-nums">{currentOffer.price} دج</strong> —
                  بالإضافة إلى القائمة الرسمية الكاملة بأكثر من 28 قسماً.
                </>
              ) : (
                'تصفح القائمة الرسمية الكاملة لمطعم أشكيم فود واطلب مباشرة عبر واتساب.'
              )}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-2">
              {currentOffer && (
                <button
                  type="button"
                  onClick={() => onAddOffer(currentOffer.id)}
                  aria-disabled={!canOrderOffer}
                  data-testid="hero-add-offer-btn"
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg px-6 py-3.5 text-base font-black transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2 whitespace-nowrap cursor-pointer ${
                    canOrderOffer
                      ? 'bg-[#f7e300] text-[#0a0a0a] hover:bg-[#ffed29]'
                      : 'border border-red-500/60 bg-red-950/80 text-red-100 hover:bg-red-900/80'
                  }`}
                >
                  {!canOrderOffer && <Ban className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  <span>
                    {storeClosed
                      ? 'المطعم مغلق حالياً'
                      : currentOfferAvailable
                        ? 'أضف العرض إلى السلة'
                        : 'العرض غير متوفر حالياً'}
                  </span>
                </button>
              )}
              <a
                href="#menu"
                className="w-full sm:w-auto text-center rounded-lg border border-white/25 bg-black/40 px-6 py-3.5 text-base font-bold text-white transition-colors hover:border-[#f7e300] hover:text-[#f7e300] focus-visible:outline-2 focus-visible:outline-[#f7e300] focus-visible:outline-offset-2 whitespace-nowrap"
              >
                تصفح القائمة الكاملة
              </a>
            </div>

            {/* Subtle offer rotation controls */}
            {safeOffers.length > 1 && (
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => stepOffer(-1)}
                  aria-label="العرض السابق"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-black/50 text-neutral-300 hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="flex items-center gap-2" role="tablist" aria-label="العروض المتاحة">
                  {safeOffers.map((offer, idx) => (
                    <button
                      key={offer.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeIndex}
                      aria-label={`عرض ${offer.ar}`}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === activeIndex
                          ? 'w-7 bg-[#f7e300]'
                          : 'w-2 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => stepOffer(1)}
                  aria-label="العرض التالي"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-black/50 text-neutral-300 hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 hidden lg:block">
            {currentOffer && (
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#141414] shadow-2xl">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1a1a1a]">
                  {safeOffers.map((offer, idx) => (
                    <img
                      key={offer.id}
                      src={sanitizeImageSrc(offer.img)}
                      alt={offer.ar}
                      referrerPolicy="no-referrer"
                      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                        idx === activeIndex ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ))}
                  <span
                    className={`pointer-events-none absolute top-3 left-3 z-10 flex h-12 w-12 -rotate-12 items-center justify-center rounded-full border-2 text-center text-[9.5px] font-black leading-tight shadow-xl ${
                      currentOfferAvailable
                        ? 'border-emerald-200 bg-emerald-600 text-white'
                        : 'border-red-200 bg-red-600 text-white'
                    }`}
                  >
                    {currentOfferAvailable ? 'متوفر' : 'غير متوفر'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-4 border-t border-white/10">
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{offerMeta?.kicker}</p>
                    <p className="text-xs text-neutral-400 truncate">{offerMeta?.badge}</p>
                  </div>
                  <p className="text-2xl font-black text-[#f7e300] tabular-nums shrink-0 pr-3">
                    {currentOffer.price} دج
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-width 4-column branch & service strip directly below hero */}
      <div id="branches" className="border-y border-white/10 bg-[#141414]">
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/10">
          <div className="bg-[#141414] py-5 px-4 sm:px-6 lg:px-7 flex items-start gap-3">
            <Clock className="h-5 w-5 text-[#f7e300] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-white">أوقات العمل يومياً</p>
              <p className="text-sm text-neutral-400 tabular-nums mt-0.5">
                {hoursLabel || storeStatus.hoursLabel} ·{' '}
                <span className={storeStatus.isOpen ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                  {storeStatus.label}
                </span>
              </p>
              {storeStatus.reason && (
                <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
                  {storeStatus.reason}
                </p>
              )}
            </div>
          </div>

          <div className="bg-[#141414] py-5 px-4 sm:px-6 lg:px-7 flex items-start gap-3">
            <Truck className="h-5 w-5 text-[#f7e300] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-white" data-testid="hero-delivery-title">
                التوصيل في {wilayaName}
              </p>
              <p data-testid="hero-delivery-fee" className="text-sm text-neutral-400 tabular-nums mt-0.5">
                التوصيل في {wilayaName} ابتداءً من {deliveryFee} دج
              </p>
            </div>
          </div>

          <div className="bg-[#141414] py-5 px-4 sm:px-6 lg:px-7 flex items-start gap-3">
            <MessageCircle className="h-5 w-5 text-[#f7e300] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-white">واتساب {wilayaName}</p>
              <a
                dir="ltr"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="hero-whatsapp-link"
                href={`https://wa.me/${sanitizeDigitsOnly(whatsappNumber, WHATSAPP_NUMBER)}`}
                className="font-latin text-base font-bold text-[#f7e300] hover:underline tabular-nums mt-0.5 inline-block"
              >
                {formatWhatsappDisplay(whatsappNumber)}
              </a>
              {whatsappIsFallback && (
                <p className="text-[11px] text-amber-300 mt-0.5">
                  لا يوجد رقم خاص بهذه الولاية — يُستخدم الرقم الافتراضي.
                </p>
              )}
            </div>
          </div>

          <div className="bg-[#141414] py-5 px-4 sm:px-6 lg:px-7 flex items-start gap-3">
            <MapPin className="h-5 w-5 text-[#f7e300] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5 min-w-0 flex-1">
              <p className="text-sm font-bold text-white">فروع ولاية {wilayaName}</p>
              {branches.length === 0 && (
                <p className="text-xs text-neutral-400">لا توجد فروع مضافة لهذه الولاية حالياً.</p>
              )}
              {branches.map((branch) => {
                const phones = getBranchPhones(branch);
                const branchStatus = branchStatuses[branch.id];
                const isOpen = branchStatus ? branchStatus.isOpen : storeStatus.isOpen;
                const branchNote = branchStatus?.reason?.trim() ?? '';
                return (
                  <div key={branch.id} className="text-xs text-neutral-300 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-neutral-200">{branch.name}:</span>
                      <span
                        data-testid={`hero-branch-status-${branch.id}`}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black leading-none whitespace-nowrap ${
                          isOpen
                            ? 'bg-emerald-600/90 text-white'
                            : 'bg-red-600/90 text-white'
                        }`}
                      >
                        {isOpen ? 'مفتوح' : 'مغلق'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onViewBranchMap(branch)}
                        aria-label={`عرض موقع فرع ${branch.name} على الخريطة`}
                        title={`موقع فرع ${branch.name}`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded border border-[#f7e300]/40 bg-[#f7e300]/10 text-[#f7e300] transition-colors hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer shrink-0"
                      >
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                    {branchNote && (
                      <p className={`text-[11px] leading-snug ${isOpen ? 'text-neutral-300' : 'text-red-300 font-bold'}`}>
                        {isOpen ? branchNote : `السبب: ${branchNote}`}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                      {phones.map((phone) => (
                        <a
                          key={phone}
                          dir="ltr"
                          href={sanitizeTelHref(phone) || undefined}
                          className="inline-flex items-center gap-1 font-latin text-xs sm:text-sm font-bold text-[#f7e300] hover:underline tabular-nums"
                        >
                          <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {phone}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="askim-stripe" aria-hidden="true" />
    </section>
  );
}
