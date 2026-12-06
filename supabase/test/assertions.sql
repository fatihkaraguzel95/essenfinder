-- =====================================================================
-- EssenFinder SQL doğrulama testleri (run.sh tarafından çalıştırılır)
-- =====================================================================
\set ON_ERROR_STOP on

create or replace function pg_temp.check_that(cond boolean, msg text)
returns text language plpgsql as $$
begin
  if cond is not true then
    raise exception 'TEST BAŞARISIZ: %', msg;
  end if;
  return 'OK: ' || msg;
end $$;

create or replace function pg_temp.ids(names text[])
returns bigint[] language sql stable as $$
  select coalesce(array_agg(id), '{}') from public.ingredients where name = any(names)
$$;

\pset tuples_only on
\pset format unaligned

-- Sayımlar
select pg_temp.check_that((select count(*) from public.ingredient_categories) = 12, '12 kategori');
select pg_temp.check_that((select count(*) from public.ingredients) >= 300,
  'en az 300 malzeme (' || (select count(*) from public.ingredients) || ')');
select pg_temp.check_that((select count(*) from public.ingredients where is_staple) between 5 and 40,
  'temel malzeme sayısı makul (' || (select count(*) from public.ingredients where is_staple) || ')');
select pg_temp.check_that((select count(*) from public.recipes) = 5, '5 örnek tarif (çift çalıştırmada çoğalmadı)');
select pg_temp.check_that((select count(*) from public.recipe_ingredients) = 44,
  '44 tarif-malzeme satırı, hepsi eşleşti (' || (select count(*) from public.recipe_ingredients) || ')');
select pg_temp.check_that((select count(*) from storage.buckets where id = 'recipe-images' and public) = 1, 'public bucket var');
select pg_temp.check_that(
  (select file_size_limit = 10485760 and allowed_mime_types = array['image/jpeg','image/png','image/webp']
   from storage.buckets where id = 'recipe-images'),
  'bucket limiti 10 MB, sadece jpeg/png/webp');
select pg_temp.check_that(
  (select count(*) from (select lower(name) from public.ingredients group by 1 having count(*) > 1) d) = 0,
  'malzeme adları benzersiz');
select pg_temp.check_that(
  (select count(*) from public.ingredients where name_de is null or length(trim(name_de)) = 0) = 0,
  'her malzemenin Almanca adı var');
select pg_temp.check_that(
  (select count(*) from public.ingredient_categories where name_de is null) = 0,
  'her kategorinin Almanca adı var');
select pg_temp.check_that(
  (select name_de from public.ingredients where name = 'Domates') = 'Tomate',
  'Domates → Tomate');

\pset tuples_only off
\pset format aligned
\echo
\echo '--- Yumurta + Domates + Sivri biber + Soğan (temel malzemeler yok sayılır, max 2) ---'
select title, total_required, matched, missing, missing_names
from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), true, 2);
\pset tuples_only on
\pset format unaligned

select pg_temp.check_that(
  (select missing from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), true, 2)
   where title = 'Menemen') = 0,
  'Menemen eksik 0');
select pg_temp.check_that(
  (select title from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), true, 2) limit 1) = 'Menemen',
  'Menemen ilk sırada');
select pg_temp.check_that(
  (select missing_names from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), true, 2)
   where title = 'Omlet') = array['Süt','Tereyağı'],
  'Omlet eksikleri: Süt, Tereyağı');

\pset tuples_only off
\pset format aligned
\echo
\echo '--- Aynı seçim, temel malzemeler SAYILIR (max 3) ---'
select title, total_required, matched, missing, missing_names
from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), false, 3);
\pset tuples_only on
\pset format unaligned

select pg_temp.check_that(
  (select missing from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), false, 3)
   where title = 'Menemen') = 3,
  'Temel malzemeler sayılınca Menemen eksik 3 (Sıvı yağ, Tuz, Karabiber)');
select pg_temp.check_that(
  not exists (select 1 from public.match_recipes(pg_temp.ids(array['Yumurta','Domates','Sivri biber','Soğan']), false, 2)
   where title = 'Menemen'),
  'max_missing=2 iken Menemen elenir');

\pset tuples_only off
\pset format aligned
\echo
\echo '--- Kırmızı mercimek + Soğan + Havuç + Patates (max 2) ---'
select title, total_required, matched, missing, missing_names
from public.match_recipes(pg_temp.ids(array['Kırmızı mercimek','Soğan','Havuç','Patates']), true, 2);
\pset tuples_only on
\pset format unaligned

select pg_temp.check_that(
  (select missing_names from public.match_recipes(pg_temp.ids(array['Kırmızı mercimek','Soğan','Havuç','Patates']), true, 2)
   where title = 'Mercimek Çorbası') = array['Tereyağı','Domates salçası'],
  'Mercimek Çorbası eksik: Tereyağı, Domates salçası');

\pset tuples_only off
\pset format aligned
\echo
\echo '--- Kuru fasulye + Soğan + Domates salçası (max 0) ---'
select title, total_required, matched, missing, missing_names
from public.match_recipes(pg_temp.ids(array['Kuru fasulye','Soğan','Domates salçası']), true, 0);
\pset tuples_only on
\pset format unaligned

select pg_temp.check_that(
  (select count(*) from public.match_recipes(pg_temp.ids(array['Kuru fasulye','Soğan','Domates salçası']), true, 0)) = 1,
  'Kuru Fasulye hemen yapılabilir (isteğe bağlı et/biber salçası sayılmaz)');
select pg_temp.check_that(
  (select count(*) from public.match_recipes('{}'::bigint[], true, 0)) = 0,
  'Boş seçim + max 0 => sonuç yok');
select pg_temp.check_that(
  (select count(*) from public.match_recipes(null, null, null)) >= 0,
  'NULL parametrelerle hata yok');

-- ------------------------------------------------------------------
-- RLS testleri
-- ------------------------------------------------------------------
\echo
\echo '--- RLS: anon ---'
set role anon;
select pg_temp.check_that((select count(*) from public.recipes) = 5, 'anon tarifleri okuyabilir');
select pg_temp.check_that((select count(*) from public.ingredients) >= 300, 'anon malzemeleri okuyabilir');
select pg_temp.check_that(
  (select count(*) from public.match_recipes(pg_temp.ids(array['Yumurta']), true, 3)) > 0,
  'anon match_recipes çağırabilir');
do $$
begin
  begin
    insert into public.recipes (title) values ('Hack');
    raise exception 'TEST BAŞARISIZ: anon tarif ekleyebildi';
  exception when insufficient_privilege then
    raise notice 'OK: anon tarif ekleyemez';
  end;
  begin
    insert into public.ingredients (name) values ('Hack malzeme');
    raise exception 'TEST BAŞARISIZ: anon malzeme ekleyebildi';
  exception when insufficient_privilege then
    raise notice 'OK: anon malzeme ekleyemez';
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('recipe-images', 'x.jpg');
    raise exception 'TEST BAŞARISIZ: anon dosya yükleyebildi';
  exception when insufficient_privilege then
    raise notice 'OK: anon dosya yükleyemez';
  end;
  begin
    delete from public.recipes;
  exception when insufficient_privilege then
    raise notice 'OK: anon silemez (yetki hatası)';
  end;
end $$;
reset role;
select pg_temp.check_that((select count(*) from public.recipes) = 5, 'anon silme denemesi etkisiz');

\echo '--- RLS: authenticated ---'
begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.ingredients (name, category_id) values ('Test malzemesi', 12);
insert into public.recipes (title) values ('Test tarifi');
insert into public.recipe_ingredients (recipe_id, ingredient_id)
  select r.id, i.id from public.recipes r, public.ingredients i
  where r.title = 'Test tarifi' and i.name = 'Test malzemesi';
update public.recipes set description = 'güncellendi' where title = 'Test tarifi';
insert into storage.objects (bucket_id, name) values ('recipe-images', 'test.jpg');
select pg_temp.check_that((select count(*) from storage.objects where name = 'test.jpg') = 1, 'authenticated dosya yükleyebilir');
delete from storage.objects where name = 'test.jpg';
select pg_temp.check_that((select count(*) from storage.objects where name = 'test.jpg') = 0, 'authenticated dosya silebilir');
select pg_temp.check_that(
  (select created_by from public.recipes where title = 'Test tarifi') = '11111111-1111-1111-1111-111111111111',
  'created_by = auth.uid()');
select pg_temp.check_that(
  (select description from public.recipes where title = 'Test tarifi') = 'güncellendi',
  'authenticated güncelleyebilir');
delete from public.recipes where title = 'Test tarifi';
select pg_temp.check_that(
  (select count(*) from public.recipe_ingredients ri join public.ingredients i on i.id = ri.ingredient_id
   where i.name = 'Test malzemesi') = 0,
  'tarif silinince recipe_ingredients cascade siliniyor');
do $$ begin
  begin
    insert into public.ingredients (name) values ('Domates'), ('domates');
    raise exception 'TEST BAŞARISIZ: büyük/küçük harf farklı mükerrer eklenebildi';
  exception when unique_violation then
    raise notice 'OK: lower(name) benzersizliği çalışıyor';
  end;
end $$;
rollback;

\echo '--- Handwerker (hw_) RLS ---'
insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222')
  on conflict do nothing;
begin;
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.hw_notes (firm_key, kind, body) values ('firma-a', 'note', 'A notu');
insert into public.hw_notes (firm_key, kind, amount) values ('firma-a', 'offer', 1250);
insert into public.hw_notes (kind, body) values ('note', 'Genel not');
insert into public.hw_firm_status (firm_key, status) values ('firma-a', 'called');
select pg_temp.check_that((select count(*) from public.hw_notes) = 3, 'hw: kullanıcı 1 kendi 3 notunu görüyor');
select pg_temp.check_that(
  (select user_id from public.hw_firm_status where firm_key = 'firma-a') = '11111111-1111-1111-1111-111111111111',
  'hw: user_id = auth.uid()');
do $$ begin
  begin
    insert into public.hw_notes (firm_key, kind, body) values ('firma-a', 'note', '   ');
    raise exception 'TEST BAŞARISIZ: boş not eklenebildi';
  exception when check_violation then
    raise notice 'OK: hw boş not engelleniyor';
  end;
end $$;
insert into public.hw_estimates (data) values ('{"rooms": []}');
select pg_temp.check_that((select count(*) from public.hw_estimates) = 1, 'hw: hesap kaydı eklenebiliyor');
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select pg_temp.check_that((select count(*) from public.hw_notes) = 0, 'hw: kullanıcı 2 başkasının notunu görmüyor');
select pg_temp.check_that((select count(*) from public.hw_estimates) = 0, 'hw: kullanıcı 2 başkasının hesabını görmüyor');
update public.hw_notes set body = 'ele geçirildi';
delete from public.hw_firm_status;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select pg_temp.check_that((select count(*) from public.hw_notes where body = 'ele geçirildi') = 0, 'hw: başkasının notu güncellenemiyor');
select pg_temp.check_that((select count(*) from public.hw_firm_status) = 1, 'hw: başkasının durumu silinemiyor');
do $$ begin
  begin
    insert into public.hw_notes (user_id, kind, body) values ('22222222-2222-2222-2222-222222222222', 'note', 'sahte');
    raise exception 'TEST BAŞARISIZ: başka kullanıcı adına not eklenebildi';
  exception when insufficient_privilege then
    raise notice 'OK: hw başka kullanıcı adına ekleme engelleniyor';
  end;
end $$;
rollback;

begin;
set local role anon;
do $$ begin
  begin
    perform 1 from public.hw_notes;
    raise exception 'TEST BAŞARISIZ: anon hw_notes okuyabildi';
  exception when insufficient_privilege then
    raise notice 'OK: anon hw_notes erişemiyor';
  end;
end $$;
rollback;

\echo
\echo 'TÜM TESTLER GEÇTİ'
