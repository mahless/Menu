import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, Save } from 'lucide-react';
import type { AdminSession, Category, DraftMenuState, MenuSnapshot } from './types/menu';
import { createEmptyRestaurantSettings, extractErrorMessage } from './utils/menuLogic';
import {
  decideBackAction,
  EXIT_CONFIRM_WINDOW_MS,
  EXIT_TOAST_MESSAGE,
} from './utils/backNavigation';
import {
  getActiveAdminSession,
  loadAdminDraftState,
  loadAuthoritativeAdminState,
  loadPublishedMenu,
  publishMenuDraft,
  savePendingDraft,
  signOutAdmin,
} from './services/menuRepository';
import {
  BackNavigationProvider,
  useBackNavigationContext,
} from './context/BackNavigationContext';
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

function getPathForRoute(r: AppRoute): string {
  if (r.view === 'admin') return '/admin';
  if (r.view === 'category') return `/category/${encodeURIComponent(r.categoryId)}`;
  return '/';
}

function emptyMenuSnapshot(): MenuSnapshot {
  return {
    restaurant: createEmptyRestaurantSettings(),
    categories: [],
    items: [],
  };
}

function AppShell() {
  const isOnline = useOnlineStatus();
  const backNav = useBackNavigationContext();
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

  // Mobile double-back exit toast state
  const [showExitToast, setShowExitToast] = useState(false);
  const lastHomeBackAtRef = useRef<number | null>(null);
  const exitToastTimerRef = useRef<number | null>(null);
  const allowingExitRef = useRef(false);

  // Keep latest state in refs for listeners and route effects
  const routeRef = useRef(route);
  routeRef.current = route;
  const isPreviewingRef = useRef(isPreviewingDraft);
  isPreviewingRef.current = isPreviewingDraft;
  const adminSessionRef = useRef(adminSession);
  adminSessionRef.current = adminSession;
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const triggerExitToast = useCallback((timestamp: number) => {
    lastHomeBackAtRef.current = timestamp;
    setShowExitToast(true);
    if (exitToastTimerRef.current !== null) {
      window.clearTimeout(exitToastTimerRef.current);
    }
    exitToastTimerRef.current = window.setTimeout(() => {
      setShowExitToast(false);
      lastHomeBackAtRef.current = null;
    }, EXIT_CONFIRM_WINDOW_MS);
  }, []);

  // Ensure initial history stack has [__base, __homeGuard] (+ deep link if applicable)
  useEffect(() => {
    const initialRoute = parseRouteFromLocation();
    const initialPath = getPathForRoute(initialRoute);
    const state = window.history.state;

    if (!state || (!state.__base && !state.__homeGuard && !state.__route)) {
      window.history.replaceState({ __base: true, view: 'home' }, '', '/');
      window.history.pushState({ __homeGuard: true, view: 'home' }, '', '/');
      if (initialRoute.view !== 'home') {
        window.history.pushState(
          { __route: initialRoute, view: initialRoute.view },
          '',
          initialPath,
        );
      }
    }

    return () => {
      if (exitToastTimerRef.current !== null) {
        window.clearTimeout(exitToastTimerRef.current);
      }
    };
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, options?: { preview?: boolean }) => {
    const targetPath = getPathForRoute(nextRoute);
    lastHomeBackAtRef.current = null;
    setShowExitToast(false);

    if (nextRoute.view === 'home' && !options?.preview) {
      if (routeRef.current.view !== 'home') {
        window.history.back();
        return;
      }
      if (!window.history.state?.__homeGuard) {
        window.history.pushState({ __homeGuard: true, view: 'home' }, '', '/');
      }
      setRoute({ view: 'home' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (options?.preview || window.location.pathname !== targetPath) {
      window.history.pushState(
        { __route: nextRoute, view: nextRoute.view, __preview: Boolean(options?.preview) },
        '',
        targetPath,
      );
    }

    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (allowingExitRef.current) {
        return;
      }
      if (backNav?.consumeSuppressedPopstate()) {
        return;
      }

      const decision = decideBackAction({
        openModalIds: backNav?.getOpenModalIds() ?? [],
        currentView: routeRef.current.view,
        isPreviewingDraft: isPreviewingRef.current,
        lastHomeBackAt: lastHomeBackAtRef.current,
        nowMs: Date.now(),
      });

      if (decision.action === 'close-modal') {
        backNav?.closeTopModalFromBack();
        return;
      }

      if (decision.action === 'exit-preview') {
        setIsPreviewingDraft(false);
        setRoute({ view: 'admin' });
        window.history.pushState({ __route: { view: 'admin' }, view: 'admin' }, '', '/admin');
        return;
      }

      if (decision.action === 'navigate-home') {
        const parsed = parseRouteFromLocation();
        if (parsed.view === 'home') {
          setRoute({ view: 'home' });
          if (!window.history.state?.__homeGuard) {
            window.history.replaceState({ __homeGuard: true, view: 'home' }, '', '/');
          }
        } else {
          setRoute({ view: 'home' });
          window.history.replaceState({ __homeGuard: true, view: 'home' }, '', '/');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (decision.action === 'show-exit-toast') {
        // Re-push home guard so we stay on Home without leaving the app
        window.history.pushState({ __homeGuard: true, view: 'home' }, '', '/');
        setRoute({ view: 'home' });
        triggerExitToast(decision.timestamp);
        return;
      }

      if (decision.action === 'allow-exit') {
        setShowExitToast(false);
        lastHomeBackAtRef.current = null;
        allowingExitRef.current = true;
        // Step past __base out of the app/PWA and attempt close if standalone
        window.history.back();
        if (
          window.matchMedia('(display-mode: standalone)').matches ||
          (window.navigator as unknown as { standalone?: boolean }).standalone === true
        ) {
          window.close();
        }
        window.setTimeout(() => {
          allowingExitRef.current = false;
        }, 400);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [backNav, triggerExitToast]);

  const refreshPublishedMenu = useCallback(async () => {
    setLoadingMenu(true);
    setMenuLoadError(null);
    try {
      const { snapshot } = await loadPublishedMenu(isOnline);
      setPublishedMenu(snapshot);
    } catch (err) {
      setMenuLoadError(
        extractErrorMessage(err, 'تعذر تحميل بيانات المنيو حاليًا.'),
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

  // Check admin session and load draft only when entering /admin
  useEffect(() => {
    if (route.view !== 'admin') return;
    let active = true;

    void (async () => {
      const needsBlockingCheck = !adminSessionRef.current || !draftRef.current;
      if (needsBlockingCheck) {
        setCheckingSession(true);
      }
      try {
        const session = await getActiveAdminSession();
        if (!active) return;
        setAdminSession(session);
        if (session && !draftRef.current) {
          const loaded = await loadAdminDraftState();
          if (active) {
            setDraft(loaded.draft);
            setHasUnpublishedChanges(loaded.hasPendingDraft);
          }
        }
      } finally {
        if (active && needsBlockingCheck) {
          setCheckingSession(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [route.view]);

  const handleLoginSuccess = async (session: AdminSession) => {
    setAdminSession(session);
    const loaded = await loadAdminDraftState();
    setDraft(loaded.draft);
    setHasUnpublishedChanges(loaded.hasPendingDraft);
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
        text: 'تم حفظ ونشر التعديلات بنجاح في قاعدة البيانات وهي ظاهرة الآن لجميع الزبائن.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setPublishMessage({
        type: 'error',
        text: extractErrorMessage(err, 'فشل نشر التعديلات. تأكد من الاتصال والصلاحيات.'),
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

  const exitToastOverlay = showExitToast ? (
    <div
      role="status"
      aria-live="polite"
      data-testid="exit-back-toast"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      <div className="rounded-xl bg-[#181512]/92 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#FAF8F5] shadow-lg backdrop-blur-xs">
        {EXIT_TOAST_MESSAGE}
      </div>
    </div>
  ) : null;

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
        <>
          <AdminLogin
            onSuccess={handleLoginSuccess}
            onBackToMenu={() => navigate({ view: 'home' })}
          />
          {exitToastOverlay}
        </>
      );
    }

    return (
      <>
        <AdminDashboard
          session={adminSession}
          draft={draft}
          hasUnpublishedChanges={hasUnpublishedChanges}
          isPublishing={isPublishing}
          publishMessage={publishMessage}
          onUpdateDraft={handleUpdateDraft}
          onPreviewDraft={() => {
            setIsPreviewingDraft(true);
            navigate({ view: 'home' }, { preview: true });
          }}
          onPublishDraft={handlePublishDraft}
          onDiscardDraft={handleDiscardDraft}
          onBackToMenu={() => navigate({ view: 'home' })}
          onSignOut={handleSignOut}
        />
        {exitToastOverlay}
      </>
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

      {exitToastOverlay}
    </div>
  );
}

export default function App() {
  return (
    <BackNavigationProvider>
      <AppShell />
    </BackNavigationProvider>
  );
}
