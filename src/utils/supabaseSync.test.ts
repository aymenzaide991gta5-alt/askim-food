import test from 'node:test';
import assert from 'node:assert/strict';
import {
  branchModelToRow,
  branchRowToModel,
  categoryModelToRow,
  categoryRowToModel,
  menuItemModelToRow,
  menuItemRowToModel,
  mergeRemoteCommentsWithLocal,
  mergeRemoteLikesWithLocal,
  orderModelToRow,
  orderRowToModel,
  parseLocationFromGoogleMapsUrl,
  storeSettingsModelToRow,
  storeSettingsRowToModel,
} from './supabaseSync';
import { BranchInfo, MenuItem, OrderRecord, StoreSettings } from '../types/menu';
import { DEFAULT_STORE_SETTINGS } from './store';

test('menuItem row <-> model preserves flexible branch_availability for future branches', () => {
  const item: MenuItem = {
    id: 42,
    cat: 'tacos_classic',
    ar: 'طاكوس كلاسيك دجاج',
    fr: 'POULET',
    price: 450,
    img: '',
    ingredients: 'خبز تورتيلا، دجاج، بطاطا',
    available: true,
    branchAvailability: {
      elhadjar: true,
      sidiammar: false,
      branch_custom_99: true,
    },
  };

  const row = menuItemModelToRow(item, 5);
  assert.equal(row.sort_order, 5);
  assert.deepEqual(row.branch_availability, {
    elhadjar: true,
    sidiammar: false,
    branch_custom_99: true,
  });

  const roundTripped = menuItemRowToModel(row);
  assert.equal(roundTripped.id, 42);
  assert.equal(roundTripped.ingredients, 'خبز تورتيلا، دجاج، بطاطا');
  assert.deepEqual(roundTripped.branchAvailability, {
    elhadjar: true,
    sidiammar: false,
    branch_custom_99: true,
  });
});

test('category row <-> model round-trips cleanly', () => {
  const row = categoryModelToRow(
    { id: 'crepes', ar: 'كريب', fr: 'CRÊPES', image: '/img/crepe.jpg', group: 'extras' },
    12
  );
  assert.equal(row.group_id, 'extras');
  const model = categoryRowToModel(row);
  assert.deepEqual(model, {
    id: 'crepes',
    ar: 'كريب',
    fr: 'CRÊPES',
    image: '/img/crepe.jpg',
    group: 'extras',
  });
});

test('branch row <-> model derives google_maps_url and parses coordinates back', () => {
  const branch: BranchInfo = {
    id: 'elhadjar',
    name: 'الحجار',
    address: 'N21',
    phone: '0655717523',
    phones: ['0655717523', '0770000000'],
    location: { lat: 36.798662, lng: 7.737328 },
  };
  const settings: StoreSettings = {
    ...DEFAULT_STORE_SETTINGS,
    branchOverrides: {
      elhadjar: { mode: 'closed', reason: 'صيانة' },
    },
  };

  const row = branchModelToRow(branch, settings);
  assert.equal(row.google_maps_url, 'https://www.google.com/maps?q=36.798662,7.737328');
  assert.equal(row.is_open, false);
  assert.equal(row.status_mode, 'closed');
  assert.equal(row.closed_reason, 'صيانة');

  const parsedLoc = parseLocationFromGoogleMapsUrl(row.google_maps_url);
  assert.deepEqual(parsedLoc, { lat: 36.798662, lng: 7.737328 });

  const model = branchRowToModel({ ...row, location: null });
  assert.deepEqual(model.location, { lat: 36.798662, lng: 7.737328 });
  assert.deepEqual(model.phones, ['0655717523', '0770000000']);
});

test('storeSettings row <-> model preserves whatsappNumber, deliveryFee, and branchOverrides', () => {
  const settings: StoreSettings = {
    openTime: '10:30',
    closeTime: '23:30',
    mode: 'open',
    reason: 'سهرة رمضان',
    whatsappNumber: '0550112233',
    deliveryFee: 150,
    branchOverrides: {
      sidiammar: { mode: 'closed', reason: 'عطلة' },
    },
  };

  const row = storeSettingsModelToRow(settings);
  assert.equal(row.whatsapp_number, '213550112233');
  assert.equal(row.delivery_fee, 150);

  const model = storeSettingsRowToModel(row);
  assert.equal(model.whatsappNumber, '213550112233');
  assert.equal(model.deliveryFee, 150);
  assert.equal(model.openTime, '10:30');
  assert.deepEqual(model.branchOverrides, {
    sidiammar: { mode: 'closed', reason: 'عطلة' },
  });
});

test('order row <-> model preserves items, subtotal, deliveryFee, and total', () => {
  const order: OrderRecord = {
    id: 'ord_1',
    createdAt: '2026-03-01T12:00:00.000Z',
    branchId: 'elhadjar',
    branchName: 'الحجار',
    customerName: 'أحمد',
    customerPhone: '0550123456',
    address: 'وسط المدينة',
    items: [{ id: 1, ar: 'عرض 100 ألف', fr: 'Offer', price: 1000, qty: 2 }],
    subtotal: 2000,
    deliveryFee: 150,
    total: 2150,
  };

  const row = orderModelToRow(order);
  const back = orderRowToModel(row);
  assert.deepEqual(back, order);
});

test('mergeRemoteLikesWithLocal and mergeRemoteCommentsWithLocal keep local liked/hearted flags', () => {
  const mergedLikes = mergeRemoteLikesWithLocal(
    { 1: { count: 2, likedByMe: true } },
    [{ item_id: 1, count: 9 }, { item_id: 2, count: 4 }]
  );
  assert.deepEqual(mergedLikes[1], { count: 9, likedByMe: true });
  assert.deepEqual(mergedLikes[2], { count: 4, likedByMe: false });

  const mergedComments = mergeRemoteCommentsWithLocal(
    {
      1: [
        {
          id: 'c1',
          itemId: 1,
          authorName: 'كريم',
          text: 'بنين بزاف',
          createdAt: '2026-03-01T10:00:00.000Z',
          hearts: 1,
          heartedByMe: true,
          ownerHearted: false,
          replies: [
            {
              id: 'r1',
              authorName: 'أشكيم',
              text: 'شكراً',
              createdAt: '2026-03-01T11:00:00.000Z',
              isOwner: true,
              hearts: 1,
              heartedByMe: true,
              ownerHearted: true,
            },
          ],
        },
      ],
    },
    [
      {
        item_id: 1,
        comments: [
          {
            id: 'c1',
            itemId: 1,
            authorName: 'كريم',
            text: 'بنين بزاف',
            createdAt: '2026-03-01T10:00:00.000Z',
            hearts: 5,
            heartedByMe: false,
            ownerHearted: true,
            replies: [
              {
                id: 'r1',
                authorName: 'أشكيم',
                text: 'شكراً',
                createdAt: '2026-03-01T11:00:00.000Z',
                isOwner: true,
                hearts: 3,
                heartedByMe: false,
                ownerHearted: true,
              },
            ],
          },
        ],
      },
    ]
  );

  assert.equal(mergedComments[1][0].hearts, 5);
  assert.equal(mergedComments[1][0].heartedByMe, true);
  assert.equal(mergedComments[1][0].ownerHearted, true);
  assert.equal(mergedComments[1][0].replies[0].heartedByMe, true);
});
