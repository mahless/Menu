import React, { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { RestaurantSettings } from '../../types/menu';
import { formatBytesKB } from '../../utils/imageOptimizer';
import { removeStoredImage, uploadOptimizedImage } from '../../services/menuRepository';

interface RestaurantSettingsTabProps {
  restaurant: RestaurantSettings;
  onChangeRestaurant: (restaurant: RestaurantSettings) => void;
}

export const RestaurantSettingsTab: React.FC<RestaurantSettingsTabProps> = ({
  restaurant,
  onChangeRestaurant,
}) => {
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const updateField = <K extends keyof RestaurantSettings>(
    key: K,
    value: RestaurantSettings[K],
  ) => {
    onChangeRestaurant({
      ...restaurant,
      [key]: value,
    });
  };

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    variant: 'logo' | 'cover',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadNote(null);

    if (variant === 'logo') setUploadingLogo(true);
    else setUploadingCover(true);

    try {
      const previousUrl = variant === 'logo' ? restaurant.logo_url : restaurant.cover_url;
      const res = await uploadOptimizedImage(file, variant);
      updateField(variant === 'logo' ? 'logo_url' : 'cover_url', res.url);
      setUploadNote(
        `تم ضغط الصورة وتحويلها إلى WebP (${formatBytesKB(res.originalBytes)} ← ${formatBytesKB(res.compressedBytes)})`,
      );
      if (previousUrl && previousUrl !== res.url) {
        void removeStoredImage(previousUrl);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة.');
    } finally {
      if (variant === 'logo') setUploadingLogo(false);
      else setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (variant: 'logo' | 'cover') => {
    const currentUrl = variant === 'logo' ? restaurant.logo_url : restaurant.cover_url;
    if (currentUrl) {
      void removeStoredImage(currentUrl);
    }
    updateField(variant === 'logo' ? 'logo_url' : 'cover_url', null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Basic Info + Images */}
      <div className="space-y-6 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-6">
        <h2 className="font-display text-lg font-bold text-[#181512]">هوية المطعم والشعار</h2>

        {uploadError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
          >
            {uploadError}
          </div>
        )}

        {uploadNote && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            {uploadNote}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="rest-name" className="mb-1.5 block text-sm font-medium text-[#181512]">
              اسم المطعم
            </label>
            <input
              id="rest-name"
              type="text"
              value={restaurant.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="أدخل اسم المطعم"
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
            />
          </div>

          <div>
            <label htmlFor="rest-address" className="mb-1.5 block text-sm font-medium text-[#181512]">
              عنوان المطعم
            </label>
            <input
              id="rest-address"
              type="text"
              value={restaurant.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="الحي، الشارع، المدينة"
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
            />
          </div>

          <div>
            <label htmlFor="rest-currency" className="mb-1.5 block text-sm font-medium text-[#181512]">
              العملة المعروضة للأسعار
            </label>
            <input
              id="rest-currency"
              type="text"
              value={restaurant.currency}
              onChange={(e) => updateField('currency', e.target.value)}
              placeholder="ج.م / ر.س / د.إ"
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
            />
          </div>

          {/* Logo Upload */}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-[#181512]">شعار المطعم (Logo)</span>
            <div className="flex flex-wrap items-center gap-4">
              {restaurant.logo_url ? (
                <img
                  src={restaurant.logo_url}
                  alt="شعار المطعم"
                  className="h-16 w-16 rounded-2xl border border-stone-200 object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F5] text-xs text-stone-400">
                  لا يوجد
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-[#181512] hover:bg-stone-100">
                  <ImagePlus className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span>{uploadingLogo ? 'جارٍ المعالجة...' : 'رفع شعار (WebP)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={uploadingLogo}
                    onChange={(e) => handleImageUpload(e, 'logo')}
                    className="sr-only"
                  />
                </label>

                {restaurant.logo_url && (
                  <button
                    type="button"
                    onClick={() => handleRemoveImage('logo')}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>إزالة</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Cover Upload (optional) */}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-[#181512]">
              صورة واجهة المطعم (اختيارية)
            </span>
            {restaurant.cover_url ? (
              <div className="space-y-2">
                <div className="h-32 w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                  <img
                    src={restaurant.cover_url}
                    alt="صورة واجهة المطعم"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-[#181512] hover:bg-stone-100">
                    <ImagePlus className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                    <span>تغيير الصورة</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={uploadingCover}
                      onChange={(e) => handleImageUpload(e, 'cover')}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage('cover')}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    <span>إزالة الصورة</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-stone-300 bg-[#FAF8F5] p-4 text-xs text-stone-600 hover:border-[#B45309]">
                <ImagePlus className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
                <span>{uploadingCover ? 'جارٍ التحويل إلى WebP...' : 'رفع صورة واجهة (اختياري)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={uploadingCover}
                  onChange={(e) => handleImageUpload(e, 'cover')}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Contact & Social Links */}
      <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-6 lg:self-start">
        <h2 className="font-display text-lg font-bold text-[#181512]">وسائل التواصل والموقع</h2>
        <p className="text-xs text-stone-500">
          الحقول الفارغة لن تظهر في تذييل المنيو تلقائيًا.
        </p>

        <div>
          <label htmlFor="rest-whatsapp" className="mb-1.5 block text-sm font-medium text-[#181512]">
            رقم واتساب (بمفتاح الدولة)
          </label>
          <input
            id="rest-whatsapp"
            type="text"
            dir="ltr"
            value={restaurant.whatsapp_number}
            onChange={(e) => updateField('whatsapp_number', e.target.value)}
            placeholder="201001234567"
            className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
          />
        </div>

        <div>
          <label htmlFor="rest-phone" className="mb-1.5 block text-sm font-medium text-[#181512]">
            رقم الاتصال الهاتفي
          </label>
          <input
            id="rest-phone"
            type="tel"
            dir="ltr"
            value={restaurant.phone_number}
            onChange={(e) => updateField('phone_number', e.target.value)}
            placeholder="01001234567"
            className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
          />
        </div>

        <div>
          <label htmlFor="rest-instagram" className="mb-1.5 block text-sm font-medium text-[#181512]">
            رابط Instagram
          </label>
          <input
            id="rest-instagram"
            type="url"
            dir="ltr"
            value={restaurant.instagram_url}
            onChange={(e) => updateField('instagram_url', e.target.value)}
            placeholder="https://instagram.com/yourrestaurant"
            className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
          />
        </div>

        <div>
          <label htmlFor="rest-facebook" className="mb-1.5 block text-sm font-medium text-[#181512]">
            رابط Facebook
          </label>
          <input
            id="rest-facebook"
            type="url"
            dir="ltr"
            value={restaurant.facebook_url}
            onChange={(e) => updateField('facebook_url', e.target.value)}
            placeholder="https://facebook.com/yourrestaurant"
            className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
          />
        </div>

        <div>
          <label htmlFor="rest-maps" className="mb-1.5 block text-sm font-medium text-[#181512]">
            رابط الموقع الجغرافي (Google Maps)
          </label>
          <input
            id="rest-maps"
            type="url"
            dir="ltr"
            value={restaurant.maps_url}
            onChange={(e) => updateField('maps_url', e.target.value)}
            placeholder="https://maps.google.com/?q=..."
            className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
          />
        </div>
      </div>
    </div>
  );
};
