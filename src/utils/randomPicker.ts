import { CartLine, CartMap, CategoryId, MenuCategory, MenuItem, RandomCartBatch, RandomCartBatchView } from '../types/menu';
import { isValidDrinkSize } from './cart';
import { isItemAvailableInBranch } from './store';

export type RandomMealCountOption = 'auto' | 1 | 2 | 3 | 4 | 5;

export interface RandomComboResult {
  meals: MenuItem[];
  drink: MenuItem | null;
  targetMealCount: number;
}

const EXCLUDED_MAIN_MEAL_CATS = new Set<CategoryId>(['drinks', 'sauces', 'supplements', 'frites']);

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Picks random meals from distinct categories (avoiding drinks/sauces/supplements
 * for main meal slots when other categories exist) plus 1 random drink (<= 1L).
 * Prefers items not in `excludeIds` so rolling again yields fresh options.
 */
export function pickRandomCombo(
  menu: MenuItem[],
  categories: MenuCategory[],
  countOption: RandomMealCountOption = 'auto',
  excludeIds: Set<number> = new Set(),
  branchId?: string | null
): RandomComboResult {
  const availableMenu = menu.filter((item) => isItemAvailableInBranch(item, branchId));

  const targetMealCount =
    countOption === 'auto'
      ? Math.floor(Math.random() * 4) + 1 // 1, 2, 3, or 4 random meals
      : Math.max(1, Math.min(5, countOption));

  // Separate valid drinks (strictly <= 1L)
  const allDrinks = availableMenu.filter((item) => item.cat === 'drinks' && isValidDrinkSize(item));
  const freshDrinks = allDrinks.filter((item) => !excludeIds.has(item.id));
  const drinkPool = freshDrinks.length > 0 ? freshDrinks : allDrinks;
  const drink = drinkPool.length > 0 ? shuffleArray(drinkPool)[0] : null;

  // Group main meals by category
  const byCategory = new Map<CategoryId, MenuItem[]>();
  const fallbackFoodByCategory = new Map<CategoryId, MenuItem[]>();

  for (const item of availableMenu) {
    if (item.cat === 'drinks') continue;
    const targetMap = EXCLUDED_MAIN_MEAL_CATS.has(item.cat)
      ? fallbackFoodByCategory
      : byCategory;
    const list = targetMap.get(item.cat);
    if (list) list.push(item);
    else targetMap.set(item.cat, [item]);
  }

  const activeCategoryMap = byCategory.size > 0 ? byCategory : fallbackFoodByCategory;
  // Preserve category order lookup if needed, otherwise shuffle keys
  const availableCatIds = shuffleArray(
    categories
      .map((c) => c.id)
      .filter((id) => activeCategoryMap.has(id))
  );
  // Also include any category id present in menu items even if missing from categories array
  for (const id of activeCategoryMap.keys()) {
    if (!availableCatIds.includes(id)) availableCatIds.push(id);
  }

  const meals: MenuItem[] = [];
  const usedIds = new Set<number>();

  // Pass 1: one random meal per distinct category (preferring fresh items not in excludeIds)
  for (const catId of shuffleArray(availableCatIds)) {
    if (meals.length >= targetMealCount) break;
    const items = activeCategoryMap.get(catId) ?? [];
    if (items.length === 0) continue;
    const fresh = items.filter((item) => !excludeIds.has(item.id) && !usedIds.has(item.id));
    const pool = fresh.length > 0 ? fresh : items.filter((item) => !usedIds.has(item.id));
    if (pool.length === 0) continue;
    const chosen = shuffleArray(pool)[0];
    meals.push(chosen);
    usedIds.add(chosen.id);
  }

  // Pass 2: if requested count exceeds distinct categories, fill remaining from unused meals
  if (meals.length < targetMealCount) {
    const allRemaining = availableMenu.filter((item) => item.cat !== 'drinks' && !usedIds.has(item.id));
    const freshRemaining = allRemaining.filter((item) => !excludeIds.has(item.id));
    const fillerPool = shuffleArray(freshRemaining.length > 0 ? freshRemaining : allRemaining);
    for (const item of fillerPool) {
      if (meals.length >= targetMealCount) break;
      meals.push(item);
      usedIds.add(item.id);
    }
  }

  return { meals, drink, targetMealCount };
}

export function appendRandomBatch(
  batches: RandomCartBatch[],
  items: MenuItem[]
): RandomCartBatch[] {
  if (items.length === 0) return batches;
  const nextNumber =
    batches.length > 0 ? Math.max(...batches.map((b) => b.number)) + 1 : 1;
  const newBatch: RandomCartBatch = {
    batchId: `rb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    number: nextNumber,
    createdAt: new Date().toISOString(),
    items: items.map((item) => ({ id: item.id, qty: 1 })),
  };
  return [...batches, newBatch];
}

export function updateRandomBatchItemQty(
  batches: RandomCartBatch[],
  batchId: string,
  itemId: number,
  delta: number
): RandomCartBatch[] {
  return batches
    .map((batch) => {
      if (batch.batchId !== batchId) return batch;
      const items = batch.items
        .map((entry) =>
          entry.id === itemId ? { ...entry, qty: entry.qty + delta } : entry
        )
        .filter((entry) => entry.qty > 0);
      return { ...batch, items };
    })
    .filter((batch) => batch.items.length > 0);
}

export function removeRandomBatchItem(
  batches: RandomCartBatch[],
  batchId: string,
  itemId: number
): RandomCartBatch[] {
  return batches
    .map((batch) =>
      batch.batchId === batchId
        ? { ...batch, items: batch.items.filter((entry) => entry.id !== itemId) }
        : batch
    )
    .filter((batch) => batch.items.length > 0);
}

export function removeRandomBatch(
  batches: RandomCartBatch[],
  batchId: string
): RandomCartBatch[] {
  return batches.filter((batch) => batch.batchId !== batchId);
}

export function pruneDeletedItemFromBatches(
  batches: RandomCartBatch[],
  itemId: number
): RandomCartBatch[] {
  return batches
    .map((batch) => ({
      ...batch,
      items: batch.items.filter((entry) => entry.id !== itemId),
    }))
    .filter((batch) => batch.items.length > 0);
}

export function mergeCartWithBatches(
  regularCart: CartMap,
  batches: RandomCartBatch[]
): CartMap {
  const merged: CartMap = { ...regularCart };
  for (const batch of batches) {
    for (const entry of batch.items) {
      if (entry.qty > 0) {
        merged[entry.id] = (merged[entry.id] ?? 0) + entry.qty;
      }
    }
  }
  return merged;
}

export function buildRandomBatchViews(
  menu: MenuItem[],
  batches: RandomCartBatch[]
): RandomCartBatchView[] {
  const byId = new Map<number, MenuItem>();
  for (const item of menu) byId.set(item.id, item);

  return batches
    .map((batch) => {
      const lines: CartLine[] = [];
      let subtotal = 0;
      for (const entry of batch.items) {
        const item = byId.get(entry.id);
        if (!item || entry.qty <= 0) continue;
        lines.push({ ...item, qty: entry.qty });
        subtotal += item.price * entry.qty;
      }
      return {
        batchId: batch.batchId,
        number: batch.number,
        createdAt: batch.createdAt,
        lines,
        subtotal,
      };
    })
    .filter((view) => view.lines.length > 0);
}
