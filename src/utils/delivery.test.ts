import test from 'node:test';
import assert from 'node:assert/strict';
import { BRANCHES, DEFAULT_MENU } from '../data/menu';
import { ANNABA_ZONE_SEEDS, DEFAULT_DELIVERY_ZONES, DEFAULT_WILAYAS, DEFAULT_WILAYA_ID } from '../data/delivery';
import {
  cloneZonesForNewBranch,
  getBranchesForWilaya,
  getZonesForBranch,
  resolveDeliveryFee,
} from './delivery';
import { buildCartLines, buildWhatsAppOrderMessage, validateOrderForm } from './cart';

test('default Wilayas and Annaba seeded delivery zones cover all 17 municipalities across both branches', () => {
  assert.equal(DEFAULT_WILAYAS.length, 1);
  assert.equal(DEFAULT_WILAYAS[0].id, DEFAULT_WILAYA_ID);
  assert.equal(DEFAULT_WILAYAS[0].name, 'عنابة');
  assert.equal(ANNABA_ZONE_SEEDS.length, 17);
  assert.equal(DEFAULT_DELIVERY_ZONES.length, 34);

  const requiredNames = [
    'الحجار',
    'سيدي عمار',
    'الشعيبة',
    'البوني',
    'بوخضرة',
    'عنابة وسط',
    'سيدي سالم',
    'شابو',
    'سيدي عاشور',
    'برحال',
    'عين الباردة',
    'الحجار مركز',
    'واد العنب',
    'تريعات',
    'شطايبي',
    'سرايدي',
    'مناطق أخرى في عنابة',
  ];

  const elhadjarZones = getZonesForBranch(DEFAULT_DELIVERY_ZONES, 'elhadjar');
  const sidiammarZones = getZonesForBranch(DEFAULT_DELIVERY_ZONES, 'sidiammar');
  assert.equal(elhadjarZones.length, 17);
  assert.equal(sidiammarZones.length, 17);

  for (const name of requiredNames) {
    assert.ok(elhadjarZones.some((z) => z.name === name), `Missing ${name} for El Hadjar`);
    assert.ok(sidiammarZones.some((z) => z.name === name), `Missing ${name} for Sidi Amar`);
  }

  // Nearby vs farther pricing accuracy per branch
  const hadjarFromHadjar = elhadjarZones.find((z) => z.name === 'الحجار');
  const hadjarFromSidi = sidiammarZones.find((z) => z.name === 'الحجار');
  assert.ok(hadjarFromHadjar && hadjarFromSidi);
  assert.ok(hadjarFromHadjar.price < hadjarFromSidi.price);

  const chabiaFromSidi = sidiammarZones.find((z) => z.name === 'الشعيبة');
  const chabiaFromHadjar = elhadjarZones.find((z) => z.name === 'الشعيبة');
  assert.ok(chabiaFromSidi && chabiaFromHadjar);
  assert.ok(chabiaFromSidi.price < chabiaFromHadjar.price);
});

test('branch filtering by Wilaya and dynamic delivery fee resolution work accurately', () => {
  const customBranches = [
    ...BRANCHES,
    { ...BRANCHES[0], id: 'elbouni_new', name: 'فرع البوني', wilayaId: 'annaba' },
    { ...BRANCHES[0], id: 'eltarf_center', name: 'فرع الطارف', wilayaId: 'eltarf' },
  ];

  const annabaBranches = getBranchesForWilaya(customBranches, 'annaba');
  const eltarfBranches = getBranchesForWilaya(customBranches, 'eltarf');
  assert.equal(annabaBranches.length, 3);
  assert.equal(eltarfBranches.length, 1);
  assert.equal(eltarfBranches[0].id, 'eltarf_center');

  assert.equal(resolveDeliveryFee(DEFAULT_DELIVERY_ZONES, 'elhadjar', 'elhadjar__annaba_centre', 100), 250);
  assert.equal(resolveDeliveryFee(DEFAULT_DELIVERY_ZONES, 'elhadjar', 'elhadjar__chetaibi', 100), 600);
  assert.equal(resolveDeliveryFee(DEFAULT_DELIVERY_ZONES, 'sidiammar', 'sidiammar__chabia', 100), 100);
  // Mismatched branch/zone falls back cleanly
  assert.equal(resolveDeliveryFee(DEFAULT_DELIVERY_ZONES, 'sidiammar', 'elhadjar__chetaibi', 150), 150);
});

test('cloning zones for a newly added branch copies all existing Wilaya zones without duplicates', () => {
  const clonedAnnaba = cloneZonesForNewBranch('branch_bouchgouf', 'annaba', DEFAULT_DELIVERY_ZONES);
  assert.equal(clonedAnnaba.length, 17);
  assert.ok(clonedAnnaba.every((z) => z.branchId === 'branch_bouchgouf' && z.wilayaId === 'annaba'));

  // Re-running on a branch that already has zones produces nothing
  const duplicateAttempt = cloneZonesForNewBranch('branch_bouchgouf', 'annaba', [
    ...DEFAULT_DELIVERY_ZONES,
    ...clonedAnnaba,
  ]);
  assert.equal(duplicateAttempt.length, 0);

  // Unknown wilaya with no existing zones yields empty array until admin adds zones
  const clonedEmptyWilaya = cloneZonesForNewBranch('branch_guelma', 'guelma', DEFAULT_DELIVERY_ZONES);
  assert.equal(clonedEmptyWilaya.length, 0);
});

test('strict cart checkout validation requires Wilaya and Zone when enabled and builds complete WhatsApp text without أدنى', () => {
  const lines = buildCartLines(DEFAULT_MENU, { [DEFAULT_MENU[0].id]: 2 });
  const incomplete = {
    wilayaId: '',
    wilayaName: '',
    branch: 'الحجار',
    zoneId: '',
    zoneName: '',
    name: 'رامي',
    phone: '0550112233',
    address: 'حي 500 مسكن',
  };

  assert.equal(validateOrderForm(lines, incomplete, { requireWilaya: true, requireZone: true }).valid, false);
  assert.equal(
    validateOrderForm(lines, { ...incomplete, wilayaId: 'annaba', wilayaName: 'عنابة' }, { requireWilaya: true, requireZone: true }).valid,
    false
  );

  const complete = {
    wilayaId: 'annaba',
    wilayaName: 'عنابة',
    branch: 'الحجار',
    zoneId: 'elhadjar__annaba_centre',
    zoneName: 'عنابة وسط',
    name: 'رامي',
    phone: '0550112233',
    address: 'حي 500 مسكن',
  };
  assert.equal(validateOrderForm(lines, complete, { requireWilaya: true, requireZone: true }).valid, true);

  const msg = buildWhatsAppOrderMessage(lines, complete, 250);
  assert.ok(msg.includes('الولاية: عنابة'));
  assert.ok(msg.includes('الفرع: الحجار'));
  assert.ok(msg.includes('المنطقة: عنابة وسط'));
  assert.ok(msg.includes('تكلفة التوصيل: 250 دج'));
  assert.ok(msg.includes('المجموع الإجمالي: 2250 دج'));
  assert.equal(msg.includes('أدنى'), false);
});
