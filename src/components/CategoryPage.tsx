import React, { useState } from 'react';
import { ArrowRight, Ban, Sparkles, Tag } from 'lucide-react';
import type { Category, MenuItem } from '../types/menu';
import { formatPrice, getCategoryItems, isOfferActive } from '../utils/menuLogic';
import { CategoryIcon } from './CategoryIcon';

interface CategoryPageProps {
  category: Category;
  items: MenuItem[];
  currency: string;
  onBack: () => void;
}

const MenuItemCard: React.FC<{ item: MenuItem; currency: string }> = ({ item, currency }) => {
  const [imgError, setImgError] = useState(false);
  const showImage = Boolean(item.image_url) && !imgError;
  const offerActive = isOfferActive(item);

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white transition-colors ${
        item.is_available
          ? 'border-stone-200/90'
          : 'border-stone-200/70 bg-stone-50/80 opacity-80'
      }`}
    >
      <div className={showImage ? 'flex flex-col sm:flex-row sm:items-stretch' : 'block'}>
        {showImage && (
          <div className="aspect-4/3 w-full shrink-0 overflow-hidden bg-stone-100 sm:aspect-square sm:w-36 md:w-44">
            <img
              src={item.image_url ?? ''}
              alt={item.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            {/* Clean unboxed metadata row when featured, offer, or unavailable */}
            {(item.is_featured || offerActive || !item.is_available) && (
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs">
                {offerActive && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#B45309]">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    عرض خاص
                  </span>
                )}
                {item.is_featured && (
                  <>
                    {offerActive && <span className="text-stone-300" aria-hidden="true">·</span>}
                    <span className="inline-flex items-center gap-1 font-medium text-stone-700">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                      مميز
                    </span>
                  </>
                )}
                {!item.is_available && (
                  <>
                    {(offerActive || item.is_featured) && (
                      <span className="text-stone-300" aria-hidden="true">·</span>
                    )}
                    <span className="inline-flex items-center gap-1 font-medium text-red-700">
                      <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                      غير متوفر حاليًا
                    </span>
                  </>
                )}
              </div>
            )}

            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#181512] leading-snug">
                {item.name}
              </h2>

              <div className="shrink-0 text-left">
                {offerActive ? (
                  <div className="flex flex-col items-end">
                    <span className="font-display text-base sm:text-lg font-bold text-[#B45309] tabular-nums">
                      {formatPrice(item.offer_price ?? item.price, currency)}
                    </span>
                    <span className="text-xs text-stone-400 line-through tabular-nums">
                      {formatPrice(item.price, currency)}
                    </span>
                  </div>
                ) : (
                  <span className="font-display text-base sm:text-lg font-bold text-[#181512] tabular-nums">
                    {formatPrice(item.price, currency)}
                  </span>
                )}
              </div>
            </div>

            {item.description.trim() && (
              <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                {item.description}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};

export const CategoryPage: React.FC<CategoryPageProps> = ({
  category,
  items,
  currency,
  onBack,
}) => {
  const categoryItems = getCategoryItems(items, category.id);

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium text-[#181512] transition-colors hover:bg-stone-200/60"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>العودة للرئيسية</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F2EEE8] text-[#B45309]">
              <CategoryIcon icon={category.icon} className="h-4 w-4" />
            </div>
            <h1 className="font-display text-base sm:text-lg font-bold text-[#181512] truncate">
              {category.name}
            </h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6 flex items-baseline justify-between border-b border-stone-200/80 pb-4">
          <h2 className="font-display text-2xl font-bold text-[#181512]">{category.name}</h2>
          <span className="text-xs text-stone-500 tabular-nums">
            {categoryItems.length}{' '}
            {categoryItems.length === 1
              ? 'صنف'
              : categoryItems.length === 2
                ? 'صنفان'
                : categoryItems.length <= 10
                  ? 'أصناف'
                  : 'صنف'}
          </span>
        </div>

        {categoryItems.length === 0 ? (
          <div className="rounded-2xl border border-stone-200/90 bg-white px-6 py-12 text-center">
            <p className="font-display text-base font-semibold text-[#181512]">
              لا توجد أصناف متاحة في هذا القسم حاليًا
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#181512] px-5 py-2.5 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-stone-800"
            >
              تصفح الأقسام الأخرى
            </button>
          </div>
        ) : (
          <div data-testid="category-items-list" className="grid grid-cols-1 gap-4">
            {categoryItems.map((item) => (
              <MenuItemCard key={item.id} item={item} currency={currency} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
