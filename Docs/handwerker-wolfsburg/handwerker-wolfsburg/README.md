# Handwerker Raum Wolfsburg

Tek dosyalık web uygulaması. Kurulum veya derleme gerekmez: `index.html` dosyasını tarayıcıda aç.

- Firma verileri: `index.html` içindeki `const D=[ ... ]` listesi.
- Alanlar: `n` ad, `o` ilgili kişi, `tr` isim filtresinin dayanağı, `a` adres, `l` konum, `g` Google Maps kimliği, `r` puan, `c` yorum sayısı, `j` iş türleri, `d` açıklama, `p` telefonlar, `wa` WhatsApp, `e` e-posta, `w` web sitesi, `h` saatler, `x` uyarı, `s` kaynak.
- İş türü kodları (`j`): `f` fayans, `t` tamir, `b` banyo, `z` zemin, `m` boya, `a` alçıpan/sıva/şap, `k` komple tadilat.
- Notlar: Claude içinde hesaba kaydedilir. Dosya Claude dışında açılınca yalnızca o tarayıcıda (localStorage) saklanır.
- Yazı tipi (Figtree) Google Fonts'tan yüklenir. İnternet yoksa sistem yazı tipi kullanılır.
