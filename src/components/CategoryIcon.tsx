import React from 'react';
import {
  CakeSlice,
  Coffee,
  Croissant,
  CupSoda,
  Fish,
  Flame,
  IceCreamCone,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  Utensils,
} from 'lucide-react';
import type { CategoryIconId } from '../types/menu';

export const CATEGORY_ICON_OPTIONS: Array<{ id: CategoryIconId; label: string }> = [
  { id: 'utensils', label: 'أطباق رئيسية' },
  { id: 'flame', label: 'مشويات' },
  { id: 'salad', label: 'سلطات ومقبلات' },
  { id: 'soup', label: 'شوربات' },
  { id: 'pizza', label: 'بيتزا ومعجنات' },
  { id: 'sandwich', label: 'سندويتشات وبرجر' },
  { id: 'fish', label: 'مأكولات بحرية' },
  { id: 'coffee', label: 'قهوة ومشروبات ساخنة' },
  { id: 'cup-soda', label: 'عصائر ومشروبات باردة' },
  { id: 'cake', label: 'حلويات' },
  { id: 'ice-cream', label: 'آيس كريم' },
  { id: 'croissant', label: 'مخبوزات وفطور' },
];

interface CategoryIconProps {
  icon: CategoryIconId;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ icon, className = 'w-6 h-6' }) => {
  switch (icon) {
    case 'flame':
      return <Flame className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'salad':
      return <Salad className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'soup':
      return <Soup className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'pizza':
      return <Pizza className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'sandwich':
      return <Sandwich className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'fish':
      return <Fish className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'cup-soda':
      return <CupSoda className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'cake':
      return <CakeSlice className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'ice-cream':
      return <IceCreamCone className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'croissant':
      return <Croissant className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'utensils':
    default:
      return <Utensils className={className} strokeWidth={1.75} aria-hidden="true" />;
  }
};
