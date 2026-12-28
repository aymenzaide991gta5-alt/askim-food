import test from 'node:test';
import assert from 'node:assert/strict';
import {
  branchModelToRow,
  branchRowToModel,
  buildPublicStoreSettingsPatch,
  categoryModelToRow,
  categoryRowToModel,
  menuItemModelToRow,
  menuItemRowToModel,
  mergeRemoteCommentsWithLocal,
  mergeRemoteLikesWithLocal,
  orderModelToRow,
  orderRowToModel,
  parseLocationFromGoogleMapsUrl,
  reconcileMenuWithDefaults,
  storeSettingsModelToRow,
  storeSettingsRowToModel,
  wilayaModelToRow,
  wilayaRowToModel,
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

test('wilaya and store_settings admin_password rows round-trip without overwriting blank wilayas', () => {
  const emptyWilayaRow = wilayaModelToRow({ id: 'guelma', name: 'قالمة' }, 1);
  assert.equal(emptyWilayaRow.whatsapp_number, '');
  assert.equal(emptyWilayaRow.open_time, '');
  assert.equal(emptyWilayaRow.close_time, '');
  assert.equal(emptyWilayaRow.min_delivery_fee, null);

  const emptyWilayaModel = wilayaRowToModel(emptyWilayaRow);
  assert.equal(emptyWilayaModel.whatsappNumber, '');
  assert.equal(emptyWilayaModel.openTime, '');
  assert.equal(emptyWilayaModel.minDeliveryFee, undefined);

  const fullWilayaRow = wilayaModelToRow(
    { id: 'annaba', name: 'عنابة', openTime: '11:00', closeTime: '23:00', whatsappNumber: '0557005094', minDeliveryFee: 100 },
    0
  );
  assert.equal(fullWilayaRow.whatsapp_number, '213557005094');
  assert.equal(fullWilayaRow.min_delivery_fee, 100);
  const fullWilayaModel = wilayaRowToModel(fullWilayaRow);
  assert.equal(fullWilayaModel.openTime, '11:00');
  assert.equal(fullWilayaModel.closeTime, '23:00');
  assert.equal(fullWilayaModel.whatsappNumber, '213557005094');
  assert.equal(fullWilayaModel.minDeliveryFee, 100);

  const sRow = storeSettingsModelToRow({ ...DEFAULT_STORE_SETTINGS, adminPassword: 'myNewPass99' });
  assert.equal(sRow.admin_password, 'myNewPass99');
  const sModel = storeSettingsRowToModel(sRow);
  assert.equal(sModel.adminPassword, 'myNewPass99');

  const patch = buildPublicStoreSettingsPatch({ ...DEFAULT_STORE_SETTINGS, adminPassword: 'myNewPass99' });
  assert.equal('id' in patch, false);
  assert.equal('admin_password' in patch, false);
  assert.equal(patch.whatsapp_number, DEFAULT_STORE_SETTINGS.whatsappNumber);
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

test('reconcileMenuWithDefaults protects default menu when Supabase only has a stub row', () => {
  const defaults: MenuItem[] = Array.from({ length: 25 }, (_, idx) => ({
    id: idx + 1,
    cat: 'offers',
    ar: `وجبة ${idx + 1}`,
    fr: `Item ${idx + 1}`,
    price: 500 + idx * 10,
    img: '',
  }));

  // Empty remote menu returns defaults
  assert.equal(reconcileMenuWithDefaults([], defaults, 30).length, 25);

  // Stub remote menu (1 edited row + 1 custom row) merges over defaults without hiding 24 meals
  const stubRemote: MenuItem[] = [
    { ...defaults[1], price: 1500 },
    { id: 9999, cat: 'offers', ar: 'وجبة جديدة', fr: 'Custom', price: 900, img: '' },
  ];
  const merged = reconcileMenuWithDefaults(stubRemote, defaults, 30);
  assert.equal(merged.length, 26);
  assert.equal(merged.find((m) => m.id === 2)?.price, 1500);
  assert.equal(merged.find((m) => m.id === 9999)?.ar, 'وجبة جديدة');

  // Fully populated remote menu is respected strictly (allowing deletions)
  const populated = defaults.slice(0, 12);
  assert.equal(reconcileMenuWithDefaults(populated, defaults, 30).length, 12);
});

