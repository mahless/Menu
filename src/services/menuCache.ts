import type { MenuSnapshot } from '../types/menu';
import { getDataSourceKey } from './supabaseClient';

const MENU_CACHE_KEY = 'digital_menu_published_cache_v1';

export function getCachedMenu(): MenuSnapshot | null {
  try {
    const raw = window.localStorage.getItem(MENU_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MenuSnapshot;
    if (!parsed || !parsed.restaurant || !Array.isArray(parsed.categories) || !Array.isArray(parsed.items)) {
      return null;
    }
    const activeSourceKey = getDataSourceKey();
    if (parsed.sourceKey !== activeSourceKey) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedMenu(snapshot: MenuSnapshot): MenuSnapshot {
  const withTimestamp: MenuSnapshot = {
    ...snapshot,
    cachedAt: new Date().toISOString(),
    sourceKey: getDataSourceKey(),
  };
  try {
    window.localStorage.setItem(MENU_CACHE_KEY, JSON.stringify(withTimestamp));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return withTimestamp;
}

export function clearCachedMenu(): void {
  try {
    window.localStorage.removeItem(MENU_CACHE_KEY);
  } catch {
    // Ignore
  }
}
