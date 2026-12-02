# LUNPIA 3 — Layanan Unit PDF Integrasi Akurat

Pengganti LUNPIA 2.2.4 (aplikasi Windows lama) dalam bentuk web/PWA. Semua berkas diproses di perangkat pengguna; tidak ada yang dikirim ke server.

Fitur: buka, putar, pisah, gabung, nomor halaman, tanda tangan (manual dan otomatis), teks, gambar, gambar ke PDF, password, kunci, berkas terbaru, urungkan/ulangi. Setiap tombol punya tombol **i** berisi penjelasan (teksnya di `src/ui/info.js`).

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
npm run tes:e2e    # Chrome sungguhan, mode PC dan HP (butuh preview di port 4173)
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
