import React, { useState } from 'react';
import { Clock, Tag, Trash2 } from 'lucide-react';
import type { MenuItem } from '../../types/menu';
import { formatPrice, isOfferActive, isOfferExpired, validateItemInput } from '../../utils/menuLogic';

interface OffersTabProps {
  items: MenuItem[];
  currency: string;
  onChangeItems: (items: MenuItem[]) => void;
}

function toLocalDateTimeInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const OffersTab: React.FC<OffersTabProps> = ({ items, currency, onChangeItems }) => {
  const [selectedItemId, setSelectedItemId] = useState<string>(items[0]?.id ?? '');
  const [offerPrice, setOfferPrice] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveSelectedId =
    selectedItemId && items.some((i) => i.id === selectedItemId)
      ? selectedItemId
      : (items[0]?.id ?? '');

  const selectedItem = items.find((i) => i.id === effectiveSelectedId) ?? null;

  const handleSelectItem = (id: string) => {
    setSelectedItemId(id);
    const target = items.find((i) => i.id === id);
    if (target) {
      setOfferPrice(target.offer_price !== null ? String(target.offer_price) : '');
      setExpiresAt(toLocalDateTimeInputValue(target.offer_expires_at));
    }
    setFormError(null);
  };

  const handleSaveOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    const parsedOfferPrice = Number(offerPrice);
    const parsedExpiry = expiresAt ? new Date(expiresAt) : null;
    if (expiresAt && (!parsedExpiry || Number.isNaN(parsedExpiry.getTime()))) {
      setFormError('تاريخ انتهاء العرض غير صالح.');
      return;
    }
    const isoExpiry = parsedExpiry ? parsedExpiry.toISOString() : null;

    const validationError = validateItemInput({
      name: selectedItem.name,
      category_id: selectedItem.category_id,
      price: selectedItem.price,
      is_offer: true,
      offer_price: parsedOfferPrice,
      offer_expires_at: isoExpiry,
    });

    if (validationError) {
      setFormError(validationError);
      return;
    }

    onChangeItems(
      items.map((it) =>
        it.id === selectedItem.id
          ? {
              ...it,
              is_offer: true,
              offer_price: parsedOfferPrice,
              offer_expires_at: isoExpiry,
            }
          : it,
      ),
    );
    setFormError(null);
  };

  const handleDisableOffer = (itemId: string) => {
    onChangeItems(
      items.map((it) =>
        it.id === itemId
          ? { ...it, is_offer: false, offer_price: null, offer_expires_at: null }
          : it,
      ),
    );
  };

  const offerItems = items.filter((i) => i.is_offer);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSaveOffer}
        className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-5 lg:self-start"
      >
        <h2 className="font-display text-lg font-bold text-[#181512]">تحديد عرض على صنف</h2>

        {items.length === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            أضف أصنافًا أولًا من تبويب «الأصناف» لتتمكن من تفعيل العروض عليها.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              >
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="offer-item" className="mb-1.5 block text-sm font-medium text-[#181512]">
                اختر الصنف
              </label>
              <select
                id="offer-item"
                value={effectiveSelectedId}
                onChange={(e) => handleSelectItem(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
              >
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({formatPrice(item.price, currency)})
                  </option>
                ))}
              </select>
            </div>

            {selectedItem && (
              <p className="text-xs text-stone-600 tabular-nums">
                السعر الأصلي: <strong>{formatPrice(selectedItem.price, currency)}</strong>
              </p>
            )}

            <div>
              <label htmlFor="offer-price" className="mb-1.5 block text-sm font-medium text-[#181512]">
                سعر العرض الجديد ({currency})
              </label>
              <input
                id="offer-price"
                type="number"
                step="0.5"
                min="0"
                dir="ltr"
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
                placeholder="أقل من السعر الأصلي"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] tabular-nums outline-none focus:border-[#B45309]"
              />
            </div>

            <div>
              <label htmlFor="offer-expiry" className="mb-1.5 block text-sm font-medium text-[#181512]">
                تاريخ ووقت انتهاء العرض (اختياري)
              </label>
              <input
                id="offer-expiry"
                type="datetime-local"
                dir="ltr"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
              />
              <p className="mt-1 text-xs text-stone-500">
                ينتهي العرض ويختفي تلقائيًا من «عروض اليوم» بمجرد تجاوز هذا الموعد.
              </p>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#181512] px-4 py-2.5 text-sm font-semibold text-[#FAF8F5] transition-colors hover:bg-stone-800"
            >
              <Tag className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>تفعيل / تحديث العرض</span>
            </button>
          </div>
        )}
      </form>

      {/* Active & Expired Offers List */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#181512]">
            العروض المفعّلة ({offerItems.length})
          </h2>
          <span className="text-xs text-stone-500">يختفي القسم من الصفحة الرئيسية إذا لم توجد عروض نشطة</span>
        </div>

        {offerItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF8F5] p-8 text-center text-sm text-stone-600">
            لا توجد عروض حالية. قسم «عروض اليوم» مخفي الآن لدى الزبائن.
          </div>
        ) : (
          <ul className="space-y-3" data-testid="admin-offers-list">
            {offerItems.map((item) => {
              const active = isOfferActive(item);
              const expired = isOfferExpired(item);
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FAF8F5]/70 p-4"
                >
                  <div>
                    <p className="font-display text-base font-bold text-[#181512]">{item.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="font-bold text-[#B45309]">
                        {formatPrice(item.offer_price ?? item.price, currency)}
                      </span>
                      <span className="text-stone-400 line-through">
                        {formatPrice(item.price, currency)}
                      </span>
                      <span className="text-stone-300" aria-hidden="true">·</span>
                      <span
                        className={
                          active
                            ? 'font-medium text-emerald-800'
                            : expired
                              ? 'font-medium text-red-700'
                              : 'font-medium text-stone-600'
                        }
                      >
                        {active ? 'عرض نشط' : expired ? 'منتهي الصلاحية' : 'موقوف (الصنف مخفي أو غير متوفر)'}
                      </span>
                      {item.offer_expires_at && (
                        <>
                          <span className="text-stone-300" aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-stone-600">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {new Intl.DateTimeFormat('ar-EG', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            }).format(new Date(item.offer_expires_at))}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectItem(item.id)}
                      className="min-h-[38px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-[#181512] hover:bg-stone-100"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDisableOffer(item.id)}
                      aria-label={`إلغاء عرض ${item.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
