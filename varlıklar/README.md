# Karakter Modelleri (`varlıklar/`)

Bu klasör, Antakya Koşucusu için harici `.glb` karakter modellerini (`01_hakan.glb` ... `22_esra.glb`) barındırır.
Dosyalar henüz yoksa veya bir model yüklenemezse oyun hata verip durmaz; otomatik olarak mevcut kod içi (procedural) karakterleri yedek (fallback) olarak kullanır.

## Beklenen Dosya Adları

- `01_hakan.glb` (Hakan) ... `22_esra.glb` (Esra)
- Ön ek numarası olan tüm `<sıra>_<karakter>.glb` veya doğrudan `<karakter>.glb` dosyaları otomatik olarak eşleştirilir.
- Yüklenen her model tek noktadan standart boya (`1.84m`), zemin hizasına (`y = 0`), `-Z` koşu yönüne ve koşu/zıplama hareketlerine uyarlanır.
