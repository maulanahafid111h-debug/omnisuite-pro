# Panduan Deploy OmniSuite Pro v3 (PWA Independen & APK Android 100% Gratis)

Paket **OmniSuite Pro v3** ini berjalan **100% independen tanpa Google Apps Script**, tanpa banner Google, gratis selamanya, dan mendukung:
- **Mode Tamu (Tanpa Login):** Semua fitur (Kamera Timestamp + Mini-Map, Konverter, Smart Scan Auto-Crop) bebas dipakai gratis; hasil langsung tersimpan ke penyimpanan HP / Galeri.
- **Login Email Google (Opsional):** Foto dari Kamera Timestamp **otomatis masuk ke Galeri HP sekaligus ter-upload ke folder `Data foto` di Google Drive milik masing-masing akun**. Untuk dokumen (Konverter & Scan), pengguna bebas memilih: **Unduh ke HP**, **Upload ke Drive Saya**, atau **Keduanya**.

---

## Isi Paket File

Pastikan 6 file ini berada dalam 1 folder yang sama saat di-upload:
1. `index.html` — Antarmuka utama aplikasi (Kamera Timestamp, Konverter, Smart Scan)
2. `cloud-engine.js` — Mesin Login Google OAuth 2.0, Google Drive REST API v3, simpan Galeri + Drive, & generator DOCX offline
3. `manifest.json` — Identitas aplikasi independen (ikon, fullscreen, shortcut menu)
4. `sw.js` — Service Worker untuk dukungan offline & skor penuh PWABuilder
5. `icon-192.png` — Ikon aplikasi ukuran 192×192 px
6. `icon-512.png` — Ikon aplikasi ukuran 512×512 px

---

## Langkah 1: Hosting 100% Gratis di GitHub Pages (5 Menit)

1. Buat akun gratis di [github.com](https://github.com) lalu login.
2. Klik **New repository** → beri nama misalnya `omnisuite-pro` → pilih **Public** → klik **Create repository**.
3. Klik **uploading an existing file** → seret semua 6 file di atas (`index.html`, `cloud-engine.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`) → klik **Commit changes**.
4. Masuk ke menu **Settings** → **Pages** (di panel kiri).
5. Pada **Branch**, pilih `main` dan folder `/ (root)` → klik **Save**.
6. Tunggu 1–2 menit, lalu refresh. Anda akan mendapat link HTTPS gratis permanen, contohnya:
   `https://username-anda.github.io/omnisuite-pro/`

*(Alternatif selain GitHub Pages: **Cloudflare Pages** atau **Netlify Drop** — keduanya juga 100% gratis tanpa kartu kredit).*

---

## Langkah 2: Aktifkan Login Email Google & Drive Pribadi (Gratis, Tanpa Kartu Kredit)

Tanpa langkah ini, aplikasi sudah langsung jalan 100% di **Mode Tamu**. Lakukan langkah ini sekali saja agar tombol **Login Google** aktif untuk semua pengguna:

1. Buka [console.cloud.google.com](https://console.cloud.google.com) dengan akun Google Anda.
2. Klik **Select a project** → **New Project** → beri nama `OmniSuite Pro` → klik **Create**.
3. Di menu kiri, buka **APIs & Services → Library**, cari **Google Drive API**, lalu klik **Enable**.
4. Buka **APIs & Services → OAuth consent screen**:
   - Pilih **External** → klik **Create**.
   - Isi **App name** (`OmniSuite Pro`), **User support email**, dan **Developer contact email** → klik **Save and Continue**.
   - Pada bagian **Scopes**, klik **Add or Remove Scopes**, centang `.../auth/drive.file`, `openid`, `email`, `profile` → **Save and Continue**.
   - Pada **Test users**, tambahkan email Anda (atau klik **Publish App** agar siapa saja bisa login dengan email Google masing-masing).
5. Buka **APIs & Services → Credentials** → klik **+ CREATE CREDENTIALS** → **OAuth client ID**:
   - Application type: **Web application**
   - Authorized JavaScript origins: masukkan domain GitHub Pages Anda **tanpa garis miring di akhir**, misalnya:
     `https://username-anda.github.io`
   - Klik **Create** → salin **Client ID** (berakhiran `.apps.googleusercontent.com`).
6. Tempelkan Client ID tersebut ke baris ke-10 file `cloud-engine.js`:
   ```js
   const DEFAULT_GOOGLE_CLIENT_ID = 'TEMPEL_CLIENT_ID_ANDA_DISINI.apps.googleusercontent.com';
   ```
   Lalu commit perubahan di GitHub. *(Anda juga bisa menempelkannya langsung lewat tombol **Mode Tamu · Login → Pengaturan Google Client ID** di dalam aplikasi untuk uji coba instan).*

---

## Langkah 3: Cara Install Langsung di HP (Tanpa APK)

1. Buka link GitHub Pages Anda lewat **Google Chrome** di HP Android (atau Safari di iPhone).
2. Klik tombol **📲 Install App** di pojok atas aplikasi (atau menu titik tiga Chrome → **Tambahkan ke layar utama / Install app**).
3. Ikon **OmniSuite Pro** langsung muncul di layar utama HP dan berjalan *fullscreen* seperti aplikasi asli tanpa bar alamat browser.

---

## Langkah 4: Ubah Jadi File `.apk` Android Gratis via PWABuilder

Jika Anda ingin membagikan file **`.apk`** yang bisa di-install langsung di HP Android siapa saja:

1. Buka [pwabuilder.com](https://www.pwabuilder.com).
2. Masukkan link HTTPS aplikasi Anda (`https://username-anda.github.io/omnisuite-pro/`) lalu klik **Start**.
3. Pastikan skor **Manifest** dan **Service Worker** sudah hijau (semua syarat sudah terpenuhi otomatis oleh `manifest.json`, `sw.js`, dan ikon PNG dalam paket ini).
4. Klik tombol **Package for Stores**.
5. Pada kartu **Android**, klik **Generate Package**:
   - **Package ID**: contoh `id.omnisuite.pro`
   - **App name**: `OmniSuite Pro`
   - **Display mode**: `Standalone`
   - Klik **Download Package**.
6. Ekstrak file ZIP hasil unduhan PWABuilder. Di dalamnya ada:
   - File **`.apk`** (siap langsung dipindah ke HP Android dan di-install!).
   - File **`assetlinks.json`** (penting agar tidak muncul bar alamat browser di atas APK).
7. **Menghilangkan Bar Alamat 100% di APK:**
   - Di repository GitHub Anda, buat folder `.well-known` lalu upload file `assetlinks.json` dari PWABuilder ke dalam `.well-known/assetlinks.json`.
   - Setelah itu, buka ulang APK di HP Android — aplikasi akan tampil **100% layar penuh murni seperti aplikasi Play Store**.

---

## Ringkasan Cara Kerja Simpan File
- **Kamera Timestamp:** Setiap jepret otomatis terunduh ke HP (muncul di Galeri Android). Jika pengguna sedang login Google, foto sekaligus otomatis ter-upload ke folder **`Data foto`** di Google Drive akun yang login.
- **Informasi lokasi kamera:** Stempel dapat memuat koordinat desimal maupun DMS, akurasi dan sumber lokasi (GPS/perkiraan jaringan/manual), elevasi, kecepatan, arah, alamat, serta peta. Lokasi berbasis IP hanya perkiraan dan tidak setepat GPS perangkat.
- **Konverter & Smart Scan:** Pengguna bebas memilih tujuan simpan sebelum ekspor:
  - **📱 Unduh ke HP** (jalan 100% offline/tanpa login untuk PDF, JPG/PNG, dan Word Presisi)
  - **☁️ Drive Saya** (langsung ke folder `Data foto` di akun Google pengguna)
  - **📱+☁️ Keduanya** (unduh ke HP sekaligus backup ke Drive)
- **Konverter PDF:** Gabungkan PDF dan gambar sesuai antrean, render PDF ke JPG/PNG, atau pisahkan setiap halaman PDF menjadi file PDF tersendiri. Pemisahan halaman tersedia dari tab upload perangkat; file PDF terenkripsi atau rusak mungkin perlu dibuka/diperbaiki terlebih dahulu.

## Pembaruan Aplikasi

Jika aplikasi di-host di GitHub Pages dan dibuka sebagai PWA, perubahan file di repository akan dimuat otomatis saat aplikasi tersambung ke internet; pengguna tidak perlu menginstal ulang. Tutup lalu buka kembali aplikasi jika versi baru belum terlihat. APK PWABuilder yang menggunakan Trusted Web Activity juga mengambil situs yang sama dan biasanya tidak perlu dibuat ulang untuk pembaruan konten web. Perubahan pada fitur native atau konfigurasi paket APK tetap memerlukan APK baru.

Kualitas scan terbaik diperoleh dengan kamera belakang, dokumen rata, pencahayaan terang, dan fokus yang tajam. Resolusi hasil tetap dibatasi agar pemrosesan berjalan pada perangkat dengan memori terbatas; hasil tidak dapat dijamin selalu 100% jelas untuk foto buram atau gelap.
