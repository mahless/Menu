import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Eye,
  FolderKanban,
  HardDrive,
  LogOut,
  QrCode,
  RotateCcw,
  Save,
  Store,
  Tag,
  UtensilsCrossed,
} from 'lucide-react';
import type { AdminSession, Category, DraftMenuState, MenuItem, RestaurantSettings } from '../../types/menu';
import { CategoriesTab } from './CategoriesTab';
import { ItemsTab } from './ItemsTab';
import { OffersTab } from './OffersTab';
import { QRCodeTab } from './QRCodeTab';
import { RestaurantSettingsTab } from './RestaurantSettingsTab';

type AdminTab = 'categories' | 'items' | 'offers' | 'settings' | 'qr';

interface AdminDashboardProps {
  session: AdminSession;
  draft: DraftMenuState;
  hasUnpublishedChanges: boolean;
  isPublishing: boolean;
  publishMessage: { type: 'success' | 'error'; text: string } | null;
  onUpdateDraft: (updater: (prev: DraftMenuState) => DraftMenuState) => void;
  onPreviewDraft: () => void;
  onPublishDraft: () => void;
  onDiscardDraft: () => void;
  onBackToMenu: () => void;
  onSignOut: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  session,
  draft,
  hasUnpublishedChanges,
  isPublishing,
  publishMessage,
  onUpdateDraft,
  onPreviewDraft,
  onPublishDraft,
  onDiscardDraft,
  onBackToMenu,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('categories');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'categories', label: 'الأقسام', icon: <FolderKanban className="h-4 w-4" aria-hidden="true" /> },
    { id: 'items', label: 'الأصناف', icon: <UtensilsCrossed className="h-4 w-4" aria-hidden="true" /> },
    { id: 'offers', label: 'العروض', icon: <Tag className="h-4 w-4" aria-hidden="true" /> },
    { id: 'settings', label: 'بيانات المطعم', icon: <Store className="h-4 w-4" aria-hidden="true" /> },
    { id: 'qr', label: 'كود QR', icon: <QrCode className="h-4 w-4" aria-hidden="true" /> },
  ];

  const handleChangeCategories = (categories: Category[]) => {
    onUpdateDraft((prev) => ({ ...prev, categories }));
  };

  const handleRemoveItemsByCategory = (categoryId: string) => {
    onUpdateDraft((prev) => ({
      ...prev,
      items: prev.items.filter((i) => i.category_id !== categoryId),
    }));
  };

  const handleChangeItems = (items: MenuItem[]) => {
    onUpdateDraft((prev) => ({ ...prev, items }));
  };

  const handleChangeRestaurant = (restaurant: RestaurantSettings) => {
    onUpdateDraft((prev) => ({ ...prev, restaurant }));
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-24">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToMenu}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#181512] hover:bg-stone-100"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>المنيو</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#181512] truncate">
                لوحة إدارة المنيو
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span className="truncate" dir="ltr">
                  {session.email}
                </span>
                <span aria-hidden="true">·</span>
                {session.mode === 'supabase' ? (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    متصل بـ Supabase
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                    <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    وضع محلي (غير مربوط بـ Supabase)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPreviewDraft}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#181512] transition-colors hover:bg-stone-100 whitespace-nowrap"
            >
              <Eye className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
              <span>معاينة التغييرات</span>
            </button>

            <button
              type="button"
              disabled={isPublishing}
              onClick={onPublishDraft}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 ${
                hasUnpublishedChanges
                  ? 'bg-[#B45309] text-white hover:bg-amber-800'
                  : 'bg-[#181512] text-[#FAF8F5] hover:bg-stone-800'
              }`}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>
                {isPublishing
                  ? 'جارٍ النشر...'
                  : hasUnpublishedChanges
                    ? 'حفظ ونشر للقاعدة'
                    : 'حفظ ونشر'}
              </span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              aria-label="تسجيل الخروج"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-6xl overflow-x-auto border-t border-stone-100 px-4 sm:px-6">
          <nav className="flex items-center gap-1 py-2" aria-label="أقسام لوحة الإدارة">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#181512] text-[#FAF8F5]'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-[#181512]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Local Preview Warning when Supabase env vars are missing */}
        {session.mode === 'local-preview' && (
          <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950">
            هذه النسخة تعمل حاليًا بدون متغيرات البيئة لـ Supabase، لذا تُحفظ البيانات في هذا المتصفح فقط ولن تظهر في قاعدة البيانات السحابية إلا بعد إضافة <code dir="ltr">VITE_SUPABASE_URL</code> و<code dir="ltr">VITE_SUPABASE_ANON_KEY</code>.
          </div>
        )}

        {/* Draft Status / Feedback Notices */}
        {hasUnpublishedChanges && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-950">
            <span>التعديلات الجديدة محفوظة كمسودة مؤقتة فقط. اضغط «حفظ ونشر للقاعدة» لإرسالها إلى قاعدة البيانات.</span>
            {confirmDiscard ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDiscardDraft();
                    setConfirmDiscard(false);
                  }}
                  className="min-h-[36px] rounded-lg bg-red-700 px-3 py-1 text-xs font-medium text-white hover:bg-red-800"
                >
                  تأكيد تجاهل المسودة
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="min-h-[36px] rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs font-medium text-stone-700"
                >
                  إبقاء
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/70 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تجاهل التعديلات</span>
              </button>
            )}
          </div>
        )}

        {publishMessage && (
          <div
            role={publishMessage.type === 'error' ? 'alert' : 'status'}
            className={`mb-5 flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium ${
              publishMessage.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            {publishMessage.type === 'success' && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            )}
            <span>{publishMessage.text}</span>
          </div>
        )}

        {activeTab === 'categories' && (
          <CategoriesTab
            categories={draft.categories}
            items={draft.items}
            onChangeCategories={handleChangeCategories}
            onRemoveItemsByCategory={handleRemoveItemsByCategory}
          />
        )}

        {activeTab === 'items' && (
          <ItemsTab
            categories={draft.categories}
            items={draft.items}
            currency={draft.restaurant.currency}
            onChangeItems={handleChangeItems}
          />
        )}

        {activeTab === 'offers' && (
          <OffersTab
            items={draft.items}
            currency={draft.restaurant.currency}
            onChangeItems={handleChangeItems}
          />
        )}

        {activeTab === 'settings' && (
          <RestaurantSettingsTab
            restaurant={draft.restaurant}
            onChangeRestaurant={handleChangeRestaurant}
          />
        )}

        {activeTab === 'qr' && <QRCodeTab restaurant={draft.restaurant} />}
      </main>

      {/* Sticky Bottom Save/Publish Bar for Mobile & Scroll Visibility */}
      {hasUnpublishedChanges && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300 bg-[#181512]/95 px-4 py-3 text-[#FAF8F5] backdrop-blur-md">
          {publishMessage?.type === 'error' && (
            <div
              role="alert"
              className="mx-auto mb-2.5 max-w-6xl rounded-xl border border-red-400/50 bg-red-950/90 px-3 py-2 text-xs text-red-100"
            >
              {publishMessage.text}
            </div>
          )}
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <span className="text-xs sm:text-sm font-medium">
              لديك تعديلات غير محفوظة في القاعدة
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onPreviewDraft}
                className="min-h-[40px] rounded-xl border border-stone-600 px-3 py-2 text-xs font-medium text-[#FAF8F5] hover:bg-stone-800"
              >
                معاينة
              </button>
              <button
                type="button"
                disabled={isPublishing}
                onClick={onPublishDraft}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#B45309] px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{isPublishing ? 'جارٍ الحفظ...' : 'حفظ ونشر في القاعدة'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
