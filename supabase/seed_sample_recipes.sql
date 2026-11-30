-- =====================================================================
-- EssenFinder – Örnek tarifler (isteğe bağlı)
-- seed_ingredients.sql'den SONRA çalıştırın. Tekrar çalıştırmak güvenlidir:
-- aynı başlıklı tarif zaten varsa eklenmez.
-- =====================================================================

-- Menemen
with r as (
  insert into public.recipes (title, description, steps, servings, prep_minutes, cook_minutes, difficulty, category, created_by)
  select 'Menemen',
         'Domates, biber ve yumurtayla klasik kahvaltı lezzeti.',
         E'Biberleri ince ince doğrayın, soğanı küçük küp kesin.\nTavada yağı ısıtıp soğan ve biberleri yumuşayana kadar kavurun.\nRendelenmiş ya da küp doğranmış domatesleri ekleyip suyunu çekene kadar pişirin.\nTuz ve karabiberi ekleyin.\nYumurtaları kırıp hafifçe karıştırın ve kıvam alınca ocaktan alın.\nÜzerine pul biber serpip sıcak servis edin.',
         2, 10, 15, 'Kolay', 'Kahvaltı', null
  where not exists (select 1 from public.recipes where title = 'Menemen')
  returning id
)
insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit, note, is_optional, sort_order)
select r.id, i.id, v.amount, v.unit, v.note, v.opt, v.ord
from r
cross join (values
  ('Yumurta',     '3',   'adet',         null::text,        false, 1),
  ('Domates',     '3',   'adet',         'olgun',           false, 2),
  ('Sivri biber', '3',   'adet',         null,              false, 3),
  ('Soğan',       '1',   'adet',         'isteğe göre',     true,  4),
  ('Sıvı yağ',    '2',   'yemek kaşığı', null,              false, 5),
  ('Tuz',         null,  null,           null,              false, 6),
  ('Karabiber',   null,  null,           null,              false, 7),
  ('Pul biber',   '1',   'çay kaşığı',   null,              true,  8)
) as v(name, amount, unit, note, opt, ord)
join public.ingredients i on i.name = v.name;

-- Mercimek Çorbası
with r as (
  insert into public.recipes (title, description, steps, servings, prep_minutes, cook_minutes, difficulty, category, created_by)
  select 'Mercimek Çorbası',
         'Lokanta usulü, kadife kıvamında kırmızı mercimek çorbası.',
         E'Mercimeği bol suda yıkayıp süzün.\nTencerede tereyağını eritip doğranmış soğanı kavurun.\nUnu ve salçayı ekleyip kokusu çıkana kadar karıştırın.\nKüp doğranmış havuç, patates ve mercimeği ekleyin.\nSuyu ilave edip sebzeler yumuşayana kadar yaklaşık 30 dakika pişirin.\nBlenderdan geçirip tuz ve kimyonla tatlandırın.\nLimon ve pul biberle servis edin.',
         4, 10, 35, 'Kolay', 'Çorba', null
  where not exists (select 1 from public.recipes where title = 'Mercimek Çorbası')
  returning id
)
insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit, note, is_optional, sort_order)
select r.id, i.id, v.amount, v.unit, v.note, v.opt, v.ord
from r
cross join (values
  ('Kırmızı mercimek', '1',   'su bardağı',   null::text, false, 1),
  ('Soğan',            '1',   'adet',         null,       false, 2),
  ('Havuç',            '1',   'adet',         null,       false, 3),
  ('Patates',          '1',   'adet',         null,       false, 4),
  ('Un',               '1',   'yemek kaşığı', null,       false, 5),
  ('Tereyağı',         '1',   'yemek kaşığı', null,       false, 6),
  ('Domates salçası',  '1',   'tatlı kaşığı', null,       false, 7),
  ('Su',               '6',   'su bardağı',   'sıcak',    false, 8),
  ('Tuz',              null,  null,           null,       false, 9),
  ('Kimyon',           '1',   'çay kaşığı',   null,       true,  10),
  ('Limon',            '1',   'adet',         'servis için', true, 11),
  ('Pul biber',        null,  null,           null,       true,  12)
) as v(name, amount, unit, note, opt, ord)
join public.ingredients i on i.name = v.name;

-- Kuru Fasulye
with r as (
  insert into public.recipes (title, description, steps, servings, prep_minutes, cook_minutes, difficulty, category, created_by)
  select 'Kuru Fasulye',
         'Türk mutfağının vazgeçilmezi; pilavla servis edin.',
         E'Fasulyeleri bir gece önceden suda bekletin.\nErtesi gün haşlayıp suyunu süzün.\nTencerede yağı ısıtıp soğanı kavurun, varsa eti ekleyip suyunu çekene kadar pişirin.\nSalçaları ekleyip kavurun.\nFasulyeleri ve sıcak suyu ekleyin.\nKısık ateşte fasulyeler yumuşayana kadar yaklaşık 1 saat pişirin.\nTuz ve pul biberle tatlandırıp servis edin.',
         4, 15, 70, 'Orta', 'Ana Yemek', null
  where not exists (select 1 from public.recipes where title = 'Kuru Fasulye')
  returning id
)
insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit, note, is_optional, sort_order)
select r.id, i.id, v.amount, v.unit, v.note, v.opt, v.ord
from r
cross join (values
  ('Kuru fasulye',    '2',   'su bardağı',   'bir gece ıslatılmış', false, 1),
  ('Soğan',           '1',   'adet',         null::text,            false, 2),
  ('Domates salçası', '1',   'yemek kaşığı', null,                  false, 3),
  ('Biber salçası',   '1',   'tatlı kaşığı', null,                  true,  4),
  ('Dana kuşbaşı',    '250', 'gr',           null,                  true,  5),
  ('Sıvı yağ',        '3',   'yemek kaşığı', null,                  false, 6),
  ('Sıcak su',        '4',   'su bardağı',   null,                  false, 7),
  ('Tuz',             null,  null,           null,                  false, 8),
  ('Pul biber',       '1',   'çay kaşığı',   null,                  false, 9)
) as v(name, amount, unit, note, opt, ord)
join public.ingredients i on i.name = v.name;

-- Domatesli Makarna
with r as (
  insert into public.recipes (title, description, steps, servings, prep_minutes, cook_minutes, difficulty, category, created_by)
  select 'Domatesli Makarna',
         'Taze domates ve sarımsakla 20 dakikada pratik makarna.',
         E'Makarnayı tuzlu kaynar suda paketteki süre kadar haşlayın.\nTavada zeytinyağını ısıtıp ezilmiş sarımsağı kokusu çıkana kadar çevirin.\nRendelenmiş domatesleri ekleyip 10 dakika pişirin.\nTuz ve karabiberle tatlandırın.\nSüzülen makarnayı sosla karıştırın.\nÜzerine rendelenmiş kaşar ve fesleğenle servis edin.',
         3, 5, 20, 'Kolay', 'Makarna', null
  where not exists (select 1 from public.recipes where title = 'Domatesli Makarna')
  returning id
)
insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit, note, is_optional, sort_order)
select r.id, i.id, v.amount, v.unit, v.note, v.opt, v.ord
from r
cross join (values
  ('Penne',         '1',  'paket',        '500 gr',   false, 1),
  ('Domates',       '3',  'adet',         null::text, false, 2),
  ('Sarımsak',      '2',  'diş',          null,       false, 3),
  ('Zeytinyağı',    '3',  'yemek kaşığı', null,       false, 4),
  ('Tuz',           null, null,           null,       false, 5),
  ('Karabiber',     null, null,           null,       false, 6),
  ('Kaşar peyniri', '1',  'su bardağı',   'rendelenmiş', true, 7),
  ('Taze fesleğen', '1',  'tutam',        null,       true,  8)
) as v(name, amount, unit, note, opt, ord)
join public.ingredients i on i.name = v.name;

-- Omlet
with r as (
  insert into public.recipes (title, description, steps, servings, prep_minutes, cook_minutes, difficulty, category, created_by)
  select 'Omlet',
         'Kabarık ve yumuşacık, 10 dakikada hazır omlet.',
         E'Yumurtaları sütle birlikte çırpın, tuz ve karabiber ekleyin.\nTavada tereyağını eritin.\nYumurtalı karışımı dökün ve kısık ateşte pişirin.\nKenarları tutunca üzerine rendelenmiş kaşar serpin.\nİkiye katlayıp maydanozla servis edin.',
         1, 5, 5, 'Kolay', 'Kahvaltı', null
  where not exists (select 1 from public.recipes where title = 'Omlet')
  returning id
)
insert into public.recipe_ingredients (recipe_id, ingredient_id, amount, unit, note, is_optional, sort_order)
select r.id, i.id, v.amount, v.unit, v.note, v.opt, v.ord
from r
cross join (values
  ('Yumurta',       '3',  'adet',         null::text,    false, 1),
  ('Süt',           '2',  'yemek kaşığı', null,          false, 2),
  ('Tereyağı',      '1',  'tatlı kaşığı', null,          false, 3),
  ('Tuz',           null, null,           null,          false, 4),
  ('Karabiber',     null, null,           null,          false, 5),
  ('Kaşar peyniri', '2',  'yemek kaşığı', 'rendelenmiş', true,  6),
  ('Maydanoz',      '1',  'tutam',        null,          true,  7)
) as v(name, amount, unit, note, opt, ord)
join public.ingredients i on i.name = v.name;
