# rap-uygulama

## Kafiye Atölyesi

Rap sözlerindeki kafiyeleri renklerle ayıran, kendi rapini yazmana yardım eden tek sayfalık bir web uygulaması. Türkçe ve İngilizce sözlerle çalışır.

## Bölümler

- **Kafiye analizi:** Sözleri yapıştır ya da .txt, .lrc, .srt dosyası yükle. Aynı sesle biten kelimeler aynı renge boyanır. Her satırın yanında kafiye şeması harfi (A, B…) ve hece sayısı görünür. "Opus ile derin analiz" iç ve çok heceli kafiyeleri de bulur.
- **Kendi rapini yaz:** Birden çok taslak tutan defter, mikrofonla sesle yazma (Chrome veya Claude masaüstü uygulamasında), sözleri kaydetme ("Kayıtlı sözlerim"), canlı kafiye renklendirmesi, hece sayacı, sık tekrar uyarısı, Opus yazma yardımcısı (kafiye bulma, devam ettirme, kafiye güçlendirme, akış kontrolü, eş anlamlı ve argo).
- **Sözlük haznesi:** Konulara göre kelimeler, sese göre gruplanmış. Opus ile yeni konu için kelime üretilebilir.
- **Fikir kutusu:** Rastgele yazma görevi ya da Opus'tan şarkı fikirleri.
- **Beat ve freestyle:** Tarayıcıda çalan boom bap, trap, drill ritimleri ve metronom; freestyle için ölçü başına rastgele kelime ve kafiye ipuçları.
- **Şarkı botu:** Şarkılar hakkında bilgi veren ve benzer şarkı öneren sohbet botu.

## Notlar

- Yapay zeka kısımları Claude artifact ortamındaki `sample` yeteneğini kullanır. Sayfa başka bir yerde açılırsa bu kısımlar kapalı kalır; hızlı renklendirme, hazne, fikir kutusu ve beat yine çalışır.
- Uygulama şarkı sözlerini linkten çekmez; sözleri kullanıcı kendisi yapıştırır.
- Taslaklar ve hazneye eklenen kelimeler tarayıcının kendi hafızasında (localStorage) tutulur. "Kayıtlı sözlerim" Claude ortamında hesabına bağlı özel bir alana, başka yerde tarayıcıya kaydedilir.
- Yüklenen ses dosyası doğrudan yazıya çevrilmez; sesle yazma mikrofonla çalışır.

## Çalıştırma

`index.html` dosyasını tarayıcıda aç. Tek dosya, kurulum gerekmez.
