# Firebase quraşdırması (addım-addım)

Layihə: **block-puzzle-claude** · Android paket adı: **az.prizma.blockpuzzle**

> Qayda: `google-services.json`, keystore (`*.jks`) və şifrələr **heç vaxt** repoya düşmür
> (`.gitignore`-dadır). CI onları GitHub Secrets-dən götürür.
> Veb konfiqurasiyası (`www/js/firebase-config.js`) isə gizli deyil — hər tətbiqin içində açıq gedir;
> təhlükəsizliyi Security Rules təmin edir.

## 1. Authentication

1. Firebase konsolu → **Build → Authentication → Get started**
2. **Sign-in method → Google → Enable** → "Project support email" seç → **Save**
3. **Settings → Authorized domains → Add domain**: `elnur11calalov.github.io`
   (veb versiya üçün; `localhost` artıq siyahıdadır)

## 2. Firestore

1. **Build → Firestore Database → Create database**
2. **Production mode** seç
3. Region: `eur3 (europe-west)` və ya `europe-west3 (Frankfurt)` — **sonra dəyişdirilə bilməz**
4. **Rules** tabı → `firebase/firestore.rules` faylının bütün məzmununu yapışdır → **Publish**
   (və ya terminalda: `npx firebase-tools login` → `npx firebase-tools deploy --only firestore:rules`)

## 3. İmza açarı (keystore) və SHA barmaq izləri

Google girişi Android-də tətbiqin imza açarını (SHA-1) yoxlayır. GitHub Actions hər dəfə
yeni test açarı yaratdığı üçün **öz sabit açarımız** lazımdır.

`keytool` Android Studio ilə gəlir (`<Android Studio>/jbr/bin/keytool`).

```bash
# 1) Açar yarat (şifrələri yadda saxla! itsə, Play-də tətbiqi yeniləmək çətinləşir)
keytool -genkeypair -v -keystore prizma-upload.jks -alias prizma \
        -keyalg RSA -keysize 2048 -validity 10000

# 2) SHA-1 və SHA-256-nı göstər
keytool -list -v -keystore prizma-upload.jks -alias prizma
```

Android Studio-da lokal debug build edəcəksənsə, onun açarını da əlavə et:

```bash
# macOS / Linux
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
# Windows (PowerShell)
keytool -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
```

Firebase konsolu → ⚙️ **Project settings → Your apps → Android (az.prizma.blockpuzzle) →
Add fingerprint** → SHA-1-i, sonra SHA-256-nı əlavə et.

> Play Market-ə yükləyəndə (Mərhələ 5) **Play App Signing** açarının SHA-1/SHA-256-nı da
> buraya əlavə etmək lazım olacaq (Play Console → Setup → App signing).

## 4. google-services.json-u yenidən yüklə

SHA əlavə etdikdən **sonra** həmin səhifədən `google-services.json`-u yenidən yüklə.
Yoxla: faylda `"client_type": 1` olan (içində `certificate_hash` olan) bir `oauth_client` olmalıdır.
Yalnız `"client_type": 3` varsa — SHA hələ əlavə olunmayıb və Google girişi işləməyəcək.

* Lokal build üçün: faylı `android/app/google-services.json` kimi qoy (git onu görməzdən gəlir).

## 5. GitHub Secrets

Repozitoriya → **Settings → Secrets and variables → Actions → New repository secret**:

| Ad | Dəyər |
|---|---|
| `GOOGLE_SERVICES_JSON_BASE64` | `google-services.json` faylının base64-ü |
| `ANDROID_KEYSTORE_BASE64` | `prizma-upload.jks` faylının base64-ü |
| `ANDROID_KEYSTORE_PASSWORD` | keystore şifrəsi |
| `ANDROID_KEY_ALIAS` | `prizma` |
| `ANDROID_KEY_PASSWORD` | açar şifrəsi (adətən keystore şifrəsi ilə eyni) |

Faylı base64-ə çevirmək:

```bash
# macOS
base64 -i prizma-upload.jks | pbcopy
# Linux
base64 -w0 prizma-upload.jks
# Windows (PowerShell) — panoya kopyalayır
[Convert]::ToBase64String([IO.File]::ReadAllBytes("prizma-upload.jks")) | Set-Clipboard
```

## 6. Yoxlama

1. **Actions → Android APK** işini yenidən işə sal (Run workflow).
2. Logda **"APK-nı adlandır və SHA-1-i göstər"** addımında çıxan SHA-1 Firebase-dəki ilə eyni olmalıdır.
3. Xəbərdarlıq (`::warning::... secret-i yoxdur`) olmamalıdır.
4. APK-nı telefona qur → Profil → **Google ilə daxil ol**.

## 7. (Tövsiyə) API açarlarını məhdudlaşdır

[Google Cloud Console](https://console.cloud.google.com/apis/credentials?project=block-puzzle-claude) → Credentials:

* **Android key** → Application restrictions: *Android apps* → paket adı + SHA-1
* **Browser key** (veb) → *Websites* → `https://elnur11calalov.github.io/*`, `http://localhost/*`

## Problemlərin həlli

| Simptom | Səbəb / həll |
|---|---|
| "Giriş bu versiyada hələ aktiv deyil" | APK saxta konfiqurasiya ilə yığılıb → `GOOGLE_SERVICES_JSON_BASE64` secret-ini əlavə et |
| Android: `DEVELOPER_ERROR` / kod 10 / giriş pəncərəsi dərhal bağlanır | APK-nın SHA-1-i Firebase-də yoxdur və ya `google-services.json` köhnədir (3-cü və 4-cü addım) |
| Veb: `auth/unauthorized-domain` | 1.3: domeni Authorized domains-ə əlavə et |
| "Sinxron xətası" | Firestore yaradılmayıb və ya qaydalar dərc olunmayıb (2-ci addım) |

## Lokal test (emulyator)

```bash
npm run emulators            # Auth + Firestore emulyatoru (Java 21 lazımdır)
npm start                    # başqa terminalda; sonra brauzerdə: http://localhost:8765/?emu=1
npm run test:rules           # Security Rules testləri
```
