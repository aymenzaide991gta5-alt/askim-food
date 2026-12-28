import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_QTY_PER_ITEM,
  MAX_UNIT_PRICE_DZD,
  isSafeObjectKey,
  isValidCoordinates,
  isValidPhoneNumber,
  sanitizeCartMap,
  sanitizeDigitsOnly,
  sanitizeExternalUrl,
  sanitizeImageSrc,
  sanitizeMenuList,
  sanitizeOrderRecord,
  sanitizePlainText,
  sanitizePrice,
  sanitizeQuantity,
  sanitizeTelHref,
  stripSensitiveSettings,
  timingSafeEqualStrings,
} from './security';
import { buildWhatsAppOrderMessage, buildWhatsAppUrl, validateOrderForm } from './cart';
import { normalizeStoreSettings } from './store';
import type { CartLine, OrderRecord, StoreSettings } from '../types/menu';

const SAMPLE_LINES: CartLine[] = [
  { id: 1, cat: 'burger', ar: 'برغر', fr: 'Burger', price: 300, img: '', qty: 2 },
];

test('XSS URL sanitization blocks javascript, vbscript, data HTML, SVG, and protocol-relative URLs', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalUrl('JAVASCRIPT:alert(document.cookie)'), '');
  assert.equal(sanitizeExternalUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeExternalUrl('//evil.example/payload'), '');
  assert.equal(
    sanitizeExternalUrl('https://www.google.com/maps?q=36.798,7.737'),
    'https://www.google.com/maps?q=36.798,7.737'
  );
  assert.equal(sanitizeExternalUrl('/assets/menu/burger.jpg'), '/assets/menu/burger.jpg');

  // SVG data URLs must be rejected for images
  assert.equal(sanitizeImageSrc('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+'), '');
  assert.equal(sanitizeImageSrc('data:image/svg+xml,<svg onload=alert(1)>'), '');
  assert.equal(sanitizeImageSrc('javascript:alert(1)'), '');
  assert.equal(sanitizeImageSrc('data:image/webp;base64,UklGRh4AAABXRUJQVlA4'), 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4');
  assert.equal(sanitizeImageSrc('https://example.com/photo.jpg'), 'https://example.com/photo.jpg');
});

test('tel: and WhatsApp sanitizers strip injection characters', () => {
  assert.equal(sanitizeTelHref('0655-71-75-23'), 'tel:0655-71-75-23');
  assert.equal(sanitizeTelHref('javascript:alert(1)'), '');
  assert.equal(sanitizeDigitsOnly('+213 557 005 094', ''), '213557005094');
  assert.equal(sanitizeDigitsOnly('+213 557 005 094abc', ''), '');

  const url = buildWhatsAppUrl(
    SAMPLE_LINES,
    { name: 'أحمد', phone: '0555123456', address: 'عنابة', branch: 'الحجار' },
    '213557005094"><script>alert(1)</script>',
    100
  );
  assert.ok(url.startsWith('https://wa.me/213557005094?text='));
  assert.ok(!url.includes('<script>'));
});

test('Prototype pollution keys are rejected across objects and carts', () => {
  assert.equal(isSafeObjectKey('__proto__'), false);
  assert.equal(isSafeObjectKey('constructor'), false);
  assert.equal(isSafeObjectKey('prototype'), false);
  assert.equal(isSafeObjectKey('elhadjar'), true);

  const maliciousCart = JSON.parse('{"1": 2, "2": 9999, "3": -5, "__proto__": 1, "constructor": 2}');
  const cleanCart = sanitizeCartMap(maliciousCart);
  assert.equal(cleanCart[1], 2);
  assert.equal(cleanCart[2], MAX_QTY_PER_ITEM);
  assert.equal(cleanCart[3], undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(cleanCart, '__proto__'), false);

  const cleanSettings = normalizeStoreSettings({
    whatsappNumber: '213557005094',
    deliveryFee: -500,
    openTime: '11:00',
    closeTime: '22:00',
    mode: 'auto',
    reason: 'x'.repeat(500),
    branchOverrides: JSON.parse('{"__proto__":{"mode":"closed"},"elhadjar":{"mode":"open","reason":"ok"}}'),
  });
  assert.equal(cleanSettings.deliveryFee, 100);
  assert.ok(cleanSettings.reason.length <= 200);
  const overrides = cleanSettings.branchOverrides ?? {};
  assert.equal(Object.prototype.hasOwnProperty.call(overrides, '__proto__'), false);
  assert.equal(overrides.elhadjar?.mode, 'open');
});

test('Price and quantity tampering are blocked and order totals are strictly recomputed', () => {
  assert.equal(sanitizePrice(-100), 0);
  assert.equal(sanitizePrice(Number.NaN), 0);
  assert.equal(sanitizePrice(Number.POSITIVE_INFINITY), 0);
  assert.equal(sanitizePrice(99_999_999), MAX_UNIT_PRICE_DZD);
  assert.equal(sanitizePrice(450.6), 451);

  assert.equal(sanitizeQuantity(0), 0);
  assert.equal(sanitizeQuantity(-10), 0);
  assert.equal(sanitizeQuantity(1.9), 1);
  assert.equal(sanitizeQuantity(5000), MAX_QTY_PER_ITEM);

  const menu = sanitizeMenuList(
    [
      {
        id: 1,
        cat: 'burger',
        ar: 'تشيز برغر',
        fr: 'Cheese Burger',
        price: 250,
        img: 'javascript:alert(1)',
        available: true,
        branchAvailability: JSON.parse('{"__proto__":false,"elhadjar":true}'),
      },
      {
        id: 2,
        cat: 'burger',
        ar: 'وجبة متلاعب بها',
        fr: 'Tampered',
        price: -250,
        img: '',
        available: true,
      },
    ],
    []
  );
  assert.equal(menu.length, 1);
  assert.equal(menu[0].price, 250);
  assert.equal(menu[0].img, '');
  assert.equal(Object.prototype.hasOwnProperty.call(menu[0].branchAvailability ?? {}, '__proto__'), false);

  const tamperedOrder: OrderRecord = {
    id: 'ord_tampered',
    createdAt: new Date().toISOString(),
    branchId: 'elhadjar',
    branchName: 'الحجار',
    customerName: 'أحمد\u0000<script>',
    customerPhone: '0555123456',
    address: 'حي النصر',
    items: [
      { id: 1, ar: 'برغر', fr: 'Burger', price: 300, qty: 2 },
      { id: 2, ar: 'طاكوس', fr: 'Tacos', price: -999, qty: 3 },
    ],
    subtotal: 1,
    deliveryFee: 150,
    total: 1,
  };
  const safeOrder = sanitizeOrderRecord(tamperedOrder);
  assert.equal(safeOrder.subtotal, 600);
  assert.equal(safeOrder.deliveryFee, 150);
  assert.equal(safeOrder.total, 750);
  assert.ok(!safeOrder.customerName.includes('\u0000'));
});

test('Sensitive admin password is stripped before client state/storage caching', () => {
  const settings: StoreSettings = {
    whatsappNumber: '213557005094',
    deliveryFee: 100,
    openTime: '11:00',
    closeTime: '22:00',
    mode: 'auto',
    reason: '',
    adminPassword: 'super-secret-password',
    branchOverrides: {},
  };
  const publicOnly = stripSensitiveSettings(settings);
  assert.equal('adminPassword' in publicOnly, false);
});

test('timingSafeEqualStrings, plain text cap, coordinates, and phone validation', () => {
  assert.equal(timingSafeEqualStrings('askim.food', 'askim.food'), true);
  assert.equal(timingSafeEqualStrings('askim.food', 'askim.foox'), false);
  assert.equal(timingSafeEqualStrings('short', 'much-longer'), false);

  assert.equal(sanitizePlainText('hello\u0007world', 5), 'hello');
  assert.equal(isValidCoordinates({ lat: 36.798662, lng: 7.737328 }), true);
  assert.equal(isValidCoordinates({ lat: 999, lng: 7.7 }), false);
  assert.equal(isValidPhoneNumber('0555123456'), true);
  assert.equal(isValidPhoneNumber('123'), false);

  const invalidRes = validateOrderForm(SAMPLE_LINES, {
    name: 'أحمد',
    phone: 'abc',
    address: 'عنابة',
    branch: 'الحجار',
  });
  assert.equal(invalidRes.valid, false);
  assert.ok(invalidRes.error?.includes('رقم هاتف'));

  const msg = buildWhatsAppOrderMessage(
    SAMPLE_LINES,
    { name: 'أحمد', phone: '0555123456', address: 'عنابة', branch: 'الحجار', location: { lat: 999, lng: 999 } },
    100
  );
  assert.ok(msg.includes('المجموع الفرعي: 600 دج'));
  assert.ok(msg.includes('المجموع الإجمالي: 700 دج'));
  assert.ok(!msg.includes('999'));
});
