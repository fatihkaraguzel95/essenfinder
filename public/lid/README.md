# Leben in Deutschland – Niedersachsen Çalışma Sitesi

Einbürgerungstest / "Leben in Deutschland" sınavına hazırlık için Türkçe çevirili çalışma sitesi.

**Site:** `index.html` (tek dosya, internetsiz de açılır). GitHub Pages ile yayınlanır.

## Özellikler
- 310 soru (300 genel + 10 Niedersachsen), doğru cevaplar ve Türkçe çeviri (üstteki düğmeyle açılır)
- 📖 Sırayla çalışma, 🔀 rastgele pratik, filtreler (yanlışlarım, işaretlilerim, resimli…)
- 📝 Sınav simülasyonu: 33 soru (30 + 3), 60 dakika, 17 doğru ile geçer (16 yanlış hakkı)
- 📚 Çalışma kitapçığı (madde madde + hikâye + tüm sorular ve doğru cevaplar)
- 📊 İstatistik (tarayıcıda saklanır)

## Klasörler
- `daten/` – soruların JSON dosyası ve resimli soruların görselleri
- `pdf/` – iki çalışma kitapçığı
- `quellcode/` – React (Vite) kaynak kodu. `npm install && npm run build` (src/data.js ve src/kitap.js build sırasında gerekir)

Kaynak: BAMF Gesamtfragenkatalog (oet.bamf.de). Sınav kuralları: EinbTestV § 1.
