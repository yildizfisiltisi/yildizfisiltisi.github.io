# Proje notları

## Eğitim simülasyonları
`pof-stall/` beğenilen örnektir. Yeni simülasyonlarda aynı yaklaşım kullanılır:

- **Biçim:** Türkçe arayüz, ATPL terimleri İngilizce (load factor, stall, bank). Kurulumsuz HTML + Three.js, kütüphane klasörün içinde, derleme adımı yok.
- **Yerleşim:** Solda az sayıda kumanda ve anlık değerli formüller. Üstte sürekli görünen anlık değerler. Ortada kokpit ve dış görünüş yan yana. Altta sebep-sonuç zinciri ve açıklama sekmeleri.
- **Kokpit:** Çalışan Garmin G1000 tarzı PFD ve hareketli harita, analog seçeneğiyle.
- **Dış görünüş:** Kuvvet okları, yere göre eksenler ve 3B uçuş güzergâhı penceresi.
- **Öğretim:** Değişim hem başlangıç hem bir önceki durumla karşılaştırılır. Önemli manevralar tek düğmeyle başlayan, adımları görünen gösterimlerdir. Yanlış anlamayı çürüten bir aç/kapa kutusu bulunur.
- **Doğruluk:** Sayılar uçağın el kitabından doğrulanır. Temsilî olan kısımlar "Modelin sınırları" sekmesinde yazılır.
- **Kod:** Fizik (`model.js`) çizimden ayrıdır ve Node ile test edilir. Masaüstü, telefon ve koyu tema ekran görüntüsüyle kontrol edilir.
- **Teslim:** Claude artifact'i olarak açılır, kodu depoda kendi klasöründe durur.
