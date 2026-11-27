# 💎 PRİZMA — Blok Bulmacası

Parıltılı, axıcı və "bir oyun da oynayım" hissi yaradan **8×8 blok bulmaca** mobil oyunu.
Fiqurları taxtaya sürüşdür, sıraları və sütunları doldur — partlasınlar! Seriya qur, rekord vur.

> Android tətbiqi (APK), iOS layihəsi və oflayn işləyən veb-tətbiq (PWA) — hamısı eyni koddan.

---

## ✨ Xüsusiyyətlər

### Oynanış
- **8×8 taxta, hər dəfə 3 fiqur** — 39 müxtəlif fiqur (xətlər, kvadratlar, L, T, S, böyük künclər…)
- **Ağıllı generator** — hər dəstin həll yolu olduğunu yoxlayır (ədalətli oyun), taxta dolduqca "xilasedici" kiçik fiqurlar verir, xətt təmizləmə fürsətləri yaradır, xal artdıqca çətinliyi yavaş-yavaş artırır
- **Seriya (kombo) sistemi** — ard-arda təmizləmələr vurğu ilə artır (x1.5, x2, x2.5…); seriya 3 boş gedişə dözür (HUD-da 3 nöqtə)
- **Çoxxətli bonuslar**, **"Təmiz taxta"** (+1500), canlı **"Yeni rekord!"** bildirişi
- **Önizləmə** — fiqur sürüşdürülərkən harada düşəcəyi və hansı xətlərin partlayacağı parıldayır
- **Bağışlayan yerləşdirmə** — barmaq dəqiq olmasa da, ən yaxın uyğun xanaya "maqnit kimi" yapışır
- Fiqur barmağın **üstündə** görünür (barmaq onu örtmür)
- **Gücləndiricilər:** Geri al, Bomba (3×3 partlayış), Yenilə
- **İkinci şans** — oyun bitəndə bir dəfə davam (gündə 1 pulsuz)
- **Avtomatik yaddaş** — tətbiqdən çıxsan belə oyun qaldığı yerdən davam edir

### Görüntü və hiss
- Canvas mühərriki, əvvəlcədən hazırlanmış (keşlənmiş) spritlar — 60 FPS
- Parıltı, işıq şüaları, şok dalğaları, **sıçrayan muncuqlar**, qığılcımlar, ulduzlar, konfeti
- Təmizlənmə dalğası fiqurun düşdüyü yerdən ətrafa yayılır
- Ekran silkələnməsi (böyük partlayışlarda), xal sayğacının "sıçraması"
- **7 tema / 4 blok üslubu:** Prizma (qiymətli daş), Muncuq, Neon, Konfet, Okean, Gün batımı, Kral

### Səs və titrəşim
- Bütün səslər **real vaxtda sintez olunur** (Web Audio) — heç bir səs faylı yoxdur
- Seriya artdıqca tonu yüksələn ahəngdar (pentatonik) zəng səsləri
- Sakit, generativ fon musiqisi (hər dəfə fərqli)
- **Haptik titrəşim:** götürmə, yerləşdirmə, partlama, seriya, bomba — hər biri öz "hissi" ilə
  (mobil tətbiqdə Capacitor Haptics, brauzerdə Vibration API)

### Davamlı oynamaq motivasiyası
- **Gündəlik hədiyyə** (7 günlük artan mükafat zənciri)
- **3 gündəlik tapşırıq** (ana menyuda irəliləyiş göstərilir)
- **Səviyyə / XP sistemi**, səviyyə artdıqca kristal mükafatı
- **Kristallar** — tema, gücləndirici və ikinci şans üçün
- Oyun sonunda "Rekorda cəmi X xal qaldı!" motivasiyası, böyük **"YENİDƏN OYNA"** düyməsi
- Ətraflı statistika

### Performans (uzun oyunda donmama)
- Hissəciklər üçün **sıfır-zibil** (struct-of-arrays, obyekt hovuzu) sistemi
- Render dövrü yalnız animasiya olanda işləyir → batareyaya qənaət
- Zəif cihazlarda avtomatik keyfiyyət endirmə (FPS monitoru)
- Arxa plana keçəndə səs dayanır, oyun yaddaşa yazılır
- Test: 1500 gedişlik avtomatik oyun — xəta yoxdur, yaddaş sabit (~5 MB), hər gediş < 4 ms

### Digər
- 4 dil: **Azərbaycan**, English, Türkçe, Русский (avtomatik təyin olunur)
- Kəsik/çentik (notch) dəstəyi, portret rejimi, planşet/üfüqi rejim
- Android "Geri" düyməsi dəstəyi, "Az animasiya" rejimi
- PWA — brauzerdən "Ana ekrana əlavə et" və tam oflayn işləmə

---

## 📱 Telefonda necə quraşdırmaq olar

### 1) Hazır APK (ən asan yol)
Hər `push`-dan sonra GitHub Actions avtomatik APK yığır:
1. Repozitoriyada **Actions → Android APK** bölməsinə keç
2. Son uğurlu işə (✅) daxil ol → aşağıda **Artifacts → `prizma-apk`** faylını yüklə
3. Zip-i aç, `prizma-debug.apk` faylını telefona köçür və quraşdır
   (lazım olsa "Naməlum mənbələrdən quraşdırma"ya icazə ver)

`v1.0.0` kimi teq (`git tag v1.0.0 && git push --tags`) yaratsan, APK avtomatik **Releases** bölməsinə də əlavə olunur.

### 2) Veb versiya (PWA)
`main` budağına birləşdirdikdən sonra: **Settings → Pages → Source: GitHub Actions** seç.
Oyun `https://<istifadəçi>.github.io/<repo>/` ünvanında açılacaq; telefonda **"Ana ekrana əlavə et"** — tətbiq kimi, oflayn işləyir.

### 3) Özün yığmaq

Tələblər: Node.js 22+, Android üçün Android Studio (JDK 21), iOS üçün Mac + Xcode.

```bash
npm install          # asılılıqlar
npm test             # məntiq testləri
npm start            # brauzerdə: http://localhost:8080

# Android
npm run android      # Android Studio-da açır (oradan ▶ Run)
npm run apk          # və ya birbaşa APK: android/app/build/outputs/apk/debug/

# iOS (yalnız Mac-da)
npm run ios:init     # iOS layihəsini yarat (bir dəfə)
npm run ios          # Xcode-da açır
```

Google Play üçün imzalı reliz: Android Studio → **Build → Generate Signed App Bundle**.

---

## 🗂 Layihə quruluşu

```
www/                    ← oyunun özü (veb-tətbiq)
  index.html
  css/style.css
  js/
    main.js             giriş nöqtəsi, həyat dövrü, Capacitor inteqrasiyası
    game.js             oyun nəzarətçisi: toxunuş, xal, seriya, effektlər, yaddaş
    renderer.js         Canvas render mühərriki, blok üslubları, sprit keşi
    particles.js        yüksək performanslı hissəcik sistemi
    board.js            taxta məntiqi (bit-maskalar)
    generator.js        ağıllı fiqur generatoru (həll yoxlaması ilə)
    audio.js            səs sintezi + generativ musiqi
    haptics.js          titrəşim
    ui.js, icons.js     menyular, modallar, ikonlar
    progress.js         kristallar, səviyyə, tapşırıqlar, gündəlik hədiyyə, statistika
    i18n.js             tərcümələr (az / en / tr / ru)
    config.js           fiqurlar, temalar, xal cədvəli
  sw.js, manifest.webmanifest   ← PWA / oflayn
android/                ← Android layihəsi (Capacitor)
assets/                 ← ikon və açılış ekranı mənbələri
tests/                  ← məntiq testləri (node --test)
.github/workflows/      ← APK yığma və GitHub Pages
```

## 🎮 Xal cədvəli

| Hərəkət | Xal |
|---|---|
| Hər yerləşdirilən blok | +1 |
| 1 / 2 / 3 / 4 / 5 xətt | 100 / 250 / 450 / 700 / 1000 |
| Təmiz taxta | +1500 |
| Seriya vurğusu | x1 → x1.5 → x2 → x2.5 … |

Şrift: [Nunito](https://github.com/googlefonts/nunito) (SIL Open Font License).
