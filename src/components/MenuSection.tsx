import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Check,
  ChevronDown,
  Dices,
  ExternalLink,
  HelpCircle,
  LocateFixed,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Store,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  BranchInfo,
  CartMap,
  CategoryGroupId,
  CategoryId,
  CommentsMap,
  CustomerLocation,
  EvaluatedBranchStatus,
  LikesMap,
  MenuCategory,
  MenuItem,
  Wilaya,
} from '../types/menu';
import { getBranchPhones, getCommentCountForItem } from '../utils/analytics';
import { filterMenuItems, getVisibleCategories } from '../utils/cart';
import { getBranchesForWilaya } from '../utils/delivery';
import {
  getClosedReasonText,
  getMealIngredients,
  isItemAvailableInBranch,
  sortBranchesByDistance,
} from '../utils/store';
import { ANNABA_AREAS, requestCurrentPosition } from '../utils/geolocation';
import { sanitizeExternalUrl, sanitizeImageSrc, sanitizeTelHref } from '../utils/security';

interface MenuSectionProps {
  menu: MenuItem[];
  categories: MenuCategory[];
  wilayas: Wilaya[];
  selectedWilayaId: string;
  branches: BranchInfo[];
  branchStatuses: Record<string, EvaluatedBranchStatus>;
  selectedBranchId: string | null;
  cart: CartMap;
  likes: LikesMap;
  comments: CommentsMap;
  selectedGroup: CategoryGroupId;
  selectedCategories: CategoryId[];
  searchQuery: string;
  storeClosed?: boolean;
  onSelectWilaya: (wilayaId: string) => void;
  onSelectBranch: (branchId: string | null) => void;
  onViewBranchMap: (branch: BranchInfo) => void;
  onSelectGroup: (group: CategoryGroupId) => void;
  onToggleCategory: (catId: CategoryId) => void;
  onClearCategories: () => void;
  onSearchChange: (q: string) => void;
  onAddToCart: (id: number) => void;
  onToggleLike: (id: number) => void;
  onOpenComments: (item: MenuItem) => void;
  onOpenRandomPicker: () => void;
}

export function MenuSection({
  menu,
  categories,
  wilayas,
  selectedWilayaId,
  branches,
  branchStatuses,
  selectedBranchId,
  cart,
  likes,
  comments,
  selectedGroup,
  selectedCategories,
  searchQuery,
  storeClosed = false,
  onSelectWilaya,
  onSelectBranch,
  onViewBranchMap,
  onSelectGroup,
  onToggleCategory,
  onClearCategories,
  onSearchChange,
  onAddToCart,
  onToggleLike,
  onOpenComments,
  onOpenRandomPicker,
}: MenuSectionProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [expandedIngredients, setExpandedIngredients] = useState<Record<number, boolean>>({});
  const [lightbox, setLightbox] = useState<{ src: string; ar: string; fr: string; isPlaceholder?: boolean } | null>(null);
  const [userLocation, setUserLocation] = useState<CustomerLocation | null>(null);
  const [selectedAreaName, setSelectedAreaName] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoBlockedInFrame, setGeoBlockedInFrame] = useState(false);
  const [showAreaPicker, setShowAreaPicker] = useState(false);

  const selectedWilaya = useMemo(
    () => wilayas.find((w) => w.id === selectedWilayaId) ?? wilayas[0] ?? null,
    [wilayas, selectedWilayaId]
  );
  const effectiveWilayaId = selectedWilaya?.id ?? selectedWilayaId;
  const wilayaBranches = useMemo(
    () => getBranchesForWilaya(branches, effectiveWilayaId),
    [branches, effectiveWilayaId]
  );

  const selectedBranch = useMemo(
    () => (selectedBranchId ? branches.find((b) => b.id === selectedBranchId) ?? null : null),
    [branches, selectedBranchId]
  );
  const selectedBranchStatus = selectedBranch ? branchStatuses[selectedBranch.id] ?? null : null;
  const effectiveBranchClosed = selectedBranchStatus ? !selectedBranchStatus.isOpen : storeClosed;

  const sortedBranches = useMemo(
    () => sortBranchesByDistance(wilayaBranches, userLocation),
    [wilayaBranches, userLocation]
  );

  async function handleLocateNearest() {
    setLocating(true);
    setGeoError(null);
    setGeoBlockedInFrame(false);

    const result = await requestCurrentPosition({ highAccuracy: true });
    if (result.ok) {
      setUserLocation(result.location);
      setSelectedAreaName(null);
      setShowAreaPicker(false);
      setLocating(false);
      return;
    }

    setGeoBlockedInFrame(result.reason === 'blocked_in_frame');
    setGeoError(result.message);
    setShowAreaPicker(true);
    setLocating(false);
  }

  function handleSelectAreaForNearest(name: string, loc: CustomerLocation) {
    setUserLocation(loc);
    setSelectedAreaName(name);
    setGeoError(null);
    setGeoBlockedInFrame(false);
  }

  function toggleIngredients(itemId: number) {
    setExpandedIngredients((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  }

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [lightbox]);

  const countByCategory = useMemo(() => {
    const counts = new Map<CategoryId, number>();
    for (const item of menu) {
      counts.set(item.cat, (counts.get(item.cat) ?? 0) + 1);
    }
    return counts;
  }, [menu]);

  const filteredItems = useMemo(
    () => filterMenuItems(menu, categories, selectedGroup, selectedCategories, searchQuery),
    [menu, categories, selectedGroup, selectedCategories, searchQuery]
  );

  const groupedSections = useMemo(
    () =>
      getVisibleCategories(
        categories,
        filteredItems,
        selectedGroup,
        selectedCategories,
        searchQuery
      ),
    [categories, filteredItems, selectedGroup, selectedCategories, searchQuery]
  );

  // Split all categories evenly into 3 vertical columns ("ثلاث جداول")
  const threeColumns = useMemo(() => {
    const perCol = Math.ceil(categories.length / 3);
    return [
      categories.slice(0, perCol),
      categories.slice(perCol, perCol * 2),
      categories.slice(perCol * 2),
    ];
  }, [categories]);

  const activeCategoryLabel = useMemo(() => {
    if (selectedCategories.length === 1) {
      return categories.find((c) => c.id === selectedCategories[0])?.ar ?? 'قسم واحد';
    }
    if (selectedCategories.length > 1) {
      return `${selectedCategories.length} أقسام`;
    }
    if (selectedGroup === 'offers') return 'العروض';
    if (selectedGroup === 'drinks') return 'المشروبات الغازية والمياه';
    return 'جميع الأقسام';
  }, [categories, selectedCategories, selectedGroup]);

  function handleResetFilters() {
    onSelectGroup('all');
    onClearCategories();
  }

  return (
    <main id="menu" className="chalk-pattern py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        {!selectedBranch ? (
          <section
            data-testid="branch-selector-view"
            aria-labelledby="branch-selector-heading"
            className="space-y-6"
          >
            {/* Wilaya Selector */}
            <div className="rounded-2xl border border-[#f7e300]/35 bg-[#141414] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="menu-wilaya-select"
                  className="flex items-center gap-2 text-sm sm:text-base font-black text-[#f7e300]"
                >
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>اختر ولايتك لإظهار الفروع المتوفرة</span>
                </label>
                <p className="text-xs text-neutral-400">
                  تظهر الفروع المعتمدة وتكاليف التوصيل تلقائياً حسب الولاية المختارة
                </p>
              </div>
              <div className="sm:min-w-[230px]">
                <select
                  id="menu-wilaya-select"
                  data-testid="menu-wilaya-select"
                  value={effectiveWilayaId}
                  onChange={(e) => {
                    setUserLocation(null);
                    setSelectedAreaName(null);
                    setShowAreaPicker(false);
                    setGeoError(null);
                    onSelectWilaya(e.target.value);
                  }}
                  className="w-full rounded-xl border border-[#f7e300]/50 bg-[#1a1a1a] px-3.5 py-2.5 text-sm font-black text-white focus:border-[#f7e300] focus:outline-none cursor-pointer"
                >
                  {wilayas.map((wilaya) => (
                    <option key={wilaya.id} value={wilaya.id}>
                      ولاية {wilaya.name} ({getBranchesForWilaya(branches, wilaya.id).length})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <h2
                  id="branch-selector-heading"
                  className="text-3xl sm:text-4xl font-black text-white"
                >
                  اختر الفرع الأقرب إليك
                </h2>
                <p className="text-sm text-neutral-400 mt-1.5">
                  الفروع المتوفرة في ولاية{' '}
                  <span className="text-[#f7e300] font-bold">
                    {selectedWilaya?.name ?? 'عنابة'}
                  </span>{' '}
                  — اختر فرعاً لعرض الوجبات وتوفرها الفوري
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleLocateNearest()}
                  disabled={locating || wilayaBranches.length === 0}
                  data-testid="locate-nearest-branch-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#f7e300]/70 bg-[#1c1908] px-4 py-2.5 text-sm font-black text-[#f7e300] transition-colors hover:bg-[#f7e300] hover:text-[#0a0a0a] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{locating ? 'جاري تحديد موقعك...' : 'حدد أقرب فرع تلقائياً'}</span>
                </button>
                {effectiveWilayaId === 'annaba' && (
                  <button
                    type="button"
                    onClick={() => setShowAreaPicker((v) => !v)}
                    data-testid="toggle-area-picker-btn"
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      showAreaPicker || selectedAreaName
                        ? 'border-[#f7e300] bg-[#f7e300]/15 text-[#f7e300]'
                        : 'border-white/15 bg-[#141414] text-neutral-200 hover:border-[#f7e300]/60 hover:text-[#f7e300]'
                    }`}
                  >
                    <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{selectedAreaName ? `منطقتك: ${selectedAreaName}` : 'اختر منطقتك'}</span>
                  </button>
                )}
              </div>
            </div>

            {geoError && (
              <div
                role="status"
                data-testid="locate-nearest-error"
                className="rounded-xl border border-amber-500/40 bg-amber-950/45 px-4 py-3 text-xs sm:text-sm font-bold text-amber-200 flex flex-wrap items-center justify-between gap-2"
              >
                <span>{geoError}</span>
                {geoBlockedInFrame && typeof window !== 'undefined' && (
                  <a
                    href={sanitizeExternalUrl(window.location.href) || '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#f7e300] px-3 py-1.5 text-xs font-black text-[#0a0a0a] hover:bg-[#ffed29]"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>فتح في نافذة مستقلة</span>
                  </a>
                )}
              </div>
            )}

            {showAreaPicker && (
              <div
                data-testid="nearest-area-picker"
                className="rounded-xl border border-[#f7e300]/30 bg-[#141414] p-4 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#f7e300]">
                  اختر بلديتك أو منطقتك في عنابة لترتيب الفروع حسب الأقرب إليك:
                </p>
                <div className="flex flex-wrap gap-2">
                  {ANNABA_AREAS.map((area) => {
                    const active = selectedAreaName === area.name;
                    return (
                      <button
                        key={area.id}
                        type="button"
                        data-testid={`nearest-area-${area.id}`}
                        onClick={() => handleSelectAreaForNearest(area.name, area.location)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                            : 'border-white/15 bg-[#1b1b1b] text-neutral-200 hover:border-[#f7e300]/60 hover:text-[#f7e300]'
                        }`}
                      >
                        {area.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sortedBranches.length === 0 ? (
              <div
                data-testid="empty-wilaya-branches"
                className="rounded-2xl border border-white/15 bg-[#141414] p-8 text-center space-y-2"
              >
                <p className="text-base font-black text-white">
                  لا توجد فروع مسجلة حالياً في ولاية {selectedWilaya?.name ?? ''}
                </p>
                <p className="text-xs text-neutral-400">
                  يمكنك اختيار ولاية أخرى من القائمة أعلاه أو إضافة فرع جديد لهذه الولاية من لوحة الإدارة.
                </p>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {sortedBranches.map(({ branch, distanceKm }, index) => {
                const st = branchStatuses[branch.id];
                const isOpen = st ? st.isOpen : !storeClosed;
                const branchReason = st?.reason?.trim() ?? '';
                const phones = getBranchPhones(branch);
                const isNearest = Boolean(userLocation && distanceKm !== null && index === 0);

                return (
                  <article
                    key={branch.id}
                    data-testid={`branch-select-card-${branch.id}`}
                    className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:p-6 transition-colors ${
                      isNearest
                        ? 'border-[#f7e300] bg-[#17150a]'
                        : isOpen
                          ? 'border-white/15 bg-[#141414] hover:border-[#f7e300]/60'
                          : 'border-red-500/40 bg-[#161010] hover:border-red-400/70'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                              isOpen
                                ? 'border-[#f7e300]/45 bg-[#f7e300]/10 text-[#f7e300]'
                                : 'border-red-500/45 bg-red-950/60 text-red-300'
                            }`}
                          >
                            <Store className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-black text-white leading-snug">
                              {branch.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-neutral-400 mt-0.5 leading-relaxed">
                              {branch.address}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {distanceKm !== null && (
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-black tabular-nums whitespace-nowrap ${
                                isNearest
                                  ? 'bg-[#f7e300] text-[#0a0a0a]'
                                  : 'bg-white/10 text-neutral-200'
                              }`}
                            >
                              {isNearest ? 'الأقرب إليك · ' : ''}
                              {distanceKm.toFixed(1)} كم
                            </span>
                          )}
                          <span
                            data-testid={`branch-select-status-${branch.id}`}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-black whitespace-nowrap ${
                              isOpen
                                ? 'bg-emerald-600 text-white'
                                : 'bg-red-600 text-white'
                            }`}
                          >
                            {isOpen ? 'مفتوح' : 'مغلق'}
                          </span>
                        </div>
                      </div>

                      {branchReason && (
                        <p
                          className={`rounded-lg border px-3 py-2 text-xs font-bold leading-relaxed ${
                            isOpen
                              ? 'border-[#f7e300]/30 bg-[#f7e300]/10 text-[#fff4a3]'
                              : 'border-red-500/40 bg-red-950/50 text-red-200'
                          }`}
                        >
                          {isOpen ? branchReason : `سبب الإغلاق: ${branchReason}`}
                        </p>
                      )}

                      {phones.length > 0 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
                          {phones.map((phone) => (
                            <a
                              key={phone}
                              dir="ltr"
                              href={sanitizeTelHref(phone) || undefined}
                              className="inline-flex items-center gap-1.5 font-latin text-xs sm:text-sm font-bold text-[#f7e300] hover:underline tabular-nums"
                            >
                              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {phone}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        data-testid={`select-branch-btn-${branch.id}`}
                        onClick={() => {
                          setFilterOpen(false);
                          onSelectBranch(branch.id);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#f7e300] px-4 py-3 text-sm font-black text-[#0a0a0a] transition-colors hover:bg-[#ffed29] cursor-pointer"
                      >
                        <span>تصفح وجبات الفرع</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onViewBranchMap(branch)}
                        aria-label={`عرض موقع فرع ${branch.name} على الخريطة`}
                        title="عرض على الخريطة"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-[#1a1a1a] px-3.5 py-3 text-xs font-bold text-white transition-colors hover:border-[#f7e300] hover:text-[#f7e300] whitespace-nowrap cursor-pointer"
                      >
                        <MapPin className="h-4 w-4 text-[#f7e300] shrink-0" aria-hidden="true" />
                        <span className="hidden sm:inline">على الخريطة</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            )}
          </section>
        ) : (
          <>
            {/* Active Branch Bar */}
            <div
              data-testid="active-branch-bar"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#f7e300]/45 bg-[#161409] px-4 py-3.5 sm:px-5"
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f7e300] text-[#0a0a0a]">
                  <Store className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#f7e300]">الفرع المختار:</span>
                    <span
                      data-testid="active-branch-name"
                      className="text-sm sm:text-base font-black text-white truncate"
                    >
                      {selectedBranch.name}
                    </span>
                    <span
                      data-testid="active-branch-status"
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-black whitespace-nowrap ${
                        effectiveBranchClosed
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {effectiveBranchClosed ? 'مغلق' : 'مفتوح'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-300 truncate">{selectedBranch.address}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onViewBranchMap(selectedBranch)}
                  aria-label={`عرض موقع فرع ${selectedBranch.name} على الخريطة`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#1a1a1a] px-3 py-2 text-xs font-bold text-white transition-colors hover:border-[#f7e300] hover:text-[#f7e300] whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#f7e300] shrink-0" aria-hidden="true" />
                  <span>الخريطة</span>
                </button>
                <button
                  type="button"
                  data-testid="change-branch-btn"
                  onClick={() => {
                    setFilterOpen(false);
                    onSelectBranch(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#f7e300]/70 bg-[#0f0f0f] px-3.5 py-2 text-xs font-black text-[#f7e300] transition-colors hover:bg-[#f7e300] hover:text-[#0a0a0a] whitespace-nowrap cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>تغيير الفرع</span>
                </button>
              </div>
            </div>

            {effectiveBranchClosed && (
              <div
                role="alert"
                data-testid="selected-branch-closed-banner"
                className="flex items-start gap-2.5 rounded-xl border border-red-500/50 bg-red-950/65 px-4 py-3 text-sm text-red-100"
              >
                <AlertCircle className="h-4 w-4 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-bold leading-relaxed">
                  فرع {selectedBranch.name} مغلق حالياً —{' '}
                  {selectedBranchStatus
                    ? getClosedReasonText(selectedBranchStatus)
                    : 'خارج أوقات العمل حالياً'}
                  . يمكنك تصفح القائمة والمكونات والتعليقات أو تغيير الفرع.
                </p>
              </div>
            )}

            {/* Heading + Filter Toggle Button + Search row */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-6">
              <div>
                <h2 className="text-3xl sm:text-4xl font-black text-white">القائمة الرسمية</h2>
                <p className="text-sm text-neutral-400 mt-1.5">
                  التوفر المعروض خاص بفرع {selectedBranch.name} · المشروبات بأحجام 1 لتر فما تحت فقط
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
                {/* Rectangular 3-column Filter Button replacing horizontal scrolling bars */}
                <button
                  type="button"
                  onClick={() => setFilterOpen((prev) => !prev)}
                  aria-expanded={filterOpen}
                  aria-controls="category-filter-panel"
                  data-testid="open-filter-btn"
                  className={`inline-flex items-center justify-between gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-black transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterOpen || selectedCategories.length > 0 || selectedGroup !== 'all'
                      ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                      : 'border-white/20 bg-[#141414] text-white hover:border-[#f7e300] hover:text-[#f7e300]'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>الفلترة: {activeCategoryLabel}</span>
                  </span>
                  <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 shrink-0 ${
                  filterOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onOpenRandomPicker}
              data-testid="open-random-picker-btn"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#f7e300]/70 bg-[#1c1908] px-4 py-2.5 text-sm font-black text-[#f7e300] transition-colors hover:bg-[#f7e300] hover:text-[#0a0a0a] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Dices className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>اختيار عشوائي</span>
            </button>

            {(selectedCategories.length > 0 || selectedGroup !== 'all') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-white/15 bg-[#1a1a1a] px-3 py-2.5 text-xs font-bold text-neutral-200 hover:border-[#f7e300] hover:text-[#f7e300] whitespace-nowrap cursor-pointer"
              >
                عرض الكل
              </button>
            )}

            <div className="relative flex-1 sm:w-72">
              <label htmlFor="menu-search" className="sr-only">
                ابحث في القائمة
              </label>
              <Search
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="menu-search"
                data-testid="menu-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="ابحث عن وجبة أو مشروب..."
                className="w-full rounded-lg border border-white/15 bg-[#141414] py-2.5 pr-10 pl-9 text-sm text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Clean rectangular 3-column filter panel showing all 30 categories clearly at once */}
        {filterOpen && (
          <div
            id="category-filter-panel"
            role="region"
            aria-label="أقسام القائمة الرئيسية"
            className="filter-panel-enter mx-auto max-w-4xl rounded-xl border border-[#f7e300]/40 bg-[#141414] p-4 sm:p-5 shadow-2xl space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="text-sm font-black text-[#f7e300]">
                  اختر قسماً أو أكثر ({categories.length} قسماً)
                </p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  اضغط لإضافة القسم، واضغط مجدداً لإلغاء تحديده
                  {selectedCategories.length > 0 ? ` · المحدد حالياً: ${selectedCategories.length}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    selectedCategories.length === 0 && selectedGroup === 'all'
                      ? 'bg-[#f7e300] text-[#0a0a0a]'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  {selectedCategories.length > 0 ? 'مسح التحديد / عرض الكل' : `جميع الأقسام (${menu.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="rounded-md border border-[#f7e300]/50 px-3 py-1.5 text-xs font-bold text-[#f7e300] hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer"
                >
                  تم
                </button>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="إغلاق الفلترة"
                  className="rounded-md p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
              {threeColumns.map((col, colIdx) => (
                <div
                  key={colIdx}
                  className="flex flex-col divide-y divide-white/5 rounded-lg border border-white/10 bg-[#101010] overflow-hidden"
                >
                  {col.map((cat) => {
                    const active = selectedCategories.includes(cat.id);
                    const count = countByCategory.get(cat.id) ?? 0;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onSelectGroup('all');
                          onToggleCategory(cat.id);
                        }}
                        className={`flex items-center justify-between gap-2 px-3 py-2 text-right text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#f7e300] text-[#0a0a0a]'
                            : 'text-neutral-200 hover:bg-white/5 hover:text-[#f7e300]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                          <span className="truncate">{cat.ar}</span>
                        </span>
                        <span
                          className={`font-latin text-xs tabular-nums shrink-0 ${
                            active ? 'text-[#0a0a0a]/80 font-extrabold' : 'text-neutral-500'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Menu Sections */}
        {groupedSections.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#141414] p-12 text-center space-y-3">
            <p className="text-lg font-bold text-white">لا توجد نتائج مطابقة للبحث</p>
            <p className="text-sm text-neutral-400">
              جرب البحث باسم آخر أو أعد اختيار قسم من الفلترة.
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                handleResetFilters();
              }}
              className="mt-2 rounded-lg bg-[#f7e300] px-5 py-2 text-sm font-black text-[#0a0a0a] cursor-pointer"
            >
              عرض جميع الأقسام
            </button>
          </div>
        ) : (
          <div className="space-y-14">
            {groupedSections.map(({ category, items }) => {
              const isDrinks = category.id === 'drinks';

              return (
                <section
                  key={category.id}
                  aria-labelledby={`heading-${category.id}`}
                  className="space-y-6"
                >
                  {/* Signature Askim yellow brush heading WITH a larger clickable REAL circular menu photo */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox({
                            src: sanitizeImageSrc(category.image),
                            ar: category.ar,
                            fr: category.fr,
                            isPlaceholder: !sanitizeImageSrc(category.image),
                          })
                        }
                        aria-label={`تكبير صورة ${category.ar}`}
                        className="group relative h-20 w-20 sm:h-24 sm:w-24 rounded-full overflow-hidden border-[3px] border-[#f7e300] shadow-xl bg-[#141414] shrink-0 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2 flex items-center justify-center"
                      >
                        {sanitizeImageSrc(category.image) ? (
                          <img
                            src={sanitizeImageSrc(category.image)}
                            alt={category.ar}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                          />
                        ) : (
                          <HelpCircle className="h-9 w-9 text-[#f7e300]/80" aria-hidden="true" />
                        )}
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all duration-200 group-hover:bg-black/45 group-hover:opacity-100"
                        >
                          <Maximize2 className="h-5 w-5" />
                        </span>
                      </button>
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 id={`heading-${category.id}`} className="brush-banner">
                          <span
                            dir="ltr"
                            className="font-latin text-xl sm:text-2xl font-extrabold tracking-wide uppercase"
                          >
                            {category.fr}
                          </span>
                        </h3>
                        <span className="text-base sm:text-lg font-bold text-white">
                          {category.ar}
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-neutral-400 tabular-nums">
                      {items.length} صنف
                      {isDrinks ? ' · أحجام 1 لتر فأقل فقط' : ''}
                    </span>
                  </div>

                  {/* Authentic Instagram menu split layout: larger clickable cropped circular photo + crisp dark cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-4 hidden lg:block sticky top-20">
                      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#141414] p-5 flex flex-col items-center gap-4">
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              src: sanitizeImageSrc(category.image),
                              ar: category.ar,
                              fr: category.fr,
                              isPlaceholder: !sanitizeImageSrc(category.image),
                            })
                          }
                          aria-label={`عرض صورة ${category.ar} بحجم كبير`}
                          className="group relative h-64 w-64 overflow-hidden rounded-full border-[3px] border-[#f7e300]/85 shadow-2xl bg-[#0a0a0a] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4 flex items-center justify-center"
                        >
                          {sanitizeImageSrc(category.image) ? (
                            <img
                              src={sanitizeImageSrc(category.image)}
                              alt={`${category.ar} - ${category.fr}`}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <HelpCircle className="h-20 w-20 text-[#f7e300]/70" aria-hidden="true" />
                          )}
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all duration-200 group-hover:bg-black/40 group-hover:opacity-100"
                          >
                            <Maximize2 className="h-7 w-7" />
                          </span>
                        </button>
                        <div className="w-full flex items-center justify-between border-t border-white/10 pt-3">
                          <div>
                            <p className="font-bold text-white text-sm">{category.ar}</p>
                            <p
                              dir="ltr"
                              className="font-latin text-xs text-[#f7e300] tracking-wide uppercase text-right"
                            >
                              {category.fr}
                            </p>
                          </div>
                          <span className="text-xs text-neutral-400 tabular-nums">
                            {items.length > 0
                              ? `ابتداءً من ${Math.min(...items.map((i) => i.price))} دج`
                              : 'قريباً'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      {items.length === 0 ? (
                        <div
                          data-testid={`empty-category-${category.id}`}
                          className="sm:col-span-2 rounded-xl border border-dashed border-[#f7e300]/35 bg-[#141414] p-8 text-center space-y-1.5"
                        >
                          <p className="text-sm sm:text-base font-bold text-white">
                            قسم {category.ar} جاهز الآن
                          </p>
                          <p className="text-xs text-neutral-400">
                            لم تُضف وجبات داخل هذا القسم بعد — ستظهر هنا فور إضافتها من لوحة الإدارة.
                          </p>
                        </div>
                      ) : items.map((item) => {
                        const qty = cart[item.id] ?? 0;
                        const drinkStyle = isDrinks ? getDrinkVisual(item.fr) : null;
                        const likeState = likes[item.id] ?? { count: 0, likedByMe: false };
                        const commentCount = getCommentCountForItem(comments, item.id);
                        const available = isItemAvailableInBranch(item, selectedBranchId);
                        const showIngredients = Boolean(expandedIngredients[item.id]);
                        const ingredientsText = getMealIngredients(item);
                        return (
                          <article
                            key={item.id}
                            data-testid={`menu-item-${item.id}`}
                            data-available={available ? 'true' : 'false'}
                            className={`relative flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 pt-4 transition-colors ${
                              available
                                ? 'border-white/10 bg-[#141414] hover:border-[#f7e300]/50'
                                : 'border-red-500/45 bg-[#161010] hover:border-red-400/70'
                            }`}
                          >
                            {/* Circular SALE-style availability badge */}
                            <span
                              data-testid={`item-availability-badge-${item.id}`}
                              aria-label={available ? 'متوفر' : 'غير متوفر'}
                              className={`pointer-events-none absolute -top-2.5 left-2 z-10 flex h-11 w-11 -rotate-12 flex-col items-center justify-center rounded-full border-2 text-center shadow-lg select-none ${
                                available
                                  ? 'border-emerald-200 bg-emerald-600 text-white'
                                  : 'border-red-200 bg-red-600 text-white'
                              }`}
                            >
                              <span className="text-[8.5px] font-black leading-[1.05] px-0.5">
                                {available ? 'متوفر' : 'غير متوفر'}
                              </span>
                            </span>

                            <div className={`flex items-center justify-between gap-3 pl-9 ${!available ? 'opacity-80' : ''}`}>
                              {sanitizeImageSrc(item.img) ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightbox({ src: sanitizeImageSrc(item.img), ar: item.ar, fr: item.fr })
                                  }
                                  aria-label={`تكبير صورة ${item.ar}`}
                                  className="group relative h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#1d1d1d] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#f7e300]"
                                >
                                  <img
                                    src={sanitizeImageSrc(item.img)}
                                    alt={item.ar}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-110"
                                  />
                                </button>
                              ) : drinkStyle ? (
                                <div
                                  className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#1d1d1d]"
                                  aria-hidden="true"
                                >
                                  <svg viewBox="0 0 28 40" className="h-10 w-7" fill="none">
                                    {drinkStyle.isBottle ? (
                                      <>
                                        <rect x="10" y="2" width="8" height="4" rx="1" fill={drinkStyle.cap} />
                                        <path
                                          d="M10 6L7 13V35C7 36.7 8.3 38 10 38H18C19.7 38 21 36.7 21 35V13L18 6H10Z"
                                          fill={drinkStyle.body}
                                          stroke="rgba(255,255,255,0.22)"
                                          strokeWidth="1.2"
                                        />
                                        <rect x="7" y="18" width="14" height="9" fill={drinkStyle.label} />
                                        <text
                                          x="14"
                                          y="24.5"
                                          textAnchor="middle"
                                          fontSize="5.2"
                                          fontWeight="800"
                                          fill={drinkStyle.labelText}
                                        >
                                          {drinkStyle.size}
                                        </text>
                                      </>
                                    ) : (
                                      <>
                                        <rect x="7" y="5" width="14" height="3" rx="1" fill="#d4d4d4" />
                                        <rect
                                          x="6"
                                          y="8"
                                          width="16"
                                          height="27"
                                          rx="3"
                                          fill={drinkStyle.body}
                                          stroke="rgba(255,255,255,0.2)"
                                          strokeWidth="1.2"
                                        />
                                        <rect x="6" y="16" width="16" height="9" fill={drinkStyle.label} />
                                        <text
                                          x="14"
                                          y="22.5"
                                          textAnchor="middle"
                                          fontSize="5"
                                          fontWeight="800"
                                          fill={drinkStyle.labelText}
                                        >
                                          {drinkStyle.size}
                                        </text>
                                      </>
                                    )}
                                  </svg>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLightbox({ src: '', ar: item.ar, fr: item.fr, isPlaceholder: true })
                                  }
                                  aria-label={`معاينة صورة ${item.ar}`}
                                  data-testid="item-question-placeholder"
                                  className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed border-white/25 bg-[#1b1b1b] text-[#f7e300]/80 transition-colors hover:border-[#f7e300] hover:bg-[#232323] hover:text-[#f7e300] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#f7e300]"
                                >
                                  <span className="font-latin text-2xl font-black leading-none" aria-hidden="true">
                                    ?
                                  </span>
                                </button>
                              )}

                              <div className="min-w-0 flex-1">
                                <h4 className="text-sm sm:text-base font-bold text-white truncate">
                                  {item.ar}
                                </h4>
                                <p
                                  dir="ltr"
                                  className="font-latin text-xs sm:text-sm text-neutral-400 text-right truncate"
                                >
                                  {item.fr}
                                </p>
                                {item.note && (
                                  <p className="text-xs text-neutral-400 truncate mt-0.5">
                                    {item.note}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Price & add-to-cart row */}
                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span
                                className={`font-latin text-lg font-extrabold tabular-nums whitespace-nowrap ${
                                  available ? 'text-[#f7e300]' : 'text-neutral-400 line-through'
                                }`}
                              >
                                {item.price} <span className="text-xs font-sans">دج</span>
                              </span>

                              <button
                                type="button"
                                onClick={() => onAddToCart(item.id)}
                                aria-disabled={!available || effectiveBranchClosed}
                                aria-label={
                                  effectiveBranchClosed
                                    ? `فرع ${selectedBranch.name} مغلق — لا يمكن إضافة ${item.ar}`
                                    : available
                                      ? `أضف ${item.ar} إلى السلة`
                                      : `${item.ar} غير متوفر في فرع ${selectedBranch.name}`
                                }
                                data-testid={`item-add-btn-${item.id}`}
                                className={`inline-flex h-9 min-w-[2.25rem] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-black transition-colors cursor-pointer ${
                                  effectiveBranchClosed || !available
                                    ? 'border border-red-500/45 bg-red-950/60 text-red-200 hover:bg-red-900/70'
                                    : qty > 0
                                      ? 'bg-[#f7e300] text-[#0a0a0a]'
                                      : 'bg-[#262626] text-white hover:bg-[#f7e300] hover:text-[#0a0a0a]'
                                }`}
                              >
                                {effectiveBranchClosed ? (
                                  <>
                                    <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>مغلق</span>
                                  </>
                                ) : !available ? (
                                  <>
                                    <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>نفذت</span>
                                  </>
                                ) : qty > 0 ? (
                                  <span className="tabular-nums">+{qty}</span>
                                ) : (
                                  <Plus className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            </div>

                            {/* Compact star like, ingredients & comments actions */}
                            <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/5 pt-2">
                              <button
                                type="button"
                                onClick={() => onToggleLike(item.id)}
                                aria-pressed={likeState.likedByMe}
                                aria-label={`إعجاب بنجمة بوجبة ${item.ar}`}
                                data-testid={`item-star-btn-${item.id}`}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
                                  likeState.likedByMe
                                    ? 'border-[#f7e300] bg-[#f7e300]/15 text-[#f7e300]'
                                    : 'border-white/10 bg-[#1a1a1a] text-neutral-300 hover:border-[#f7e300]/50 hover:text-[#f7e300]'
                                }`}
                              >
                                <Star
                                  className="h-3.5 w-3.5 shrink-0"
                                  fill={likeState.likedByMe ? 'currentColor' : 'none'}
                                  aria-hidden="true"
                                />
                                <span>إعجاب</span>
                                <span className="font-latin tabular-nums">{likeState.count}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => toggleIngredients(item.id)}
                                aria-expanded={showIngredients}
                                aria-label={`مكونات وجبة ${item.ar}`}
                                data-testid={`item-ingredients-btn-${item.id}`}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
                                  showIngredients
                                    ? 'border-[#f7e300] bg-[#f7e300]/15 text-[#f7e300]'
                                    : 'border-white/10 bg-[#1a1a1a] text-neutral-300 hover:border-[#f7e300]/50 hover:text-[#f7e300]'
                                }`}
                              >
                                <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>المكونات</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenComments(item)}
                                aria-label={`تعليقات وجبة ${item.ar}`}
                                data-testid={`item-comments-btn-${item.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#1a1a1a] px-2 py-1 text-xs font-bold text-neutral-300 transition-colors hover:border-[#f7e300]/50 hover:text-[#f7e300] cursor-pointer"
                              >
                                <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>تعليقات</span>
                                <span className="font-latin tabular-nums">{commentCount}</span>
                              </button>
                            </div>

                            {/* Expandable ingredients panel cleanly underneath the meal */}
                            {showIngredients && (
                              <div
                                data-testid={`item-ingredients-panel-${item.id}`}
                                className="filter-panel-enter rounded-lg border border-[#f7e300]/30 bg-[#101010] px-3 py-2.5 text-xs leading-relaxed text-neutral-200 space-y-1"
                              >
                                <p className="inline-flex items-center gap-1.5 font-black text-[#f7e300]">
                                  <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>مكونات {item.ar}</span>
                                </p>
                                <p className="text-neutral-300">{ingredientsText}</p>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}
          </>
        )}
      </div>

      {/* Fullscreen Lightbox showing the selected menu photo with a prominent X close button */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`صورة ${lightbox.ar}`}
          data-testid="image-lightbox"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="إغلاق الصورة"
            data-testid="lightbox-close"
            className="absolute top-4 left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#f7e300] bg-[#141414] text-[#f7e300] shadow-xl transition-transform hover:scale-105 hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="filter-panel-enter flex max-h-[90vh] max-w-2xl w-full flex-col items-center gap-4"
          >
            {lightbox.isPlaceholder || !lightbox.src ? (
              <div className="flex h-64 w-64 sm:h-80 sm:w-80 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#f7e300]/70 bg-[#141414] p-6 text-center shadow-2xl">
                <span className="font-latin text-8xl font-black text-[#f7e300] leading-none">
                  ?
                </span>
                <p className="text-xs font-bold text-neutral-300 leading-relaxed">
                  لم تُضف صورة لهذه الوجبة بعد. عند إضافتها من لوحة الإدارة ستظهر هنا تلقائياً.
                </p>
              </div>
            ) : (
              <img
                src={sanitizeImageSrc(lightbox.src)}
                alt={lightbox.ar}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] w-auto max-w-full rounded-2xl border-2 border-[#f7e300]/80 object-contain shadow-2xl bg-[#141414]"
              />
            )}
            <div className="text-center">
              <p className="text-lg sm:text-xl font-black text-white">{lightbox.ar}</p>
              <p dir="ltr" className="font-latin text-sm font-bold text-[#f7e300] tracking-wide uppercase">
                {lightbox.fr}
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function getDrinkVisual(fr: string): {
  isBottle: boolean;
  body: string;
  label: string;
  labelText: string;
  cap: string;
  size: string;
} {
  const lower = fr.toLowerCase();
  const isBottle = lower.includes('1l') || lower.includes('0.5l') || lower.includes('bouteille');
  const size = lower.includes('0.5l') ? '0.5L' : lower.includes('1l') ? '1L' : '33cl';

  if (lower.includes('coca')) {
    return { isBottle, body: '#2a080a', label: '#dc2626', labelText: '#ffffff', cap: '#dc2626', size };
  }
  if (lower.includes('selecto')) {
    return { isBottle, body: '#2c1908', label: '#eab308', labelText: '#1a1a1a', cap: '#15803d', size };
  }
  if (lower.includes('blanche')) {
    return { isBottle, body: '#e5e7eb', label: '#16a34a', labelText: '#ffffff', cap: '#16a34a', size };
  }
  if (lower.includes('sprite')) {
    return { isBottle, body: '#065f46', label: '#16a34a', labelText: '#f7e300', cap: '#22c55e', size };
  }
  if (lower.includes('ifri')) {
    return { isBottle: true, body: '#0c4a6e', label: '#38bdf8', labelText: '#082f49', cap: '#0284c7', size };
  }
  return { isBottle, body: '#27272a', label: '#f7e300', labelText: '#0a0a0a', cap: '#f7e300', size };
}
