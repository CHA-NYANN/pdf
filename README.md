# LUNPIA 3 — Layanan Unit PDF Integrasi Akurat

Pengganti LUNPIA 2.2.4 (aplikasi Windows lama) dalam bentuk web/PWA. Semua berkas diproses di perangkat pengguna; tidak ada yang dikirim ke server.

Fitur: buka, putar, pisah, gabung, hapus/pindah halaman, nomor halaman (angka/romawi/huruf), tanda tangan (manual dan otomatis), teks, gambar, berkas ke PDF, password, kunci, kompres, simpan sebagai PDF/JPG/PNG, QR Code (buat dan pindai), Ekstraksi Data (SQL/Excel), riwayat perubahan, izin berkas, berkas terbaru, urungkan/ulangi. Daftar lengkap dan perbaikannya: `PARITAS.md`. Setiap tombol punya tombol **i** berisi penjelasan (teksnya di `src/ui/info.js`).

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

## Pemasang Android

Dibuat dengan Bubblewrap (Trusted Web Activity) setelah situs punya alamat tetap. APK diletakkan di `public/unduh/LUNPIA-Android.apk`, dan sidik jari kunci penandatangannya di `public/.well-known/assetlinks.json`. Berkas kunci (`*.keystore`) **jangan** dimasukkan ke repo.
