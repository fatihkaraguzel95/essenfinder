-- =====================================================================
-- Einkaufsliste (cartapp) – Veritabanı şeması
-- github.com/fatihkaraguzel95/cartapp uygulamasından taşındı.
-- Ortak Supabase projesinde tablolar "cart_" önekiyle ayrılır.
-- Supabase SQL Editor'de çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Ürün kataloğu için ardından cart_seed.sql dosyasını çalıştırın.
-- =====================================================================

-- Ürünler (hazır katalog + kullanıcıların eklediği özel ürünler)
create table if not exists public.cart_products (
  id uuid primary key default gen_random_uuid(),
  name_tr text not null check (length(trim(name_tr)) > 0),
  name_de text not null,
  category text not null,
  emoji text not null default '🛒',
  search_terms text,
  is_custom boolean not null default false,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists cart_products_catalog_key
  on public.cart_products (name_tr, name_de) where not is_custom;

-- Alışveriş listeleri
create table if not exists public.cart_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  join_code text unique not null,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Liste üyeleri
create table if not exists public.cart_list_members (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.cart_lists(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (list_id, user_id)
);

-- Sepetteki ürünler
create table if not exists public.cart_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.cart_lists(id) on delete cascade,
  product_id uuid not null references public.cart_products(id) on delete cascade,
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  added_at timestamptz not null default now(),
  quantity integer not null default 1 check (quantity between 1 and 9999),
  unit text not null default 'adet',
  unique (list_id, product_id)
);

create index if not exists cart_list_members_user_idx on public.cart_list_members (user_id);
create index if not exists cart_list_items_list_idx on public.cart_list_items (list_id);

-- ---------------------------------------------------------------------
-- Yardımcı fonksiyonlar (RLS içinde özyinelemeyi önlemek için SECURITY DEFINER)
-- ---------------------------------------------------------------------

create or replace function public.cart_is_member(p_list_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.cart_list_members where list_id = p_list_id and user_id = auth.uid()
  ) or exists (
    select 1 from public.cart_lists where id = p_list_id and owner_id = auth.uid()
  );
$$;

-- Koda katılma: üye olmayan kullanıcı listeyi göremediği için RPC ile yapılır.
create or replace function public.cart_join_list(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_list uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select id into v_list from public.cart_lists where join_code = upper(trim(p_code));
  if v_list is null then
    return null;
  end if;
  insert into public.cart_list_members (list_id, user_id)
  values (v_list, auth.uid())
  on conflict (list_id, user_id) do nothing;
  return v_list;
end;
$$;

-- Liste oluşturma: liste + sahibin üyeliği tek işlemde.
create or replace function public.cart_create_list(p_name text)
returns public.cart_lists
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.cart_lists;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'name required' using errcode = '22023';
  end if;
  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.cart_lists where join_code = v_code);
  end loop;
  insert into public.cart_lists (name, join_code, owner_id)
  values (trim(p_name), v_code, auth.uid())
  returning * into v_row;
  insert into public.cart_list_members (list_id, user_id) values (v_row.id, auth.uid());
  return v_row;
end;
$$;

revoke all on function public.cart_is_member(uuid) from public;
revoke all on function public.cart_join_list(text) from public;
revoke all on function public.cart_create_list(text) from public;
grant execute on function public.cart_is_member(uuid) to authenticated;
grant execute on function public.cart_join_list(text) to authenticated;
grant execute on function public.cart_create_list(text) to authenticated;

-- ---------------------------------------------------------------------
-- Yetkiler ve RLS: yalnızca giriş yapmış kullanıcılar
-- ---------------------------------------------------------------------

revoke all on public.cart_products, public.cart_lists, public.cart_list_members, public.cart_list_items from anon;
grant select, insert, update, delete
  on public.cart_products, public.cart_lists, public.cart_list_members, public.cart_list_items
  to authenticated;

alter table public.cart_products enable row level security;
alter table public.cart_lists enable row level security;
alter table public.cart_list_members enable row level security;
alter table public.cart_list_items enable row level security;

-- Ürünler: herkes okur; özel ürünü yalnızca ekleyen ekler/siler
drop policy if exists "cart_products_select" on public.cart_products;
create policy "cart_products_select" on public.cart_products
  for select to authenticated using (true);
drop policy if exists "cart_products_insert" on public.cart_products;
create policy "cart_products_insert" on public.cart_products
  for insert to authenticated with check (is_custom and created_by = auth.uid());
drop policy if exists "cart_products_delete" on public.cart_products;
create policy "cart_products_delete" on public.cart_products
  for delete to authenticated using (is_custom and created_by = auth.uid());

-- Listeler
drop policy if exists "cart_lists_select" on public.cart_lists;
create policy "cart_lists_select" on public.cart_lists
  for select to authenticated using (public.cart_is_member(id));
drop policy if exists "cart_lists_insert" on public.cart_lists;
create policy "cart_lists_insert" on public.cart_lists
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "cart_lists_update" on public.cart_lists;
create policy "cart_lists_update" on public.cart_lists
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "cart_lists_delete" on public.cart_lists;
create policy "cart_lists_delete" on public.cart_lists
  for delete to authenticated using (owner_id = auth.uid());

-- Üyeler
drop policy if exists "cart_members_select" on public.cart_list_members;
create policy "cart_members_select" on public.cart_list_members
  for select to authenticated using (user_id = auth.uid() or public.cart_is_member(list_id));
drop policy if exists "cart_members_delete" on public.cart_list_members;
create policy "cart_members_delete" on public.cart_list_members
  for delete to authenticated using (user_id = auth.uid());

-- Sepet
drop policy if exists "cart_items_select" on public.cart_list_items;
create policy "cart_items_select" on public.cart_list_items
  for select to authenticated using (public.cart_is_member(list_id));
drop policy if exists "cart_items_insert" on public.cart_list_items;
create policy "cart_items_insert" on public.cart_list_items
  for insert to authenticated with check (public.cart_is_member(list_id));
drop policy if exists "cart_items_update" on public.cart_list_items;
create policy "cart_items_update" on public.cart_list_items
  for update to authenticated using (public.cart_is_member(list_id)) with check (public.cart_is_member(list_id));
drop policy if exists "cart_items_delete" on public.cart_list_items;
create policy "cart_items_delete" on public.cart_list_items
  for delete to authenticated using (public.cart_is_member(list_id));

-- ---------------------------------------------------------------------
-- Realtime (yayın yoksa – ör. yerel test – atlanır)
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['cart_list_items', 'cart_list_members', 'cart_products'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end
$$;
