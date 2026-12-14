# Karakter 3D Modelleri (`models/characters/`)

Bu klasör, Antakya Koşucusu için ileride eklenecek harici `.glb` karakter modellerini tutar.
Şu an `.glb` dosyaları henüz hazır olmadığı için oyun tüm 22 karakteri kod içi (procedural Three.js) yedek modellerle hatasız çalıştırır.

## Dosya Adlandırma Kuralları

`loadCharacter(charId)` fonksiyonu karakter kimliğine (`charId`) veya ASCII karakter adına göre `.glb` dosyasını otomatik arar:

- `furkan.glb` -> Furkan
- `hamdi.glb` veya `avci_bocek_faruk.glb` -> Avcı Böcek Faruk
- `hakan.glb` -> Hakan
- `busra.glb` -> Büşra
- `mustafa.glb`, `rumeysa.glb`, `zeynep.glb`, `hatice.glb`, `mehmet.glb`, `emre.glb`, `elif.glb`, `burak.glb`, `melis.glb`, `kerem.glb`, `esra.glb`, `cemre.glb`, `can.glb`, `ece.glb`, `oguz.glb`, `derya.glb`, `kaan.glb`, `arda.glb`

## Model Standardı

Yüklenen her `.glb` model tek merkezden otomatik olarak normalize edilir:
- **Ortak Boy / Scale**: Standart `1.84m` koşucu yüksekliğine ölçeklenir
- **Zemin Hizası**: Ayak tabanları tam `y = 0` zeminine oturtulur
- **Koşu Yönü**: Model `-Z` koşu yönüne çevrilir
- **Animasyonlar**: Varsa `idle`, `walk`, `run`, `jump`, `slide`, `skate` klipleri otomatik bağlanır
