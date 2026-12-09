-- =============================================================================
-- Digital Restaurant Menu - Supabase Free Tier Schema & Strict RLS Policies
-- =============================================================================
-- Run this script in the Supabase Dashboard -> SQL Editor.
-- Compatible with Supabase Free Tier (PostgreSQL + Auth + Storage).
-- Safe to re-run (idempotent). No Realtime or paid extensions required.

-- 1. Extensions
create extension if not exists pgcrypto;

-- 2. Admin Allowlist Table (maps Supabase Auth users to restaurant admins)
create table if not exists public.admin_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.admin_profiles enable row level security;

-- Helper function to check if current authenticated user is an authorized admin
create or replace function public.is_restaurant_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_profiles
    where user_id = auth.uid()
  );
$$;

-- Only an admin can view their own admin profile (no client-side self-registration)
drop policy if exists "Admins can read own profile" on public.admin_profiles;
create policy "Admins can read own profile"
  on public.admin_profiles
  for select
  to authenticated
  using (user_id = auth.uid());

-- 3. Restaurant Settings Table (Single-row configuration + published version)
create table if not exists public.restaurant_settings (
  id integer primary key default 1 check (id = 1),
  name text not null default '',
  address text not null default '',
  currency text not null default 'ج.م',
  logo_url text,
  cover_url text,
  facebook_url text not null default '',
  instagram_url text not null default '',
  whatsapp_number text not null default '',
  phone_number text not null default '',
  maps_url text not null default '',
  menu_version integer not null default 1,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.restaurant_settings enable row level security;

-- Anyone (customers scanning QR) can read restaurant info and menu_version
drop policy if exists "Public can read restaurant settings" on public.restaurant_settings;
create policy "Public can read restaurant settings"
  on public.restaurant_settings
  for select
  to anon, authenticated
  using (true);

-- Only authorized admin can insert or update restaurant settings
drop policy if exists "Admins can insert restaurant settings" on public.restaurant_settings;
create policy "Admins can insert restaurant settings"
  on public.restaurant_settings
  for insert
  to authenticated
  with check (public.is_restaurant_admin());

drop policy if exists "Admins can update restaurant settings" on public.restaurant_settings;
create policy "Admins can update restaurant settings"
  on public.restaurant_settings
  for update
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

-- Ensure row 1 exists with empty defaults (no fake restaurant data)
insert into public.restaurant_settings (id)
values (1)
on conflict (id) do nothing;

-- 4. Categories Table
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text not null default 'utensils',
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_sort_order
  on public.categories (sort_order asc, created_at asc);

alter table public.categories enable row level security;

-- Public sees only visible categories; admins see all categories
drop policy if exists "Public reads visible categories, admins read all" on public.categories;
create policy "Public reads visible categories, admins read all"
  on public.categories
  for select
  to anon, authenticated
  using (is_visible = true or public.is_restaurant_admin());

drop policy if exists "Admins can insert categories" on public.categories;
create policy "Admins can insert categories"
  on public.categories
  for insert
  to authenticated
  with check (public.is_restaurant_admin());

drop policy if exists "Admins can update categories" on public.categories;
create policy "Admins can update categories"
  on public.categories
  for update
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

drop policy if exists "Admins can delete categories" on public.categories;
create policy "Admins can delete categories"
  on public.categories
  for delete
  to authenticated
  using (public.is_restaurant_admin());

-- 5. Menu Items Table
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(10, 2) not null check (price >= 0),
  image_url text,
  is_visible boolean not null default true,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  is_offer boolean not null default false,
  offer_price numeric(10, 2) check (offer_price is null or offer_price >= 0),
  offer_expires_at timestamptz,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_offer_state check (
    (is_offer = false and offer_price is null)
    or (is_offer = true and offer_price is not null and offer_price >= 0 and offer_price < price)
  )
);

create index if not exists idx_menu_items_category_sort
  on public.menu_items (category_id, sort_order asc, created_at asc);

create index if not exists idx_menu_items_active_offers
  on public.menu_items (is_offer, is_visible, is_available)
  where is_offer = true;

alter table public.menu_items enable row level security;

-- Public reads only visible items in visible categories; admins read all
drop policy if exists "Public reads visible menu items, admins read all" on public.menu_items;
create policy "Public reads visible menu items, admins read all"
  on public.menu_items
  for select
  to anon, authenticated
  using (
    public.is_restaurant_admin()
    or (
      is_visible = true
      and exists (
        select 1 from public.categories c
        where c.id = category_id and c.is_visible = true
      )
    )
  );

drop policy if exists "Admins can insert menu items" on public.menu_items;
create policy "Admins can insert menu items"
  on public.menu_items
  for insert
  to authenticated
  with check (public.is_restaurant_admin());

drop policy if exists "Admins can update menu items" on public.menu_items;
create policy "Admins can update menu items"
  on public.menu_items
  for update
  to authenticated
  using (public.is_restaurant_admin())
  with check (public.is_restaurant_admin());

drop policy if exists "Admins can delete menu items" on public.menu_items;
create policy "Admins can delete menu items"
  on public.menu_items
  for delete
  to authenticated
  using (public.is_restaurant_admin());

-- 6. Automatic updated_at Trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurant_settings_updated_at on public.restaurant_settings;
create trigger trg_restaurant_settings_updated_at
  before update on public.restaurant_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row execute function public.set_updated_at();

-- 7. Supabase Storage Bucket for WebP Menu Images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'menu-images',
  'menu-images',
  true,
  2097152, -- 2 MB max per compressed WebP image
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS Policies: Anyone can view menu images, only authorized admins can upload/modify/delete
drop policy if exists "Public can view menu images" on storage.objects;
create policy "Public can view menu images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'menu-images');

drop policy if exists "Admins can upload menu images" on storage.objects;
create policy "Admins can upload menu images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'menu-images'
    and public.is_restaurant_admin()
  );

drop policy if exists "Admins can update menu images" on storage.objects;
create policy "Admins can update menu images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_restaurant_admin()
  )
  with check (
    bucket_id = 'menu-images'
    and public.is_restaurant_admin()
  );

drop policy if exists "Admins can delete menu images" on storage.objects;
create policy "Admins can delete menu images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'menu-images'
    and public.is_restaurant_admin()
  );

-- 8. Explicit Schema & Table Grants (Required for PostgreSQL before RLS runs)
grant usage on schema public to anon, authenticated;

grant select on public.restaurant_settings to anon, authenticated;
grant insert, update on public.restaurant_settings to authenticated;

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

grant select on public.menu_items to anon, authenticated;
grant insert, update, delete on public.menu_items to authenticated;

grant select on public.admin_profiles to authenticated;

grant execute on function public.is_restaurant_admin() to anon, authenticated;

-- =============================================================================
-- POST-SETUP ADMIN REGISTRATION (IMPORTANT):
-- After creating your admin user in Supabase Dashboard -> Authentication -> Users,
-- run the following SQL (replacing the email with your admin email):
--
-- insert into public.admin_profiles (user_id, email)
-- select id, email from auth.users where email = 'owner@yourrestaurant.com'
-- on conflict (user_id) do nothing;
-- =============================================================================
