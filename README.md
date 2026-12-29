# EssenFinder 🍲

Elindeki malzemelerle yapabileceğin tarifleri bulan, tarif eklemeyi olabildiğince hızlı hale getiren web uygulaması.

## Özellikler

- **Tarifler** (`/`): Fotoğraflı tarif kartları, Türkçe karakter duyarsız başlık araması (ör. `corba` → “Çorba”), kategori filtresi.
- **Tarif detayı** (`/tarif/:id`): Büyük fotoğraf, miktar + birim + malzeme listesi (isteğe bağlı olanlar işaretli), numaralı adımlar. Giriş yapan kullanıcı için düzenle/sil.
- **Elimde Ne Var?** (`/elimdekiler`):
  - Anında otomatik tamamlamalı malzeme araması (↑ ↓ Enter) ve kategoriye göre gruplanmış malzeme çipleri.
  - “Temel malzemeleri (tuz, su, yağ...) yok say” seçeneği (varsayılan açık).
  - En fazla eksik malzeme sayısı (0–3).
  - Sonuçlar “Hemen yapabilirsin”, “1 eksik”, “2 eksik”… gruplarında, eksik malzeme adlarıyla birlikte.
  - Seçimler tarayıcıda saklanır (localStorage).
- **Hızlı tarif ekleme** (`/tarif-ekle`, `/tarif/:id/duzenle`, giriş gerekli):
  - Tek kutudan malzeme girişi: `2 su bardağı un`, `3 adet yumurta`, `yarım çay kaşığı tuz`, `1,5 kg kıyma`, `2-3 diş sarımsak`, `200gr peynir`, `maydanoz (isteğe bağlı)`, `2 domates, rendelenmiş`… Miktar, birim, not ve “isteğe bağlı” otomatik ayrıştırılır; Enter en iyi eşleşmeyi ekler.
  - Katalogda olmayan malzeme için “X yeni malzeme olarak ekle” (kategori seçerek).
  - **Toplu yapıştır**: Her satır aynı şekilde ayrıştırılır, önizlenir, tek tıkla eklenir. Malzeme kutusuna çok satırlı metin yapıştırmak da toplu modu açar.
  - Satırlarda miktar/birim/not/isteğe bağlı düzenlenebilir; sürükle-bırak veya ↑ ↓ ile sıralama.
  - Fotoğraf: sürükle-bırak, tıkla ya da panodan yapıştır (Ctrl+V). Yüklemeden önce tarayıcıda en fazla 1600 px JPEG’e (kalite 0,85) küçültülür. Fotoğraf değiştirilince/kaldırılınca ya da tarif silinince eski dosya depodan silinir.
  - Ctrl+Enter ile kaydet.
- **~390 malzemelik hazır katalog** (12 kategori), temel malzemeler işaretli.
- **İki dil**: Uygulama varsayılan olarak **Almanca** açılır; üst menüdeki `DE | TR` düğmesiyle Türkçeye geçilir (seçim tarayıcıda saklanır). Tüm malzeme ve kategori adlarının Almancası vardır; arama her iki dilde çalışır (`Zwiebel` ya da `soğan`). Malzeme girişinde Almanca birimler de tanınır (`200 g Mehl`, `2 EL Öl`, `1 Bund Petersilie`). Tarif başlığı ve adımları yazıldığı dilde gösterilir.
- Mobil uyumlu arayüz (mobilde alt gezinme çubuğu).

## Teknolojiler

Vite + React 18 + TypeScript (strict) + Tailwind CSS + react-router-dom + Supabase (Postgres, Auth, Storage) + Vitest.

## Supabase kurulumu (sırasıyla)

1. **Proje oluşturun**: [supabase.com/dashboard](https://supabase.com/dashboard) → *New project*.
2. **Şema**: *SQL Editor* → `supabase/schema.sql` dosyasının içeriğini yapıştırıp çalıştırın. Tablolar, RLS politikaları, `recipe-images` deposu (herkese açık, 10 MB sınırı, sadece JPEG/PNG/WebP) ve `match_recipes` fonksiyonu oluşturulur.
3. **Malzeme kataloğu**: `supabase/seed_ingredients.sql`, ardından Almanca adlar için `supabase/seed_ingredients_de.sql` dosyasını çalıştırın.
   > Mevcut bir kurulumu güncelliyorsanız `schema.sql` (yeni `name_de` kolonu) ve `seed_ingredients_de.sql` dosyalarını yeniden çalıştırmanız yeterli. Bu adım yapılmadan uygulama çalışmaya devam eder ama malzemeler Türkçe görünür.
4. **Handwerker uygulaması**: `supabase/handwerker.sql` dosyasını çalıştırın. Tüm uygulamalar aynı Supabase projesini kullanır; her uygulamanın tabloları kendi önekiyle ayrılır (Handwerker: `hw_firm_status`, `hw_notes`, `hw_estimates`). Kayıtlar yalnızca sahibine görünür (RLS).
   Ana sayfa (`/`) tüm uygulamaları listeler (Karagüzel Tools); EssenFinder `/tarifler` adresindedir. Yeni uygulama `src/apps/registry.ts` dosyasına eklenir.
   *Einkaufsliste* (`/einkauf`): [cartapp](https://github.com/fatihkaraguzel95/cartapp) deposundan taşındı. `supabase/cart.sql`, ardından `supabase/cart_seed.sql` (218 ürün) çalıştırılır. Tablolar `cart_` önekli; liste oluşturma ve koda katılma `cart_create_list` / `cart_join_list` fonksiyonlarıyla yapılır. Admin paneli ve hesap silme taşınmadı (hesaplar ortak).
   *Zeitplan* (`/zeitplan`): olayları zaman çizelgesinde gösterir; hafta sonları ve Niedersachsen resmi tatilleri işaretlidir. `supabase/timeline.sql` çalıştırılır (`tl_events`). Olaya sağ tıklamak onu bitirildi olarak işaretler (`done_at`); mevcut kurulumda `timeline.sql` yeniden çalıştırılmalıdır. Excel (.xlsx/.xls/.csv) içe aktarma uygulama içindedir; aynı satır iki kez eklenmez.
   *Leben in Deutschland* uygulaması [lebensindeutschland](https://github.com/fatihkaraguzel95/lebensindeutschland) deposundan olduğu gibi `public/lid/` altına kopyalandı (tek dosyalık sayfa, `/lid/index.html`). Veriler tarayıcıda saklanır; Supabase kullanmaz. Güncellemek için o depodaki dosyaları yeniden `public/lid/` içine kopyalayın.
5. **(İsteğe bağlı) Örnek tarifler**: `supabase/seed_sample_recipes.sql` (Menemen, Mercimek Çorbası, Kuru Fasulye, Domatesli Makarna, Omlet; fotoğrafsız).
   > Tüm SQL dosyaları tekrar çalıştırılabilir; aynı veriyi ikinci kez eklemez.
6. **Kullanıcı oluşturun**: *Authentication → Users → Add user → Create new user*. E-posta ve şifre girin, “Auto Confirm User” seçili olsun. (Uygulamada kayıt ekranı yoktur.)
7. **Herkese açık kaydı kapatın**: *Authentication → Sign In / Providers* → “Allow new users to sign up” seçeneğini kapatın.
8. **Anahtarları kopyalayın**: *Project Settings → API* (ya da *Data API*) sayfasındaki **Project URL** ve **anon public** anahtarını `.env.local` dosyasına yazın:

   ```bash
   cp .env.example .env.local
   ```

   ```env
   VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

   > `service_role` anahtarını **asla** bu dosyaya ya da istemci koduna koymayın.

Ortam değişkenleri eksikse uygulama çökmez; bu adımları anlatan bir kurulum ekranı gösterir.

## Çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu (http://localhost:5173)
npm run build      # tip kontrolü + üretim derlemesi (dist/)
npm run preview    # derlenmiş sürümü yerelde önizle
npm test           # birim testleri (Vitest)
npm run typecheck  # sadece TypeScript kontrolü
```

### SQL testleri (isteğe bağlı, Docker gerekir)

```bash
bash supabase/test/run.sh
```

Geçici bir `postgres:16` konteynerinde Supabase ortamını taklit eder (`supabase/test/stubs.sql`), şema ve seed dosyalarını **iki kez** çalıştırır (tekrar çalıştırılabilirlik), ardından `match_recipes` sonuçlarını ve RLS kurallarını doğrular (`supabase/test/assertions.sql`). Konteyner sonunda silinir.

## Yayına alma

Uygulama tamamen statik bir SPA’dır; derleme çıktısı `dist/` klasörüdür.

### Vercel

1. Depoyu Vercel’e bağlayın (Framework: **Vite**, Build: `npm run build`, Output: `dist`).
2. *Settings → Environment Variables*: `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` ekleyin.
3. Sayfa yenilemede 404 almamak için kök dizine `vercel.json` ekleyin:

   ```json
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   ```

### Netlify

1. Build: `npm run build`, Publish directory: `dist`.
2. *Site configuration → Environment variables*: aynı iki değişkeni ekleyin.
3. SPA yönlendirmesi için `public/_redirects` dosyası oluşturun:

   ```
   /*  /index.html  200
   ```

> Vite ortam değişkenlerini **derleme anında** gömer; değişkenleri değiştirdikten sonra yeniden derleyin/deploy edin.
> Supabase *Authentication → URL Configuration* altındaki *Site URL* alanına yayın adresinizi yazmanız önerilir.

## Proje yapısı

```
src/
  lib/
    supabase.ts            Supabase istemcisi (env yoksa null)
    api.ts                 Tüm veritabanı/depolama çağrıları (tipli)
    types.ts               Ortak tipler
    parseIngredientLine.ts "2 su bardağı un" ayrıştırıcı + birim listesi
    ingredientMatch.ts     Serbest metni katalogla eşleştirme / öneriler
    turkishText.ts         Türkçe normalleştirme, arama ve sıralama
    image.ts               Tarayıcıda görsel küçültme (canvas → JPEG)
    hooks.ts               debounce, localStorage, süre biçimlendirme
  context/                 Oturum ve önbellekli malzeme kataloğu
  components/              Header, RecipeCard, IngredientEntry, ImageInput…
  pages/                   Sayfalar
supabase/
  schema.sql, seed_ingredients.sql, seed_ingredients_de.sql, seed_sample_recipes.sql
  test/                    Docker tabanlı SQL testleri
```

## Bilinen sınırlamalar

- Tarif kaydı istemci tarafında iki adımda yapılır (tarif + malzeme listesi); arada ağ hatası olursa malzeme listesi eksik kalabilir, tekrar kaydetmek düzeltir.
- Yetkilendirme “giriş yapmış her kullanıcı yazabilir” şeklindedir; tek sahipli kullanım için tasarlanmıştır, bu yüzden herkese açık kaydın kapalı olması önemlidir.
- Aynı malzeme bir tarifte yalnızca bir kez yer alabilir (ör. “un” hem hamur hem üzeri için ayrı satır olamaz; not alanını kullanın).
