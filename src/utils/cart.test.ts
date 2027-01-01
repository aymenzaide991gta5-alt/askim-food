import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANCHES, DEFAULT_MENU, MENU_CATEGORIES } from '../data/menu';
import {
  SAUCE_OPTIONS,
  appendSauceNoteToAddress,
  buildCartLines,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateSubtotal,
  calculateTotal,
  extractSauceFromAddress,
  filterMenuItems,
  getTotalItemCount,
  isRestaurantOpen,
  isValidDrinkSize,
  toggleCategorySelection,
  validateOrderForm,
} from './cart';

test('cart calculations compute counts, subtotal, and minimum delivery total accurately', () => {
  const offer = DEFAULT_MENU[0];
  const drink = DEFAULT_MENU.find((m) => m.cat === 'drinks' && m.price === 100);
  assert.ok(offer);
  assert.ok(drink);

  const lines = buildCartLines(DEFAULT_MENU, { [offer.id]: 2, [drink.id]: 3 });
  assert.equal(getTotalItemCount(lines), 5);
  assert.equal(calculateSubtotal(lines), 2300);
  assert.equal(calculateTotal(2300), 2400);
  assert.equal(calculateTotal(0), 0);
});

test('all drinks in the menu are strictly 1L (1000ml) or smaller', () => {
  const drinks = DEFAULT_MENU.filter((item) => item.cat === 'drinks');
  assert.ok(drinks.length >= 8, 'Expected Algerian drinks catalog to be populated');
  for (const drink of drinks) {
    assert.equal(
      isValidDrinkSize(drink),
      true,
      `Drink "${drink.fr}" exceeds 1L or is missing volumeMl`
    );
    assert.ok(drink.volumeMl! <= 1000, `Drink "${drink.fr}" is over 1L (${drink.volumeMl}ml)`);
  }
});

test('real Instagram menu categories are present including offers and drinks', () => {
  const ids = new Set(MENU_CATEGORIES.map((c) => c.id));
  const required = [
    'offers',
    'petit_pain',
    'pain_maison',
    'panini',
    'grec',
    'egyptien',
    'sous_marin',
    'burger',
    'tacos_classic',
    'maxy_tacos',
    'crunchy_tacos',
    'crespy_tacos',
    'askim_tacos',
    'fajitas',
    'galette',
    'salade',
    'cheese_fries',
    'gratin',
    'panuzzo',
    'tasty_crousty',
    'crespy_fromage',
    'crespy_chicken',
    'pizza_rouge',
    'pizza_blanche',
    'souffle',
    'makloub',
    'frites',
    'supplements',
    'sauces',
    'drinks',
  ];
  for (const id of required) {
    assert.ok(ids.has(id as never), `Missing category ${id}`);
  }
});

test('order validation rejects empty cart or missing fields', () => {
  const validForm = { branch: 'الحجار', name: 'أحمد', phone: '0550112233', address: 'وسط المدينة' };
  assert.equal(validateOrderForm([], validForm).valid, false);

  const lines = buildCartLines(DEFAULT_MENU, { [DEFAULT_MENU[0].id]: 1 });
  assert.equal(validateOrderForm(lines, { ...validForm, branch: '' }).valid, false);
  assert.equal(validateOrderForm(lines, { ...validForm, name: '   ' }).valid, false);
  assert.equal(validateOrderForm(lines, { ...validForm, phone: '' }).valid, false);
  assert.equal(validateOrderForm(lines, { ...validForm, address: '' }).valid, false);
  assert.equal(validateOrderForm(lines, validForm).valid, true);
});

test('WhatsApp message and URL preserve the branch and phone endpoint', () => {
  const lines = buildCartLines(DEFAULT_MENU, { [DEFAULT_MENU[0].id]: 1 });
  const form = { branch: 'سيدي عمار', name: 'ياسين', phone: '0661223344', address: 'الحي الجامعي' };
  const msg = buildWhatsAppOrderMessage(lines, form);
  assert.ok(msg.includes('*طلب جديد - أشكيم فود*'));
  assert.ok(msg.includes('الفرع: سيدي عمار'));
  assert.ok(msg.includes('1000 دج'));
  assert.ok(msg.includes('1100 دج'));

  const url = buildWhatsAppUrl(lines, form);
  assert.ok(url.startsWith('https://wa.me/213557005094?text='));
});

test('restaurant open hours check matches 11:00 to 22:00 Algiers schedule', () => {
  assert.equal(isRestaurantOpen(10), false);
  assert.equal(isRestaurantOpen(11), true);
  assert.equal(isRestaurantOpen(18), true);
  assert.equal(isRestaurantOpen(21), true);
  assert.equal(isRestaurantOpen(22), false);
});

test('filtering works by group, multi-select categories, toggle helper, and search query', () => {
  const ifriResults = filterMenuItems(DEFAULT_MENU, MENU_CATEGORIES, 'all', [], 'ifri');
  assert.equal(ifriResults.length, 2);
  assert.ok(ifriResults.every((i) => i.cat === 'drinks'));

  const burgerResults = filterMenuItems(DEFAULT_MENU, MENU_CATEGORIES, 'all', ['burger'], '');
  assert.equal(burgerResults.length, 15);
  assert.equal(burgerResults.find((i) => i.fr === 'ASKIM BURGER')?.price, 700);

  let sel: string[] = [];
  sel = toggleCategorySelection(sel, 'burger');
  sel = toggleCategorySelection(sel, 'drinks');
  assert.deepEqual(sel, ['burger', 'drinks']);
  const multiResults = filterMenuItems(DEFAULT_MENU, MENU_CATEGORIES, 'all', sel, '');
  assert.equal(multiResults.length, 25);

  // Clicking an already-selected category removes it
  sel = toggleCategorySelection(sel, 'burger');
  assert.deepEqual(sel, ['drinks']);
  sel = toggleCategorySelection(sel, 'drinks');
  assert.deepEqual(sel, []);
});

test('non-offer default menu items have empty img for ? placeholder and branches have exact verified coordinates', () => {
  const nonOffers = DEFAULT_MENU.filter((item) => item.cat !== 'offers');
  assert.ok(nonOffers.every((item) => item.img === ''), 'Expected non-offer items to start with empty img');
  assert.ok(BRANCHES.length >= 2);
  const elHadjar = BRANCHES.find((b) => b.id === 'elhadjar');
  assert.ok(elHadjar?.location);
  assert.ok(Math.abs(elHadjar.location.lat - 36.798662) < 0.0002, 'El Hadjar must match Plus Code QPXP+FW8');
  assert.ok(Math.abs(elHadjar.location.lng - 7.737328) < 0.0002, 'El Hadjar must match Plus Code QPXP+FW8');
  const sidiAmmar = BRANCHES.find((b) => b.id === 'sidiammar');
  assert.ok(sidiAmmar?.location);
  assert.ok(Math.abs(sidiAmmar.location.lat - 36.8175) < 0.001, 'Sidi Amar must match municipality coords');
  assert.ok(Math.abs(sidiAmmar.location.lng - 7.71778) < 0.001, 'Sidi Amar must match municipality coords');
});

test('WhatsApp message omits أدنى and appends Google Maps pin URL when location is provided', () => {
  const lines = buildCartLines(DEFAULT_MENU, { [DEFAULT_MENU[0].id]: 1 });
  const form = {
    branch: 'الحجار',
    name: 'أمين',
    phone: '0550334455',
    address: 'حي الريم',
    location: { lat: 36.801234, lng: 7.734567 },
  };
  const msg = buildWhatsAppOrderMessage(lines, form);
  assert.ok(msg.includes('تكلفة التوصيل:'));
  assert.ok(msg.includes('المجموع الإجمالي:'));
  assert.equal(msg.includes('أدنى'), false, 'Expected WhatsApp message not to contain أدنى');
  assert.ok(
    msg.includes('https://www.google.com/maps?q=36.801234,7.734567'),
    'Expected Google Maps coordinate link in WhatsApp order message'
  );
});

test('all 3 hero offers have distinct images and valid prices', () => {
  const offers = DEFAULT_MENU.filter((item) => item.cat === 'offers');
  assert.equal(offers.length, 3);
  const uniqueImages = new Set(offers.map((o) => o.img));
  assert.equal(uniqueImages.size, 3, 'Expected each offer to use a distinct photo');
  assert.ok(offers.every((o) => o.price > 0));
  assert.ok(offers[1].img.includes('offer_crispy_box_two_'));
  assert.ok(offers[2].img.includes('offer_family_crispy_box_'));
});

test('mascot shuffle bags visit ALL 100 unique phrases (20 / 15 / 15 / 50) without skipping or early repeats', async () => {
  const {
    MASCOT_PHRASES,
    SECRET_RECIPE_PUNCHLINE,
    SECRET_RECIPE_SETUP,
    getTotalPhraseCount,
    pickRandomPhrase,
    resetPhraseDecks,
  } = await import('../data/mascotPhrases');
  assert.equal(MASCOT_PHRASES.onClick.length, 20);
  assert.equal(MASCOT_PHRASES.onIdle.length, 15);
  assert.equal(MASCOT_PHRASES.onLoad.length, 15);
  assert.equal(MASCOT_PHRASES.randomTalk.length, 50);
  assert.equal(getTotalPhraseCount(), 100);

  resetPhraseDecks();
  for (const cat of ['onClick', 'onIdle', 'onLoad', 'randomTalk'] as const) {
    const expectedCount = MASCOT_PHRASES[cat].length;
    const seen = new Set<string>();
    for (let i = 0; i < expectedCount; i++) {
      seen.add(pickRandomPhrase(cat).text);
    }
    assert.equal(
      seen.size,
      expectedCount,
      `Expected shuffle bag for "${cat}" to visit all ${expectedCount} unique phrases in one cycle`
    );
  }

  const secretPhrase = MASCOT_PHRASES.onClick.find((p) => p.fx === 'secret-recipe');
  assert.ok(secretPhrase, 'Expected secret-recipe phrase in onClick');
  assert.equal(secretPhrase?.setupText, SECRET_RECIPE_SETUP);
  assert.equal(secretPhrase?.punchlineText, SECRET_RECIPE_PUNCHLINE);
});

test('newly added empty categories remain visible in the menu, when selected in Filter, and on category name search', async () => {
  const { getVisibleCategories } = await import('./cart');
  const customCategories = [
    ...MENU_CATEGORIES,
    { id: 'cat_crepes', ar: 'كريب مالح', fr: 'CRÊPE SALÉE', image: '', group: 'extras' as const },
    { id: 'cat_waffles', ar: 'وافل', fr: 'GAUFFRES', image: '', group: 'extras' as const },
  ];

  // Unfiltered view includes all categories including newly added empty ones
  const allFiltered = filterMenuItems(DEFAULT_MENU, customCategories, 'all', [], '');
  const allSections = getVisibleCategories(customCategories, allFiltered, 'all', [], '');
  assert.ok(allSections.some((s) => s.category.id === 'cat_crepes' && s.items.length === 0));
  assert.ok(allSections.some((s) => s.category.id === 'cat_waffles' && s.items.length === 0));

  // Selecting an empty custom category in the Filter panel shows it instead of empty results
  const selectedFiltered = filterMenuItems(DEFAULT_MENU, customCategories, 'all', ['cat_crepes'], '');
  const selectedSections = getVisibleCategories(customCategories, selectedFiltered, 'all', ['cat_crepes'], '');
  assert.equal(selectedSections.length, 1);
  assert.equal(selectedSections[0].category.id, 'cat_crepes');
  assert.equal(selectedSections[0].items.length, 0);

  // Searching by custom category name shows it too
  const searchFiltered = filterMenuItems(DEFAULT_MENU, customCategories, 'all', [], 'كريب مالح');
  const searchSections = getVisibleCategories(customCategories, searchFiltered, 'all', [], 'كريب مالح');
  assert.ok(searchSections.some((s) => s.category.id === 'cat_crepes'));
});

test('optional spicy and mayonnaise selector formats WhatsApp messages and round-trips inside 240-char address cap', () => {
  const lines = buildCartLines(DEFAULT_MENU, { [DEFAULT_MENU[0].id]: 1 });
  const baseForm = { branch: 'الحجار', name: 'سامي', phone: '0550112233', address: 'حي 500 مسكن' };

  assert.equal(SAUCE_OPTIONS.length, 4);

  // When unselected, WhatsApp message omits the line
  const plainMsg = buildWhatsAppOrderMessage(lines, baseForm);
  assert.equal(plainMsg.includes('الحار والمايونيز'), false);

  for (const opt of SAUCE_OPTIONS) {
    const msg = buildWhatsAppOrderMessage(lines, { ...baseForm, saucePreference: opt.id });
    assert.ok(msg.includes(`الحار والمايونيز: ${opt.label}`), `Missing sauce label for ${opt.id}`);

    const stored = appendSauceNoteToAddress(baseForm.address, opt.id);
    assert.ok(stored.length <= 240);
    const parsed = extractSauceFromAddress(stored);
    assert.equal(parsed.cleanAddress, 'حي 500 مسكن');
    assert.equal(parsed.sauceLabel, opt.shortLabel);
  }

  // Long addresses still stay within PostgreSQL 240-char limit with tag preserved
  const longAddr = 'أ'.repeat(240);
  const capped = appendSauceNoteToAddress(longAddr, 'both');
  assert.ok(capped.length <= 240);
  assert.equal(extractSauceFromAddress(capped).sauceLabel, 'حار + مايونيز');
});




