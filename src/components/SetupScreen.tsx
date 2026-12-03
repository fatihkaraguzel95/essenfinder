export default function SetupScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-cream">
      <div className="card max-w-2xl w-full p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-4xl" aria-hidden>
            🍲
          </span>
          <div>
            <h1 className="text-2xl font-bold text-brand-700">EssenFinder kurulumu</h1>
            <p className="text-sm text-stone-500">Uygulamanın çalışması için Supabase bağlantısı gerekiyor.</p>
          </div>
        </div>

        <p className="mb-4 text-stone-700">
          <code className="bg-stone-100 px-1 rounded">VITE_SUPABASE_URL</code> ve{' '}
          <code className="bg-stone-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> ortam değişkenleri
          bulunamadı. Şu adımları izleyin:
        </p>

        <ol className="list-decimal pl-5 space-y-2 text-stone-700 text-sm">
          <li>
            <a className="text-brand-700 underline" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
              supabase.com
            </a>{' '}
            üzerinde yeni bir proje oluşturun.
          </li>
          <li>
            SQL Editor'de sırasıyla <code>supabase/schema.sql</code>, <code>supabase/seed_ingredients.sql</code>,
            <code>supabase/seed_ingredients_de.sql</code> ve
            isterseniz <code>supabase/seed_sample_recipes.sql</code> dosyalarını çalıştırın.
          </li>
          <li>Authentication &gt; Users bölümünden kendinize bir kullanıcı oluşturun ve herkese açık kaydı kapatın.</li>
          <li>
            Proje kök dizininde <code>.env.example</code> dosyasını <code>.env.local</code> olarak kopyalayın ve
            Settings &gt; API sayfasındaki değerleri yapıştırın:
            <pre className="mt-2 bg-stone-900 text-stone-100 rounded-xl p-3 text-xs overflow-x-auto">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}
            </pre>
          </li>
          <li>
            Geliştirme sunucusunu yeniden başlatın: <code>npm run dev</code>
          </li>
        </ol>

        <p className="mt-6 text-xs text-stone-500">
          Yayına alırken (Vercel/Netlify) aynı iki değişkeni barındırma servisinin ortam değişkenlerine ekleyin.
          Ayrıntılar için <code>README.md</code> dosyasına bakın.
        </p>
      </div>
    </div>
  );
}
