import React, { useState } from 'react';
import {
  ChevronLeft,
  Clock,
  Facebook,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  Settings,
  Tag,
} from 'lucide-react';
import type { Category, MenuItem, MenuSnapshot } from '../types/menu';
import {
  buildPhoneHref,
  buildWhatsAppUrl,
  formatPrice,
  getActiveOffers,
  getVisibleCategoriesWithCounts,
  sanitizeExternalUrl,
} from '../utils/menuLogic';
import { CategoryIcon } from './CategoryIcon';
import { CustomerHeader } from './CustomerHeader';

interface CustomerHomeProps {
  menu: MenuSnapshot;
  onSelectCategory: (category: Category) => void;
  onOpenAdmin: () => void;
}

const OfferCard: React.FC<{
  item: MenuItem;
  currency: string;
  categoryName?: string;
  onClick?: () => void;
}> = ({ item, currency, categoryName, onClick }) => {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(item.image_url) && !imgError;

  const expiryText = item.offer_expires_at
    ? new Intl.DateTimeFormat('ar-EG', {
        month: 'short',
        day: 'numeric',
      }).format(new Date(item.offer_expires_at))
    : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white text-right transition-transform duration-200 hover:-translate-y-0.5 hover:border-amber-700/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
    >
      {showImage && (
        <div className="h-40 sm:h-44 w-full overflow-hidden bg-stone-100">
          <img
            src={item.image_url ?? ''}
            alt={item.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1 font-medium text-[#B45309]">
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              عرض اليوم
            </span>
            {categoryName && (
              <>
                <span aria-hidden="true">·</span>
                <span>{categoryName}</span>
              </>
            )}
            {expiryText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  حتى {expiryText}
                </span>
              </>
            )}
          </div>

          <h3 className="mt-2 font-display text-lg font-bold text-[#181512] leading-snug">
            {item.name}
          </h3>

          {item.description.trim() && (
            <p className="mt-1.5 line-clamp-2 text-sm text-stone-600 leading-relaxed">
              {item.description}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-baseline gap-3 border-t border-stone-100 pt-3">
          <span className="font-display text-lg font-bold text-[#B45309] tabular-nums">
            {formatPrice(item.offer_price ?? item.price, currency)}
          </span>
          <span className="text-sm text-stone-400 line-through tabular-nums">
            {formatPrice(item.price, currency)}
          </span>
        </div>
      </div>
    </button>
  );
};

export const CustomerHome: React.FC<CustomerHomeProps> = ({
  menu,
  onSelectCategory,
  onOpenAdmin,
}) => {
  const { restaurant, categories, items } = menu;
  const visibleCategories = getVisibleCategoriesWithCounts(categories, items);
  const activeOffers = getActiveOffers(categories, items);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const facebookHref = sanitizeExternalUrl(restaurant.facebook_url);
  const instagramHref = sanitizeExternalUrl(restaurant.instagram_url);
  const whatsappHref = buildWhatsAppUrl(restaurant.whatsapp_number);
  const phoneHref = buildPhoneHref(restaurant.phone_number);
  const mapsHref = sanitizeExternalUrl(restaurant.maps_url);

  const hasContactLinks = Boolean(
    facebookHref || instagramHref || whatsappHref || phoneHref || mapsHref,
  );
  const currentYear = new Date().getFullYear();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5]">
      <CustomerHeader restaurant={restaurant} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-6 sm:py-10">
        {/* Section 1: Menu Categories */}
        <section aria-labelledby="categories-heading">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2
              id="categories-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#181512]"
            >
              اكتشف قائمتنا
            </h2>
            {visibleCategories.length > 0 && (
              <span className="text-xs text-stone-500 tabular-nums">
                {visibleCategories.length} {visibleCategories.length === 1 ? 'قسم' : 'أقسام'}
              </span>
            )}
          </div>

          {visibleCategories.length === 0 ? (
            <div className="rounded-2xl border border-stone-200/90 bg-white px-6 py-12 text-center">
              <p className="font-display text-lg font-semibold text-[#181512]">
                القائمة قيد الإعداد حاليًا
              </p>
              <p className="mt-2 text-sm text-stone-600">
                يمكن لصاحب المطعم إضافة الأقسام والأصناف من لوحة الإدارة.
              </p>
            </div>
          ) : (
            <div
              data-testid="categories-grid"
              className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4"
            >
              {visibleCategories.map(({ category, itemCount }) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelectCategory(category)}
                  className="group flex min-h-[124px] flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 text-right transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-700/40 hover:shadow-sm active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F2EEE8] text-[#B45309] transition-colors group-hover:bg-[#181512] group-hover:text-amber-400">
                      <CategoryIcon icon={category.icon} className="h-5 w-5" />
                    </div>
                    <ChevronLeft
                      className="h-4 w-4 text-stone-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-[#181512]"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-4">
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#181512] leading-snug">
                      {category.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
                      {itemCount === 0
                        ? 'لا توجد أصناف بعد'
                        : `${itemCount} ${itemCount === 1 ? 'صنف' : itemCount === 2 ? 'صنفان' : itemCount <= 10 ? 'أصناف' : 'صنف'}`}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Today's Offers (Hidden completely if no active offers) */}
        {activeOffers.length > 0 && (
          <section aria-labelledby="offers-heading" className="mt-10 sm:mt-14">
            <div className="mb-5 flex items-baseline justify-between gap-4 border-t border-stone-200/80 pt-8">
              <h2
                id="offers-heading"
                className="font-display text-xl sm:text-2xl font-bold text-[#181512]"
              >
                عروض اليوم
              </h2>
              <span className="text-xs text-stone-500 tabular-nums">
                {activeOffers.length} {activeOffers.length === 1 ? 'عرض نشط' : 'عروض نشطة'}
              </span>
            </div>

            <div
              data-testid="offers-grid"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {activeOffers.map((offerItem) => {
                const cat = categoryMap.get(offerItem.category_id);
                return (
                  <OfferCard
                    key={offerItem.id}
                    item={offerItem}
                    currency={restaurant.currency}
                    categoryName={cat?.name}
                    onClick={() => {
                      if (cat) onSelectCategory(cat);
                    }}
                  />
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Section 3: Footer */}
      <footer className="mt-12 border-t border-stone-200/90 bg-[#F2EEE8]/70">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          {hasContactLinks && (
            <div className="mb-6 flex flex-wrap items-center justify-center gap-3">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="واتساب"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#181512] transition-colors hover:border-stone-300 hover:bg-stone-50"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>واتساب</span>
                </a>
              )}
              {phoneHref && (
                <a
                  href={phoneHref}
                  aria-label="اتصال هاتفي"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#181512] transition-colors hover:border-stone-300 hover:bg-stone-50"
                >
                  <Phone className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span>اتصال</span>
                </a>
              )}
              {instagramHref && (
                <a
                  href={instagramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="إنستجرام"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#181512] transition-colors hover:border-stone-300 hover:bg-stone-50"
                >
                  <Instagram className="h-4 w-4 text-[#181512]" aria-hidden="true" />
                  <span>إنستجرام</span>
                </a>
              )}
              {facebookHref && (
                <a
                  href={facebookHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="فيسبوك"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#181512] transition-colors hover:border-stone-300 hover:bg-stone-50"
                >
                  <Facebook className="h-4 w-4 text-[#181512]" aria-hidden="true" />
                  <span>فيسبوك</span>
                </a>
              )}
              {mapsHref && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="الموقع الجغرافي"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-[#181512] transition-colors hover:border-stone-300 hover:bg-stone-50"
                >
                  <MapPin className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span>الموقع</span>
                </a>
              )}
            </div>
          )}

          <div className="flex flex-col items-center justify-between gap-3 border-t border-stone-200/80 pt-5 text-xs text-stone-500 sm:flex-row">
            <p className="tabular-nums">
              © {currentYear} {restaurant.name.trim() || 'قائمة المطعم'} — جميع الحقوق محفوظة
            </p>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-stone-500 transition-colors hover:bg-stone-200/60 hover:text-[#181512]"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>الإدارة</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
