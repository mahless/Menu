import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Eye, Save } from 'lucide-react';
import type { AdminSession, Category, DraftMenuState, MenuSnapshot } from './types/menu';
import { createEmptyRestaurantSettings } from './utils/menuLogic';
import {
  getActiveAdminSession,
  loadAdminDraftState,
  loadAuthoritativeAdminState,
  loadPublishedMenu,
  publishMenuDraft,
  savePendingDraft,
  signOutAdmin,
} from './services/menuRepository';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { OfflineBanner } from './components/OfflineBanner';
import { CustomerHome } from './components/CustomerHome';
import { CategoryPage } from './components/CategoryPage';
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminDashboard } from './components/admin/AdminDashboard';

type AppRoute =
  | { view: 'home' }
  | { view: 'category'; categoryId: string }
  | { view: 'admin' };

function parseRouteFromLocation(): AppRoute {
  const path = window.location.pathname;
  if (path === '/admin' || path.startsWith('/admin/')) {
    return { view: 'admin' };
  }
  const catMatch = path.match(/^\/category\/([^/]+)$/);
  if (catMatch) {
    return { view: 'category', categoryId: decodeURIComponent(catMatch[1]) };
  }
  return { view: 'home' };
}

function emptyMenuSnapshot(): MenuSnapshot {
  return {
    restaurant: createEmptyRestaurantSettings(),
    categories: [],
    items: [],
  };
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromLocation());

  const [publishedMenu, setPublishedMenu] = useState<MenuSnapshot>(() => emptyMenuSnapshot());
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [menuLoadError, setMenuLoadError] = useState<string | null>(null);

  // Admin state
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [checkingSession, setCheckingSession] = useState(false);
  const [draft, setDraft] = useState<DraftMenuState | null>(null);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [isPreviewingDraft, setIsPreviewingDraft] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishMessage, setPublishMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const navigate = useCallback((nextRoute: AppRoute) => {
    let targetPath = '/';
    if (nextRoute.view === 'admin') targetPath = '/admin';
    if (nextRoute.view === 'category') {
      targetPath = `/category/${encodeURIComponent(nextRoute.categoryId)}`;
    }
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshPublishedMenu = useCallback(async () => {
    setLoadingMenu(true);
    setMenuLoadError(null);
    try {
      const { snapshot } = await loadPublishedMenu(isOnline);
      setPublishedMenu(snapshot);
    } catch (err) {
      setMenuLoadError(
        err instanceof Error ? err.message : 'تعذر تحميل بيانات المنيو حاليًا.',
      );
    } finally {
      setLoadingMenu(false);
    }
  }, [isOnline]);

  useEffect(() => {
    void refreshPublishedMenu();
  }, [refreshPublishedMenu]);

  // Keep document title synchronized with restaurant name
  useEffect(() => {
    const activeRestaurant = isPreviewingDraft && draft ? draft.restaurant : publishedMenu.restaurant;
    const name = activeRestaurant.name.trim();
    document.title = name ? `${name} | قائمة الطعام` : 'منيو المطعم الإلكترونية | Digital Restaurant Menu';
  }, [publishedMenu.restaurant, draft, isPreviewingDraft]);

  // Check admin session and load draft when entering /admin
  useEffect(() => {
    if (route.view !== 'admin') return;
    let active = true;

    void (async () => {
      setCheckingSession(true);
      try {
        const session = await getActiveAdminSession();
        if (!active) return;
        setAdminSession(session);
        if (session && !draft) {
          const loadedDraft = await loadAdminDraftState();
          if (active) {
            setDraft(loadedDraft);
          }
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [route.view, draft]);

  const handleLoginSuccess = async (session: AdminSession) => {
    setAdminSession(session);
    const loadedDraft = await loadAdminDraftState();
    setDraft(loadedDraft);
    setPublishMessage(null);
  };

  const handleUpdateDraft = (updater: (prev: DraftMenuState) => DraftMenuState) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const updated = updater(prev);
      savePendingDraft(updated);
      return updated;
    });
    setHasUnpublishedChanges(true);
    setPublishMessage(null);
  };

  const handlePublishDraft = async () => {
    if (!draft) return;
    setIsPublishing(true);
    setPublishMessage(null);
    try {
      const published = await publishMenuDraft(draft);
      setPublishedMenu(published);
      setDraft({
        restaurant: published.restaurant,
        categories: draft.categories,
        items: draft.items,
      });
      setHasUnpublishedChanges(false);
      setIsPreviewingDraft(false);
      setPublishMessage({
        type: 'success',
        text: 'تم نشر التعديلات بنجاح وهي ظاهرة الآن لجميع الزبائن على نفس الرابط الثابت.',
      });
    } catch (err) {
      setPublishMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'فشل نشر التعديلات. تأكد من الاتصال والصلاحيات.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    savePendingDraft(null);
    const fresh = await loadAuthoritativeAdminState();
    setDraft(fresh);
    setHasUnpublishedChanges(false);
    setIsPreviewingDraft(false);
    setPublishMessage(null);
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setAdminSession(null);
    setDraft(null);
    setHasUnpublishedChanges(false);
    setIsPreviewingDraft(false);
    navigate({ view: 'home' });
  };

  // Admin Route (when not previewing draft)
  if (route.view === 'admin' && !isPreviewingDraft) {
    if (checkingSession) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5] text-sm text-stone-600">
          جارٍ التحقق من الجلسة...
        </div>
      );
    }

    if (!adminSession || !draft) {
      return (
        <AdminLogin
          onSuccess={handleLoginSuccess}
          onBackToMenu={() => navigate({ view: 'home' })}
        />
      );
    }

    return (
      <AdminDashboard
        session={adminSession}
        draft={draft}
        hasUnpublishedChanges={hasUnpublishedChanges}
        isPublishing={isPublishing}
        publishMessage={publishMessage}
        onUpdateDraft={handleUpdateDraft}
        onPreviewDraft={() => {
          setIsPreviewingDraft(true);
          navigate({ view: 'home' });
        }}
        onPublishDraft={handlePublishDraft}
        onDiscardDraft={handleDiscardDraft}
        onBackToMenu={() => navigate({ view: 'home' })}
        onSignOut={handleSignOut}
      />
    );
  }

  // Customer Views (Published OR Admin Draft Preview)
  const activeMenu: MenuSnapshot =
    isPreviewingDraft && draft
      ? {
          restaurant: draft.restaurant,
          categories: draft.categories,
          items: draft.items,
        }
      : publishedMenu;

  const hasCachedData =
    activeMenu.categories.length > 0 ||
    activeMenu.items.length > 0 ||
    Boolean(activeMenu.restaurant.name.trim());

  const activeCategory: Category | undefined =
    route.view === 'category'
      ? activeMenu.categories.find((c) => c.id === route.categoryId && c.is_visible)
      : undefined;

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <OfflineBanner isOnline={isOnline} hasCachedData={hasCachedData} />

      {isPreviewingDraft && adminSession && (
        <div className="sticky top-0 z-40 border-b border-amber-300 bg-[#181512] px-4 py-2.5 text-[#FAF8F5]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
              <Eye className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>وضع معاينة المسودة قبل النشر</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isPublishing}
                onClick={handlePublishDraft}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#B45309] px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isPublishing ? 'جارٍ النشر...' : 'نشر الآن'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPreviewingDraft(false);
                  navigate({ view: 'admin' });
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-600 px-3 py-1.5 text-xs font-medium text-[#FAF8F5] hover:bg-stone-800"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>العودة للوحة الإدارة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {loadingMenu && !hasCachedData && !isPreviewingDraft ? (
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <div className="animate-pulse space-y-6">
            <div className="h-16 w-64 rounded-2xl bg-stone-200/70" />
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              <div className="h-32 rounded-2xl bg-stone-200/70" />
              <div className="h-32 rounded-2xl bg-stone-200/70" />
              <div className="h-32 rounded-2xl bg-stone-200/70" />
              <div className="h-32 rounded-2xl bg-stone-200/70" />
            </div>
          </div>
        </div>
      ) : menuLoadError && !hasCachedData && !isPreviewingDraft ? (
        <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
          <p className="font-display text-lg font-bold text-[#181512]">تعذر تحميل المنيو</p>
          <p className="mt-2 text-sm text-stone-600">{menuLoadError}</p>
          <button
            type="button"
            onClick={() => void refreshPublishedMenu()}
            className="mt-5 min-h-[44px] rounded-xl bg-[#181512] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] hover:bg-stone-800"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : activeCategory ? (
        <CategoryPage
          category={activeCategory}
          items={activeMenu.items}
          currency={activeMenu.restaurant.currency}
          onBack={() => navigate({ view: 'home' })}
        />
      ) : (
        <CustomerHome
          menu={activeMenu}
          onSelectCategory={(cat) => navigate({ view: 'category', categoryId: cat.id })}
          onOpenAdmin={() => {
            setIsPreviewingDraft(false);
            navigate({ view: 'admin' });
          }}
        />
      )}
    </div>
  );
}
