import {
  BranchInfo,
  CommentsMap,
  ItemComment,
  LikesMap,
  MenuItem,
  OrderRecord,
  StatsPeriod,
  Wilaya,
} from '../types/menu';
import { DEFAULT_WILAYA_ID } from '../data/delivery';
import { getBranchWilayaId } from './delivery';
import { isItemAvailableInBranch } from './store';
import {
  MAX_AUTHOR_NAME_LENGTH,
  MAX_COMMENT_LENGTH,
  sanitizePlainText,
} from './security';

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
  id = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  wilaya?: { id: string; name: string } | null
): CommentsMap {
  const cleanText = sanitizePlainText(text, MAX_COMMENT_LENGTH);
  if (!cleanText) return comments;
  const cleanAuthor = sanitizePlainText(authorName, MAX_AUTHOR_NAME_LENGTH) || 'زبون أشكيم';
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
    ...(wilaya?.id ? { wilayaId: wilaya.id, wilayaName: wilaya.name } : {}),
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
  const cleanText = sanitizePlainText(text, MAX_COMMENT_LENGTH);
  const list = comments[itemId];
  if (!cleanText || !list) return comments;
  const cleanAuthor = isOwner
    ? sanitizePlainText(authorName, MAX_AUTHOR_NAME_LENGTH) || 'مطعم أشكيم فود'
    : sanitizePlainText(authorName, MAX_AUTHOR_NAME_LENGTH) || 'زبون أشكيم';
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

export function resolveOrderWilayaId(
  order: Pick<OrderRecord, 'branchId' | 'branchName' | 'wilayaName'>,
  branches: BranchInfo[],
  wilayas: Wilaya[]
): string {
  const matchedBranch =
    branches.find((b) => b.id === order.branchId) ??
    branches.find((b) => b.name === order.branchName);
  if (matchedBranch) {
    return getBranchWilayaId(matchedBranch);
  }
  const cleanName = order.wilayaName?.trim().toLowerCase();
  if (cleanName) {
    const matchedWilaya = wilayas.find((w) => w.name.trim().toLowerCase() === cleanName);
    if (matchedWilaya) return matchedWilaya.id;
  }
  return wilayas[0]?.id ?? DEFAULT_WILAYA_ID;
}

export interface WilayaRevenueSummary {
  wilayaId: string;
  wilayaName: string;
  branchesCount: number;
  ordersCount: number;
  mealsRevenue: number;
  deliveryRevenue: number;
  totalRevenue: number;
  avgOrderValue: number;
  revenueSharePct: number;
  orderSharePct: number;
  branches: (BranchStatsSummary & { wilayaId: string; wilayaName: string })[];
}

export interface WilayaScopedOrderStats {
  global: GlobalOrderStats;
  wilayas: WilayaRevenueSummary[];
  filtered: {
    wilayaId: string;
    wilayaName: string;
    totalOrders: number;
    mealsRevenue: number;
    deliveryRevenue: number;
    totalRevenue: number;
    avgOrderValue: number;
    branches: (BranchStatsSummary & { wilayaId: string; wilayaName: string })[];
  };
}

export function computeWilayaOrderStats(
  orders: OrderRecord[],
  branches: BranchInfo[],
  wilayas: Wilaya[],
  selectedWilayaId: string = 'all',
  period: StatsPeriod = 'all',
  now = new Date()
): WilayaScopedOrderStats {
  const scopedOrders = filterOrdersByPeriod(orders, period, now);
  const globalStats = computeOrderStats(orders, branches, period, now);
  const wilayaNameById = new Map<string, string>(wilayas.map((w) => [w.id, w.name]));

  const perWilayaBuckets = new Map<
    string,
    {
      wilayaId: string;
      wilayaName: string;
      branchesList: BranchInfo[];
      ordersList: OrderRecord[];
    }
  >();

  for (const w of wilayas) {
    perWilayaBuckets.set(w.id, {
      wilayaId: w.id,
      wilayaName: w.name,
      branchesList: [],
      ordersList: [],
    });
  }

  for (const branch of branches) {
    const wId = getBranchWilayaId(branch);
    let bucket = perWilayaBuckets.get(wId);
    if (!bucket) {
      bucket = {
        wilayaId: wId,
        wilayaName: wilayaNameById.get(wId) ?? wId,
        branchesList: [],
        ordersList: [],
      };
      perWilayaBuckets.set(wId, bucket);
    }
    bucket.branchesList.push(branch);
  }

  for (const order of scopedOrders) {
    const wId = resolveOrderWilayaId(order, branches, wilayas);
    let bucket = perWilayaBuckets.get(wId);
    if (!bucket) {
      bucket = {
        wilayaId: wId,
        wilayaName: order.wilayaName?.trim() || wilayaNameById.get(wId) || 'أخرى',
        branchesList: [],
        ordersList: [],
      };
      perWilayaBuckets.set(wId, bucket);
    }
    bucket.ordersList.push(order);
  }

  const wilayaSummaries: WilayaRevenueSummary[] = [...perWilayaBuckets.values()].map((bucket) => {
    const stats = computeOrderStats(bucket.ordersList, bucket.branchesList, 'all', now);
    return {
      wilayaId: bucket.wilayaId,
      wilayaName: bucket.wilayaName,
      branchesCount: bucket.branchesList.length,
      ordersCount: stats.totalOrders,
      mealsRevenue: stats.mealsRevenue,
      deliveryRevenue: stats.deliveryRevenue,
      totalRevenue: stats.totalRevenue,
      avgOrderValue: stats.avgOrderValue,
      revenueSharePct:
        globalStats.totalRevenue > 0
          ? Math.round((stats.totalRevenue / globalStats.totalRevenue) * 100)
          : 0,
      orderSharePct:
        globalStats.totalOrders > 0
          ? Math.round((stats.totalOrders / globalStats.totalOrders) * 100)
          : 0,
      branches: stats.branches.map((b) => ({
        ...b,
        wilayaId: bucket.wilayaId,
        wilayaName: bucket.wilayaName,
      })),
    };
  });

  const allBranchesTagged = wilayaSummaries.flatMap((w) => w.branches);

  if (selectedWilayaId === 'all') {
    return {
      global: globalStats,
      wilayas: wilayaSummaries,
      filtered: {
        wilayaId: 'all',
        wilayaName: 'كل الولايات',
        totalOrders: globalStats.totalOrders,
        mealsRevenue: globalStats.mealsRevenue,
        deliveryRevenue: globalStats.deliveryRevenue,
        totalRevenue: globalStats.totalRevenue,
        avgOrderValue: globalStats.avgOrderValue,
        branches: allBranchesTagged,
      },
    };
  }

  const activeSummary = wilayaSummaries.find((w) => w.wilayaId === selectedWilayaId);
  if (!activeSummary) {
    return {
      global: globalStats,
      wilayas: wilayaSummaries,
      filtered: {
        wilayaId: selectedWilayaId,
        wilayaName: wilayaNameById.get(selectedWilayaId) ?? selectedWilayaId,
        totalOrders: 0,
        mealsRevenue: 0,
        deliveryRevenue: 0,
        totalRevenue: 0,
        avgOrderValue: 0,
        branches: [],
      },
    };
  }

  return {
    global: globalStats,
    wilayas: wilayaSummaries,
    filtered: {
      wilayaId: activeSummary.wilayaId,
      wilayaName: activeSummary.wilayaName,
      totalOrders: activeSummary.ordersCount,
      mealsRevenue: activeSummary.mealsRevenue,
      deliveryRevenue: activeSummary.deliveryRevenue,
      totalRevenue: activeSummary.totalRevenue,
      avgOrderValue: activeSummary.avgOrderValue,
      branches: activeSummary.branches,
    },
  };
}

export interface InfoCommentEntry {
  comment: ItemComment;
  item: MenuItem;
}

export interface InfoWilayaSummary {
  wilayaId: string;
  wilayaName: string;
  branchesCount: number;
  ordersCount: number;
  taggedCommentsCount: number;
  taggedRepliesCount: number;
  likesCount: number;
}

export interface InfoInsightsResult {
  isGlobal: boolean;
  selectedWilayaId: string;
  selectedWilayaName: string;
  branchesCount: number;
  orders: OrderRecord[];
  orderStats: GlobalOrderStats;
  totalLikes: number;
  totalCommentsOnly: number;
  totalReplies: number;
  totalCommentsAndReplies: number;
  legacyUntaggedCommentsCount: number;
  topLiked: RankedLikedItem[];
  recentComments: InfoCommentEntry[];
  wilayaSummaries: InfoWilayaSummary[];
}

export function computeInfoInsights(
  menu: MenuItem[],
  branches: BranchInfo[],
  wilayas: Wilaya[],
  orders: OrderRecord[],
  likes: LikesMap,
  comments: CommentsMap,
  selectedWilayaId: string = 'all'
): InfoInsightsResult {
  const itemById = new Map(menu.map((m) => [m.id, m]));
  const flatComments: InfoCommentEntry[] = Object.values(comments)
    .flat()
    .map((comment) => ({ comment, item: itemById.get(comment.itemId) }))
    .filter((entry): entry is InfoCommentEntry => Boolean(entry.item))
    .sort((a, b) => new Date(b.comment.createdAt).getTime() - new Date(a.comment.createdAt).getTime());

  const wilayaSummaries: InfoWilayaSummary[] = wilayas.map((w) => {
    const wBranches = branches.filter((b) => getBranchWilayaId(b) === w.id);
    const wOrders = orders.filter((o) => resolveOrderWilayaId(o, branches, wilayas) === w.id);
    const wTagged = flatComments.filter((e) => e.comment.wilayaId === w.id);
    const wReplies = wTagged.reduce((s, e) => s + e.comment.replies.length, 0);
    const wMenu =
      wBranches.length > 0
        ? menu.filter((item) => wBranches.some((b) => isItemAvailableInBranch(item, b.id)))
        : menu;
    const wLikes = wMenu.reduce((sum, item) => sum + (likes[item.id]?.count ?? 0), 0);

    return {
      wilayaId: w.id,
      wilayaName: w.name,
      branchesCount: wBranches.length,
      ordersCount: wOrders.length,
      taggedCommentsCount: wTagged.length,
      taggedRepliesCount: wReplies,
      likesCount: wLikes,
    };
  });

  const legacyUntaggedCommentsCount = flatComments.filter((e) => !e.comment.wilayaId).length;
  const isGlobal = selectedWilayaId === 'all';

  if (isGlobal) {
    const totalLikes = Object.values(likes).reduce((sum, entry) => sum + entry.count, 0);
    const totalCommentsOnly = flatComments.length;
    const totalReplies = flatComments.reduce((sum, e) => sum + e.comment.replies.length, 0);
    return {
      isGlobal: true,
      selectedWilayaId: 'all',
      selectedWilayaName: 'كل الولايات',
      branchesCount: branches.length,
      orders,
      orderStats: computeOrderStats(orders, branches, 'all'),
      totalLikes,
      totalCommentsOnly,
      totalReplies,
      totalCommentsAndReplies: totalCommentsOnly + totalReplies,
      legacyUntaggedCommentsCount,
      topLiked: getTopLikedItems(menu, likes, comments, 8),
      recentComments: flatComments.slice(0, 10),
      wilayaSummaries,
    };
  }

  const activeWilaya = wilayas.find((w) => w.id === selectedWilayaId);
  const wBranches = branches.filter((b) => getBranchWilayaId(b) === selectedWilayaId);
  const wOrders = orders.filter((o) => resolveOrderWilayaId(o, branches, wilayas) === selectedWilayaId);
  const wMenu =
    wBranches.length > 0
      ? menu.filter((item) => wBranches.some((b) => isItemAvailableInBranch(item, b.id)))
      : [];
  const totalLikes = wMenu.reduce((sum, item) => sum + (likes[item.id]?.count ?? 0), 0);
  const wTaggedComments = flatComments.filter((e) => e.comment.wilayaId === selectedWilayaId);
  const totalCommentsOnly = wTaggedComments.length;
  const totalReplies = wTaggedComments.reduce((sum, e) => sum + e.comment.replies.length, 0);

  // Scoped comment counts map for top liked items in this wilaya
  const scopedCommentsMap: CommentsMap = {};
  for (const { comment } of wTaggedComments) {
    const list = scopedCommentsMap[comment.itemId] ?? [];
    list.push(comment);
    scopedCommentsMap[comment.itemId] = list;
  }

  return {
    isGlobal: false,
    selectedWilayaId,
    selectedWilayaName: activeWilaya?.name ?? selectedWilayaId,
    branchesCount: wBranches.length,
    orders: wOrders,
    orderStats: computeOrderStats(wOrders, wBranches, 'all'),
    totalLikes,
    totalCommentsOnly,
    totalReplies,
    totalCommentsAndReplies: totalCommentsOnly + totalReplies,
    legacyUntaggedCommentsCount,
    topLiked: getTopLikedItems(wMenu, likes, scopedCommentsMap, 8),
    recentComments: wTaggedComments.slice(0, 10),
    wilayaSummaries,
  };
}
