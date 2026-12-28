# Server kompres mendalam LUNPIA (opsional)

Menjalankan Ghostscript pada PDF yang dikirim pengguna **atas pilihannya sendiri** (kotak "Kompres mendalam (online)" di dialog Kompres) dan mengembalikan hasilnya. Tanpa server ini LUNPIA tetap lengkap: kompres biasa jalan di perangkat.

## Yang dijaga
- Tidak menyimpan apa pun: berkas sementara dihapus begitu selesai (juga saat gagal), log hanya berisi angka (ukuran sebelum dan sesudah), tanpa nama berkas atau isi.
- CORS hanya untuk asal di `ALLOWED_ORIGINS` (bawaan: lunpia.vercel.app dan localhost). Catatan: CORS melindungi pengguna browser, bukan pemanggilan langsung lewat curl; yang membatasi penyalahgunaan adalah batas laju (`BATAS_IP`, bawaan 20 per 10 menit per IP), batas ukuran (`MAX_MB`, bawaan 40), batas paralel (`PARALEL`, bawaan 2), dan batas waktu Ghostscript (90 detik).
- Hasil yang lebih besar dari berkas asli tidak pernah dikembalikan (berkas asli yang dikirim balik).
- Aplikasi menolak mengirim berkas yang diberi password, dan memeriksa hasil (terbaca, jumlah halaman sama) sebelum menyimpannya.

## Menjalankan
```
docker build -t lunpia-kompres kompres-server
docker run -p 8080:8080 -e ALLOWED_ORIGINS=https://lunpia.vercel.app lunpia-kompres
```
Tanpa Docker: pasang Ghostscript, lalu `cd kompres-server && GS_BIN=gs node server.mjs`.

`GET /sehat` untuk pemeriksaan hidup. `POST /kompres?mode=ringan|sedang|maksimal[&target=<byte>]` dengan isi PDF mentah; jawaban: PDF, dengan header `X-Awal`, `X-Akhir`, `X-Tercapai`, `X-Langkah`.

## Menyambungkan ke aplikasi
Isi `KOMPRES_URL` di `src/konfigurasi.js` (atau `VITE_KOMPRES_URL` saat build). Kosong berarti pilihan online tidak muncul sama sekali.

## Perhatian
- Ghostscript berlisensi **AGPL**. Menjalankannya sebagai program terpisah di server sendiri (seperti di sini) tidak mewajibkan kode LUNPIA terbuka, tetapi pastikan keputusan lisensi ini diketahui pemilik layanan.
- Di belakang proxy (Cloud Run, Render, Fly), batas laju memakai `X-Forwarded-For`; di luar proxy, header itu bisa dipalsukan.
- Layanan harus berada di hosting yang bisa menjalankan Docker atau Ghostscript; Vercel tidak cocok.
- Uji: `GS_BIN=<jalur gs> node tes/kompresserver.test.mjs` dan `tes/e2e-kompres-online.mjs` (lihat komentar di berkasnya).
