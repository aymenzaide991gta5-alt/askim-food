import { useMemo } from 'react';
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
} from '../types/menu';
import {
  computeOrderStats,
  formatRelativeArabicDate,
  getTopLikedItems,
  getTotalCommentsCount,
} from '../utils/analytics';
import { formatPrice } from '../utils/cart';
import { AskimHeartIcon } from './AskimHeartIcon';

interface AdminInfoTabProps {
  menu: MenuItem[];
  categories: MenuCategory[];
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
  branches,
  orders,
  likes,
  comments,
  onOpenItemComments,
  onToggleCommentOwnerHeart,
  onClearOrders,
}: AdminInfoTabProps) {
  const stats = useMemo(() => computeOrderStats(orders, branches, 'all'), [orders, branches]);
  const topLiked = useMemo(
    () => getTopLikedItems(menu, likes, comments, 8),
    [menu, likes, comments]
  );
  const totalLikes = useMemo(
    () => Object.values(likes).reduce((sum, entry) => sum + entry.count, 0),
    [likes]
  );
  const totalComments = useMemo(() => getTotalCommentsCount(comments), [comments]);

  const catNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.ar);
    return map;
  }, [categories]);

  const recentComments = useMemo(() => {
    const itemById = new Map(menu.map((m) => [m.id, m]));
    const flat = Object.values(comments)
      .flat()
      .map((comment) => ({ comment, item: itemById.get(comment.itemId) }))
      .filter((entry): entry is { comment: typeof entry.comment; item: MenuItem } => Boolean(entry.item))
      .sort((a, b) => new Date(b.comment.createdAt).getTime() - new Date(a.comment.createdAt).getTime())
      .slice(0, 6);
    return flat;
  }, [comments, menu]);

  return (
    <div className="space-y-6" data-testid="admin-info-tab">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#f7e300]/35 bg-[#19170b] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">إجمالي الطلبات</p>
          <p className="mt-1 font-latin text-2xl font-black text-[#f7e300] tabular-nums" data-testid="info-total-orders">
            {stats.totalOrders}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">الفروع النشطة</p>
          <p className="mt-1 font-latin text-2xl font-black text-white tabular-nums">
            {branches.length}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">مجموع النجوم</p>
          <p className="mt-1 font-latin text-2xl font-black text-white tabular-nums">
            {totalLikes}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3.5">
          <p className="text-[11px] font-bold text-neutral-400">التعليقات والردود</p>
          <p className="mt-1 font-latin text-2xl font-black text-white tabular-nums">
            {totalComments}
          </p>
        </div>
      </div>

      {/* Orders breakdown by branch (works for both current & any future branches automatically!) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-2 text-sm font-black text-[#f7e300]">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            <span>عدد الطلبات حسب كل فرع ({stats.branches.length})</span>
          </h3>
          {orders.length > 0 && (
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {stats.branches.map((b) => (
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
      </section>

      {/* Most Liked Meals */}
      <section className="space-y-3">
        <h3 className="inline-flex items-center gap-2 text-sm font-black text-[#f7e300]">
          <Star className="h-4 w-4" fill="currentColor" aria-hidden="true" />
          <span>الوجبات الأكثر إعجاباً (النجوم)</span>
        </h3>

        {topLiked.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لا توجد إعجابات بالنجوم بعد. عندما يضغط الزبائن على نجمة أي وجبة ستظهر هنا مرتبة من الأكثر إعجاباً.
          </div>
        ) : (
          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-4">
            {topLiked.map(({ item, likes: itemLikes, commentCount }, idx) => (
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

      {/* Latest comments quick owner actions (logo heart + open to reply) */}
      <section className="space-y-3">
        <h3 className="inline-flex items-center gap-2 text-sm font-black text-white">
          <MessageCircle className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
          <span>أحدث تعليقات الزبائن (لقلب المطعم والرد)</span>
        </h3>

        {recentComments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لا توجد تعليقات بعد. ستظهر هنا أحدث آراء الزبائن للرد عليها أو تمييزها بقلب أشكيم فود.
          </div>
        ) : (
          <div className="space-y-2">
            {recentComments.map(({ comment, item }) => (
              <div
                key={comment.id}
                className="rounded-xl border border-white/10 bg-[#1a1a1a] p-3 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black text-white">{comment.authorName}</span>
                    <span className="text-[#f7e300] font-bold">على {item.ar}</span>
                    <span className="text-neutral-500">{formatRelativeArabicDate(comment.createdAt)}</span>
                  </div>
                  <p className="text-xs text-neutral-200 line-clamp-2">{comment.text}</p>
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
          <span>سجل آخر الطلبات</span>
        </h3>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لم تُسجل أي طلبات عبر السلة بعد. كل طلب يرسله الزبون عبر واتساب يُضاف تلقائياً هنا وفي تبويب المداخيل.
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-4">
            {orders.slice(0, 20).map((order) => (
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
