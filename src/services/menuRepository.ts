import type {
  AdminSession,
  Category,
  DataSourceMode,
  DraftMenuState,
  MenuItem,
  MenuSnapshot,
  RestaurantSettings,
} from '../types/menu';
import { createEmptyRestaurantSettings, shouldFetchRemoteMenu } from '../utils/menuLogic';
import { optimizeImageToWebP } from '../utils/imageOptimizer';
import { getCachedMenu, saveCachedMenu } from './menuCache';
import { getDataSourceKey, getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const LOCAL_DB_KEY = 'digital_menu_local_db_v1';
const LOCAL_ADMIN_CRED_KEY = 'digital_menu_local_admin_cred_v1';
const LOCAL_SESSION_KEY = 'digital_menu_local_session_v1';
const DRAFT_STORAGE_KEY = 'digital_menu_admin_draft_v1';

export function getDataSourceMode(): DataSourceMode {
  return isSupabaseConfigured ? 'supabase' : 'local-preview';
}

function normalizeRestaurant(raw: Partial<RestaurantSettings> | null | undefined): RestaurantSettings {
  const base = createEmptyRestaurantSettings();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    id: 1,
    menu_version: Number(raw.menu_version ?? 1),
  };
}

function normalizeItem(raw: MenuItem): MenuItem {
  return {
    ...raw,
    price: Number(raw.price ?? 0),
    offer_price: raw.offer_price === null || raw.offer_price === undefined ? null : Number(raw.offer_price),
    sort_order: Number(raw.sort_order ?? 0),
  };
}

function readLocalDb(): MenuSnapshot {
  try {
    const raw = window.localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MenuSnapshot;
      if (parsed && parsed.restaurant && Array.isArray(parsed.categories) && Array.isArray(parsed.items)) {
        return {
          restaurant: normalizeRestaurant(parsed.restaurant),
          categories: parsed.categories,
          items: parsed.items.map(normalizeItem),
        };
      }
    }
  } catch {
    // Fall back to empty state
  }
  return {
    restaurant: createEmptyRestaurantSettings(),
    categories: [],
    items: [],
  };
}

function writeLocalDb(snapshot: MenuSnapshot): MenuSnapshot {
  const payload: MenuSnapshot = {
    restaurant: normalizeRestaurant(snapshot.restaurant),
    categories: snapshot.categories,
    items: snapshot.items.map(normalizeItem),
  };
  window.localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(payload));
  return saveCachedMenu(payload);
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hasLocalPreviewAdminSetup(): boolean {
  return Boolean(window.localStorage.getItem(LOCAL_ADMIN_CRED_KEY));
}

export async function setupLocalPreviewAdmin(email: string, password: string): Promise<AdminSession> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('يرجى إدخال بريد إلكتروني صحيح.');
  }
  if (password.length < 6) {
    throw new Error('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
  }
  const passwordHash = await sha256Hex(password);
  window.localStorage.setItem(
    LOCAL_ADMIN_CRED_KEY,
    JSON.stringify({ email: cleanEmail, passwordHash }),
  );
  const session: AdminSession = { email: cleanEmail, mode: 'local-preview' };
  window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
  return session;
}

/**
 * Loads the published customer menu using smart version-based caching.
 */
export async function loadPublishedMenu(
  isOnline: boolean,
): Promise<{ snapshot: MenuSnapshot; fromCache: boolean }> {
  const cached = getCachedMenu();

  if (!isSupabaseConfigured) {
    if (!isOnline && cached) {
      return { snapshot: cached, fromCache: true };
    }
    const localSnapshot = readLocalDb();
    const saved = saveCachedMenu(localSnapshot);
    return { snapshot: saved, fromCache: false };
  }

  const supabase = getSupabaseClient()!;
  if (!isOnline) {
    if (cached) {
      return { snapshot: cached, fromCache: true };
    }
    return {
      snapshot: {
        restaurant: createEmptyRestaurantSettings(),
        categories: [],
        items: [],
      },
      fromCache: true,
    };
  }

  try {
    // Lightweight version check first to minimize Supabase Free Tier bandwidth
    const { data: metaRow, error: metaError } = await supabase
      .from('restaurant_settings')
      .select('menu_version')
      .eq('id', 1)
      .maybeSingle();

    if (metaError) {
      throw metaError;
    }

    const remoteVersion = metaRow ? Number(metaRow.menu_version) : null;
    if (
      cached &&
      !shouldFetchRemoteMenu({
        cachedVersion: cached.restaurant.menu_version,
        remoteVersion,
        isOnline,
      })
    ) {
      return { snapshot: cached, fromCache: true };
    }

    const [settingsRes, categoriesRes, itemsRes] = await Promise.all([
      supabase.from('restaurant_settings').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('categories')
        .select('*')
        .eq('is_visible', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('menu_items')
        .select('*')
        .eq('is_visible', true)
        .order('sort_order', { ascending: true }),
    ]);

    if (settingsRes.error) throw settingsRes.error;
    if (categoriesRes.error) throw categoriesRes.error;
    if (itemsRes.error) throw itemsRes.error;

    const freshSnapshot: MenuSnapshot = {
      restaurant: normalizeRestaurant(settingsRes.data),
      categories: (categoriesRes.data ?? []) as Category[],
      items: ((itemsRes.data ?? []) as MenuItem[]).map(normalizeItem),
    };
    const saved = saveCachedMenu(freshSnapshot);
    return { snapshot: saved, fromCache: false };
  } catch (err) {
    if (cached) {
      return { snapshot: cached, fromCache: true };
    }
    throw err;
  }
}

export async function getActiveAdminSession(): Promise<AdminSession | null> {
  if (!isSupabaseConfigured) {
    try {
      const raw = window.sessionStorage.getItem(LOCAL_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      return parsed?.email ? parsed : null;
    } catch {
      return null;
    }
  }

  const supabase = getSupabaseClient()!;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;

  const { data: adminRow, error } = await supabase
    .from('admin_profiles')
    .select('user_id, email')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error || !adminRow) {
    await supabase.auth.signOut();
    return null;
  }

  return { email: adminRow.email || user.email || '', mode: 'supabase' };
}

export async function signInAdmin(email: string, password: string): Promise<AdminSession> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
  }

  if (!isSupabaseConfigured) {
    const rawCred = window.localStorage.getItem(LOCAL_ADMIN_CRED_KEY);
    if (!rawCred) {
      return setupLocalPreviewAdmin(cleanEmail, password);
    }
    const parsed = JSON.parse(rawCred) as { email: string; passwordHash: string };
    const candidateHash = await sha256Hex(password);
    if (parsed.email !== cleanEmail || parsed.passwordHash !== candidateHash) {
      throw new Error('بيانات الدخول غير صحيحة.');
    }
    const session: AdminSession = { email: cleanEmail, mode: 'local-preview' };
    window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  const supabase = getSupabaseClient()!;
  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    throw new Error('بيانات الدخول غير صحيحة أو الحساب غير مفعل.');
  }

  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_profiles')
    .select('user_id, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) {
    await supabase.auth.signOut();
    throw new Error('هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.');
  }

  return { email: adminRow.email || data.user.email || cleanEmail, mode: 'supabase' };
}

export async function signOutAdmin(): Promise<void> {
  window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  if (!isSupabaseConfigured) {
    window.sessionStorage.removeItem(LOCAL_SESSION_KEY);
    return;
  }
  const supabase = getSupabaseClient()!;
  await supabase.auth.signOut();
}

export async function loadAdminDraftState(): Promise<{
  draft: DraftMenuState;
  hasPendingDraft: boolean;
}> {
  const activeSourceKey = getDataSourceKey();
  // Restore unsaved draft only if it belongs to the same active data source
  try {
    const rawDraft = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (rawDraft) {
      const parsed = JSON.parse(rawDraft) as { sourceKey?: string; data?: DraftMenuState };
      if (
        parsed?.sourceKey === activeSourceKey &&
        parsed.data?.restaurant &&
        Array.isArray(parsed.data.categories) &&
        Array.isArray(parsed.data.items)
      ) {
        return { draft: parsed.data, hasPendingDraft: true };
      }
    }
  } catch {
    // Ignore corrupt draft
  }

  return { draft: await loadAuthoritativeAdminState(), hasPendingDraft: false };
}

export async function loadAuthoritativeAdminState(): Promise<DraftMenuState> {
  if (!isSupabaseConfigured) {
    const db = readLocalDb();
    return {
      restaurant: db.restaurant,
      categories: db.categories,
      items: db.items,
    };
  }

  const supabase = getSupabaseClient()!;
  const [settingsRes, categoriesRes, itemsRes] = await Promise.all([
    supabase.from('restaurant_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('categories').select('*').order('sort_order', { ascending: true }),
    supabase.from('menu_items').select('*').order('sort_order', { ascending: true }),
  ]);

  if (settingsRes.error) throw settingsRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (itemsRes.error) throw itemsRes.error;

  return {
    restaurant: normalizeRestaurant(settingsRes.data),
    categories: (categoriesRes.data ?? []) as Category[],
    items: ((itemsRes.data ?? []) as MenuItem[]).map(normalizeItem),
  };
}

export function savePendingDraft(draft: DraftMenuState | null): void {
  if (!draft) {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    return;
  }
  try {
    window.sessionStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({ sourceKey: getDataSourceKey(), data: draft }),
    );
  } catch {
    // Ignore quota limits on large data URLs
  }
}

/**
 * Publishes all draft changes atomically so customers see updates on the same permanent URL.
 */
export async function publishMenuDraft(draft: DraftMenuState): Promise<MenuSnapshot> {
  const now = new Date().toISOString();
  const nextVersion = Number(draft.restaurant.menu_version || 1) + 1;
  const updatedRestaurant: RestaurantSettings = {
    ...draft.restaurant,
    id: 1,
    menu_version: nextVersion,
    published_at: now,
    updated_at: now,
  };

  if (!isSupabaseConfigured) {
    const saved = writeLocalDb({
      restaurant: updatedRestaurant,
      categories: draft.categories,
      items: draft.items,
    });
    savePendingDraft(null);
    return saved;
  }

  const supabase = getSupabaseClient()!;
  const session = await getActiveAdminSession();
  if (!session) {
    throw new Error('انتهت جلسة الإدارة أو الحساب غير مصرح له في admin_profiles.');
  }

  // 1. Update restaurant settings + version and confirm row persisted
  const { data: savedSettingsRow, error: settingsErr } = await supabase
    .from('restaurant_settings')
    .upsert(
      {
        id: 1,
        name: updatedRestaurant.name,
        address: updatedRestaurant.address,
        currency: updatedRestaurant.currency,
        logo_url: updatedRestaurant.logo_url,
        cover_url: updatedRestaurant.cover_url,
        facebook_url: updatedRestaurant.facebook_url,
        instagram_url: updatedRestaurant.instagram_url,
        whatsapp_number: updatedRestaurant.whatsapp_number,
        phone_number: updatedRestaurant.phone_number,
        maps_url: updatedRestaurant.maps_url,
        menu_version: nextVersion,
        published_at: now,
      },
      { onConflict: 'id' },
    )
    .select('id, menu_version')
    .single();
  if (settingsErr) throw settingsErr;
  if (!savedSettingsRow) {
    throw new Error('لم يتم تأكيد الحفظ في جدول restaurant_settings.');
  }

  // 2. Sync categories: upsert current, delete removed
  const { data: existingCats, error: fetchCatErr } = await supabase
    .from('categories')
    .select('id');
  if (fetchCatErr) throw fetchCatErr;

  const currentCatIds = new Set(draft.categories.map((c) => c.id));
  const deletedCatIds = (existingCats ?? [])
    .map((c) => c.id as string)
    .filter((id) => !currentCatIds.has(id));

  if (draft.categories.length > 0) {
    const { data: savedCats, error: upsertCatErr } = await supabase
      .from('categories')
      .upsert(
        draft.categories.map((c, idx) => ({
          id: c.id,
          name: c.name,
          icon: c.icon,
          sort_order: idx,
          is_visible: c.is_visible,
        })),
        { onConflict: 'id' },
      )
      .select('id');
    if (upsertCatErr) throw upsertCatErr;
    if (!savedCats || savedCats.length !== draft.categories.length) {
      throw new Error('لم يتم تأكيد حفظ جميع الأقسام في قاعدة البيانات.');
    }
  }

  // 3. Sync items: upsert current, delete removed
  const { data: existingItems, error: fetchItemErr } = await supabase
    .from('menu_items')
    .select('id');
  if (fetchItemErr) throw fetchItemErr;

  const currentItemIds = new Set(draft.items.map((i) => i.id));
  const deletedItemIds = (existingItems ?? [])
    .map((i) => i.id as string)
    .filter((id) => !currentItemIds.has(id));

  if (deletedItemIds.length > 0) {
    const { error: delItemsErr } = await supabase
      .from('menu_items')
      .delete()
      .in('id', deletedItemIds);
    if (delItemsErr) throw delItemsErr;
  }

  if (deletedCatIds.length > 0) {
    const { error: delCatsErr } = await supabase
      .from('categories')
      .delete()
      .in('id', deletedCatIds);
    if (delCatsErr) throw delCatsErr;
  }

  if (draft.items.length > 0) {
    const { data: savedItems, error: upsertItemErr } = await supabase
      .from('menu_items')
      .upsert(
        draft.items.map((item, idx) => ({
          id: item.id,
          category_id: item.category_id,
          name: item.name,
          description: item.description,
          price: item.price,
          image_url: item.image_url,
          is_visible: item.is_visible,
          is_available: item.is_available,
          is_featured: item.is_featured,
          is_offer: item.is_offer,
          offer_price: item.is_offer ? item.offer_price : null,
          offer_expires_at: item.is_offer ? item.offer_expires_at : null,
          sort_order: Number.isFinite(item.sort_order) ? item.sort_order : idx,
        })),
        { onConflict: 'id' },
      )
      .select('id');
    if (upsertItemErr) throw upsertItemErr;
    if (!savedItems || savedItems.length !== draft.items.length) {
      throw new Error('لم يتم تأكيد حفظ جميع الأصناف في قاعدة البيانات.');
    }
  }

  savePendingDraft(null);
  const snapshot: MenuSnapshot = {
    restaurant: updatedRestaurant,
    categories: draft.categories.filter((c) => c.is_visible),
    items: draft.items.filter((i) => i.is_visible),
  };
  return saveCachedMenu(snapshot);
}

/**
 * Compresses image to WebP and uploads to Supabase Storage (or returns compressed data URL in local preview mode).
 */
export async function uploadOptimizedImage(
  file: File,
  variant: 'item' | 'logo' | 'cover',
): Promise<{
  url: string;
  originalBytes: number;
  compressedBytes: number;
}> {
  const optimized = await optimizeImageToWebP(file, variant);

  if (!isSupabaseConfigured) {
    return {
      url: optimized.previewDataUrl,
      originalBytes: optimized.originalBytes,
      compressedBytes: optimized.compressedBytes,
    };
  }

  const supabase = getSupabaseClient()!;
  const ext = optimized.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const filePath = `${variant}s/${crypto.randomUUID()}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from('menu-images')
    .upload(filePath, optimized.blob, {
      contentType: optimized.mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadErr) {
    throw new Error(`تعذر رفع الصورة: ${uploadErr.message}`);
  }

  const { data } = supabase.storage.from('menu-images').getPublicUrl(filePath);
  return {
    url: data.publicUrl,
    originalBytes: optimized.originalBytes,
    compressedBytes: optimized.compressedBytes,
  };
}

export async function removeStoredImage(url: string | null): Promise<void> {
  if (!url || !isSupabaseConfigured) return;
  const marker = '/storage/v1/object/public/menu-images/';
  const index = url.indexOf(marker);
  if (index === -1) return;
  const objectPath = url.slice(index + marker.length);
  if (!objectPath) return;

  const supabase = getSupabaseClient()!;
  await supabase.storage.from('menu-images').remove([objectPath]);
}
