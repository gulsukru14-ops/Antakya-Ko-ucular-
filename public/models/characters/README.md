# Public Statik Karakter Modelleri (`public/models/characters/`)

Derlenmiş üretim paketinde (`dist/` / `www/`) statik `.glb` dosyaları sunmak isterseniz `.glb` dosyalarını buraya koyup `manifest.json` içine ekleyin.
Örnek `manifest.json`:

```json
{
  "characters": {
    "hakan": "hakan.glb",
    "hamdi": "avci_bocek_faruk.glb"
  },
  "files": ["furkan.glb"]
}
```

Alternatif olarak `.glb` dosyalarını doğrudan proje kökündeki `models/characters/` klasörüne koyabilirsiniz; Vite derlemede otomatik algılar.
Dosyalar yoksa oyun beklemeden ve hata vermeden kod içi karakterlerle çalışmaya devam eder.
