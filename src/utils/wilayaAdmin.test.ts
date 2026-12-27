import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BranchInfo,
  CommentsMap,
  LikesMap,
  MenuItem,
  OrderRecord,
  StoreSettings,
  Wilaya,
} from '../types/menu';
import {
  addItemComment,
  computeInfoInsights,
  computeWilayaOrderStats,
} from './analytics';
import {
  evaluateAllBranchStatuses,
  getWilayaOverrideKey,
  summarizeOverallStoreStatus,
} from './store';

const sampleWilayas: Wilaya[] = [
  { id: 'annaba', name: 'عنابة', openTime: '11:00', closeTime: '22:00', minDeliveryFee: 100 },
  { id: 'guelma', name: 'قالمة', openTime: '10:00', closeTime: '23:00', minDeliveryFee: 200 },
];

const sampleBranches: BranchInfo[] = [
  { id: 'elhadjar', wilayaId: 'annaba', name: 'الحجار', address: 'عنابة', phone: '0655000001' },
  { id: 'sidiammar', wilayaId: 'annaba', name: 'سيدي عمار', address: 'عنابة', phone: '0655000002' },
  { id: 'guelma_main', wilayaId: 'guelma', name: 'وسط قالمة', address: 'قالمة', phone: '0655000003' },
];

test('per-wilaya open/closed override keeps Annaba closed while Guelma remains open', () => {
  const settings: StoreSettings = {
    openTime: '11:00',
    closeTime: '22:00',
    mode: 'closed', // even if global mode was previously closed
    reason: 'إغلاق عام قديم',
    branchOverrides: {
      [getWilayaOverrideKey('annaba')]: { mode: 'closed', reason: 'صيانة في عنابة' },
      [getWilayaOverrideKey('guelma')]: { mode: 'open', reason: '' },
    },
  };

  const statuses = evaluateAllBranchStatuses(settings, sampleBranches, 14 * 60, sampleWilayas);
  assert.equal(statuses.elhadjar.isOpen, false);
  assert.equal(statuses.elhadjar.source, 'wilaya');
  assert.equal(statuses.elhadjar.reason, 'صيانة في عنابة');
  assert.equal(statuses.sidiammar.isOpen, false);
  assert.equal(statuses.guelma_main.isOpen, true);
  assert.equal(statuses.guelma_main.source, 'wilaya');

  const annabaSummary = summarizeOverallStoreStatus(
    settings,
    sampleBranches.filter((b) => b.wilayaId === 'annaba'),
    statuses,
    14 * 60,
    sampleWilayas[0]
  );
  const guelmaSummary = summarizeOverallStoreStatus(
    settings,
    sampleBranches.filter((b) => b.wilayaId === 'guelma'),
    statuses,
    14 * 60,
    sampleWilayas[1]
  );
  assert.equal(annabaSummary.isOpen, false);
  assert.equal(annabaSummary.reason, 'صيانة في عنابة');
  assert.equal(guelmaSummary.isOpen, true);
});

test('master all-wilayas closed/open with cleared overrides affects every branch in every wilaya', () => {
  const allClosedSettings: StoreSettings = {
    openTime: '11:00',
    closeTime: '22:00',
    mode: 'closed',
    reason: 'عطلة رسمية',
    branchOverrides: {},
  };
  const closedMap = evaluateAllBranchStatuses(allClosedSettings, sampleBranches, 14 * 60, sampleWilayas);
  assert.ok(Object.values(closedMap).every((s) => !s.isOpen));

  const allOpenSettings: StoreSettings = { ...allClosedSettings, mode: 'open', reason: '' };
  const openMap = evaluateAllBranchStatuses(allOpenSettings, sampleBranches, 3 * 60, sampleWilayas);
  assert.ok(Object.values(openMap).every((s) => s.isOpen));
});

test('computeWilayaOrderStats computes grand total across all wilayas and filters per wilaya accurately', () => {
  const orders: OrderRecord[] = [
    {
      id: 'o1',
      createdAt: '2026-12-27T12:00:00Z',
      wilayaName: 'عنابة',
      branchId: 'elhadjar',
      branchName: 'الحجار',
      customerName: 'أحمد',
      customerPhone: '0550000001',
      address: 'الحجار',
      items: [],
      subtotal: 1000,
      deliveryFee: 100,
      total: 1100,
    },
    {
      id: 'o2',
      createdAt: '2026-12-27T13:00:00Z',
      wilayaName: 'عنابة',
      branchId: 'sidiammar',
      branchName: 'سيدي عمار',
      customerName: 'سارة',
      customerPhone: '0550000002',
      address: 'سيدي عمار',
      items: [],
      subtotal: 1500,
      deliveryFee: 200,
      total: 1700,
    },
    {
      id: 'o3',
      createdAt: '2026-12-27T14:00:00Z',
      wilayaName: 'قالمة',
      branchId: 'guelma_main',
      branchName: 'وسط قالمة',
      customerName: 'كريم',
      customerPhone: '0550000003',
      address: 'وسط قالمة',
      items: [],
      subtotal: 2000,
      deliveryFee: 300,
      total: 2300,
    },
  ];

  const allStats = computeWilayaOrderStats(orders, sampleBranches, sampleWilayas, 'all', 'all');
  assert.equal(allStats.global.totalRevenue, 5100);
  assert.equal(allStats.global.mealsRevenue, 4500);
  assert.equal(allStats.global.deliveryRevenue, 600);
  assert.equal(allStats.wilayas.length, 2);
  assert.equal(allStats.filtered.branches.length, 3);

  const guelmaStats = computeWilayaOrderStats(orders, sampleBranches, sampleWilayas, 'guelma', 'all');
  assert.equal(guelmaStats.global.totalRevenue, 5100); // grand total preserved
  assert.equal(guelmaStats.filtered.totalRevenue, 2300);
  assert.equal(guelmaStats.filtered.totalOrders, 1);
  assert.equal(guelmaStats.filtered.branches.length, 1);
  assert.equal(guelmaStats.filtered.branches[0].branchId, 'guelma_main');

  const annabaStats = computeWilayaOrderStats(orders, sampleBranches, sampleWilayas, 'annaba', 'all');
  assert.equal(annabaStats.filtered.totalRevenue, 2800);
  assert.equal(annabaStats.filtered.branches.length, 2);
});

test('computeInfoInsights separates main all-wilayas view from detailed per-wilaya view', () => {
  const menu: MenuItem[] = [
    { id: 1, cat: 'offers', ar: 'عرض 1', fr: 'Offer 1', price: 1000, img: '', available: true },
    {
      id: 2,
      cat: 'burger',
      ar: 'برغر عنابة',
      fr: 'Annaba Burger',
      price: 500,
      img: '',
      available: true,
      branchAvailability: { guelma_main: false },
    },
  ];
  const likes: LikesMap = {
    1: { count: 10, likedByMe: false },
    2: { count: 5, likedByMe: false },
  };
  let comments: CommentsMap = {};
  comments = addItemComment(comments, 1, 'علي', 'ممتاز', '2026-12-27T10:00:00Z', 'c1', {
    id: 'annaba',
    name: 'عنابة',
  });
  comments = addItemComment(comments, 1, 'يوسف', 'رائع', '2026-12-27T11:00:00Z', 'c2', {
    id: 'guelma',
    name: 'قالمة',
  });
  // Legacy untagged comment
  comments = addItemComment(comments, 2, 'قديم', 'تعليق قديم', '2026-12-26T10:00:00Z', 'c_old');
  comments[1][0].replies.push({
    id: 'r1',
    authorName: 'أشكيم',
    text: 'شكراً لك',
    createdAt: '2026-12-27T11:30:00Z',
    isOwner: true,
    hearts: 0,
    heartedByMe: false,
    ownerHearted: false,
  });

  const orders: OrderRecord[] = [
    {
      id: 'o1',
      createdAt: '2026-12-27T12:00:00Z',
      wilayaName: 'قالمة',
      branchId: 'guelma_main',
      branchName: 'وسط قالمة',
      customerName: 'كريم',
      customerPhone: '0550000003',
      address: 'قالمة',
      items: [],
      subtotal: 1000,
      deliveryFee: 200,
      total: 1200,
    },
  ];

  const mainView = computeInfoInsights(menu, sampleBranches, sampleWilayas, orders, likes, comments, 'all');
  assert.equal(mainView.totalLikes, 15);
  assert.equal(mainView.totalCommentsOnly, 3);
  assert.equal(mainView.totalReplies, 1);
  assert.equal(mainView.legacyUntaggedCommentsCount, 1);
  assert.equal(mainView.orderStats.totalOrders, 1);

  const guelmaView = computeInfoInsights(menu, sampleBranches, sampleWilayas, orders, likes, comments, 'guelma');
  assert.equal(guelmaView.totalLikes, 10); // item 2 unavailable in guelma_main
  assert.equal(guelmaView.totalCommentsOnly, 1);
  assert.equal(guelmaView.totalReplies, 1);
  assert.equal(guelmaView.legacyUntaggedCommentsCount, 1);
  assert.equal(guelmaView.orderStats.totalOrders, 1);

  const annabaView = computeInfoInsights(menu, sampleBranches, sampleWilayas, orders, likes, comments, 'annaba');
  assert.equal(annabaView.totalLikes, 15);
  assert.equal(annabaView.totalCommentsOnly, 1);
  assert.equal(annabaView.totalReplies, 0);
  assert.equal(annabaView.orderStats.totalOrders, 0);
});
