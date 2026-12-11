# rap-uygulama

## Kafiye Atölyesi

Türkçe ve İngilizce rap sözlerindeki kafiyeleri renklerle ayıran, puanlayan ve yazmana yardım eden tek sayfalık web uygulaması.

## Kafiye motoru (`rhyme.js`)

Motor iki ayrı modülden oluşur ve her eşleşmeye 0-100 arası puan ve bir tür etiketi verir. 70 puanın altındaki eşleşmeler gösterilmez.

### Türkçe

1. Heceleme: V-CV ünsüzden önce, VC-CV iki ünsüzün arasından, VCC-CV son ünsüzden önce bölünür.
2. Ünlü iskeleti: son iki hecenin ünlüleri birebir aynı olmalı, değilse puan 0.
3. Açık/kapalı hece ritmi: hece ünlüyle bitiyorsa A (açık), ünsüzle bitiyorsa K (kapalı). Son iki hecenin deseni uymazsa ağır puan kesilir (ezgi K-A / deli A-A elenir).
4. Ünsüz yakınlığı: p-b, t-d, k-g-ğ, s-z-ş, m-n, l-r, ç-c, f-v aynı grupta sayılır ve bonus verir.
5. Sondan üçüncü (ve dördüncü) ünlü de aynıysa çok heceli kafiye bonusu.

Türler: Tam (90-100), Asonans + ritim (75-90), Asonans, ve üç ya da daha fazla ünlü tutuyorsa "çok heceli".

### İngilizce

Harf benzerliğine bakılmaz. CMU telaffuz sözlüğündeki fonemler (ARPAbet) ve vurgu (1 ana, 2 ikincil, 0 vurgusuz) kullanılır.

- Kafiye bölümü son ana vurgulu ünlüden başlar. Vurgulu ünlüler farklıysa puan 0 (through / rough).
- Tam (Perfect, 95-100): kafiye bölümü birebir aynı (through / blue).
- Yarım (Slant, 75-90): ünlü aynı, son ünsüzler aynı sınıfta (patlamalı, sürtünmeli, genizsil, akıcı) ya da aynı yerde çıkıyor (coat / rope).
- Çok heceli (Multisyllabic): vurgulu ünlüden geriye doğru birden fazla ünlü tutuyor, ifadeler birleştirilerek karşılaştırılır (hacky sack / cracker jack).
- Akış: vurgu deseni uyuyorsa bonus, vurgu kayıyorsa puan kesilir.
- Sözlükte olmayan kelimeler (argo, yeni kelimeler) için önce ekler denenir (vibin' -> vibe + ing), olmazsa kurallarla telaffuz tahmini yapılır.

### Gruplama

Yakın satırlardaki (3 satır içi) kelime çiftleri puanlanır. Satır sonundaki iki kelimelik ifadeler çok heceli kafiye için ayrıca karşılaştırılır. Gruplar ortalama bağlantıyla kurulur: iki grup, aralarındaki ortalama puan 76'yı geçerse aynı renge boyanır. Bu, zayıf bir zincirin her şeyi tek renge boyamasını engeller.

## Testler

```
node test/rhyme.test.js
```

| Dil | Kelimeler | Beklenen |
| --- | --- | --- |
| TR | elimde / direk | Red |
| TR | ezgi / deli | Red |
| TR | yarış / atış / satış | Tam |
| TR | elli / eski / bezdi | Asonans + ritim |
| EN | through / rough | Red |
| EN | through / blue | Perfect |
| EN | coat / rope | Slant |
| EN | hacky sack / cracker jack | Multisyllabic |

## Bölümler

- **Kafiye analizi:** sözleri yapıştır ya da .txt/.lrc/.srt yükle. Kafiye motoru renklendirir, etikette tür ve ortalama puan görünür; sağda kafiye şeması harfi ve hece sayısı var. "Kafiye testi" ile iki kelimenin puanını ve nedenini görebilirsin. Türkçede yalnızca kafiyeyi taşıyan son heceler boyanır.
- **Opus ile derin analiz (hece bazında):** Opus'a yalnızca JSON döndüren bir talimat gider. Önce yabancı kelimeleri, kısaltmaları ve sayıları rapçinin söylediği gibi okunuşa çevirir (extreme → eks-trim, flow → flov), sonra kafiyeyi taşıyan heceleri ayrı parça olarak işaretler. İç kafiyeler ve 2-3 heceli zincirler önceliklidir; ünlü iskeleti ve açık/kapalı hece düzeni uymalıdır; eşleşme en çok 4 satırlık alanda aranır; 75 puanın altı boyanmaz. Uygulama cevabı kodla denetler: parçalar birleşince satırı birebir vermeli (vermezse kafiyeli parçalar satırda yeniden bulunur), puan ve pencere kuralı tekrar uygulanır. JSON bozuk gelirse bir kez yeniden istenir, yine olmazsa yerel motorun sonucu gösterilir. Uzun sözler 36 satırlık bölümlerle incelenir.
- **Kendi rapini yaz:** birden çok taslak, canlı kafiye görünümü, "Sözlükten bul" (85 bin Türkçe, 39 bin İngilizce kelimeden puanlı kafiye listesi), Opus yazma koçu, sese göre gruplanmış kelime haznesi, fikir kutusu, söz kaydetme, mikrofonla yazma.
- **Beat ve freestyle:** tarayıcıda çalan beat, rastgele kelime ve kafiyeli ipuçları.
- **Şarkı botu:** şarkılar hakkında bilgi ve öneri veren Opus sohbeti.

## Notlar

- Uygulama gerçek şarkı sözü içermez; örnek satırlar özgündür.
- Veri kaynakları ve lisansları `data/KAYNAKLAR.md` dosyasında.

## Çalıştırma

Dosyalar düz HTML ve JavaScript. Sözlük dosyaları `fetch` ile yüklendiği için bir web sunucusundan açılmalı, örneğin:

```
python3 -m http.server
```

Opus yardımcıları, kayıt ve mikrofon özellikleri Claude içinde yayınlanmış hâliyle çalışır.
