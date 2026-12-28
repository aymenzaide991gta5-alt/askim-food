import { KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CupSoda,
  Dices,
  HelpCircle,
  Maximize2,
  MessageCircle,
  ShoppingBag,
  Star,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  CommentsMap,
  EvaluatedStoreStatus,
  LikesMap,
  MenuCategory,
  MenuItem,
} from '../types/menu';
import { getCommentCountForItem } from '../utils/analytics';
import { formatPrice } from '../utils/cart';
import { RandomComboResult, pickRandomCombo } from '../utils/randomPicker';
import { getClosedReasonText, getMealIngredients } from '../utils/store';
import { sanitizeImageSrc } from '../utils/security';

interface RandomPickerModalProps {
  open: boolean;
  menu: MenuItem[];
  categories: MenuCategory[];
  storeStatus: EvaluatedStoreStatus;
  activeBranchId?: string | null;
  activeBranchName?: string;
  commentsOpen?: boolean;
  likes: LikesMap;
  comments: CommentsMap;
  onClose: () => void;
  onComboGenerated: (combo: RandomComboResult) => void;
  onAddSelected: (items: MenuItem[]) => void;
  onToggleLike: (id: number) => void;
  onOpenComments: (item: MenuItem) => void;
}

interface RandomLightboxState {
  src: string;
  ar: string;
  fr: string;
  isDrink?: boolean;
  isPlaceholder?: boolean;
}

function formatMealCountLabel(count: number): string {
  if (count === 1) return 'وجبة واحدة من قسم مميز';
  if (count === 2) return 'وجبتان من قسمين مختلفين';
  return `${count} وجبات من أقسام مختلفة`;
}

export function RandomPickerModal({
  open,
  menu,
  categories,
  storeStatus,
  activeBranchId = null,
  activeBranchName,
  commentsOpen = false,
  likes,
  comments,
  onClose,
  onComboGenerated,
  onAddSelected,
  onToggleLike,
  onOpenComments,
}: RandomPickerModalProps) {
  const [combo, setCombo] = useState<RandomComboResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [rolling, setRolling] = useState(false);
  const [expandedIngredients, setExpandedIngredients] = useState<Record<number, boolean>>({});
  const [lightbox, setLightbox] = useState<RandomLightboxState | null>(null);
  const prevIdsRef = useRef<Set<number>>(new Set());
  const rollTimerRef = useRef<number | null>(null);

  const catNameById = useMemo(() => {
    const map = new Map<string, MenuCategory>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const rollCombo = useCallback(
    (notifyMascot = true) => {
      if (!storeStatus.isOpen) return;
      const next = pickRandomCombo(menu, categories, 'auto', prevIdsRef.current, activeBranchId);
      const nextIds = [
        ...next.meals.map((m) => m.id),
        ...(next.drink ? [next.drink.id] : []),
      ];
      prevIdsRef.current = new Set(nextIds);
      setCombo(next);
      setSelectedIds(nextIds);
      setExpandedIngredients({});
      setRolling(true);
      if (rollTimerRef.current !== null) window.clearTimeout(rollTimerRef.current);
      rollTimerRef.current = window.setTimeout(() => setRolling(false), 380);
      if (notifyMascot && nextIds.length > 0) {
        onComboGenerated(next);
      }
    },
    [activeBranchId, categories, menu, onComboGenerated, storeStatus.isOpen]
  );

  // Trigger an automatic fresh roll whenever modal opens and store is open
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      if (storeStatus.isOpen) {
        rollCombo(true);
      } else {
        setCombo(null);
        setSelectedIds([]);
      }
      setLightbox(null);
    }
    wasOpenRef.current = open;
  }, [open, rollCombo, storeStatus.isOpen]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (commentsOpen) return;
        if (lightbox) {
          setLightbox(null);
        } else {
          onClose();
        }
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, lightbox, commentsOpen]);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) window.clearTimeout(rollTimerRef.current);
    };
  }, []);

  if (!open) return null;

  const storeClosed = !storeStatus.isOpen;
  const allShownItems: MenuItem[] = combo
    ? [...combo.meals, ...(combo.drink ? [combo.drink] : [])]
    : [];
  const selectedItems = allShownItems.filter((item) => selectedIds.includes(item.id));
  const selectedTotal = selectedItems.reduce((sum, item) => sum + item.price, 0);

  function toggleItem(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleCardKeyDown(e: KeyboardEvent<HTMLDivElement>, id: number) {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      toggleItem(id);
    }
  }

  function toggleIngredients(itemId: number) {
    setExpandedIngredients((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  }

  function handleAddToCart() {
    if (storeClosed || selectedItems.length === 0) return;
    onAddSelected(selectedItems);
    onClose();
  }

  function renderItemCard(item: MenuItem, isDrink: boolean) {
    const cat = catNameById.get(item.cat);
    const checked = selectedIds.includes(item.id);
    const thumbSrc = isDrink ? item.img : item.img || cat?.image || '';
    const likeState = likes[item.id] ?? { count: 0, likedByMe: false };
    const commentCount = getCommentCountForItem(comments, item.id);
    const showIngredients = Boolean(expandedIngredients[item.id]);
    const ingredientsText = getMealIngredients(item);

    return (
      <div
        key={item.id}
        role="checkbox"
        aria-checked={checked}
        tabIndex={0}
        onKeyDown={(e) => handleCardKeyDown(e, item.id)}
        data-testid={isDrink ? 'random-drink-card' : 'random-meal-card'}
        onClick={() => toggleItem(item.id)}
        className={`w-full rounded-xl border p-3 text-right transition-all cursor-pointer space-y-2.5 focus-visible:outline-2 focus-visible:outline-[#f7e300] ${
          checked
            ? isDrink
              ? 'border-sky-400/80 bg-sky-950/25'
              : 'border-[#f7e300] bg-[#1d1a0a]'
            : 'border-white/10 bg-[#1a1a1a] opacity-75 hover:opacity-100 hover:border-white/25'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
              checked
                ? isDrink
                  ? 'border-sky-400 bg-sky-400 text-[#0a0a0a]'
                  : 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                : 'border-white/25 bg-[#111111]'
            }`}
            aria-hidden="true"
          >
            {checked && <Check className="h-4 w-4 stroke-[3]" />}
          </span>

          <button
            type="button"
            data-testid={`random-zoom-btn-${item.id}`}
            aria-label={`تكبير صورة ${item.ar}`}
            onClick={(e) => {
              e.stopPropagation();
              setLightbox({
                src: sanitizeImageSrc(thumbSrc),
                ar: item.ar,
                fr: item.fr,
                isDrink: isDrink && !sanitizeImageSrc(thumbSrc),
                isPlaceholder: !sanitizeImageSrc(thumbSrc) && !isDrink,
              });
            }}
            className={`group relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#f7e300] ${
              isDrink && !sanitizeImageSrc(thumbSrc)
                ? 'border-sky-400/35 bg-sky-950/40 text-sky-300'
                : 'border-white/15 bg-[#101010]'
            }`}
          >
            {sanitizeImageSrc(thumbSrc) ? (
              <img
                src={sanitizeImageSrc(thumbSrc)}
                alt={item.ar}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-110"
              />
            ) : isDrink ? (
              <CupSoda className="h-6 w-6" aria-hidden="true" />
            ) : (
              <HelpCircle className="h-5 w-5 text-[#f7e300]/75" aria-hidden="true" />
            )}
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-all group-hover:bg-black/45 group-hover:opacity-100"
            >
              <Maximize2 className="h-4 w-4" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            {isDrink ? (
              <span className="inline-block text-[10px] font-black text-sky-300">
                مشروب مرافق (≤ 1L)
              </span>
            ) : cat ? (
              <span className="inline-block text-[10px] font-black text-[#f7e300] uppercase">
                {cat.ar}
              </span>
            ) : null}
            <p className="text-sm font-black text-white truncate">{item.ar}</p>
            <p dir="ltr" className="font-latin text-xs text-neutral-400 text-right truncate">
              {item.fr}
            </p>
          </div>

          <span
            className={`font-latin text-base font-black tabular-nums shrink-0 ${
              isDrink ? 'text-sky-300' : 'text-[#f7e300]'
            }`}
          >
            {formatPrice(item.price)}
          </span>
        </div>

        {/* Interactive actions: Like, Ingredients, Comments */}
        <div
          className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onToggleLike(item.id)}
            aria-pressed={likeState.likedByMe}
            aria-label={`إعجاب بنجمة بوجبة ${item.ar}`}
            data-testid={`random-star-btn-${item.id}`}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
              likeState.likedByMe
                ? 'border-[#f7e300] bg-[#f7e300]/15 text-[#f7e300]'
                : 'border-white/10 bg-[#121212] text-neutral-300 hover:border-[#f7e300]/50 hover:text-[#f7e300]'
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
            aria-label={`مكونات ${item.ar}`}
            data-testid={`random-ingredients-btn-${item.id}`}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold transition-colors cursor-pointer ${
              showIngredients
                ? 'border-[#f7e300] bg-[#f7e300]/15 text-[#f7e300]'
                : 'border-white/10 bg-[#121212] text-neutral-300 hover:border-[#f7e300]/50 hover:text-[#f7e300]'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>المكونات</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(item)}
            aria-label={`تعليقات ${item.ar}`}
            data-testid={`random-comments-btn-${item.id}`}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121212] px-2 py-1 text-xs font-bold text-neutral-300 transition-colors hover:border-[#f7e300]/50 hover:text-[#f7e300] cursor-pointer"
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>تعليقات</span>
            <span className="font-latin tabular-nums">{commentCount}</span>
          </button>
        </div>

        {/* Expandable ingredients panel */}
        {showIngredients && (
          <div
            data-testid={`random-ingredients-panel-${item.id}`}
            onClick={(e) => e.stopPropagation()}
            className="filter-panel-enter rounded-lg border border-[#f7e300]/30 bg-[#101010] px-3 py-2 text-xs leading-relaxed text-neutral-200 space-y-1 cursor-default"
          >
            <p className="inline-flex items-center gap-1.5 font-black text-[#f7e300]">
              <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>مكونات {item.ar}</span>
            </p>
            <p className="text-neutral-300">{ingredientsText}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="random-picker-title"
        data-testid="random-picker-modal"
        onClick={onClose}
      >
        <div
          className="filter-panel-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#f7e300]/55 bg-[#141414] text-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-[#101010] px-5 py-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl bg-[#f7e300] text-[#0a0a0a] shadow-lg transition-transform duration-300 ${
                    rolling ? 'rotate-180 scale-110' : ''
                  }`}
                >
                  <Dices className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 id="random-picker-title" className="text-lg sm:text-xl font-black text-white">
                  اختيار عشوائي بالنرد
                </h2>
              </div>
              <p className="text-xs text-neutral-400">
                {activeBranchName
                  ? `كل رمية تعطيك اختيارات متوفرة في فرع ${activeBranchName} مع مشروب بارد (≤ 1L)`
                  : 'كل رمية تعطيك اختيارات متوفرة فقط مع مشروب بارد (≤ 1L) — حدد ما يعجبك وأضفه للسلة'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الاختيار العشوائي"
              data-testid="random-picker-close"
              className="rounded-lg p-2 text-neutral-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            {storeClosed ? (
              <div
                role="alert"
                data-testid="random-picker-closed-notice"
                className="rounded-2xl border border-red-500/50 bg-red-950/60 p-6 text-center space-y-2.5"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-400/50 bg-red-900/60 text-red-200">
                  <AlertCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  {activeBranchName ? `عذراً، فرع ${activeBranchName} مغلق حالياً` : 'عذراً، المحل مغلق حالياً'}
                </h3>
                <p className="text-sm font-bold text-red-100 leading-relaxed">
                  لا يمكن استخدام الاختيار العشوائي أو الطلب في الوقت الحالي —{' '}
                  {getClosedReasonText(storeStatus)}.
                </p>
              </div>
            ) : allShownItems.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#1a1a1a] p-6 text-center space-y-2">
                <p className="text-base font-black text-white">
                  لا توجد وجبات متوفرة حالياً للاختيار العشوائي
                </p>
                <p className="text-xs text-neutral-400">
                  حاول مرة أخرى لاحقاً عند توفر أصناف جديدة في القائمة.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-neutral-400">
                  <span className="font-bold text-[#f7e300]">
                    النتيجة: {formatMealCountLabel(combo?.meals.length ?? 0)}
                    {combo?.drink ? ' + مشروب بارد' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) =>
                        prev.length === allShownItems.length
                          ? []
                          : allShownItems.map((i) => i.id)
                      )
                    }
                    className="font-bold text-neutral-300 hover:text-[#f7e300] cursor-pointer"
                  >
                    {selectedIds.length === allShownItems.length ? 'إلغاء تحديد الكل' : 'تحديد الكل'}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {combo?.meals.map((meal) => renderItemCard(meal, false))}
                  {combo?.drink && renderItemCard(combo.drink, true)}
                </div>
              </>
            )}
          </div>

          {/* Sticky action footer */}
          {storeClosed ? (
            <div className="border-t border-white/10 bg-[#0e0e0e] px-5 py-4">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl border border-white/20 bg-[#1c1c1c] px-4 py-3 text-sm font-black text-white hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          ) : (
            <div className="border-t border-white/10 bg-[#0e0e0e] px-5 py-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-neutral-300 font-bold">
                  مجموع المختار ({selectedItems.length})
                </span>
                <span className="font-latin text-xl font-black text-[#f7e300] tabular-nums">
                  {formatPrice(selectedTotal)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => rollCombo(true)}
                  data-testid="random-reroll-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#f7e300]/60 bg-[#1a1a1a] px-4 py-3 text-sm font-black text-[#f7e300] transition-colors hover:bg-[#f7e300]/15 cursor-pointer"
                >
                  <Dices
                    className={`h-4 w-4 transition-transform duration-300 ${
                      rolling ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>رمي النرد مجدداً</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={selectedItems.length === 0}
                  data-testid="random-add-cart-btn"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#f7e300] px-4 py-3 text-sm font-black text-[#0a0a0a] transition-colors hover:bg-[#ffed29] disabled:opacity-40 cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>أضف المختار للسلة ({selectedItems.length})</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox above RandomPickerModal (z-[60]) */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`صورة ${lightbox.ar}`}
          data-testid="random-lightbox"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="إغلاق الصورة"
            data-testid="random-lightbox-close"
            className="absolute top-4 left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#f7e300] bg-[#141414] text-[#f7e300] shadow-xl transition-transform hover:scale-105 hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer"
          >
            <X className="h-6 w-6" aria-hidden="true" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="filter-panel-enter flex max-h-[90vh] max-w-2xl w-full flex-col items-center gap-4"
          >
            {sanitizeImageSrc(lightbox.src) ? (
              <img
                src={sanitizeImageSrc(lightbox.src)}
                alt={lightbox.ar}
                referrerPolicy="no-referrer"
                className="max-h-[76vh] w-auto max-w-full rounded-2xl border-2 border-[#f7e300]/80 object-contain shadow-2xl bg-[#141414]"
              />
            ) : lightbox.isDrink ? (
              <div className="flex h-64 w-64 sm:h-72 sm:w-72 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-sky-400/60 bg-sky-950/35 p-6 text-center shadow-2xl text-sky-300">
                <CupSoda className="h-24 w-24" aria-hidden="true" />
                <p className="text-xs font-bold text-sky-100">مشروب بارد منعش (≤ 1L)</p>
              </div>
            ) : (
              <div className="flex h-64 w-64 sm:h-80 sm:w-80 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#f7e300]/70 bg-[#141414] p-6 text-center shadow-2xl">
                <span className="font-latin text-8xl font-black text-[#f7e300] leading-none">
                  ?
                </span>
                <p className="text-xs font-bold text-neutral-300 leading-relaxed">
                  لم تُضف صورة لهذه الوجبة بعد.
                </p>
              </div>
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
    </>
  );
}
