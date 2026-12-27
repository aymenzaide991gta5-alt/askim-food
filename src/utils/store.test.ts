import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANCHES, DEFAULT_MENU, MENU_CATEGORIES } from '../data/menu';
import { MASCOT_REACTIONS, buildMascotReaction, resetReactionBags } from '../data/mascotReactions';
import { pickRandomCombo } from './randomPicker';
import {
  DEFAULT_STORE_SETTINGS,
  evaluateAllBranchStatuses,
  evaluateBranchStatus,
  evaluateStoreStatus,
  getClosedReasonText,
  getItemAvailabilitySummary,
  getMealIngredients,
  haversineDistanceKm,
  isItemAvailable,
  isItemAvailableInBranch,
  normalizeStoreSettings,
  sortBranchesByDistance,
  summarizeOverallStoreStatus,
} from './store';

test('isItemAvailable defaults to true and respects explicit false', () => {
  assert.equal(isItemAvailable({}), true);
  assert.equal(isItemAvailable({ available: true }), true);
  assert.equal(isItemAvailable({ available: false }), false);
});

test('getMealIngredients returns admin-edited text or rich tailored default ingredients', () => {
  const burger = DEFAULT_MENU.find((m) => m.cat === 'burger')!;
  const defaultText = getMealIngredients(burger);
  assert.ok(defaultText.length > 10);
  assert.ok(defaultText.includes('خبز برغر'));

  const customText = getMealIngredients({ ...burger, ingredients: 'خبز محمص، لحم بقري طازج، صوص خاصة' });
  assert.equal(customText, 'خبز محمص، لحم بقري طازج، صوص خاصة');

  const drink = DEFAULT_MENU.find((m) => m.cat === 'drinks')!;
  assert.ok(getMealIngredients(drink).includes('مشروب بارد'));
});

test('evaluateStoreStatus handles auto, manual open/closed, overnight ranges, and optional reason', () => {
  // Normal daytime range 11:00 -> 22:00
  const openAuto = evaluateStoreStatus(DEFAULT_STORE_SETTINGS, 12 * 60 + 30);
  assert.equal(openAuto.isOpen, true);
  assert.equal(openAuto.hoursLabel, '11:00 إلى 22:00');

  const closedAuto = evaluateStoreStatus(DEFAULT_STORE_SETTINGS, 23 * 60);
  assert.equal(closedAuto.isOpen, false);

  // Manual closed with optional reason
  const manualClosed = evaluateStoreStatus(
    { openTime: '11:00', closeTime: '22:00', mode: 'closed', reason: 'عطلة أسبوعية' },
    14 * 60
  );
  assert.equal(manualClosed.isOpen, false);
  assert.equal(manualClosed.label, 'مغلق الآن');
  assert.equal(manualClosed.reason, 'عطلة أسبوعية');

  // Manual open overrides closed hours
  const manualOpen = evaluateStoreStatus(
    { openTime: '11:00', closeTime: '22:00', mode: 'open', reason: 'سهرة خاصة' },
    2 * 60
  );
  assert.equal(manualOpen.isOpen, true);
  assert.equal(manualOpen.reason, 'سهرة خاصة');

  // Overnight range 18:00 -> 02:00
  const overnightOpen = evaluateStoreStatus(
    { openTime: '18:00', closeTime: '02:00', mode: 'auto', reason: '' },
    1 * 60
  );
  assert.equal(overnightOpen.isOpen, true);
  const overnightClosed = evaluateStoreStatus(
    { openTime: '18:00', closeTime: '02:00', mode: 'auto', reason: '' },
    10 * 60
  );
  assert.equal(overnightClosed.isOpen, false);
});

test('pickRandomCombo excludes unavailable meals and drinks', () => {
  const markedMenu = DEFAULT_MENU.map((item, idx) =>
    idx % 2 === 0 ? { ...item, available: false } : { ...item, available: true }
  );
  for (let i = 0; i < 15; i++) {
    const combo = pickRandomCombo(markedMenu, MENU_CATEGORIES, 'auto');
    assert.ok(combo.meals.every((m) => isItemAvailable(m)));
    if (combo.drink) {
      assert.ok(isItemAvailable(combo.drink));
    }
  }
});

test('mascot unavailable_item reaction cries with exact item name across all 8 unique phrases', () => {
  resetReactionBags();
  const seen = new Set<string>();
  const total = MASCOT_REACTIONS.unavailable.length;
  assert.equal(total, 8);
  for (let i = 0; i < total; i++) {
    const r = buildMascotReaction({
      type: 'unavailable_item',
      seq: i + 1,
      itemName: 'برغر شيز',
      isOffer: false,
    });
    assert.equal(r.anim, 'cry');
    assert.equal(r.fx, 'cry');
    assert.ok(r.text.includes('برغر شيز'));
    seen.add(r.text);
  }
  assert.equal(seen.size, total);
});

test('per-branch open/closed overrides work independently and summarize overall store status', () => {
  const [b1, b2] = BRANCHES;
  const openMinutes = 14 * 60;

  // Close only the first branch while second remains open
  const oneClosedSettings = {
    ...DEFAULT_STORE_SETTINGS,
    mode: 'auto' as const,
    branchOverrides: {
      [b1.id]: { mode: 'closed' as const, reason: 'صيانة سريعة بالفرع' },
    },
  };
  const map1 = evaluateAllBranchStatuses(oneClosedSettings, BRANCHES, openMinutes);
  assert.equal(map1[b1.id].isOpen, false);
  assert.equal(map1[b1.id].label, 'مغلق');
  assert.equal(map1[b1.id].reason, 'صيانة سريعة بالفرع');
  assert.equal(map1[b2.id].isOpen, true);
  assert.equal(map1[b2.id].label, 'مفتوح');

  const overall1 = summarizeOverallStoreStatus(oneClosedSettings, BRANCHES, map1, openMinutes);
  assert.equal(overall1.isOpen, true);

  // Close ALL branches globally with custom reason
  const allClosedGlobal = {
    ...DEFAULT_STORE_SETTINGS,
    mode: 'closed' as const,
    reason: 'عطلة رسمية',
    branchOverrides: {},
  };
  const map2 = evaluateAllBranchStatuses(allClosedGlobal, BRANCHES, openMinutes);
  assert.equal(map2[b1.id].isOpen, false);
  assert.equal(map2[b2.id].isOpen, false);
  const overall2 = summarizeOverallStoreStatus(allClosedGlobal, BRANCHES, map2, openMinutes);
  assert.equal(overall2.isOpen, false);
  assert.equal(getClosedReasonText(overall2), 'عطلة رسمية');

  // Outside working hours with no reason falls back to ended-hours message
  const afterHours = evaluateBranchStatus(DEFAULT_STORE_SETTINGS, b1, 23 * 60 + 15);
  assert.equal(afterHours.isOpen, false);
  assert.equal(getClosedReasonText(afterHours), 'بسبب انتهاء أوقات العمل (11:00 إلى 22:00)');

  // Closing both individually also closes overall restaurant
  const bothIndividuallyClosed = {
    ...DEFAULT_STORE_SETTINGS,
    mode: 'auto' as const,
    branchOverrides: {
      [b1.id]: { mode: 'closed' as const, reason: 'تنظيف' },
      [b2.id]: { mode: 'closed' as const, reason: '' },
    },
  };
  const map3 = evaluateAllBranchStatuses(bothIndividuallyClosed, BRANCHES, openMinutes);
  const overall3 = summarizeOverallStoreStatus(bothIndividuallyClosed, BRANCHES, map3, openMinutes);
  assert.equal(overall3.isOpen, false);
  assert.equal(overall3.reason, 'تنظيف');
});

test('normalizeStoreSettings safely recovers from null, legacy, or corrupted storage values', () => {
  assert.deepEqual(normalizeStoreSettings(null), {
    ...DEFAULT_STORE_SETTINGS,
    branchOverrides: {},
  });
  assert.deepEqual(
    normalizeStoreSettings({ openTime: 'bad', closeTime: 123, mode: 'invalid', reason: null, branchOverrides: null }),
    {
      ...DEFAULT_STORE_SETTINGS,
      branchOverrides: {},
    }
  );
  const valid = normalizeStoreSettings({
    openTime: '09:00',
    closeTime: '23:30',
    mode: 'closed',
    reason: 'إصلاح',
    branchOverrides: {
      el_hadjar: { mode: 'open', reason: 'مفتوح استثنائياً' },
      corrupt: null as unknown as { mode: 'auto'; reason: string },
    },
  });
  assert.equal(valid.openTime, '09:00');
  assert.equal(valid.branchOverrides?.el_hadjar?.mode, 'open');
  assert.equal(valid.branchOverrides?.corrupt, undefined);
});

test('isItemAvailableInBranch and getItemAvailabilitySummary handle global and per-branch availability', () => {
  const [b1, b2] = BRANCHES;
  const futureBranch = { id: 'branch_future', name: 'عنابة وسط', address: 'وسط المدينة', phone: '0550000000' };
  const allBranches = [b1, b2, futureBranch];

  // Defaults to available in all branches including future ones
  assert.equal(isItemAvailableInBranch({}, b1.id), true);
  assert.equal(isItemAvailableInBranch({}, futureBranch.id), true);
  assert.deepEqual(getItemAvailabilitySummary({}, allBranches), {
    status: 'all',
    availableCount: 3,
    totalCount: 3,
  });

  // Global false overrides all branches even if branchAvailability has true
  const globalOff = { available: false, branchAvailability: { [b1.id]: true } };
  assert.equal(isItemAvailableInBranch(globalOff, b1.id), false);
  assert.equal(isItemAvailableInBranch(globalOff, b2.id), false);
  assert.deepEqual(getItemAvailabilitySummary(globalOff, allBranches), {
    status: 'none',
    availableCount: 0,
    totalCount: 3,
  });

  // Per-branch override marks item unavailable only in selected branch
  const partial = { available: true, branchAvailability: { [b1.id]: true, [b2.id]: false } };
  assert.equal(isItemAvailableInBranch(partial, b1.id), true);
  assert.equal(isItemAvailableInBranch(partial, b2.id), false);
  assert.equal(isItemAvailableInBranch(partial, futureBranch.id), true);
  assert.deepEqual(getItemAvailabilitySummary(partial, [b1, b2]), {
    status: 'partial',
    availableCount: 1,
    totalCount: 2,
  });

  // All explicitly false yields 'none'
  const allExplicitOff = { available: true, branchAvailability: { [b1.id]: false, [b2.id]: false } };
  assert.deepEqual(getItemAvailabilitySummary(allExplicitOff, [b1, b2]), {
    status: 'none',
    availableCount: 0,
    totalCount: 2,
  });
});

test('haversineDistanceKm and sortBranchesByDistance rank nearest branch first', () => {
  const [elHadjar, sidiAmmar] = BRANCHES;
  // Near El Hadjar
  const nearElHadjar = { lat: 36.799, lng: 7.737 };
  assert.ok(haversineDistanceKm(nearElHadjar, elHadjar.location!) < 0.5);
  const sorted1 = sortBranchesByDistance(BRANCHES, nearElHadjar);
  assert.equal(sorted1[0].branch.id, elHadjar.id);
  assert.ok(sorted1[0].distanceKm! < sorted1[1].distanceKm!);

  // Near Sidi Ammar
  const nearSidiAmmar = { lat: 36.818, lng: 7.718 };
  const sorted2 = sortBranchesByDistance(BRANCHES, nearSidiAmmar);
  assert.equal(sorted2[0].branch.id, sidiAmmar.id);

  // Without user location keeps original order with null distances
  const unsorted = sortBranchesByDistance(BRANCHES, null);
  assert.equal(unsorted[0].distanceKm, null);
  assert.equal(unsorted[0].branch.id, elHadjar.id);
});

test('pickRandomCombo filters out items unavailable in the specified branchId', () => {
  const [b1, b2] = BRANCHES;
  // Make the first burger available in b1 ONLY, unavailable in b2
  const firstBurger = DEFAULT_MENU.find((m) => m.cat === 'burger')!;
  const menuForTest = DEFAULT_MENU.map((item) =>
    item.cat !== 'drinks' && item.id !== firstBurger.id
      ? { ...item, available: false }
      : item.id === firstBurger.id
        ? { ...item, available: true, branchAvailability: { [b1.id]: true, [b2.id]: false } }
        : item
  );

  const comboB1 = pickRandomCombo(menuForTest, MENU_CATEGORIES, 'auto', new Set(), b1.id);
  assert.ok(comboB1.meals.some((m) => m.id === firstBurger.id));

  const comboB2 = pickRandomCombo(menuForTest, MENU_CATEGORIES, 'auto', new Set(), b2.id);
  assert.equal(comboB2.meals.length, 0);
  assert.ok(comboB2.meals.every((m) => isItemAvailableInBranch(m, b2.id)));
});
