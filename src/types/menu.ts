export type CategoryIconId =
  | 'utensils'
  | 'flame'
  | 'salad'
  | 'soup'
  | 'pizza'
  | 'sandwich'
  | 'fish'
  | 'coffee'
  | 'cup-soda'
  | 'cake'
  | 'ice-cream'
  | 'croissant';

export interface RestaurantSettings {
  id: number;
  name: string;
  address: string;
  currency: string;
  logo_url: string | null;
  cover_url: string | null;
  facebook_url: string;
  instagram_url: string;
  whatsapp_number: string;
  phone_number: string;
  maps_url: string;
  menu_version: number;
  published_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  icon: CategoryIconId;
  sort_order: number;
  is_visible: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price: number;
  image_url: string | null;
  is_visible: boolean;
  is_available: boolean;
  is_featured: boolean;
  is_offer: boolean;
  offer_price: number | null;
  offer_expires_at: string | null;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface MenuSnapshot {
  restaurant: RestaurantSettings;
  categories: Category[];
  items: MenuItem[];
  cachedAt?: string;
  sourceKey?: string;
}

export type DataSourceMode = 'supabase' | 'local-preview';

export interface AdminSession {
  email: string;
  mode: DataSourceMode;
}

export interface DraftMenuState {
  restaurant: RestaurantSettings;
  categories: Category[];
  items: MenuItem[];
}
