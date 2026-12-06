-- =====================================================================
-- Handwerker (Wolfsburg tadilat firmaları) – Veritabanı şeması
-- Aynı Supabase projesini EssenFinder ile paylaşır. Her uygulamanın
-- tabloları kendi önekiyle ayrılır: bu uygulama için "hw_".
-- Supabase SQL Editor'de çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Not: public.set_updated_at() fonksiyonu schema.sql içinde tanımlıdır;
-- burada da tanımlanır ki dosya tek başına çalışabilsin.
-- =====================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Firma durumu (kullanıcı başına, firma başına tek satır)
-- firm_key: uygulamadaki sabit firma listesinden türetilen anahtar
-- ---------------------------------------------------------------------

create table if not exists public.hw_firm_status (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  firm_key text not null check (length(firm_key) between 1 and 200),
  status text not null default 'open'
    check (status in ('open', 'to_call', 'called', 'offer', 'rejected')),
  favorite boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, firm_key)
);

-- ---------------------------------------------------------------------
-- Notlar (firma notu ya da firma_key boşsa genel not)
-- kind: note = serbest not, call = görüşme, offer = teklif (amount),
--       appointment = randevu (due_at), impression = izlenim (rating)
-- ---------------------------------------------------------------------

create table if not exists public.hw_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  firm_key text check (firm_key is null or length(firm_key) between 1 and 200),
  kind text not null default 'note'
    check (kind in ('note', 'call', 'offer', 'appointment', 'impression')),
  body text not null default '' check (length(body) <= 5000),
  amount numeric(12, 2) check (amount is null or amount >= 0),
  due_at timestamptz,
  rating smallint check (rating is null or rating between 1 and 5),
  pinned boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(trim(body)) > 0 or amount is not null or due_at is not null or rating is not null)
);

create index if not exists hw_notes_user_firm_idx on public.hw_notes (user_id, firm_key);
create index if not exists hw_notes_user_due_idx on public.hw_notes (user_id, due_at) where due_at is not null;

drop trigger if exists hw_notes_set_updated_at on public.hw_notes;
create trigger hw_notes_set_updated_at
  before update on public.hw_notes
  for each row execute function public.set_updated_at();

drop trigger if exists hw_firm_status_set_updated_at on public.hw_firm_status;
create trigger hw_firm_status_set_updated_at
  before update on public.hw_firm_status
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Maliyet hesabı (kullanıcı başına tek kayıt: odalar + birim fiyatlar)
-- ---------------------------------------------------------------------

create table if not exists public.hw_estimates (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 200000),
  updated_at timestamptz not null default now()
);

drop trigger if exists hw_estimates_set_updated_at on public.hw_estimates;
create trigger hw_estimates_set_updated_at
  before update on public.hw_estimates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Yetkiler: yalnızca giriş yapmış kullanıcı, yalnızca kendi satırları
-- ---------------------------------------------------------------------

revoke all on public.hw_firm_status, public.hw_notes, public.hw_estimates from anon;
grant select, insert, update, delete on public.hw_firm_status, public.hw_notes, public.hw_estimates to authenticated;

alter table public.hw_firm_status enable row level security;
alter table public.hw_notes enable row level security;
alter table public.hw_estimates enable row level security;

drop policy if exists "hw_firm_status_own" on public.hw_firm_status;
create policy "hw_firm_status_own" on public.hw_firm_status
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "hw_estimates_own" on public.hw_estimates;
create policy "hw_estimates_own" on public.hw_estimates
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "hw_notes_own" on public.hw_notes;
create policy "hw_notes_own" on public.hw_notes
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- Realtime: notlar ve durumlar diğer cihazlara anında yansısın
-- (yayın yoksa – ör. yerel test – sessizce atlanır)
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['hw_notes', 'hw_firm_status'] loop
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
