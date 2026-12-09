import test from 'node:test';
import assert from 'node:assert/strict';
import type { Category, MenuItem } from '../types/menu';
import {
  buildPhoneHref,
  buildWhatsAppUrl,
  extractErrorMessage,
  formatPrice,
  getActiveOffers,
  getCategoryItems,
  getVisibleCategoriesWithCounts,
  isOfferActive,
  isOfferExpired,
  reorderList,
  sanitizeExternalUrl,
  shouldFetchRemoteMenu,
  validateCategoryInput,
  validateItemInput,
} from './menuLogic';

const sampleCategories: Category[] = [
  { id: 'c1', name: 'المشويات', icon: 'flame', sort_order: 1, is_visible: true },
  { id: 'c2', name: 'المقبلات', icon: 'salad', sort_order: 0, is_visible: true },
  { id: 'c3', name: 'مخفي', icon: 'utensils', sort_order: 2, is_visible: false },
];

const baseItem = (overrides: Partial<MenuItem>): MenuItem => ({
  id: 'i1',
  category_id: 'c1',
  name: 'طبق اختبار',
  description: 'وصف',
  price: 100,
  image_url: null,
  is_visible: true,
  is_available: true,
  is_featured: false,
  is_offer: false,
  offer_price: null,
  offer_expires_at: null,
  sort_order: 0,
  ...overrides,
});

test('isOfferActive checks visibility, availability, price discount, and expiry', () => {
  const now = Date.parse('2026-12-10T12:00:00.000Z');
  assert.equal(
    isOfferActive(
      baseItem({
        is_offer: true,
        offer_price: 80,
        offer_expires_at: '2026-12-11T12:00:00.000Z',
      }),
      now,
    ),
    true,
  );
  // Expired offer
  assert.equal(
    isOfferActive(
      baseItem({
        is_offer: true,
        offer_price: 80,
        offer_expires_at: '2026-12-10T11:59:59.000Z',
      }),
      now,
    ),
    false,
  );
  assert.equal(
    isOfferExpired(
      baseItem({
        is_offer: true,
        offer_price: 80,
        offer_expires_at: '2026-12-10T11:59:59.000Z',
      }),
      now,
    ),
    true,
  );
  // Offer price >= original price is rejected
  assert.equal(
    isOfferActive(baseItem({ is_offer: true, offer_price: 100 }), now),
    false,
  );
  // Unavailable or hidden item is excluded
  assert.equal(
    isOfferActive(baseItem({ is_offer: true, offer_price: 75, is_available: false }), now),
    false,
  );
  assert.equal(
    isOfferActive(baseItem({ is_offer: true, offer_price: 75, is_visible: false }), now),
    false,
  );
});

test('getActiveOffers excludes items in hidden categories', () => {
  const now = Date.parse('2026-12-10T12:00:00.000Z');
  const items: MenuItem[] = [
    baseItem({ id: 'a', category_id: 'c1', is_offer: true, offer_price: 70 }),
    baseItem({ id: 'b', category_id: 'c3', is_offer: true, offer_price: 60 }),
  ];
  const offers = getActiveOffers(sampleCategories, items, now);
  assert.deepEqual(
    offers.map((o) => o.id),
    ['a'],
  );
});

test('getVisibleCategoriesWithCounts sorts by sort_order and counts visible items only', () => {
  const items: MenuItem[] = [
    baseItem({ id: '1', category_id: 'c1', is_visible: true }),
    baseItem({ id: '2', category_id: 'c1', is_visible: false }),
    baseItem({ id: '3', category_id: 'c2', is_visible: true }),
  ];
  const result = getVisibleCategoriesWithCounts(sampleCategories, items);
  assert.deepEqual(
    result.map((r) => [r.category.id, r.itemCount]),
    [
      ['c2', 1],
      ['c1', 1],
    ],
  );
});

test('getCategoryItems sorts by sort_order then featured status', () => {
  const items: MenuItem[] = [
    baseItem({ id: 'x', category_id: 'c1', sort_order: 2, is_featured: true }),
    baseItem({ id: 'y', category_id: 'c1', sort_order: 0, is_featured: false }),
    baseItem({ id: 'z', category_id: 'c1', sort_order: 0, is_featured: true }),
  ];
  const result = getCategoryItems(items, 'c1');
  assert.deepEqual(
    result.map((i) => i.id),
    ['z', 'y', 'x'],
  );
});

test('reorderList swaps entries immutably and normalizes sort_order', () => {
  const ordered = reorderList(
    [
      { id: '1', sort_order: 0 },
      { id: '2', sort_order: 1 },
      { id: '3', sort_order: 2 },
    ],
    2,
    'up',
  );
  assert.deepEqual(
    ordered.map((x) => [x.id, x.sort_order]),
    [
      ['1', 0],
      ['3', 1],
      ['2', 2],
    ],
  );
});

test('URL sanitization blocks javascript: and builds safe WhatsApp/tel links', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl('facebook.com/mycafe'), 'https://facebook.com/mycafe');
  assert.equal(buildWhatsAppUrl('+20 100 123 4567'), 'https://wa.me/201001234567');
  assert.equal(buildPhoneHref('0100-123-4567'), 'tel:01001234567');
});

test('validation helpers catch missing fields and invalid offer prices', () => {
  assert.ok(validateCategoryInput('   '));
  assert.equal(validateCategoryInput('المشروبات'), null);
  assert.ok(
    validateItemInput({
      name: 'برجر',
      category_id: 'c1',
      price: 100,
      is_offer: true,
      offer_price: 120,
      offer_expires_at: null,
    }),
  );
  assert.equal(
    validateItemInput({
      name: 'برجر',
      category_id: 'c1',
      price: 100,
      is_offer: true,
      offer_price: 85,
      offer_expires_at: null,
    }),
    null,
  );
});

test('shouldFetchRemoteMenu avoids redundant fetches when cached version matches', () => {
  assert.equal(shouldFetchRemoteMenu({ cachedVersion: 4, remoteVersion: 4, isOnline: true }), false);
  assert.equal(shouldFetchRemoteMenu({ cachedVersion: 4, remoteVersion: 5, isOnline: true }), true);
  assert.equal(shouldFetchRemoteMenu({ cachedVersion: null, remoteVersion: 4, isOnline: true }), true);
  assert.equal(shouldFetchRemoteMenu({ cachedVersion: 4, remoteVersion: 5, isOnline: false }), false);
});

test('formatPrice handles decimals and currency cleanly', () => {
  assert.equal(formatPrice(120, 'ج.م'), '120 ج.م');
  assert.equal(formatPrice(120.5, 'ر.س'), '120.50 ر.س');
});

test('extractErrorMessage handles Error instances and Supabase PostgrestError objects', () => {
  assert.equal(extractErrorMessage(new Error('network down'), 'fallback'), 'network down');
  assert.ok(
    extractErrorMessage({ code: '42501', message: 'new row violates row-level security policy' }, 'fallback').includes(
      'admin_profiles',
    ),
  );
  assert.equal(
    extractErrorMessage({ code: 'PGRST116', message: 'Cannot coerce' }, 'fallback'),
    'Cannot coerce (PGRST116)',
  );
  assert.equal(extractErrorMessage(null, 'fallback'), 'fallback');
});
