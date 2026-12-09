import type { Category, MenuItem, RestaurantSettings } from '../types/menu';

export function createEmptyRestaurantSettings(): RestaurantSettings {
  const now = new Date().toISOString();
  return {
    id: 1,
    name: '',
    address: '',
    currency: 'ج.م',
    logo_url: null,
    cover_url: null,
    facebook_url: '',
    instagram_url: '',
    whatsapp_number: '',
    phone_number: '',
    maps_url: '',
    menu_version: 1,
    published_at: now,
    updated_at: now,
  };
}

/**
 * Determines whether a menu item currently has an active, non-expired offer.
 */
export function isOfferActive(item: MenuItem, nowMs: number = Date.now()): boolean {
  if (!item.is_visible || !item.is_available || !item.is_offer) {
    return false;
  }
  if (item.offer_price === null || !Number.isFinite(item.offer_price)) {
    return false;
  }
  if (item.offer_price < 0 || item.offer_price >= item.price) {
    return false;
  }
  if (item.offer_expires_at) {
    const expiryMs = Date.parse(item.offer_expires_at);
    if (Number.isNaN(expiryMs) || expiryMs <= nowMs) {
      return false;
    }
  }
  return true;
}

/**
 * Checks if an offer has expired even if `is_offer` flag is still enabled in DB.
 */
export function isOfferExpired(item: MenuItem, nowMs: number = Date.now()): boolean {
  if (!item.is_offer || !item.offer_expires_at) {
    return false;
  }
  const expiryMs = Date.parse(item.offer_expires_at);
  return !Number.isNaN(expiryMs) && expiryMs <= nowMs;
}

/**
 * Returns visible categories sorted by sort_order with count of visible items.
 */
export function getVisibleCategoriesWithCounts(
  categories: Category[],
  items: MenuItem[],
): Array<{ category: Category; itemCount: number }> {
  const counts = new Map<string, number>();
  for (const item of items) {
    if (item.is_visible) {
      counts.set(item.category_id, (counts.get(item.category_id) ?? 0) + 1);
    }
  }

  return [...categories]
    .filter((cat) => cat.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((category) => ({
      category,
      itemCount: counts.get(category.id) ?? 0,
    }));
}

/**
 * Returns visible items belonging to a category, sorted by sort_order (featured first within equal order).
 */
export function getCategoryItems(items: MenuItem[], categoryId: string): MenuItem[] {
  return [...items]
    .filter((item) => item.category_id === categoryId && item.is_visible)
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) {
        return a.sort_order - b.sort_order;
      }
      if (a.is_featured !== b.is_featured) {
        return a.is_featured ? -1 : 1;
      }
      return a.name.localeCompare(b.name, 'ar');
    });
}

/**
 * Returns active offers belonging to visible categories.
 */
export function getActiveOffers(
  categories: Category[],
  items: MenuItem[],
  nowMs: number = Date.now(),
): MenuItem[] {
  const visibleCategoryIds = new Set(
    categories.filter((c) => c.is_visible).map((c) => c.id),
  );

  return [...items]
    .filter((item) => visibleCategoryIds.has(item.category_id) && isOfferActive(item, nowMs))
    .sort((a, b) => a.sort_order - b.sort_order);
}

/**
 * Formats a price cleanly using Arabic-friendly numeric grouping and currency.
 */
export function formatPrice(amount: number, currency: string = 'ج.م'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safeAmount % 1) > 0.001;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safeAmount);
  const trimmedCurrency = currency.trim();
  return trimmedCurrency ? `${formatted} ${trimmedCurrency}` : formatted;
}

/**
 * Immutable reordering helper for categories or items.
 */
export function reorderList<T extends { sort_order: number }>(
  list: T[],
  index: number,
  direction: 'up' | 'down',
): T[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || index >= list.length || targetIndex < 0 || targetIndex >= list.length) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(index, 1);
  copy.splice(targetIndex, 0, moved);
  return copy.map((entry, idx) => ({
    ...entry,
    sort_order: idx,
  }));
}

/**
 * Sanitizes external links to prevent javascript: / data: XSS payloads.
 */
export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a clean WhatsApp click-to-chat URL from a phone number or full wa.me link.
 */
export function buildWhatsAppUrl(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    return sanitizeExternalUrl(trimmed);
  }
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}`;
}

/**
 * Builds a safe tel: link from a phone string.
 */
export function buildPhoneHref(rawPhone: string): string | null {
  const cleaned = rawPhone.replace(/[^\d+]/g, '');
  if (cleaned.replace(/\+/g, '').length < 5) return null;
  return `tel:${cleaned}`;
}

/**
 * Validates category form input.
 */
export function validateCategoryInput(name: string): string | null {
  if (!name.trim()) {
    return 'يرجى إدخال اسم القسم.';
  }
  if (name.trim().length > 60) {
    return 'اسم القسم يجب ألا يتجاوز 60 حرفًا.';
  }
  return null;
}

/**
 * Validates item form input including optional offer rules.
 */
export function validateItemInput(input: {
  name: string;
  category_id: string;
  price: number;
  is_offer: boolean;
  offer_price: number | null;
  offer_expires_at: string | null;
}): string | null {
  if (!input.name.trim()) {
    return 'يرجى إدخال اسم الصنف.';
  }
  if (!input.category_id) {
    return 'يرجى اختيار القسم.';
  }
  if (!Number.isFinite(input.price) || input.price < 0) {
    return 'يرجى إدخال سعر صحيح.';
  }
  if (input.is_offer) {
    if (input.offer_price === null || !Number.isFinite(input.offer_price) || input.offer_price < 0) {
      return 'يرجى إدخال سعر العرض.';
    }
    if (input.offer_price >= input.price) {
      return 'سعر العرض يجب أن يكون أقل من السعر الأصلي.';
    }
    if (input.offer_expires_at && Number.isNaN(Date.parse(input.offer_expires_at))) {
      return 'تاريخ انتهاء العرض غير صالح.';
    }
  }
  return null;
}

/**
 * Determines whether the client should fetch full menu data from Supabase.
 */
export function shouldFetchRemoteMenu(params: {
  cachedVersion: number | null;
  remoteVersion: number | null;
  isOnline: boolean;
}): boolean {
  if (!params.isOnline) return false;
  if (params.cachedVersion === null) return true;
  if (params.remoteVersion === null) return true;
  return params.remoteVersion !== params.cachedVersion;
}

/**
 * Extracts a human-readable message from Error instances or Supabase PostgrestError objects.
 */
export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  if (err && typeof err === 'object') {
    const record = err as { code?: unknown; message?: unknown; details?: unknown };
    const code = typeof record.code === 'string' ? record.code : '';
    const message = typeof record.message === 'string' ? record.message.trim() : '';

    if (code === '42501' || message.toLowerCase().includes('row-level security')) {
      return 'تم رفض الحفظ بسبب صلاحيات الأمان (RLS). تأكد من إضافة حسابك في جدول admin_profiles.';
    }
    if (code === '23514' && message.includes('valid_offer_state')) {
      return 'سعر العرض غير صالح: يجب أن يكون أقل من السعر الأصلي.';
    }
    if (message) {
      return code ? `${message} (${code})` : message;
    }
  }
  return fallback;
}

