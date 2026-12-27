import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MENU, MENU_CATEGORIES } from '../data/menu';
import { MASCOT_REACTIONS, buildMascotReaction, resetReactionBags } from '../data/mascotReactions';
import {
  buildCartLines,
  calculateSubtotal,
  isValidDrinkSize,
} from './cart';
import {
  appendRandomBatch,
  buildRandomBatchViews,
  mergeCartWithBatches,
  pickRandomCombo,
  pruneDeletedItemFromBatches,
  removeRandomBatch,
  removeRandomBatchItem,
  updateRandomBatchItemQty,
} from './randomPicker';

test('pickRandomCombo picks requested meal count from distinct categories plus a valid <=1L drink', () => {
  for (let i = 0; i < 20; i++) {
    const auto = pickRandomCombo(DEFAULT_MENU, MENU_CATEGORIES, 'auto');
    assert.ok(auto.meals.length >= 1 && auto.meals.length <= 4, `Auto count out of range: ${auto.meals.length}`);
    assert.ok(auto.drink && isValidDrinkSize(auto.drink), 'Expected valid <= 1L drink');
    const uniqueCats = new Set(auto.meals.map((m) => m.cat));
    assert.equal(uniqueCats.size, auto.meals.length, 'Expected each auto meal from a distinct category');
  }

  const five = pickRandomCombo(DEFAULT_MENU, MENU_CATEGORIES, 5);
  assert.equal(five.meals.length, 5);
  assert.equal(new Set(five.meals.map((m) => m.cat)).size, 5);
  assert.ok(five.drink && five.drink.cat === 'drinks' && isValidDrinkSize(five.drink));

  const exclude = new Set([...five.meals.map((m) => m.id), five.drink!.id]);
  const reroll = pickRandomCombo(DEFAULT_MENU, MENU_CATEGORIES, 3, exclude);
  assert.equal(reroll.meals.length, 3);
  assert.ok(reroll.meals.every((m) => !exclude.has(m.id)), 'Reroll should avoid previous roll items');
  assert.ok(reroll.drink && !exclude.has(reroll.drink.id), 'Reroll should pick a fresh drink');
});

test('random cart batches stack separately and sum accurately with regular cart items', () => {
  const burger = DEFAULT_MENU.find((m) => m.cat === 'burger')!;
  const pizza = DEFAULT_MENU.find((m) => m.cat === 'pizza_rouge')!;
  const drink = DEFAULT_MENU.find((m) => m.cat === 'drinks' && isValidDrinkSize(m))!;

  let batches = appendRandomBatch([], [burger, drink]);
  batches = appendRandomBatch(batches, [pizza, drink]); // shared drink should still stack separately

  assert.equal(batches.length, 2);
  assert.equal(batches[0].number, 1);
  assert.equal(batches[1].number, 2);

  const regularCart = { [pizza.id]: 1 };
  const merged = mergeCartWithBatches(regularCart, batches);
  assert.equal(merged[drink.id], 2);
  assert.equal(merged[pizza.id], 2);
  assert.equal(merged[burger.id], 1);

  const views = buildRandomBatchViews(DEFAULT_MENU, batches);
  const regularSubtotal = calculateSubtotal(buildCartLines(DEFAULT_MENU, regularCart));
  const batchesSubtotal = views.reduce((sum, v) => sum + v.subtotal, 0);
  const combinedSubtotal = calculateSubtotal(buildCartLines(DEFAULT_MENU, merged));
  assert.equal(combinedSubtotal, regularSubtotal + batchesSubtotal);

  // Increment item in batch 1 and verify batch 2 stays untouched
  batches = updateRandomBatchItemQty(batches, batches[0].batchId, burger.id, 1);
  assert.equal(batches[0].items.find((i) => i.id === burger.id)?.qty, 2);
  assert.equal(batches[1].items.length, 2);

  // Remove both items from batch 1 -> batch 1 removed automatically, batch 2 remains
  batches = removeRandomBatchItem(batches, batches[0].batchId, burger.id);
  batches = removeRandomBatchItem(batches, batches[0].batchId, drink.id);
  assert.equal(batches.length, 1);
  assert.equal(batches[0].number, 2);

  // Prune deleted item and remove remaining batch
  batches = pruneDeletedItemFromBatches(batches, pizza.id);
  assert.equal(batches[0].items.length, 1);
  batches = removeRandomBatch(batches, batches[0].batchId);
  assert.equal(batches.length, 0);
});

test('mascot random_pick shuffle bag visits all 16 unique phrases before repeating', () => {
  resetReactionBags();
  const seen = new Set<string>();
  const total = MASCOT_REACTIONS.randomPick.length;
  assert.equal(total, 16);
  for (let i = 0; i < total; i++) {
    const reaction = buildMascotReaction({
      type: 'random_pick',
      seq: i + 1,
      mealNames: ['MEAL_X'],
      drinkName: 'DRINK_Y',
    });
    seen.add(reaction.text);
  }
  assert.equal(seen.size, total, 'Expected all 16 random_pick reactions to be unique in one bag cycle');
});

test('mascot add_item and open_cart name the exact meal and adapt to cart state', () => {
  resetReactionBags();
  const burger = DEFAULT_MENU.find((m) => m.cat === 'burger');
  assert.ok(burger);

  const addReaction = buildMascotReaction({
    type: 'add_item',
    seq: 1,
    item: burger,
    categoryGroup: 'burgers',
  });
  assert.ok(addReaction.text.includes(burger.ar), `Expected reaction "${addReaction.text}" to mention "${burger.ar}"`);

  const emptyCartReaction = buildMascotReaction({
    type: 'open_cart',
    seq: 2,
    cartCount: 0,
  });
  assert.ok(emptyCartReaction.text.length > 0);

  const smallCartReaction = buildMascotReaction({
    type: 'open_cart',
    seq: 3,
    cartCount: 1,
    sampleItemName: burger.ar,
  });
  assert.ok(smallCartReaction.text.includes(burger.ar));

  const bigCartReaction = buildMascotReaction({
    type: 'open_cart',
    seq: 4,
    cartCount: 4,
    sampleItemName: burger.ar,
  });
  assert.ok(bigCartReaction.text.length > 0);

  const randomAddReaction = buildMascotReaction({
    type: 'random_add',
    seq: 5,
    itemNames: [burger.ar, 'كوكا كولا'],
  });
  assert.ok(randomAddReaction.text.length > 0);
});
