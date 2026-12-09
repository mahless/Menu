import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Category, CategoryIconId, MenuItem } from '../../types/menu';
import { useModalBackHandler } from '../../context/BackNavigationContext';
import { reorderList, validateCategoryInput } from '../../utils/menuLogic';
import { CATEGORY_ICON_OPTIONS, CategoryIcon } from '../CategoryIcon';

interface CategoriesTabProps {
  categories: Category[];
  items: MenuItem[];
  onChangeCategories: (categories: Category[]) => void;
  onRemoveItemsByCategory: (categoryId: string) => void;
}

export const CategoriesTab: React.FC<CategoriesTabProps> = ({
  categories,
  items,
  onChangeCategories,
  onRemoveItemsByCategory,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<CategoryIconId>('utensils');
  const [isVisible, setIsVisible] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useModalBackHandler(Boolean(confirmDeleteId), () => setConfirmDeleteId(null));

  const sortedCategories = [...categories].sort((a, b) => a.sort_order - b.sort_order);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setIcon('utensils');
    setIsVisible(true);
    setFormError(null);
  };

  const handleEdit = (category: Category) => {
    setEditingId(category.id);
    setName(category.name);
    setIcon(category.icon);
    setIsVisible(category.is_visible);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateCategoryInput(name);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const cleanName = name.trim();
    if (editingId) {
      onChangeCategories(
        sortedCategories.map((c) =>
          c.id === editingId ? { ...c, name: cleanName, icon, is_visible: isVisible } : c,
        ),
      );
    } else {
      const newCategory: Category = {
        id: crypto.randomUUID(),
        name: cleanName,
        icon,
        sort_order: sortedCategories.length,
        is_visible: isVisible,
      };
      onChangeCategories([...sortedCategories, newCategory]);
    }
    resetForm();
  };

  const handleReorder = (index: number, direction: 'up' | 'down') => {
    onChangeCategories(reorderList(sortedCategories, index, direction));
  };

  const handleToggleVisibility = (categoryId: string) => {
    onChangeCategories(
      sortedCategories.map((c) =>
        c.id === categoryId ? { ...c, is_visible: !c.is_visible } : c,
      ),
    );
  };

  const handleDelete = (categoryId: string) => {
    const remaining = sortedCategories
      .filter((c) => c.id !== categoryId)
      .map((c, idx) => ({ ...c, sort_order: idx }));
    onChangeCategories(remaining);
    onRemoveItemsByCategory(categoryId);
    setConfirmDeleteId(null);
    if (editingId === categoryId) {
      resetForm();
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-5 lg:self-start"
      >
        <h2 className="font-display text-lg font-bold text-[#181512]">
          {editingId ? 'تعديل القسم' : 'إضافة قسم جديد'}
        </h2>

        {formError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
          >
            {formError}
          </div>
        )}

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="category-name" className="mb-1.5 block text-sm font-medium text-[#181512]">
              اسم القسم
            </label>
            <input
              id="category-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: المشويات، المشروبات الساخنة..."
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-[#181512] outline-none focus:border-[#B45309]"
            />
          </div>

          <div>
            <span className="mb-2 block text-sm font-medium text-[#181512]">أيقونة القسم</span>
            <div className="grid grid-cols-4 gap-2">
              {CATEGORY_ICON_OPTIONS.map((opt) => {
                const selected = icon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setIcon(opt.id)}
                    title={opt.label}
                    aria-label={opt.label}
                    aria-pressed={selected}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-colors ${
                      selected
                        ? 'border-[#181512] bg-[#181512] text-amber-400'
                        : 'border-stone-200 bg-[#FAF8F5] text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <CategoryIcon icon={opt.id} className="h-5 w-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[#181512]">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={(e) => setIsVisible(e.target.checked)}
              className="h-4 w-4 accent-[#B45309]"
            />
            <span>إظهار القسم للزبائن</span>
          </label>

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#181512] px-4 py-2.5 text-sm font-semibold text-[#FAF8F5] transition-colors hover:bg-stone-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{editingId ? 'حفظ تعديل القسم' : 'إضافة القسم'}</span>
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
      </form>

      {/* List */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#181512]">
            ترتيب الأقسام ({sortedCategories.length})
          </h2>
          <span className="text-xs text-stone-500">رتّب الأقسام كما ستظهر للزبون</span>
        </div>

        {sortedCategories.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-[#FAF8F5] p-8 text-center text-sm text-stone-600">
            لم تتم إضافة أي أقسام بعد. أضف أول قسم من النموذج المجاور.
          </div>
        ) : (
          <ul className="space-y-3" data-testid="admin-categories-list">
            {sortedCategories.map((cat, idx) => {
              const count = items.filter((i) => i.category_id === cat.id).length;
              const isConfirmingDelete = confirmDeleteId === cat.id;

              return (
                <li
                  key={cat.id}
                  className="rounded-xl border border-stone-200 bg-[#FAF8F5]/70 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-stone-200 text-[#B45309]">
                        <CategoryIcon icon={cat.icon} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-[#181512] truncate">
                          {cat.name}
                        </p>
                        <p className="text-xs text-stone-500 tabular-nums">
                          {count} صنف · {cat.is_visible ? 'ظاهر' : 'مخفي'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, 'up')}
                        disabled={idx === 0}
                        aria-label={`تحريك قسم ${cat.name} لأعلى`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-40"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, 'down')}
                        disabled={idx === sortedCategories.length - 1}
                        aria-label={`تحريك قسم ${cat.name} لأسفل`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-40"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(cat.id)}
                        aria-label={cat.is_visible ? `إخفاء قسم ${cat.name}` : `إظهار قسم ${cat.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                      >
                        {cat.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-stone-400" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(cat)}
                        aria-label={`تعديل قسم ${cat.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(isConfirmingDelete ? null : cat.id)}
                        aria-label={`حذف قسم ${cat.name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-red-200/70 pt-3 text-xs text-red-800">
                      <span>سيتم حذف القسم وجميع الأصناف المرتبطة به ({count}). هل أنت متأكد؟</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDelete(cat.id)}
                          className="min-h-[36px] rounded-lg bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800"
                        >
                          نعم، احذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-stone-700 hover:bg-stone-100"
                        >
                          تراجع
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
