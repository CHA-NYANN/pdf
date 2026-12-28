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

## Tambahan 3.7.0 (menyamai alat PDF online yang dipakai pembanding)

Rujukannya satu alat PDF berbasis web yang menawarkan kompres tingkat lanjut dan rantai "Lanjutkan ke alat lain". Semua tambahan ini berjalan di perangkat, tanpa unggah ke server.

| Kemampuan | LUNPIA 3.7 | Catatan |
|---|---|---|
| Kompres: pilihan tingkat | Selektif, Ringan, Sedang, Maksimal | Selektif hanya menyentuh gambar yang berat (di atas ±120 KB), gambar kecil dan logo dibiarkan |
| Kompres: ukuran sasaran | Ada (200 KB, 500 KB, 1 MB, 2 MB, 5 MB, atau MB bebas) | Pencarian biner atas 8 tingkat; bila mustahil, hasil terkecil disimpan dan pesannya jujur (termasuk bila berkas tanpa gambar) |
| Kompres mendalam (Ghostscript) | Opsional, online | Server sendiri (`kompres-server/`), tampil hanya bila `KOMPRES_URL` diisi, tidak tercentang bawaan, dengan peringatan bahwa berkas dikirim lewat internet. Berkas ber-password tidak dikirim. Font dan vektor ikut dipadatkan; 1,25 MB menjadi 199 KB (sedang) pada berkas uji |
| Lanjutkan ke alat lain | Ada | Setelah kompres, hasil langsung dibuka di penyunting lalu alat yang dipilih dijalankan (tanpa memilih berkas lagi) |
| Tambah watermark | Ada | Teks atau gambar/logo; ukuran, warna, kepekatan, sudut, di tengah atau diulang memenuhi halaman, rentang halaman, pratinjau langsung |
| Standarkan ukuran halaman | A3, A4, A5, F4 (215 x 330 mm), Letter, Legal; tegak atau mendatar | Isi dipusatkan dan diperkecil tanpa terpotong; halaman yang sudah sesuai tidak disentuh. Tautan dan isian formulir pada halaman yang diubah ukurannya tidak ikut (diberi tahu di dialog) |
| Metadata (judul, penulis, subjek, kata kunci) | Ada | Terisi dari berkas asli; bisa dikosongkan; opsi tanpa nama pembuat |
| Sensor permanen | Ada | Halaman yang disensor diubah menjadi gambar sehingga teks di bawah kotak benar-benar hilang dari berkas (diuji dengan pemindaian byte dan aliran). Bila tidak bisa dipastikan aman, penyimpanan dibatalkan dengan pesan, bukan menyimpan berkas yang masih bocor |
| Potong halaman (Crop) | Ada | Manual (persen tiap sisi) atau otomatis (mendeteksi tepi kosong dengan bantalan), untuk semua halaman atau rentang tertentu, dengan pratinjau langsung dan bisa dibatalkan. Isi yang dipotong hanya disembunyikan, bukan dihapus: untuk menghilangkan rahasia pakai Sensor Permanen (dikatakan di dialognya) |
| Isi formulir PDF | Ada | Kolom teks, kotak centang, pilihan, dan daftar dibaca dari berkas; hasil diratakan menjadi PDF biasa. Huruf di luar Latin dasar dilaporkan per kolom (tidak diam-diam menjadi "?"); satu langkah Urungkan |
| Scan ke PDF | Ada | Kamera (atau galeri) menjadi PDF: tampilan Warna, Abu-abu, Dokumen (latar kertas diratakan), Hitam putih; putar, geser, buang per foto. Bila kamera tidak ada atau izin ditolak, galeri tetap bisa dipakai. Foto tidak dikirim ke mana pun |
| Buka Kunci PDF | Ada | Menyimpan salinan tanpa kata sandi dari berkas yang dibuka dengan kata sandinya. Pembatasan yang dipasang pemilik (mis. tidak boleh diubah) sengaja tidak dihapus |
| Nomor halaman, putar, pisah, PDF ke gambar | Sudah ada sejak sebelumnya | PDF ke Gambar kini juga punya kartu sendiri di Beranda dan pintasan di hasil Kompres |
