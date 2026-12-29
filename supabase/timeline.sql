-- =====================================================================
-- Zeitplan (süreç takip / timeline) – Veritabanı şeması
-- Ortak Supabase projesinde tablolar "tl_" önekiyle ayrılır.
-- Supabase SQL Editor'de çalıştırın. Tekrar çalıştırmak güvenlidir.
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

create table if not exists public.tl_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  start_date date not null,
  end_date date not null,
  category text not null default '' check (length(category) <= 80),
  color text not null default 'blue',
  notes text not null default '' check (length(notes) <= 5000),
  sort_order integer not null default 0,
  -- Excel içe aktarmada aynı satırın tekrar eklenmesini önler
  source_key text check (source_key is null or length(source_key) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- Bitirilen olaylar (NULL = devam ediyor)
alter table public.tl_events add column if not exists done_at timestamptz;

-- Hazır renk adı ya da paletten seçilen özel renk (#rrggbb)
alter table public.tl_events drop constraint if exists tl_events_color_check;
alter table public.tl_events add constraint tl_events_color_check
  check (color ~ '^([a-z]{2,12}|#[0-9a-f]{6})$');

create index if not exists tl_events_user_start_idx on public.tl_events (user_id, start_date);
-- Tam (kısmi olmayan) benzersizlik: upsert "on conflict (user_id, source_key)" bunu kullanır.
-- NULL değerler birbirinden farklı sayıldığı için elle eklenen olaylar etkilenmez.
create unique index if not exists tl_events_user_source_key
  on public.tl_events (user_id, source_key);

drop trigger if exists tl_events_set_updated_at on public.tl_events;
create trigger tl_events_set_updated_at
  before update on public.tl_events
  for each row execute function public.set_updated_at();

revoke all on public.tl_events from anon;
grant select, insert, update, delete on public.tl_events to authenticated;

alter table public.tl_events enable row level security;

drop policy if exists "tl_events_own" on public.tl_events;
create policy "tl_events_own" on public.tl_events
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tl_events'
     ) then
    alter publication supabase_realtime add table public.tl_events;
  end if;
end
$$;
