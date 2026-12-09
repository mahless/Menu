import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Category, MenuItem } from '../../types/menu';
import { useModalBackHandler } from '../../context/BackNavigationContext';
import { formatBytesKB } from '../../utils/imageOptimizer';
import { formatPrice, reorderList, validateItemInput } from '../../utils/menuLogic';
import { removeStoredImage, uploadOptimizedImage } from '../../services/menuRepository';

interface ItemsTabProps {
  categories: Category[];
  items: MenuItem[];
  currency: string;
  onChangeItems: (items: MenuItem[]) => void;
}

export const ItemsTab: React.FC<ItemsTabProps> = ({
  categories,
  items,
  currency,
  onChangeItems,
}) => {
  const sortedCategories = [...categories].sort((a, b) => a.sort_order - b.sort_order);
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string>(sortedCategories[0]?.id ?? '');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [compressionNote, setCompressionNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useModalBackHandler(Boolean(confirmDeleteId), () => setConfirmDeleteId(null));

  const effectiveCategoryId =
    categoryId && sortedCategories.some((c) => c.id === categoryId)
      ? categoryId
      : (sortedCategories[0]?.id ?? '');

  const resetForm = () => {
    setEditingId(null);
    setCategoryId(sortedCategories[0]?.id ?? '');
    setName('');
    setDescription('');
    setPrice('');
    setImageUrl(null);
    setIsVisible(true);
    setIsAvailable(true);
    setIsFeatured(false);
    setCompressionNote(null);
    setFormError(null);
  };

  const handleEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setCategoryId(item.category_id);
    setName(item.name);
    setDescription(item.description);
    setPrice(String(item.price));
    setImageUrl(item.image_url);
    setIsVisible(item.is_visible);
    setIsAvailable(item.is_available);
    setIsFeatured(item.is_featured);
    setCompressionNote(null);
    setFormError(null);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingImage(true);
    try {
      const previousUrl = imageUrl;
      const result = await uploadOptimizedImage(file, 'item');
      setImageUrl(result.url);
      setCompressionNote(
        `تم تحويل الصورة إلى WebP وتقليص الحجم من ${formatBytesKB(result.originalBytes)} إلى ${formatBytesKB(result.compressedBytes)}`,
      );
      if (previousUrl && previousUrl !== result.url) {
        void removeStoredImage(previousUrl);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'فشل رفع الصورة.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = () => {
    if (imageUrl) {
      void removeStoredImage(imageUrl);
    }
    setImageUrl(null);
    setCompressionNote(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    const existingItem = editingId ? items.find((i) => i.id === editingId) : undefined;

    const validationError = validateItemInput({
      name,
      category_id: effectiveCategoryId,
      price: numericPrice,
      is_offer: existingItem?.is_offer ?? false,
      offer_price: existingItem?.offer_price ?? null,
      offer_expires_at: existingItem?.offer_expires_at ?? null,
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }

    if (editingId && existingItem) {
      onChangeItems(
        items.map((it) =>
          it.id === editingId
            ? {
                ...it,
                category_id: effectiveCategoryId,
                name: name.trim(),
                description: description.trim(),
                price: numericPrice,
                image_url: imageUrl,
                is_visible: isVisible,
                is_available: isAvailable,
                is_featured: isFeatured,
              }
            : it,
        ),
      );
    } else {
      const catItemsCount = items.filter((i) => i.category_id === effectiveCategoryId).length;
      const newItem: MenuItem = {
        id: crypto.randomUUID(),
        category_id: effectiveCategoryId,
        name: name.trim(),
        description: description.trim(),
        price: numericPrice,
        image_url: imageUrl,
        is_visible: isVisible,
        is_available: isAvailable,
        is_featured: isFeatured,
        is_offer: false,
        offer_price: null,
        offer_expires_at: null,
        sort_order: catItemsCount,
      };
      onChangeItems([...items, newItem]);
    }
    resetForm();
  };

  const filteredItems = items
    .filter((i) => (filterCategoryId === 'all' ? true : i.category_id === filterCategoryId))
    .sort((a, b) => a.sort_order - b.sort_order);

  const categoryNameById = new Map(sortedCategories.map((c) => [c.id, c.name]));

  const handleReorderFiltered = (index: number, direction: 'up' | 'down') => {
    const reordered = reorderList(filteredItems, index, direction);
    const updatedMap = new Map(reordered.map((it) => [it.id, it]));
    onChangeItems(items.map((it) => updatedMap.get(it.id) ?? it));
  };

  const handleDelete = (item: MenuItem) => {
    if (item.image_url) {
      void removeStoredImage(item.image_url);
    }
    onChangeItems(items.filter((i) => i.id !== item.id));
    setConfirmDeleteId(null);
    if (editingId === item.id) {
      resetForm();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Add/Edit Item Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-5 lg:self-start"
      >
        <h2 className="font-display text-lg font-bold text-[#181512]">
          {editingId ? 'تعديل الصنف' : 'إضافة صنف جديد'}
        </h2>

        {sortedCategories.length === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            يرجى إضافة قسم واحد على الأقل من تبويب «الأقسام» قبل إضافة الأصناف.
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
              <label htmlFor="item-category" className="mb-1.5 block text-sm font-medium text-[#181512]">
                القسم
              </label>
              <select
                id="item-category"
                value={effectiveCategoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
              >
                {sortedCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="item-name" className="mb-1.5 block text-sm font-medium text-[#181512]">
                اسم الصنف
              </label>
              <input
                id="item-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="أدخل اسم الصنف"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
              />
            </div>

            <div>
              <label htmlFor="item-description" className="mb-1.5 block text-sm font-medium text-[#181512]">
                الوصف (اختياري)
              </label>
              <textarea
                id="item-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="مكونات الصنف أو طريقة التحضير"
                className="w-full rounded-xl border border-stone-300 bg-white p-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
              />
            </div>

            <div>
              <label htmlFor="item-price" className="mb-1.5 block text-sm font-medium text-[#181512]">
                السعر ({currency})
              </label>
              <input
                id="item-price"
                type="number"
                step="0.5"
                min="0"
                dir="ltr"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] tabular-nums outline-none focus:border-[#B45309]"
              />
            </div>

            {/* Optional Image with WebP auto-compression */}
            <div>
              <span className="mb-1.5 block text-sm font-medium text-[#181512]">
                صورة الصنف (اختيارية — تُحوّل تلقائيًا إلى WebP)
              </span>

              {imageUrl ? (
                <div className="space-y-2">
                  <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                    <img
                      src={imageUrl}
                      alt={name || 'معاينة الصورة'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-[#181512] hover:bg-stone-100">
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                      <span>تغيير الصورة</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleImageUpload}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      <span>إزالة الصورة</span>
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 bg-[#FAF8F5] px-4 py-4 text-center text-xs text-stone-600 transition-colors hover:border-[#B45309]">
                  <ImagePlus className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
                  <span>{uploadingImage ? 'جارٍ الضغط والتحويل إلى WebP...' : 'اختر صورة (اختياري)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={uploadingImage}
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              )}

              {compressionNote && (
                <p className="mt-1.5 text-xs text-emerald-800">{compressionNote}</p>
              )}
            </div>

            {/* Visibility / Availability / Featured */}
            <div className="space-y-2 rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
              <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 text-sm text-[#181512]">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="h-4 w-4 accent-[#B45309]"
                />
                <span>ظاهر للزبائن في المنيو</span>
              </label>

              <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 text-sm text-[#181512]">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="h-4 w-4 accent-[#B45309]"
                />
                <span>متوفر حاليًا</span>
              </label>

              <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 text-sm text-[#181512]">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#B45309]"
                />
                <span>تعيين كصنف مميز</span>
              </label>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={uploadingImage}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#181512] px-4 py-2.5 text-sm font-semibold text-[#FAF8F5] transition-colors hover:bg-stone-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingId ? 'حفظ تعديل الصنف' : 'إضافة الصنف'}</span>
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="min-h-[44px] rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100"
                >
                  إلغاء
                </button>
              )}
            </div>
          </div>
        )}
      </form>

      {/* Items List */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#181512]">
            الأصناف ({filteredItems.length})
          </h2>

          <select
            aria-label="تصفية حسب القسم"
            value={filterCategoryId}
            onChange={(e) => setFilterCategoryId(e.target.value)}
            className="min-h-[40px] rounded-xl border border-stone-300 bg-[#FAF8F5] px-3 text-xs font-medium text-[#181512] outline-none focus:border-[#B45309]"
          >
            <option value="all">جميع الأقسام</option>
            {sortedCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF8F5] p-8 text-center text-sm text-stone-600">
            لا توجد أصناف مطابقة بعد.
          </div>
        ) : (
          <ul className="space-y-3" data-testid="admin-items-list">
            {filteredItems.map((item, idx) => {
              const isConfirming = confirmDeleteId === item.id;
              return (
                <li key={item.id} className="rounded-xl border border-stone-200 bg-[#FAF8F5]/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-14 w-14 shrink-0 rounded-xl border border-stone-200 object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-display text-base font-bold text-[#181512] truncate">
                            {item.name}
                          </p>
                          {item.is_featured && (
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-label="مميز" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
                          {categoryNameById.get(item.category_id) ?? 'قسم'} ·{' '}
                          {formatPrice(item.price, currency)} ·{' '}
                          {item.is_visible ? 'ظاهر' : 'مخفي'} ·{' '}
                          {item.is_available ? 'متوفر' : 'غير متوفر'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleReorderFiltered(idx, 'up')}
                        disabled={idx === 0}
                        aria-label={`تحريك ${item.name} لأعلى`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorderFiltered(idx, 'down')}
                        disabled={idx === filteredItems.length - 1}
                        aria-label={`تحريك ${item.name} لأسفل`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeItems(
                            items.map((it) =>
                              it.id === item.id ? { ...it, is_visible: !it.is_visible } : it,
                            ),
                          )
                        }
                        aria-label={item.is_visible ? `إخفاء ${item.name}` : `إظهار ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                      >
                        {item.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-stone-400" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        aria-label={`تعديل ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(isConfirming ? null : item.id)}
                        aria-label={`حذف ${item.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-red-200/70 pt-3 text-xs text-red-800">
                      <span>هل تريد حذف «{item.name}» نهائيًا؟</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="min-h-[36px] rounded-lg bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-stone-700 hover:bg-stone-100"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
