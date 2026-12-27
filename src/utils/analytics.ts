import {
  BranchInfo,
  CommentsMap,
  ItemComment,
  LikesMap,
  MenuItem,
  OrderRecord,
  StatsPeriod,
} from '../types/menu';

export const MAX_BRANCH_PHONES = 5;

export function getBranchPhones(branch: BranchInfo): string[] {
  const raw = Array.isArray(branch.phones) && branch.phones.length > 0 ? branch.phones : [branch.phone];
  return normalizeBranchPhones(raw, branch.phone);
}

export function normalizeBranchPhones(phones: string[], fallbackPhone = ''): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...phones, fallbackPhone]) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.replace(/\s+/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= MAX_BRANCH_PHONES) break;
  }
  return result;
}

export function toggleItemLike(likes: LikesMap, itemId: number): LikesMap {
  const current = likes[itemId] ?? { count: 0, likedByMe: false };
  const nextLiked = !current.likedByMe;
  const nextCount = nextLiked ? current.count + 1 : Math.max(0, current.count - 1);
  return {
    ...likes,
    [itemId]: { count: nextCount, likedByMe: nextLiked },
  };
}

export function addItemComment(
  comments: CommentsMap,
  itemId: number,
  authorName: string,
  text: string,
  nowIso = new Date().toISOString(),
  id = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
): CommentsMap {
  const cleanText = text.trim();
  if (!cleanText) return comments;
  const cleanAuthor = authorName.trim() || 'زبون أشكيم';
  const nextComment: ItemComment = {
    id,
    itemId,
    authorName: cleanAuthor,
    text: cleanText,
    createdAt: nowIso,
    hearts: 0,
    heartedByMe: false,
    ownerHearted: false,
    replies: [],
  };
  const existing = comments[itemId] ?? [];
  return {
    ...comments,
    [itemId]: [nextComment, ...existing],
  };
}

export function toggleCommentHeart(
  comments: CommentsMap,
  itemId: number,
  commentId: string
): CommentsMap {
  const list = comments[itemId];
  if (!list) return comments;
  return {
    ...comments,
    [itemId]: list.map((c) => {
      if (c.id !== commentId) return c;
      const nextHearted = !c.heartedByMe;
      return {
        ...c,
        heartedByMe: nextHearted,
        hearts: nextHearted ? c.hearts + 1 : Math.max(0, c.hearts - 1),
      };
    }),
  };
}

export function toggleCommentOwnerHeart(
  comments: CommentsMap,
  itemId: number,
  commentId: string
): CommentsMap {
  const list = comments[itemId];
  if (!list) return comments;
  return {
    ...comments,
    [itemId]: list.map((c) =>
      c.id === commentId ? { ...c, ownerHearted: !c.ownerHearted } : c
    ),
  };
}

export function addCommentReply(
  comments: CommentsMap,
  itemId: number,
  commentId: string,
  authorName: string,
  text: string,
  isOwner: boolean,
  nowIso = new Date().toISOString(),
  id = `rpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
): CommentsMap {
  const cleanText = text.trim();
  const list = comments[itemId];
  if (!cleanText || !list) return comments;
  const cleanAuthor = isOwner ? authorName.trim() || 'مطعم أشكيم فود' : authorName.trim() || 'زبون أشكيم';
  return {
    ...comments,
    [itemId]: list.map((c) =>
      c.id === commentId
        ? {
            ...c,
            replies: [
              ...c.replies,
              {
                id,
                authorName: cleanAuthor,
                text: cleanText,
                createdAt: nowIso,
                isOwner,
                hearts: 0,
                heartedByMe: false,
                ownerHearted: false,
              },
            ],
          }
        : c
    ),
  };
}

export function toggleReplyHeart(
  comments: CommentsMap,
  itemId: number,
  commentId: string,
  replyId: string
): CommentsMap {
  const list = comments[itemId];
  if (!list) return comments;
  return {
    ...comments,
    [itemId]: list.map((c) => {
      if (c.id !== commentId) return c;
      return {
        ...c,
        replies: c.replies.map((r) => {
          if (r.id !== replyId) return r;
          const nextHearted = !r.heartedByMe;
          return {
            ...r,
            heartedByMe: nextHearted,
            hearts: nextHearted ? r.hearts + 1 : Math.max(0, r.hearts - 1),
          };
        }),
      };
    }),
  };
}

export function toggleReplyOwnerHeart(
  comments: CommentsMap,
  itemId: number,
  commentId: string,
  replyId: string
): CommentsMap {
  const list = comments[itemId];
  if (!list) return comments;
  return {
    ...comments,
    [itemId]: list.map((c) => {
      if (c.id !== commentId) return c;
      return {
        ...c,
        replies: c.replies.map((r) =>
          r.id === replyId ? { ...r, ownerHearted: !r.ownerHearted } : r
        ),
      };
    }),
  };
}

export function deleteItemComment(
  comments: CommentsMap,
  itemId: number,
  commentId: string
): CommentsMap {
  const list = comments[itemId];
  if (!list) return comments;
  return {
    ...comments,
    [itemId]: list.filter((c) => c.id !== commentId),
  };
}

export function deleteCommentReply(
  comments: CommentsMap,
  itemId: number,
  commentId: string,
  replyId: string
): CommentsMap {
  const list = comments[itemId];
  if (!list) return comments;
  return {
    ...comments,
    [itemId]: list.map((c) =>
      c.id === commentId ? { ...c, replies: c.replies.filter((r) => r.id !== replyId) } : c
    ),
  };
}

export function getCommentCountForItem(comments: CommentsMap, itemId: number): number {
  const list = comments[itemId];
  if (!list) return 0;
  return list.reduce((sum, c) => sum + 1 + c.replies.length, 0);
}

export function getTotalCommentsCount(comments: CommentsMap): number {
  return Object.keys(comments).reduce(
    (sum, key) => sum + getCommentCountForItem(comments, Number(key)),
    0
  );
}

export interface RankedLikedItem {
  item: MenuItem;
  likes: number;
  commentCount: number;
}

export function getTopLikedItems(
  menu: MenuItem[],
  likes: LikesMap,
  comments: CommentsMap,
  limit = 10
): RankedLikedItem[] {
  return menu
    .map((item) => ({
      item,
      likes: likes[item.id]?.count ?? 0,
      commentCount: getCommentCountForItem(comments, item.id),
    }))
    .filter((entry) => entry.likes > 0)
    .sort((a, b) => b.likes - a.likes || b.commentCount - a.commentCount || a.item.id - b.item.id)
    .slice(0, limit);
}

export interface BranchStatsSummary {
  branchId: string;
  branchName: string;
  ordersCount: number;
  mealsRevenue: number;
  deliveryRevenue: number;
  totalRevenue: number;
  avgOrderValue: number;
  orderSharePct: number;
  revenueSharePct: number;
  isArchived?: boolean;
}

export interface GlobalOrderStats {
  totalOrders: number;
  mealsRevenue: number;
  deliveryRevenue: number;
  totalRevenue: number;
  avgOrderValue: number;
  branches: BranchStatsSummary[];
}

export function filterOrdersByPeriod(
  orders: OrderRecord[],
  period: StatsPeriod,
  now = new Date()
): OrderRecord[] {
  if (period === 'all') return orders;
  const nowMs = now.getTime();
  if (period === 'today') {
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return orders.filter((o) => new Date(o.createdAt).getTime() >= startOfDay);
  }
  const days = period === 'week' ? 7 : 30;
  const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
  return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
}

export function computeOrderStats(
  orders: OrderRecord[],
  branches: BranchInfo[],
  period: StatsPeriod = 'all',
  now = new Date()
): GlobalOrderStats {
  const scoped = filterOrdersByPeriod(orders, period, now);

  const byBranchId = new Map<string, BranchStatsSummary>();
  for (const branch of branches) {
    byBranchId.set(branch.id, {
      branchId: branch.id,
      branchName: branch.name,
      ordersCount: 0,
      mealsRevenue: 0,
      deliveryRevenue: 0,
      totalRevenue: 0,
      avgOrderValue: 0,
      orderSharePct: 0,
      revenueSharePct: 0,
      isArchived: false,
    });
  }

  let totalOrders = 0;
  let mealsRevenue = 0;
  let deliveryRevenue = 0;
  let totalRevenue = 0;

  for (const order of scoped) {
    totalOrders += 1;
    mealsRevenue += order.subtotal;
    deliveryRevenue += order.deliveryFee;
    totalRevenue += order.total;

    let bucket = byBranchId.get(order.branchId);
    if (!bucket) {
      // Match by name if branchId changed or fallback to archived bucket
      const matchByName = [...byBranchId.values()].find((b) => b.branchName === order.branchName);
      if (matchByName) {
        bucket = matchByName;
      } else {
        bucket = {
          branchId: order.branchId || `archived_${order.branchName}`,
          branchName: order.branchName || 'فرع غير محدد',
          ordersCount: 0,
          mealsRevenue: 0,
          deliveryRevenue: 0,
          totalRevenue: 0,
          avgOrderValue: 0,
          orderSharePct: 0,
          revenueSharePct: 0,
          isArchived: true,
        };
        byBranchId.set(bucket.branchId, bucket);
      }
    }

    bucket.ordersCount += 1;
    bucket.mealsRevenue += order.subtotal;
    bucket.deliveryRevenue += order.deliveryFee;
    bucket.totalRevenue += order.total;
  }

  const branchSummaries = [...byBranchId.values()].map((b) => ({
    ...b,
    avgOrderValue: b.ordersCount > 0 ? Math.round(b.totalRevenue / b.ordersCount) : 0,
    orderSharePct: totalOrders > 0 ? Math.round((b.ordersCount / totalOrders) * 100) : 0,
    revenueSharePct: totalRevenue > 0 ? Math.round((b.totalRevenue / totalRevenue) * 100) : 0,
  }));

  return {
    totalOrders,
    mealsRevenue,
    deliveryRevenue,
    totalRevenue,
    avgOrderValue: totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0,
    branches: branchSummaries,
  };
}

export function formatRelativeArabicDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ar-DZ', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
