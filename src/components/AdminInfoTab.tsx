import { useMemo, useState } from 'react';
import {
  ClipboardList,
  MapPin,
  MessageCircle,
  Star,
  Trash2,
} from 'lucide-react';
import {
  BranchInfo,
  CommentsMap,
  LikesMap,
  MenuCategory,
  MenuItem,
  OrderRecord,
  Wilaya,
} from '../types/menu';
import {
  computeInfoInsights,
  formatRelativeArabicDate,
} from '../utils/analytics';
import { formatPrice } from '../utils/cart';
import { AskimHeartIcon } from './AskimHeartIcon';

interface AdminInfoTabProps {
  menu: MenuItem[];
  categories: MenuCategory[];
  wilayas: Wilaya[];
  branches: BranchInfo[];
  orders: OrderRecord[];
  likes: LikesMap;
  comments: CommentsMap;
  onOpenItemComments: (item: MenuItem) => void;
  onToggleCommentOwnerHeart: (itemId: number, commentId: string) => void;
  onClearOrders: () => void;
}

export function AdminInfoTab({
  menu,
  categories,
  wilayas,
  branches,
  orders,
  likes,
  comments,
  onOpenItemComments,
  onToggleCommentOwnerHeart,
  onClearOrders,
}: AdminInfoTabProps) {
  const [selectedWilayaId, setSelectedWilayaId] = useState<string>('all');

  const insights = useMemo(
    () =>
      computeInfoInsights(menu, branches, wilayas, orders, likes, comments, selectedWilayaId),
    [menu, branches, wilayas, orders, likes, comments, selectedWilayaId]
  );

  const catNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.ar);
    return map;
  }, [categories]);

  const { isGlobal, orderStats } = insights;

  return (
    <div className="space-y-6" data-testid="admin-info-tab">
      {/* Main (All Wilayas) vs Detailed Per-Wilaya selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141414] px-3.5 py-2.5">
        <label
          htmlFor="info-wilaya-select"
          className="inline-flex items-center gap-2 text-xs font-black text-white"
        >
          <MapPin className="h-4 w-4 text-[#f7e300] shrink-0" aria-hidden="true" />
          <span>عرض المعلومات</span>
        </label>
        <select
          id="info-wilaya-select"
          data-testid="info-wilaya-select"
          value={selectedWilayaId}
          onChange={(e) => setSelectedWilayaId(e.target.value)}
          className="w-full sm:w-64 rounded-lg border border-[#f7e300]/50 bg-[#0f0f0f] px-3 py-1.5 text-xs font-black text-white focus:border-[#f7e300] focus:outline-none cursor-pointer"
        >
          <option value="all">الرئيسية (كل الولايات)</option>
          {wilayas.map((w) => (
            <option key={w.id} value={w.id}>
              تفاصيل ولاية {w.name}
            </option>
          ))}
        </select>
      </div>

      {/* Top KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border border-[#f7e300]/35 bg-[#19170b] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">
            {isGlobal ? 'إجمالي الطلبات' : 'طلبات الولاية'}
          </p>
          <p
            className="mt-1 font-latin text-2xl font-black text-[#f7e300] tabular-nums"
            data-testid="info-total-orders"
          >
            {orderStats.totalOrders}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">
            {isGlobal ? 'الفروع النشطة' : 'فروع الولاية'}
          </p>
          <p className="mt-1 font-latin text-2xl font-black text-white tabular-nums">
            {insights.branchesCount}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">مجموع النجوم</p>
          <p
            className="mt-1 font-latin text-2xl font-black text-white tabular-nums"
            data-testid="info-total-likes"
          >
            {insights.totalLikes}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">التعليقات</p>
          <p
            className="mt-1 font-latin text-2xl font-black text-white tabular-nums"
            data-testid="info-total-comments"
          >
            {insights.totalCommentsOnly}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">الردود</p>
          <p
            className="mt-1 font-latin text-2xl font-black text-emerald-400 tabular-nums"
            data-testid="info-total-replies"
          >
            {insights.totalReplies}
          </p>
        </div>
      </div>

      {/* Main view: quick comparison by Wilaya */}
      {isGlobal && insights.wilayaSummaries.length > 0 && (
        <section className="space-y-3" data-testid="info-wilayas-overview">
          <h3 className="inline-flex items-center gap-2 text-sm font-black text-white">
            <MapPin className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
            <span>ملخص كل ولاية (اضغط لعرض التفاصيل)</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {insights.wilayaSummaries.map((w) => (
              <button
                key={w.wilayaId}
                type="button"
                data-testid={`info-wilaya-card-${w.wilayaId}`}
                onClick={() => setSelectedWilayaId(w.wilayaId)}
                className="text-right rounded-xl border border-white/10 bg-[#161616] p-3.5 space-y-2 hover:border-[#f7e300]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-black text-white">ولاية {w.wilayaName}</p>
                  <span className="rounded-md bg-[#f7e300]/15 px-2 py-0.5 text-[10px] font-black text-[#f7e300] tabular-nums">
                    {w.branchesCount} فرع
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                  <div className="rounded bg-[#0f0f0f] py-1.5">
                    <p className="text-neutral-400">طلبات</p>
                    <p className="font-latin text-xs font-black text-[#f7e300] tabular-nums">{w.ordersCount}</p>
                  </div>
                  <div className="rounded bg-[#0f0f0f] py-1.5">
                    <p className="text-neutral-400">نجوم</p>
                    <p className="font-latin text-xs font-black text-white tabular-nums">{w.likesCount}</p>
                  </div>
                  <div className="rounded bg-[#0f0f0f] py-1.5">
                    <p className="text-neutral-400">تعليقات</p>
                    <p className="font-latin text-xs font-black text-white tabular-nums">{w.taggedCommentsCount}</p>
                  </div>
                  <div className="rounded bg-[#0f0f0f] py-1.5">
                    <p className="text-neutral-400">ردود</p>
                    <p className="font-latin text-xs font-black text-emerald-400 tabular-nums">{w.taggedRepliesCount}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Orders breakdown by branch */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-black text-[#f7e300]">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            <span>
              {isGlobal
                ? `عدد الطلبات حسب كل فرع (${orderStats.branches.length})`
                : `فروع ولاية ${insights.selectedWilayaName} (${orderStats.branches.length})`}
            </span>
          </h3>
          {isGlobal && orders.length > 0 && (
            <button
              type="button"
              onClick={onClearOrders}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-neutral-400 hover:border-red-500/60 hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>تصفير سجل الطلبات</span>
            </button>
          )}
        </div>

        {orderStats.branches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لا توجد فروع مضافة لهذه الولاية بعد.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {orderStats.branches.map((b) => (
              <div
                key={b.branchId}
                data-testid={`info-branch-card-${b.branchId}`}
                className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-white truncate">{b.branchName}</p>
                    {b.isArchived && (
                      <span className="text-[10px] font-bold text-neutral-500">فرع سابق</span>
                    )}
                  </div>
                  <span className="rounded-lg bg-[#f7e300]/15 px-2.5 py-1 font-latin text-sm font-black text-[#f7e300] tabular-nums shrink-0">
                    {b.ordersCount} طلب
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f0f0f]">
                  <div
                    className="h-full rounded-full bg-[#f7e300] transition-all duration-300"
                    style={{ width: `${b.orderSharePct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-neutral-400 tabular-nums">
                  <span>النسبة من الإجمالي</span>
                  <span className="font-bold text-white">{b.orderSharePct}%</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Most Liked Meals */}
      <section className="space-y-3">
        <h3 className="inline-flex items-center gap-2 text-sm font-black text-[#f7e300]">
          <Star className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          <span>
            {isGlobal
              ? 'الوجبات الأكثر إعجاباً (النجوم)'
              : `أكثر الوجبات إعجاباً في ولاية ${insights.selectedWilayaName}`}
          </span>
        </h3>

        {insights.topLiked.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لا توجد إعجابات بالنجوم بعد في هذا النطاق.
          </div>
        ) : (
          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-4">
            {insights.topLiked.map(({ item, likes: itemLikes, commentCount }, idx) => (
              <div key={item.id} className="py-2.5 flex items-center gap-3">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-latin text-xs font-black tabular-nums ${
                    idx === 0
                      ? 'bg-[#f7e300] text-[#0a0a0a]'
                      : 'bg-white/10 text-neutral-200'
                  }`}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{item.ar}</p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {catNameById.get(item.cat) ?? item.cat} · {formatPrice(item.price)}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#f7e300]/15 px-2 py-1 font-latin text-xs font-black text-[#f7e300] tabular-nums shrink-0">
                  <Star className="h-3 w-3" fill="currentColor" aria-hidden="true" />
                  {itemLikes}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenItemComments(item)}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#121212] px-2.5 py-1 text-xs font-bold text-neutral-200 hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer shrink-0"
                >
                  <MessageCircle className="h-3 w-3" aria-hidden="true" />
                  <span className="tabular-nums">{commentCount}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Latest comments & replies */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-black text-white">
            <MessageCircle className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
            <span>
              {isGlobal
                ? 'أحدث تعليقات الزبائن وردودهم'
                : `تعليقات وردود ولاية ${insights.selectedWilayaName}`}
            </span>
          </h3>
          {!isGlobal && insights.legacyUntaggedCommentsCount > 0 && (
            <span className="text-[11px] text-neutral-400">
              يوجد {insights.legacyUntaggedCommentsCount} تعليق سابق غير مصنف بولاية (يظهر في الرئيسية)
            </span>
          )}
        </div>

        {insights.recentComments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            {isGlobal
              ? 'لا توجد تعليقات بعد. ستظهر هنا أحدث آراء الزبائن للرد عليها أو تمييزها بقلب أشكيم فود.'
              : `لا توجد تعليقات جديدة مسجّلة لولاية ${insights.selectedWilayaName} بعد. التعليقات الجديدة تُصنّف تلقائياً حسب الولاية التي يختارها الزبون.`}
          </div>
        ) : (
          <div className="space-y-2">
            {insights.recentComments.map(({ comment, item }) => (
              <div
                key={comment.id}
                className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black text-white">{comment.authorName}</span>
                    <span className="text-[#f7e300] font-bold">على {item.ar}</span>
                    {comment.wilayaName && (
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-neutral-200">
                        {comment.wilayaName}
                      </span>
                    )}
                    <span className="text-neutral-500">{formatRelativeArabicDate(comment.createdAt)}</span>
                  </div>
                  <p className="text-xs text-neutral-200 line-clamp-2">{comment.text}</p>
                  {comment.replies.length > 0 && (
                    <p className="text-[11px] font-bold text-emerald-400 tabular-nums">
                      {comment.replies.length} رد
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleCommentOwnerHeart(item.id, comment.id)}
                    aria-pressed={comment.ownerHearted}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-black cursor-pointer ${
                      comment.ownerHearted
                        ? 'border-[#f7e300] bg-[#f7e300] text-[#0a0a0a]'
                        : 'border-[#f7e300]/40 bg-[#f7e300]/10 text-[#f7e300]'
                    }`}
                  >
                    <AskimHeartIcon className="h-3.5 w-3.5" active={!comment.ownerHearted} />
                    <span>{comment.ownerHearted ? 'مميز' : 'قلب'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenItemComments(item)}
                    className="rounded-lg border border-white/15 bg-[#121212] px-2.5 py-1 text-[11px] font-bold text-white hover:border-[#f7e300] hover:text-[#f7e300] cursor-pointer"
                  >
                    عرض / رد
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent completed orders log */}
      <section className="space-y-3">
        <h3 className="inline-flex items-center gap-2 text-sm font-black text-white">
          <ClipboardList className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
          <span>
            {isGlobal
              ? 'سجل آخر الطلبات'
              : `آخر طلبات ولاية ${insights.selectedWilayaName}`}
          </span>
        </h3>

        {insights.orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لا توجد طلبات مسجلة في هذا النطاق بعد.
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-4">
            {insights.orders.slice(0, 20).map((order) => (
              <div key={order.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-bold text-white truncate">
                    {order.customerName} · <span className="text-[#f7e300]">{order.branchName}</span>
                  </p>
                  <p className="text-neutral-400 truncate">
                    {order.items.map((i) => `${i.qty}× ${i.ar}`).join('، ')}
                  </p>
                </div>
                <div className="text-left shrink-0">
                  <p className="font-latin text-sm font-black text-[#f7e300] tabular-nums">
                    {formatPrice(order.total)}
                  </p>
                  <p className="text-[10px] text-neutral-500">
                    {formatRelativeArabicDate(order.createdAt)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
