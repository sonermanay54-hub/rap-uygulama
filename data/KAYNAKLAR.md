# Veri kaynakları

- `cmudict.txt`: Carnegie Mellon Pronouncing Dictionary (CMUdict), https://github.com/cmusphinx/cmudict
  Her kelimenin ilk telaffuzu alındı, sadece harf ve kesme işareti içeren kelimeler bırakıldı (124.911 kelime).
  Lisans: BSD tarzı, metni `CMUDICT-LICENSE.txt` dosyasında.
- `en-siklik.txt`: İngilizce sıklık listesi, FrequencyWords (Hermit Dave, OpenSubtitles 2018), https://github.com/hermitdave/FrequencyWords
  Sadece CMUdict'te olan kelimeler bırakıldı (39.419 kelime). İçerik lisansı: CC BY-SA 4.0.
- `tr-kelimeler.txt`: İki parçadan oluşur.
  1. Türkçe sıklık listesi, FrequencyWords (OpenSubtitles 2018), CC BY-SA 4.0. Vikisözlük kelime listesindeki bir köke
     dayanmayan kelimeler (özel isimler, İngilizce kelimeler, bozuk yazımlar) elendi: 45.943 kelime, en sık kullanılan önce.
  2. Arkasına Vikisözlük Türkçe kelime listesindeki (https://github.com/mertemin/turkish-word-list) tek kelimelik
     girişler eklendi: 39.269 kelime. Vikisözlük içeriği CC BY-SA lisanslıdır.
