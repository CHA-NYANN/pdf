# LUNPIA 3 — Layanan Unit PDF Integrasi Akurat

Pengganti LUNPIA 2.2.4 (aplikasi Windows lama) dalam bentuk web/PWA. Semua berkas diproses di perangkat pengguna; tidak ada yang dikirim ke server, kecuali bila pengguna sendiri mencentang "Kompres mendalam (online)" di dialog Kompres (hanya ada bila `KOMPRES_URL` diisi; lihat `kompres-server/`).

Fitur: buka, putar, pisah, gabung, hapus/pindah halaman, nomor halaman (angka/romawi/huruf), tanda tangan (manual dan otomatis, bisa dengan nama dan tanggal), teks, gambar, koreksi (coret, garis bawah, stabilo), gambar bebas (pena, garis, panah, kotak, elips), pengurutan berkas sebelum digabung (nama, tanggal, seret), pilihan huruf teks (Helvetica, Times, Courier, tebal, miring), bandingkan dua halaman, watermark (teks atau logo), standarkan ukuran halaman (A4, F4, dan lain-lain), metadata, sensor permanen, potong halaman, isi formulir PDF, scan ke PDF (kamera), buka kunci PDF, berkas ke PDF, password, kunci, kompres (termasuk ukuran sasaran dan lanjut ke alat lain), simpan sebagai PDF/JPG/PNG, QR Code (buat dan pindai), Ekstraksi Data (SQL/Excel), riwayat perubahan, izin berkas, berkas terbaru, urungkan/ulangi, tanda tangan tersimpan di perangkat, bagikan hasil dan terima berkas dari aplikasi lain. Daftar lengkap dan perbaikannya: `PARITAS.md`. Setiap tombol punya tombol **i** berisi penjelasan (teksnya di `src/ui/info.js`).

## Tanda tangan tersimpan dan Bagikan

- Tanda tangan/paraf disimpan di perangkat (IndexedDB) **hanya bila** pengguna mencentang "Simpan di perangkat ini" (bawaan tidak dicentang, karena PC bisa dipakai bersama). Paling banyak 6; bisa dihapus satu-satu di dialog atau semua lewat Pengaturan.
- **Bagikan (keluar):** Web Share API. Tombolnya disembunyikan di perangkat yang tidak mendukung (termasuk aplikasi Windows).
- **Terima (masuk):** Web Share Target untuk PWA/APK Android (`share_target` di manifest, ditangani `public/sw-bagikan.js`). iPhone tidak mendukung arah ini.

## Pembaruan

- Isi aplikasi (situs, PWA, dan yang dibuka APK) memperbarui diri: versi baru dipasang sendiri bila aplikasi belum dipakai sejak dibuka; bila sedang bekerja, hanya ditawarkan (`src/layanan/pembaruan.js`).
- Cangkang APK tidak bisa memasang diri di luar Play Store. Bila cangkangnya diganti (ikon, nama, kemampuan Android): naikkan `appVersionCode`, samakan `startUrl` `/?apk=<kode>` di `twa-manifest.json`, dan `APK_TERBARU` di `src/konfigurasi.js`; APK lama akan memberi tahu pengguna.
- Aplikasi Windows (sejak 3.3.0) memeriksa GitHub Releases saat dibuka dan tiap 4 jam, mengunduh di latar belakang, lalu memasang saat ditutup (atau lewat tombol "Pasang sekarang"). Versi 3.2.0 ke bawah harus dipasang manual sekali.

## Masukan pengguna (laporan bug dan usulan fitur)

Tombol **Masukan** (kepala dan kaki Beranda) mengirim isian form ke aplikasi web Apps Script di folder `masukan/`, yang menulisnya ke Google Sheet "Masukan LUNPIA" (kolom Status dan Catatan diisi pengelola). Yang dikirim hanya isian form, versi, dan jenis perangkat; berkas PDF tidak pernah ikut. Penerimanya membatasi panjang isian, 30 kiriman per 10 menit, dan menetralkan teks yang bisa dibaca Sheets sebagai rumus.

- Alamat penerima diisi di `src/konfigurasi.js` (`MASUKAN_URL`). Kosong berarti tombolnya disembunyikan.
- Ubah penerima: `cd masukan && clasp push`, lalu perbarui deployment yang **sama** (`clasp deploy -i <id>`) supaya alamatnya tidak berubah. `.clasp.json` tidak ikut repo.
- Uji: `node tes/masukan.test.mjs` (penerima), `node tes/e2e-masukan.mjs` (form di Chrome, lihat komentar di berkasnya).

## Menjalankan

```
npm install
npm run dev        # pengembangan, http://localhost:5173
npm run build      # hasil di dist/
npx vite preview --port 4173
```

## Uji

```
npm run tes        # inti PDF (pdf.js + Poppler pdfinfo bila terpasang)
node tes/data.test.mjs     # Ekstraksi Data (SQL, Excel; dicek silang dengan openpyxl)
node tes/fitur.test.mjs    # nomor bergaya, riwayat, teks ke PDF, prediktor gambar
npm run tes:e2e    # Chrome sungguhan, mode PC dan HP (butuh preview di port 4173)
node tes/e2e-fitur.mjs     # fitur tambahan di Chrome sungguhan (butuh Python, PIL, Poppler, ffmpeg)
node tes/e2e-koreksi.mjs   # coret/garis bawah/stabilo, tanda tangan bernama, bandingkan dua halaman (butuh preview dan Poppler)
node tes/bentuk.test.mjs   # inti gambar bebas dan pilihan huruf: geometri, putaran halaman, PDF hasil (Poppler bila ada)
node tes/urutan.test.mjs   # urutan berkas sebelum digabung (nama alami, tanggal, balik, pindah)
node tes/e2e-urutan.mjs    # tombol Urutkan dan seret di dialog Gabung / Berkas ke PDF, PC dan HP (butuh preview)
node tes/e2e-bentuk.mjs    # gambar bebas dan huruf teks di Chrome PC dan HP, piksel PDF hasil (butuh preview dan Poppler)
node tes/e2e-bagikan.mjs   # tanda tangan tersimpan dan Bagikan (keluar/masuk lewat service worker asli)
node tes/e2e-pembaruan.mjs # pembaruan otomatis dan pemberitahuan APK lama (setelah npm run build)
node tes/tataletak.test.mjs  # watermark, standarkan ukuran, metadata: geometri dan PDF hasil (Poppler)
node tes/targetkompres.test.mjs # pencarian tingkat kompres untuk ukuran sasaran (tanpa browser)
node tes/sensor.test.mjs   # sensor permanen: teks yang disensor tidak tersisa di berkas (pindai byte dan aliran), gagal aman
node tes/kompresserver.test.mjs # server kompres mendalam dengan Ghostscript sungguhan (dilewati bila Ghostscript tidak ada; GS_BIN)
node tes/e2e-kompres-online.mjs # kompres online di Chrome (bangun dengan VITE_KOMPRES_URL=http://localhost:9560, lihat komentar berkasnya)
node tes/e2e-tataletak.mjs # watermark, ukuran, metadata di Chrome PC dan HP (butuh preview dan Poppler)
node tes/e2e-kompres-lanjut.mjs # ukuran sasaran, mode Selektif, panel "Lanjutkan ke alat lain" (butuh preview, Poppler, sharp)
node tes/e2e-sensor.mjs    # menggambar kotak sensor, memilih, mengubah ukuran, simpan, periksa PDF hasil (PC dan HP)
node tes/potong.test.mjs   # potong halaman: deteksi tepi, batas, PDF hasil (CropBox dan MediaBox, Poppler)
node tes/e2e-potong.mjs    # dialog Potong, pratinjau, bayangan di editor, simpan (PC dan HP)
node tes/formulir.test.mjs # isi formulir: baca kolom, isi, ratakan, huruf tak didukung
node tes/e2e-formulir.mjs  # dialog Isi Formulir, tampilan di editor, simpan, urungkan (PC dan HP)
node tes/scan.test.mjs     # pengolahan foto scan: ratakan latar, ambang Otsu, hitam putih
node tes/e2e-scan.mjs      # Scan ke PDF dengan kamera palsu Chrome: ambil, galeri, mode, putar, geser, buang, simpan (PC, HP, tanpa kamera)
node tes/e2e-bukakunci.mjs # Buka Kunci: sandi salah lalu benar, salinan tanpa sandi, berkas tanpa sandi, berkas dikunci pemilik
node tes/desktop-update.mjs # pembaruan otomatis Windows: memasang aplikasi uji, memperbarui, lalu mencopotnya
cd tes/webkit && node uji-webkit.mjs   # mesin Safari, emulasi iPhone
node tes/desktop.mjs                                   # aplikasi Windows dari folder desktop/
LUNPIA_EXE=rilis/win-unpacked/LUNPIA.exe node tes/desktop.mjs   # hasil kemasan
```

## Terbit ke Vercel

Impor repo ini di Vercel (framework Vite terdeteksi; pengaturan ada di `vercel.json`). Setiap push ke cabang utama langsung terbit.

## Pemasang Windows

```
npm run build
cd desktop && npm install && npm run kemas    # hasil: rilis/LUNPIA-Setup-Windows.exe
```

Ukurannya ±115 MB, jadi diunggah ke GitHub Releases, bukan ke situs. Alamat unduhnya diisi di `src/konfigurasi.js` (`UNDUHAN.windows`). Pemasang belum ditandatangani sertifikat, jadi Windows SmartScreen akan menampilkan peringatan ("Info lebih lanjut" → "Tetap jalankan").

## Terbit versi baru

Naikkan versi di `package.json`, `desktop/package.json`, dan `src/konfigurasi.js`, kemas, lalu buat rilis GitHub bertag `v<versi>` yang berisi **empat** berkas:

- `rilis/LUNPIA-Setup-Windows.exe`
- `rilis/LUNPIA-Setup-Windows.exe.blockmap` (unduhan pembaruan jadi lebih kecil)
- `rilis/latest.yml` (tanpa ini aplikasi Windows tidak tahu ada versi baru)
- `LUNPIA-Android.apk` (tetap disertakan walau tidak berubah)

Unggah sebagai draf dulu, terbitkan setelah keempatnya lengkap. Karena pembaruan Windows terpasang otomatis dan pemasangnya tidak bertanda tangan, akun GitHub pemilik repo harus memakai verifikasi dua langkah.

## Pemasang Android

Dibuat dengan Bubblewrap (Trusted Web Activity). APK diunggah ke GitHub Releases (setiap rilis harus memuat pemasang Windows **dan** APK, karena tautan unduh memakai `releases/latest`). Pada `twa-manifest.json`, `shareTarget.params.files.accept` hanya boleh berisi tipe MIME. Sidik jari kunci penandatangannya di `public/.well-known/assetlinks.json`. Berkas kunci (`*.keystore`) **jangan** dimasukkan ke repo.
