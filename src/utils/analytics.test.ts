import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANCHES, DEFAULT_MENU } from '../data/menu';
import { BranchInfo, CommentsMap, LikesMap, OrderRecord } from '../types/menu';
import {
  addCommentReply,
  addItemComment,
  computeOrderStats,
  deleteCommentReply,
  deleteItemComment,
  getBranchPhones,
  getCommentCountForItem,
  getTopLikedItems,
  getTotalCommentsCount,
  MAX_BRANCH_PHONES,
  normalizeBranchPhones,
  toggleCommentHeart,
  toggleCommentOwnerHeart,
  toggleItemLike,
  toggleReplyHeart,
  toggleReplyOwnerHeart,
} from './analytics';

test('normalizeBranchPhones trims, deduplicates, and caps at 5 phone numbers per branch', () => {
  const input = [
    ' 0655717523 ',
    '0655 717 523',
    '0550112233',
    '',
    '0770112233',
    '0661112233',
    '0555112233',
    '0777999999',
  ];
  const normalized = normalizeBranchPhones(input);
  assert.equal(normalized.length, MAX_BRANCH_PHONES);
  assert.deepEqual(normalized, [
    '0655717523',
    '0550112233',
    '0770112233',
    '0661112233',
    '0555112233',
  ]);

  const legacyBranch: BranchInfo = {
    id: 'test',
    name: 'فرع تجريبي',
    address: 'عنابة',
    phone: '0655000000',
  };
  assert.deepEqual(getBranchPhones(legacyBranch), ['0655000000']);
});

test('toggleItemLike and getTopLikedItems rank meals accurately', () => {
  let likes: LikesMap = {};
  const mealA = DEFAULT_MENU[0];
  const mealB = DEFAULT_MENU[1];

  likes = toggleItemLike(likes, mealA.id);
  assert.deepEqual(likes[mealA.id], { count: 1, likedByMe: true });

  // Simulate another customer already liked mealB twice
  likes[mealB.id] = { count: 2, likedByMe: false };
  likes = toggleItemLike(likes, mealB.id);
  assert.deepEqual(likes[mealB.id], { count: 3, likedByMe: true });

  const ranked = getTopLikedItems(DEFAULT_MENU, likes, {});
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].item.id, mealB.id);
  assert.equal(ranked[0].likes, 3);
  assert.equal(ranked[1].item.id, mealA.id);
  assert.equal(ranked[1].likes, 1);

  // Toggling off decrements cleanly and never goes below zero
  likes = toggleItemLike(likes, mealA.id);
  assert.deepEqual(likes[mealA.id], { count: 0, likedByMe: false });
});

test('comments support customer heart, owner Askim logo heart, threaded replies, and deletion', () => {
  const itemId = DEFAULT_MENU[0].id;
  let comments: CommentsMap = {};

  comments = addItemComment(comments, itemId, 'أحمد', 'أحسن طاكوس في عنابة!', '2026-12-26T10:00:00.000Z', 'c1');
  assert.equal(getCommentCountForItem(comments, itemId), 1);

  // Customer heart toggle
  comments = toggleCommentHeart(comments, itemId, 'c1');
  assert.equal(comments[itemId][0].hearts, 1);
  assert.equal(comments[itemId][0].heartedByMe, true);

  // Special restaurant owner logo heart toggle
  comments = toggleCommentOwnerHeart(comments, itemId, 'c1');
  assert.equal(comments[itemId][0].ownerHearted, true);

  // Customer reply + owner reply
  comments = addCommentReply(comments, itemId, 'c1', 'ياسين', 'صح عندك حق!', false, '2026-12-26T10:05:00.000Z', 'r1');
  comments = addCommentReply(comments, itemId, 'c1', 'أشكيم فود', 'بالصحة والهناء أخي!', true, '2026-12-26T10:10:00.000Z', 'r2');
  assert.equal(getCommentCountForItem(comments, itemId), 3);
  assert.equal(getTotalCommentsCount(comments), 3);
  assert.equal(comments[itemId][0].replies[0].isOwner, false);
  assert.equal(comments[itemId][0].replies[1].isOwner, true);

  // Hearts on replies
  comments = toggleReplyHeart(comments, itemId, 'c1', 'r1');
  comments = toggleReplyOwnerHeart(comments, itemId, 'c1', 'r1');
  assert.equal(comments[itemId][0].replies[0].hearts, 1);
  assert.equal(comments[itemId][0].replies[0].ownerHearted, true);

  // Delete reply and comment
  comments = deleteCommentReply(comments, itemId, 'c1', 'r1');
  assert.equal(comments[itemId][0].replies.length, 1);
  comments = deleteItemComment(comments, itemId, 'c1');
  assert.equal(getCommentCountForItem(comments, itemId), 0);
});

test('computeOrderStats aggregates global and per-branch totals, delivery revenue, and future branches', () => {
  const newBranch: BranchInfo = {
    id: 'elbounni',
    name: 'البوني (فرع جديد)',
    address: 'وسط البوني، عنابة',
    phone: '0551122334',
  };
  const allBranches = [...BRANCHES, newBranch];

  const now = new Date('2026-12-26T14:00:00.000Z');
  const orders: OrderRecord[] = [
    {
      id: 'o1',
      createdAt: '2026-12-26T12:00:00.000Z',
      branchId: 'elhadjar',
      branchName: BRANCHES[0].name,
      customerName: 'كريم',
      customerPhone: '0550112233',
      address: 'الحجار',
      items: [{ id: 1, ar: 'عرض 100 ألف', fr: 'Offer 1', price: 1000, qty: 2 }],
      subtotal: 2000,
      deliveryFee: 100,
      total: 2100,
    },
    {
      id: 'o2',
      createdAt: '2026-12-20T12:00:00.000Z',
      branchId: 'sidiammar',
      branchName: BRANCHES[1].name,
      customerName: 'سارة',
      customerPhone: '0661223344',
      address: 'سيدي عمار',
      items: [{ id: 2, ar: 'طاكوس', fr: 'Tacos', price: 600, qty: 1 }],
      subtotal: 600,
      deliveryFee: 100,
      total: 700,
    },
  ];

  const allStats = computeOrderStats(orders, allBranches, 'all', now);
  assert.equal(allStats.totalOrders, 2);
  assert.equal(allStats.mealsRevenue, 2600);
  assert.equal(allStats.deliveryRevenue, 200);
  assert.equal(allStats.totalRevenue, 2800);
  assert.equal(allStats.avgOrderValue, 1400);
  assert.equal(allStats.branches.length, 3);

  const elHadjarStats = allStats.branches.find((b) => b.branchId === 'elhadjar');
  assert.ok(elHadjarStats);
  assert.equal(elHadjarStats.ordersCount, 1);
  assert.equal(elHadjarStats.totalRevenue, 2100);
  assert.equal(elHadjarStats.deliveryRevenue, 100);
  assert.equal(elHadjarStats.orderSharePct, 50);

  const futureStats = allStats.branches.find((b) => b.branchId === 'elbounni');
  assert.ok(futureStats);
  assert.equal(futureStats.ordersCount, 0);
  assert.equal(futureStats.totalRevenue, 0);

  const todayStats = computeOrderStats(orders, allBranches, 'today', now);
  assert.equal(todayStats.totalOrders, 1);
  assert.equal(todayStats.totalRevenue, 2100);

  // Deleting an unpaid/canceled order decrements global & branch totals immediately
  const afterDelete = orders.filter((o) => o.id !== 'o1');
  const reducedStats = computeOrderStats(afterDelete, allBranches, 'all', now);
  assert.equal(reducedStats.totalOrders, 1);
  assert.equal(reducedStats.mealsRevenue, 600);
  assert.equal(reducedStats.deliveryRevenue, 100);
  assert.equal(reducedStats.totalRevenue, 700);
  assert.equal(reducedStats.branches.find((b) => b.branchId === 'elhadjar')?.ordersCount, 0);
  assert.equal(reducedStats.branches.find((b) => b.branchId === 'elhadjar')?.totalRevenue, 0);
  assert.equal(reducedStats.branches.find((b) => b.branchId === 'sidiammar')?.totalRevenue, 700);
});
