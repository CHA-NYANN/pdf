# Paritas fitur: LUNPIA 2.2.4 (Tauri + Python) → LUNPIA 3.1 (web/PWA)

Sumber pembanding: kode LUNPIA 2.2.4 dari pembuat sebelumnya. Semua fitur dipindahkan; kolom kanan menyebut perbaikan.

| Fitur LUNPIA 2.2.4 | LUNPIA 3.1 | Perbaikan |
|---|---|---|
| Buka PDF, berkas terbaru, seret-lepas | Ada | Berjalan di PC, laptop, HP; bisa diseret juga untuk gambar/teks/SQL/Excel |
| Berkas bersandi: minta sandi | Ada | Salah sandi diberi tahu dan diminta ulang |
| Izin berkas (banner, daftar izin, tombol nonaktif) | Ada | Berkas terkunci tidak bisa digabung; alat Kompres juga menghormatinya |
| Gabung (di akhir / di halaman tertentu) | Ada | Juga di awal dan setelah halaman terpilih; urutan bisa diatur |
| Pisah (rentang / tiap N halaman) | Ada | Juga per kelompok; nama hasil tidak menimpa diam-diam; ZIP di HP |
| Putar (semua / rentang, 90/180/-90) | Ada | Hasil tidak terbalik; nomor halaman tetap tegak |
| Pindah halaman (atas, bawah, ke posisi) | Ada | |
| Hapus halaman (satu / rentang) | Ada | Bisa diurungkan |
| Urungkan / ulangi | Ada | 60 langkah, tanpa menyalin seluruh PDF di memori |
| Nomor halaman (angka, romawi, huruf, nomor awal, awalan/akhiran, rentang, 6 letak) | Ada | Pratinjau langsung di layar |
| Tanda tangan manual dan otomatis | Ada | Ketelitian hapus latar bisa diatur; kotak dipangkas ke goresan; (3.2) bisa disimpan di perangkat |
| Teks (ukuran, warna) | Ada | Diedit langsung di halaman |
| Password (AES-256) | Ada | Hanya mengatur pembukaan: tetap boleh dicetak/disalin |
| Kunci (cetak/salin) | Ada | |
| Kompres (3 tingkat) | Ada | Tersedia juga di dialog Simpan; PDF bersandi tetap bersandi |
| Simpan sebagai PDF / JPG / PNG (ZIP bila banyak halaman) | Ada | |
| Berkas ke PDF (gambar + .txt) | Ada | Juga WEBP/BMP/GIF; foto HP ditegakkan lewat EXIF; teks panjang bersambung antarhalaman (versi lama memotongnya) |
| QR Code: buat (berlogo BBPOM / polos) | Ada | Pratinjau langsung |
| QR Code: pindai gambar, tempel Ctrl+V | Ada | Juga seret-lepas dan **kamera langsung** |
| Ekstraksi Data: baca SQL/Excel, tabel, cari, 100 baris/halaman | Ada | Parser SQL tidak lagi terpotong titik koma di dalam teks; baris yang dilewati dilaporkan |
| Ekspor tabel / semua ke SQL atau Excel; Import; Kosongkan | Ada | Excel: lembar unik, judul tebal, kolom pas; SQL: format 60 baris per INSERT dipertahankan |
| Riwayat perubahan (Change History) di dalam PDF | Ada | Format sama (Keywords `LUNPIA_LOG_JSON:`): berkas lama dan baru saling terbaca; bisa dimatikan |
| Buka dengan LUNPIA dari Explorer | Ada (aplikasi Windows) | Satu jendela saja |
| Pan (tangan), pas lebar, reset zoom | Ada | |
| Tombol "i" penjelasan di setiap tombol | **Baru** | Panduan otomatis |

Belum didukung: Excel lama `.xls` (diminta disimpan ulang sebagai `.xlsx`; versi 2.2.4 juga tidak benar-benar membacanya).
