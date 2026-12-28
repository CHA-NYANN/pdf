// Tombol "i": penjelasan singkat untuk setiap tombol dan hal penting.
// SEMUA TEKS PENJELASAN ADA DI DAFTAR INFO DI BAWAH. Ubah teks di sini saja, tidak perlu menyentuh berkas lain.
// Cara pakai di HTML: beri atribut data-info="kunci" pada elemen; tombol i ditambahkan otomatis.
//   data-info-letak="pojok"   -> tombol i kecil di pojok kanan atas elemen (untuk tombol dan kartu)
//   data-info-letak="sebaris" -> tombol i tepat setelah isi elemen (untuk label isian)

export const INFO = {
  // ---------- Beranda ----------
  "aksi-gabung": ["Gabung PDF", "Menggabungkan beberapa PDF menjadi satu berkas.", "Pilih semua berkasnya sekaligus, lalu atur urutannya sebelum digabung."],
  "aksi-pisah": ["Pisah PDF", "Memecah satu PDF menjadi beberapa berkas.", "Bisa ambil halaman tertentu, pisah tiap sekian halaman, atau per kelompok halaman."],
  "aksi-putar": ["Putar PDF", "Memutar halaman yang miring atau terbalik.", "Bisa semua halaman atau halaman tertentu saja, misalnya 1, 3-5."],
  "aksi-berkaspdf": ["Berkas ke PDF", "Mengubah foto/gambar (JPG, PNG, WEBP, BMP, GIF) dan berkas teks (.txt) menjadi satu PDF.", "Bisa memilih banyak berkas sekaligus; urutannya mengikuti urutan pilihan. Gambar tidak diregangkan dan teks panjang bersambung ke halaman berikutnya."],
  "aksi-ttd": ["Tanda Tangan Manual", "Menempelkan gambar tanda tangan atau paraf ke satu halaman PDF, lalu digeser ke tempat yang pas.", "Siapkan foto atau hasil pindai tanda tangan di kertas putih; latar putih bisa dihapus otomatis."],
  "aksi-ttdotomatis": ["Tanda Tangan Otomatis", "Menempelkan tanda tangan yang sama di banyak halaman sekaligus, di posisi yang sama.", "Cocok untuk paraf di setiap lembar Catatan Pengujian."],
  "kompres-online": ["Kompres mendalam (online)", "Mengirim PDF ke server LUNPIA untuk dikompres dengan Ghostscript, sehingga font dan isi vektor ikut dipadatkan dan hasilnya bisa jauh lebih kecil.", "Berbeda dengan fitur lain di LUNPIA, berkas ini keluar dari perangkat Anda lewat internet. Server tidak menyimpan apa pun dan menghapusnya begitu selesai, tetapi jangan dipakai untuk dokumen rahasia (mis. berisi NIK). Tanda tangan digital dan isian formulir bisa hilang. Berkas yang diberi password tidak bisa dikirim."],
  "kompres-target": ["Ukuran sasaran", "Bila dipilih, LUNPIA mencari kompresi yang paling lembut tetapi hasilnya tidak melebihi ukuran ini.", "Dicoba beberapa kali dengan kekuatan berbeda. Bila berkas tetap lebih besar bahkan pada kompresi terkuat, hasil terkecil disimpan dan Anda diberi tahu."],
  "aksi-pdfgambar": ["PDF ke Gambar", "Menyimpan setiap halaman PDF sebagai gambar JPG atau PNG.", "Satu halaman menjadi satu gambar; banyak halaman dibungkus dalam satu berkas ZIP. Tanda tangan, teks, watermark, dan nomor halaman ikut tergambar."],
  "aksi-sensor": ["Sensor Permanen", "Menutup bagian dokumen (nama, nomor identitas, alamat) dengan kotak hitam yang tidak bisa dibuka atau disalin lagi.", "Halaman yang disensor diubah menjadi gambar, sehingga teks di bawah kotak benar-benar hilang. Halaman lain tidak berubah."],
  "alat-sensor": ["Sensor Permanen", "Seret di atas halaman untuk menggambar kotak hitam di bagian yang disensor.", "Saat Simpan, halaman yang memuat kotak sensor menjadi gambar: teks di halaman itu tidak bisa dipilih atau dicari lagi, termasuk yang tidak disensor. Kotak bisa digeser, diubah ukurannya, dan dihapus sebelum disimpan."],
  "sensor-bilah": ["Mode sensor", "Seret di halaman untuk membuat kotak hitam. Ketuk kotak untuk memilihnya, lalu geser, ubah ukuran, atau hapus.", "Tekan Selesai bila sudah. Sensor baru menjadi permanen saat berkas disimpan."],
  "aksi-watermark": ["Watermark", "Menambahkan tulisan (misalnya SALINAN atau RAHASIA) atau logo samar di setiap halaman.", "Bisa di tengah atau diulang memenuhi halaman, dengan sudut dan kepekatan yang diatur. Hasilnya langsung terlihat di layar sebelum disimpan."],
  "aksi-formulir": ["Isi Formulir PDF", "Mengisi kolom formulir di dalam PDF (kotak teks, kotak centang, pilihan) langsung dari LUNPIA.", "Hasilnya diratakan: isian menjadi bagian halaman sehingga terlihat di semua penampil, tetapi tidak bisa diubah lagi. Bisa diurungkan. Untuk menulis di dokumen biasa yang tidak punya kolom formulir, pakai alat Teks."],
  "alat-formulir": ["Formulir", "Mengisi kolom formulir PDF ini.", "Dibuka daftar semua kolom (dengan nomor halaman). Hanya kolom yang Anda ubah yang ditulis. Hasilnya diratakan dan bisa diurungkan."],
  "formulir-kolom": ["Kolom formulir", "Isi sesuai yang diminta formulir. Kolom yang dikosongkan atau tidak diubah dibiarkan seperti semula.", "Huruf di luar Latin dasar (mis. aksara Jepang) tidak bisa ditulis oleh formulir PDF dan akan dilaporkan."],
  "aksi-scan": ["Scan ke PDF", "Memotret dokumen dengan kamera (atau memilih foto dari galeri) lalu menjadikannya PDF, satu foto satu halaman.", "Tampilan Dokumen meratakan cahaya dan memutihkan kertas, Hitam putih menghasilkan berkas paling kecil. Foto diolah di perangkat Anda dan tidak dikirim ke mana pun. Hasilnya dibuka di penyunting, jadi bisa dirapikan dengan Potong sebelum disimpan."],
  "scan-mode": ["Tampilan hasil", "Cara foto ditampilkan di PDF: warna asli, abu-abu, dokumen (kertas putih rata), atau hitam putih.", "Berlaku untuk semua halaman dan terlihat langsung pada gambar mini di bawahnya. Bisa diganti sebelum Buat PDF."],
  "scan-daftar": ["Foto yang diambil", "Tiap gambar mini adalah satu halaman. Tombolnya: geser urutan, putar 90°, atau buang.", "Foto miring bisa diputar di sini sebelum dijadikan PDF."],
  "aksi-potong": ["Potong Halaman", "Membuang tepi halaman yang kosong atau bagian yang tidak diperlukan, misalnya bayangan pinggir hasil scan.", "Bisa diatur sendiri (persen dari tiap sisi) atau otomatis: LUNPIA mencari tepi isi dan membuang ruang putih di sekelilingnya. Perhatian: bagian yang dipotong hanya disembunyikan, tidak dihapus dari berkas. Untuk menutup data rahasia pakai Sensor Permanen."],
  "alat-potong": ["Potong", "Memotong tepi halaman: atur sendiri atau otomatis buang ruang putih.", "Area yang dibuang tampak gelap di layar, dan baru berlaku saat Simpan. Bisa diurungkan. Bagian yang dipotong hanya disembunyikan, bukan dihapus."],
  "potong-mode": ["Cara memotong", "Atur sendiri: isi persen yang dibuang dari tiap sisi. Otomatis: LUNPIA mencari tepi isi tiap halaman dan membuang ruang kosong di luarnya.", "Otomatis cocok untuk hasil scan; tiap halaman dipotong menurut isinya sendiri, sehingga ukuran hasilnya bisa berbeda-beda."],
  "potong-sisi": ["Sisi yang dibuang", "Persen dari lebar (kiri, kanan) atau tinggi (atas, bawah) halaman. Paling banyak 45% per sisi.", "Hasil terlihat langsung pada pratinjau."],
  "potong-bantalan": ["Ruang di sekeliling isi", "Jarak aman yang disisakan antara isi dan tepi baru, dalam persen.", "Makin besar, makin longgar potongannya."],
  "potong-halaman": ["Halaman yang dipotong", "Kosongkan untuk semua halaman, atau tulis nomornya: 1, 3-5.", ""],
  "aksi-ukuran": ["Standarkan Ukuran", "Menyamakan ukuran semua halaman ke A4, F4, Letter, Legal, A3, atau A5.", "Isi halaman diperkecil atau diperbesar sampai muat tanpa terpotong dan tanpa diregangkan, lalu diletakkan di tengah."],
  "aksi-metadata": ["Metadata", "Mengisi atau mengosongkan judul, penulis, subjek, dan kata kunci yang tersimpan di dalam berkas PDF.", "Berguna sebelum berkas dikirim keluar: data pembuat bisa dikosongkan."],
  "aksi-kompres": ["Kompres PDF", "Memperkecil ukuran PDF dengan menyimpan ulang gambar di dalamnya. Teks tetap bisa dipilih dan dicari.", "Pilih tingkat kompresi. Berkas asli tidak berubah; hasilnya disimpan sebagai berkas baru."],
  "aksi-qrbuat": ["Pembuat QR Code", "Mengubah tautan (URL) atau tulisan menjadi gambar QR Code, bisa dengan logo BBPOM di tengah.", "Hasilnya gambar PNG yang siap dicetak atau ditempel."],
  "aksi-qrpindai": ["Pemindai QR Code", "Membaca isi QR Code dari gambar, hasil tempel (Ctrl+V), atau langsung dari kamera.", "Tautan yang terbaca bisa dibuka di peramban."],
  "aksi-data": ["Ekstraksi Data", "Membaca struktur dan isi tabel dari berkas SQL (cadangan database) atau Excel, lalu mengekspornya ke SQL atau Excel.", "Berkas dibaca di perangkat ini dan tidak dikirim ke mana pun."],
  "lanjutkan": ["Lanjutkan", "Kembali ke dokumen yang tadi dikerjakan, lengkap dengan semua perubahannya.", "Perubahan belum tersimpan sampai Anda menekan Simpan."],
  "aksi-nomor": ["Nomor Halaman", "Menambahkan tulisan seperti \"Halaman 1 dari 12 halaman\" di setiap halaman.", "Letak dan bentuk tulisannya bisa diatur. Tetap tegak walau halamannya diputar."],
  "aksi-sandi": ["Password", "Menyimpan PDF yang hanya bisa dibuka dengan kata sandi.", "Kata sandi tidak bisa dipulihkan. Catat baik-baik sebelum membagikan berkas."],
  "aksi-bukakunci": ["Buka Kunci PDF", "Membuka PDF berkata sandi (dengan kata sandi yang Anda ketahui) lalu menyimpan salinannya tanpa kata sandi.", "Berlaku bila berkas memakai kata sandi buka. Pembatasan yang dipasang pemilik, seperti larangan mengubah, tidak dihapus. Proses ini berjalan di perangkat Anda."],
  "aksi-kunci": ["Kunci PDF", "Menyimpan PDF yang bisa dibuka siapa saja tetapi tidak bisa diubah.", "Pembaca tetap bisa melihat dan (bila diizinkan) mencetak atau menyalin teks."],
  "berkas-terbaru": ["Berkas Terbaru", "Daftar PDF yang terakhir dibuka di perangkat ini. Klik untuk membuka lagi.", "Di HP isi berkas ikut disimpan di perangkat ini; tekan \"Hapus daftar\" bila perangkat dipakai bersama."],
  "hapus-terbaru": ["Hapus daftar", "Mengosongkan daftar Berkas Terbaru dan salinan berkas yang tersimpan di perangkat ini.", "Berkas asli di folder Anda tidak ikut terhapus."],

  // ---------- Bilah alat editor ----------
  "alat-beranda": ["Beranda", "Kembali ke halaman awal.", "Dokumen ini tetap terbuka dan bisa dilanjutkan dari tombol \"Lanjutkan\" di Beranda."],
  "alat-buka": ["Buka", "Membuka PDF lain untuk dikerjakan.", "Dokumen yang sedang dibuka akan ditutup."],
  "alat-simpan": ["Simpan", "Menyimpan hasil kerja sebagai PDF baru.", "Berkas asli tidak ditimpa kecuali Anda memilih nama dan tempat yang sama. Pintasan: Ctrl+S."],
  "alat-bagikan": ["Bagikan", "Mengirim dokumen ini (sebagai PDF, dengan semua perubahannya) lewat WhatsApp, email, Drive, atau aplikasi lain di perangkat.", "Tidak perlu menyimpan dulu."],
  "alat-urung": ["Urungkan", "Membatalkan langkah terakhir.", "Pintasan: Ctrl+Z."],
  "alat-ulang": ["Ulangi", "Mengembalikan langkah yang baru diurungkan.", "Pintasan: Ctrl+Y."],
  "alat-putar": ["Putar", "Memutar halaman 90° ke kanan, 90° ke kiri, atau 180°.", "Bisa semua halaman atau halaman tertentu saja."],
  "alat-pisah": ["Pisah", "Memecah dokumen ini menjadi beberapa berkas PDF.", "Dokumen yang sedang dikerjakan tidak berubah."],
  "alat-gabung": ["Gabung", "Menambahkan halaman dari PDF lain ke dokumen ini.", "Bisa di awal, di akhir, setelah halaman yang dipilih, atau di nomor halaman tertentu."],
  "alat-hapus": ["Hapus Halaman", "Menghapus halaman yang sedang dipilih atau rentang halaman (misalnya 1, 3-5).", "Bisa dibatalkan dengan Urungkan. Dokumen tidak boleh kosong."],
  "alat-riwayat": ["Riwayat Perubahan", "Menampilkan daftar perubahan pada dokumen ini: apa, kapan, dan atas nama siapa.", "Riwayat ikut tersimpan di dalam berkas PDF-nya, jadi terbaca juga saat berkas dibuka lagi."],
  "alat-watermark": ["Watermark", "Menambah, mengubah, atau menghapus watermark di dokumen ini.", "Watermark terlihat langsung di setiap halaman dan baru menyatu dengan PDF saat Simpan. Bisa diurungkan."],
  "alat-ukuran": ["Standarkan Ukuran", "Menyamakan ukuran halaman dokumen ini.", "Berlaku saat Simpan; di layar halaman tetap tampil dengan ukuran aslinya. Halaman yang sudah berukuran sama tidak disentuh."],
  "alat-metadata": ["Metadata", "Mengatur judul, penulis, subjek, dan kata kunci berkas hasil.", "Isian berkas asli sudah terisi. Kosongkan bila tidak ingin data itu ikut terkirim."],
  "watermark-jenis": ["Jenis watermark", "Tulisan, atau gambar (misalnya logo).", "Gambar berlatar putih sebaiknya diberi kepekatan rendah supaya isi halaman tetap terbaca."],
  "watermark-teks": ["Tulisan", "Teks yang dicetak samar di halaman. Satu baris, paling banyak 80 huruf.", "Huruf yang tidak dikenal PDF standar diganti tanda tanya."],
  "watermark-ukuran": ["Ukuran huruf", "Ukuran tulisan dalam poin (8 sampai 400).", "Halaman A4 lebarnya sekitar 595 poin."],
  "watermark-warna": ["Warna", "Warna tulisan watermark.", "Abu-abu paling aman untuk dibaca dan dicetak."],
  "watermark-kepekatan": ["Kepekatan", "Seberapa pekat watermark: 100% menutupi isi, nilai kecil membuatnya samar.", "Bawaan 25%."],
  "watermark-sudut": ["Sudut", "Kemiringan watermark dalam derajat, berlawanan arah jarum jam. 0 = mendatar, 45 = miring ke atas, 90 = tegak.", ""],
  "watermark-pola": ["Pola", "Di tengah: satu watermark besar. Diulang: watermark memenuhi seluruh halaman.", "Pola diulang lebih sulit dihilangkan dengan memotong halaman."],
  "watermark-halaman": ["Halaman yang diberi watermark", "Kosongkan untuk semua halaman, atau tulis nomornya: 1, 3-5.", ""],
  "watermark-gambar": ["Gambar watermark", "Pilih gambar JPG, PNG, WEBP, BMP, atau GIF.", "Gambar tidak diregangkan; ukurannya diatur lewat lebar."],
  "watermark-skala": ["Lebar gambar", "Lebar gambar sebagai persen dari lebar halaman.", ""],
  "ukuran-kertas": ["Ukuran kertas", "Ukuran sasaran semua halaman. F4 (Folio) 215 x 330 mm.", "Halaman yang sudah berukuran sama dibiarkan apa adanya."],
  "ukuran-arah": ["Arah halaman", "Ikuti tiap halaman: halaman mendatar tetap mendatar, yang tegak tetap tegak. Atau paksa semuanya tegak / mendatar.", "Isi halaman tidak diputar; hanya kertasnya yang menyesuaikan."],
  "meta-judul": ["Judul", "Judul dokumen di properti PDF. Bawaan: nama berkas.", ""],
  "meta-penulis": ["Penulis", "Nama pembuat dokumen di properti PDF.", "Kosongkan bila tidak ingin nama ikut terkirim."],
  "meta-subjek": ["Subjek", "Keterangan singkat isi dokumen.", ""],
  "meta-kata": ["Kata kunci", "Kata untuk membantu pencarian, dipisah koma. Riwayat perubahan LUNPIA tetap disimpan di kolom yang sama bila dicentang saat Simpan.", ""],
  "meta-pembuat": ["Pembuat berkas", "Bila dicentang, tulisan \"LUNPIA\" tidak dicantumkan sebagai aplikasi pembuat PDF.", ""],
  "alat-nomor": ["Nomor Halaman", "Menambah atau mengubah tulisan nomor halaman di setiap halaman.", "Nomor langsung terlihat di layar sebelum disimpan."],
  "alat-ttd": ["Tanda Tangan", "Menempel gambar tanda tangan atau paraf di halaman yang sedang dipilih.", "Setelah tertempel, geser untuk memindah dan tarik pojok kanan bawah untuk mengubah ukuran."],
  "alat-ttdotomatis": ["Tanda Tangan Otomatis", "Menempel tanda tangan yang sama di banyak halaman sekaligus, di posisi yang sama.", "Cocok untuk paraf di setiap lembar. Ukurannya sama di semua halaman."],
  "alat-teks": ["Teks", "Menambahkan tulisan bebas di halaman yang sedang dipilih.", "Klik dua kali kotak teks untuk mengubah isinya."],
  "alat-koreksi": ["Koreksi", "Menandai halaman: coret, garis bawah, atau stabilo. Seret di atas tulisan yang dimaksud.", "Pada PDF berisi teks, garisnya mengikuti baris. Ketuk sebuah tanda untuk mengubah atau menghapusnya. Tulis koreksinya dengan tombol Teks."],
  "alat-bentuk": ["Gambar Bebas", "Menggambar di halaman: pena, garis, panah, kotak, atau elips. Seret di atas halaman.", "Pilih alat, warna, dan tebal garis di bilah yang muncul. Ketuk gambar yang sudah ada untuk mengubah warna dan tebalnya, atau menghapusnya; tarik pojok kanan bawahnya untuk mengubah ukuran. Selama alat ini aktif, sentuhan jari dipakai menggambar: tekan Selesai untuk menggulir lagi."],
  "bentuk-warna": ["Warna garis", "Warna garis untuk gambar berikutnya.", ""],
  "bentuk-tebal": ["Tebal garis", "Tebal garis gambar, dari tipis sampai sangat tebal.", "Ukurannya sama di layar dan di PDF hasil."],
  "tempelan-huruf": ["Jenis huruf", "Helvetica (tanpa kaki), Times (berkaki), atau Courier (lebar huruf sama).", "PDF memakai huruf bawaan ini, jadi tampilannya sama di semua perangkat."],
  "tempelan-gaya": ["Tebal dan miring", "B untuk huruf tebal, I untuk huruf miring. Keduanya bisa dipakai bersamaan.", ""],
  "alat-banding": ["Bandingkan", "Menampilkan dokumen ini di dua panel, masing-masing bisa digulir sendiri, untuk membandingkan halaman yang berbeda.", "Panel kedua hanya untuk dibaca. Di HP panelnya tersusun atas dan bawah."],
  "koreksi-warna": ["Warna tanda", "Warna untuk alat koreksi yang sedang dipilih.", ""],
  "ttd-nama": ["Nama di bawah tanda tangan", "Nama yang ditulis di bawah tanda tangan. Kosongkan bila tidak perlu.", "Tanda tangan, nama, dan tanggal menjadi satu gambar: digeser dan disalin bersamaan."],
  "ttd-tanggal": ["Tambahkan tanggal", "Menulis tanggal di bawah tanda tangan (dan nama).", "Bawaannya tanggal hari ini, bisa diganti."],
  "alat-gambar": ["Gambar", "Menempel gambar di halaman, atau menjadikannya halaman baru.", "Format JPG, PNG, WEBP, BMP, atau GIF."],
  "alat-sandi": ["Password", "Menyimpan dokumen ini dengan kata sandi untuk membukanya.", "Kata sandi tidak bisa dipulihkan."],
  "alat-kunci": ["Kunci", "Menyimpan dokumen ini dalam keadaan terkunci: bisa dibuka, tetapi tidak bisa diubah.", "Pilih apakah pembaca boleh mencetak dan menyalin teks."],
  "zoom-kecil": ["Perkecil", "Memperkecil tampilan halaman.", "Pintasan: Ctrl + tanda minus."],
  "zoom-besar": ["Perbesar", "Memperbesar tampilan halaman.", "Pintasan: Ctrl + tanda plus."],
  "zoom-lebar": ["Pas lebar", "Menyesuaikan lebar halaman dengan lebar layar.", ""],
  "zoom-halaman": ["Satu halaman penuh", "Menampilkan satu halaman utuh di layar.", ""],
  "zoom-100": ["Ukuran asli (100%)", "Mengembalikan tampilan ke ukuran asli.", ""],
  "zoom-geser": ["Alat geser (tangan)", "Bila menyala, menyeret dengan mouse menggeser halaman, bukan memindah tanda tangan.", "Di layar sentuh, geser dengan jari seperti biasa."],
  "hal-tombol": ["Tombol halaman", "Panah atas: pindahkan halaman ini satu posisi lebih awal. Panah bawah: satu posisi lebih akhir. Daftar angka: pindahkan ke nomor posisi yang Anda ketik. Putar: memutar halaman ini saja 90° ke kanan. Tempat sampah: menghapus halaman ini.", "Semuanya bisa dibatalkan dengan Urungkan (Ctrl+Z)."],

  // ---------- Dialog ----------
  "putar-halaman": ["Halaman yang diputar", "Kosongkan untuk semua halaman, atau tulis nomornya: 1, 3-5.", "Tanda koma memisahkan nomor, tanda minus untuk rentang."],
  "putar-arah": ["Arah putar", "90° kanan = searah jarum jam, 90° kiri = berlawanan jarum jam, 180° = membalik.", ""],
  "pisah-mode": ["Cara memisah", "Pilih salah satu: ambil halaman tertentu jadi satu berkas, pisah tiap sekian halaman, atau tulis kelompok halaman sendiri.", ""],
  "pisah-pilih": ["Ambil halaman tertentu", "Halaman yang ditulis digabung menjadi SATU berkas baru. Contoh: 1, 3-5.", ""],
  "pisah-tiap": ["Pisah tiap N halaman", "Dokumen dipotong rata. Contoh: 12 halaman dipisah tiap 3 menjadi 4 berkas.", ""],
  "pisah-kelompok": ["Kelompok sendiri", "Tiap kelompok menjadi satu berkas. Pisahkan kelompok dengan titik koma. Contoh: 1-3; 4-6; 7.", ""],
  "pisah-nama": ["Awalan nama berkas", "Nama berkas hasil. Akan ditambah nomor urut: _1, _2, dan seterusnya.", ""],
  "gabung-daftar": ["Urutan berkas", "Berkas digabung dari atas ke bawah. Seret pegangan titik-titik di kiri, pakai panah, atau tombol Urutkan untuk mengatur urutannya.", "Urutkan memakai nama berkas (angka dibaca sebagai angka: hal2 sebelum hal10) atau tanggal ubah berkas."],
  "gabung-posisi": ["Letak sisipan", "Halaman dari berkas lain ditaruh di awal, di akhir, setelah halaman yang sedang dipilih, atau di nomor halaman tertentu.", "Pada pilihan nomor halaman, halaman yang tadinya di nomor itu bergeser ke bawah."],
  "nomor-format": ["Bentuk tulisan", "{n} diganti nomor halaman, {total} diganti jumlah halaman. Awalan dan akhiran bebas Anda tulis.", "Contoh: Halaman {n} dari {total} halaman, atau Lampiran A - {n}."],
  "nomor-posisi": ["Letak nomor", "Posisi tulisan di halaman sebagaimana terlihat di layar.", ""],
  "nomor-ukuran": ["Ukuran huruf", "Ukuran tulisan nomor halaman, dalam poin. Bawaan 9.", ""],
  "nomor-mulai": ["Halaman yang diberi nomor", "Kosongkan untuk semua halaman, atau tulis nomornya: 1, 3-5. Halaman lain tidak diberi nomor (misalnya halaman sampul).", ""],
  "nomor-gaya": ["Gaya nomor", "Angka (1, 2, 3), romawi (i, ii / I, II), atau huruf (a, b / A, B).", "Jumlah halaman pada {total} ikut memakai gaya yang sama."],
  "nomor-awal": ["Nomor awal", "Kosongkan agar nomor mengikuti urutan halaman sebenarnya. Isi bila halaman pertama yang dinomori harus dimulai dari nomor lain.", "Boleh angka (5), romawi (iv), atau huruf (c) sesuai gaya yang dipilih."],
  "ttd-berkas": ["Gambar tanda tangan", "Pilih foto atau hasil pindai tanda tangan (JPG/PNG).", "Hasil terbaik: tanda tangan tinta gelap di kertas putih polos, difoto lurus."],
  "ttd-latar": ["Hapus latar putih", "Membuat bagian putih/terang di sekitar tanda tangan menjadi tembus pandang.", "Matikan bila tanda tangan ikut terhapus."],
  "ttd-ketelitian": ["Ketelitian hapus latar", "Geser ke kanan bila masih ada bayangan abu-abu, ke kiri bila goresan tanda tangan ikut hilang.", ""],
  "ttd-tersimpan": ["Tersimpan di perangkat ini", "Tanda tangan atau paraf yang Anda simpan. Yang terakhir dipakai langsung terpilih. Tombol silang menghapusnya dari perangkat.", "Semua bisa dihapus sekaligus di Pengaturan (ikon roda gigi)."],
  "ttd-simpan": ["Simpan di perangkat ini", "Bila dicentang, tanda tangan ini tetap ada saat LUNPIA dibuka lagi, di perangkat ini saja.", "Jangan dicentang di komputer yang dipakai bersama: orang lain bisa menempelkan tanda tangan Anda."],
  "ttd-terpakai": ["Tanda tangan yang tadi dipakai", "Pilih untuk memakai lagi tanda tangan yang sudah diunggah selama aplikasi dibuka.", ""],
  "otomatis-halaman": ["Halaman tujuan", "Halaman yang diberi tanda tangan. Kosongkan untuk semua halaman, atau tulis 1, 3-5.", ""],
  "otomatis-posisi": ["Posisi", "Letak tanda tangan di setiap halaman tujuan.", "\"Samakan dengan halaman ini\" memakai posisi tanda tangan yang sudah Anda geser di halaman yang dipilih."],
  "otomatis-ukuran": ["Lebar tanda tangan", "Lebar dalam sentimeter, sama di semua halaman.", ""],
  "gambar-mode": ["Cara menambahkan", "Tempel di halaman (bisa digeser dan diubah ukurannya) atau jadikan halaman baru.", ""],
  "sandi-isi": ["Kata sandi", "Kata sandi untuk membuka berkas. Minimal 4 karakter.", "Tidak ada cara memulihkan kata sandi yang lupa."],
  "sandi-ulang": ["Ulangi kata sandi", "Ketik ulang untuk memastikan tidak salah ketik.", ""],
  "kunci-cetak": ["Izinkan mencetak", "Bila dicentang, pembaca masih boleh mencetak berkas.", ""],
  "kunci-salin": ["Izinkan menyalin teks", "Bila dicentang, pembaca masih boleh menyalin teks dari berkas.", ""],
  "simpan-nama": ["Nama berkas", "Nama berkas yang akan disimpan.", "Di PC Anda bisa memilih folder; di HP berkas masuk ke folder Unduhan."],
  "simpan-format": ["Format simpan", "PDF (bisa disunting lagi), atau gambar JPG/PNG. Dokumen banyak halaman menjadi satu berkas ZIP berisi gambar per halaman.", ""],
  "simpan-kompres": ["Ukuran berkas", "Pilih Asli bila ukuran tidak masalah. Kompresi memperkecil gambar di dalam PDF; teks tetap bisa dipilih.", "Bila hasil kompresi ternyata tidak lebih kecil, berkas asli yang disimpan."],
  "simpan-petugas": ["Nama petugas", "Nama yang dicatat pada Riwayat Perubahan di dalam berkas, untuk perubahan yang belum punya nama.", "Tersimpan di perangkat ini supaya tidak perlu diketik ulang."],
  "simpan-riwayat": ["Catat riwayat perubahan", "Bila dicentang, daftar perubahan (apa, kapan, siapa) ikut ditanam di berkas PDF.", "Matikan bila riwayat tidak boleh ikut terbawa saat berkas dibagikan."],
  "sandi-buka": ["Berkas berpassword", "Berkas ini dilindungi kata sandi. Isi kata sandinya untuk membuka.", ""],
  "tempelan-ukuran": ["Ukuran huruf", "Ukuran tulisan, dalam poin.", ""],
  "tempelan-warna": ["Warna", "Warna teks atau tanda yang dipilih.", ""],
  "tempelan-hapus": ["Hapus tempelan", "Menghapus tanda tangan, teks, atau gambar yang sedang dipilih.", "Pintasan: tombol Delete."],
  "tempelan-salin": ["Salin ke halaman lain", "Menempel tanda tangan, teks, atau gambar ini di posisi yang sama pada halaman lain.", ""],
  // ---------- Dialog dan alat baru ----------
  "hapus-mode": ["Yang dihapus", "Halaman yang sedang dipilih saja, atau beberapa halaman sekaligus lewat rentang.", "Bisa dibatalkan dengan Urungkan."],
  "hapus-rentang": ["Rentang halaman", "Tulis nomor halaman dipisah koma, rentang dengan tanda minus. Contoh: 1, 3-5, 9.", ""],
  "pindah-posisi": ["Posisi tujuan", "Nomor urut baru untuk halaman ini. Halaman lain bergeser menyesuaikan.", ""],
  "berkas-daftar": ["Berkas yang dipilih", "Gambar dan teks digabung menjadi satu PDF menurut urutan di daftar. Seret pegangan titik-titik di kiri, pakai panah, atau tombol Urutkan untuk mengatur urutannya.", ""],
  "kompres-berkas": ["PDF yang dikompres", "Pilih berkas PDF. Berkas asli tidak berubah.", ""],
  "kompres-tingkat": ["Tingkat kompresi", "Makin kuat, makin kecil ukurannya tetapi gambar makin buram. Teks tidak terpengaruh.", "PDF hasil pindai (isinya gambar) paling banyak berkurang; PDF yang isinya teks hampir tidak berubah."],
  "qr-isi": ["Isi QR Code", "Tautan atau tulisan apa saja yang akan dibaca saat QR Code dipindai.", "Contoh: https://pom.go.id"],
  "qr-jenis": ["Jenis QR Code", "Dengan logo BBPOM di tengah, atau QR Code polos.", "Dengan logo, QR Code memakai koreksi kesalahan tertinggi supaya tetap terbaca."],
  "qr-hasil": ["Hasil QR Code", "Pratinjau QR Code. Unduh sebagai gambar PNG.", "Cetak dengan ukuran minimal 2 x 2 cm agar mudah dipindai."],
  "qr-sumber": ["Gambar QR Code", "Pilih gambar, seret ke sini, atau tempel (Ctrl+V) tangkapan layar yang berisi QR Code.", ""],
  "qr-kamera": ["Pindai dengan kamera", "Arahkan kamera ke QR Code; hasilnya terbaca otomatis.", "Peramban akan meminta izin memakai kamera."],
  "qr-hasil-pindai": ["Hasil pindai", "Isi QR Code yang terbaca. Tautan bisa dibuka di peramban atau disalin.", "Periksa alamatnya dulu sebelum dibuka bila Anda tidak mengenal sumber QR Code-nya."],
  "data-berkas": ["Berkas data", "Berkas SQL (cadangan database MySQL/MariaDB, .sql atau .txt) atau Excel (.xlsx).", "Berkas Excel lama (.xls) perlu disimpan ulang sebagai .xlsx."],
  "data-tabel": ["Daftar tabel", "Setiap tabel dari berkas tampil di sini. Klik untuk melihat isinya. Tabel baru dari Import diberi tanda NEW.", ""],
  "data-cari": ["Cari di tabel", "Menyaring baris yang memuat tulisan yang diketik, di semua kolom.", ""],
  "data-ekspor": ["Ekspor tabel ini", "Menyimpan tabel yang sedang tampil sebagai berkas SQL atau Excel.", "SQL memakai format yang sama dengan LUNPIA lama: 60 baris per INSERT."],
  "data-ekspor-semua": ["Ekspor semua tabel", "Menyimpan semua tabel sekaligus dalam satu berkas SQL, atau satu berkas Excel dengan satu lembar per tabel.", ""],
  "data-impor": ["Import data", "Menambahkan isi berkas lain ke daftar ini. Tabel bernama sama dan kolomnya sama persis ditambahi baris; tabel baru ditambahkan; kolom yang berbeda ditolak.", "Dipakai untuk menggabungkan beberapa cadangan."],
  "data-bersihkan": ["Kosongkan tabel", "Menghapus semua baris tabel ini dari daftar (strukturnya tetap).", "Hanya memengaruhi hasil ekspor; berkas aslinya tidak berubah."],
  "riwayat-petugas": ["Nama petugas", "Nama yang dicatat pada perubahan di dokumen ini.", "Boleh dikosongkan; nama ditanyakan lagi saat menyimpan."],
  "izin-banner": ["Berkas dengan izin terbatas", "Pemilik berkas ini membatasi sebagian tindakan (misalnya mengubah isi). Tombol yang tidak diizinkan dinonaktifkan.", "Tekan Lihat izin untuk melihat daftar lengkapnya."],
};

let tombolAktif = null;
let pop = null;

function buatPop() {
  pop = document.createElement("div");
  pop.className = "info-pop";
  pop.setAttribute("role", "dialog");
  pop.hidden = true;
  document.body.appendChild(pop);
}

function esc(t) {
  return String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function tutupInfo() {
  if (pop) pop.hidden = true;
  if (tombolAktif) tombolAktif.setAttribute("aria-expanded", "false");
  tombolAktif = null;
}

function letakkan() {
  if (!tombolAktif || !pop || pop.hidden) return;
  const r = tombolAktif.getBoundingClientRect();
  if (r.bottom < 0 || r.top > window.innerHeight) { tutupInfo(); return; }
  const lebar = Math.min(320, window.innerWidth - 24);
  pop.style.width = lebar + "px";
  const kiri = Math.max(12, Math.min(r.left + r.width / 2 - lebar / 2, window.innerWidth - lebar - 12));
  const tinggi = pop.offsetHeight;
  let atas = r.bottom + 10, diAtas = false;
  if (atas + tinggi > window.innerHeight - 12 && r.top - 10 - tinggi > 12) { atas = r.top - 10 - tinggi; diAtas = true; }
  pop.classList.toggle("di-atas", diAtas);
  pop.style.left = kiri + "px";
  pop.style.top = Math.max(12, Math.min(atas, window.innerHeight - tinggi - 12)) + "px";
  pop.style.setProperty("--panah", Math.max(16, Math.min(r.left + r.width / 2 - kiri, lebar - 16)) + "px");
}

export function bukaInfo(tombol) {
  const kunci = tombol.dataset.kunciInfo;
  const data = INFO[kunci];
  if (!data) return;
  if (tombolAktif === tombol && !pop.hidden) { tutupInfo(); return; }
  if (!pop) buatPop();
  if (tombolAktif) tombolAktif.setAttribute("aria-expanded", "false");
  tombolAktif = tombol;
  tombol.setAttribute("aria-expanded", "true");
  const [judul, isi, tips] = data;
  pop.innerHTML = `<div class="info-pop-judul"><strong>${esc(judul)}</strong><button type="button" class="info-pop-tutup" aria-label="Tutup penjelasan">&times;</button></div>`
    + `<p>${esc(isi)}</p>` + (tips ? `<p class="info-pop-tips">${esc(tips)}</p>` : "");
  pop.querySelector(".info-pop-tutup").onclick = () => { const t = tombolAktif; tutupInfo(); if (t) t.focus(); };
  pop.hidden = false;
  letakkan();
}

function pasangSatu(el) {
  if (el.dataset.infoTerpasang === "1") return;
  const kunci = el.dataset.info;
  if (!INFO[kunci]) { console.warn("[LUNPIA] teks penjelasan belum ada untuk:", kunci); return; }
  el.dataset.infoTerpasang = "1";
  const b = document.createElement("button");
  b.type = "button";
  b.className = "info-btn";
  b.dataset.kunciInfo = kunci;
  b.setAttribute("aria-label", "Penjelasan: " + INFO[kunci][0]);
  b.setAttribute("aria-expanded", "false");
  b.textContent = "i";
  const letak = el.dataset.infoLetak || (el.matches("button, a, .kartu-aksi") ? "pojok" : "sebaris");
  if (letak === "pojok") {
    // tombol tidak boleh berada di dalam tombol: elemen dibungkus, tombol i diletakkan di pojok pembungkus
    const bungkus = document.createElement("span");
    bungkus.className = "info-bungkus" + (el.dataset.infoBlok === "1" ? " blok" : "");
    el.parentNode.insertBefore(bungkus, el);
    bungkus.appendChild(el);
    b.classList.add("pojok");
    bungkus.appendChild(b);
  } else {
    el.appendChild(b);
  }
}

export function pasangInfo(akar) {
  (akar || document).querySelectorAll("[data-info]").forEach(pasangSatu);
}

export function mulaiInfo() {
  buatPop();
  // klik tombol i: tampilkan penjelasan dan JANGAN ikut menjalankan tombol/label induknya
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".info-btn");
    if (b) { e.preventDefault(); e.stopPropagation(); bukaInfo(b); return; }
    if (pop && !pop.hidden && !(e.target.closest && e.target.closest(".info-pop"))) tutupInfo();
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && pop && !pop.hidden) { const t = tombolAktif; tutupInfo(); if (t) t.focus(); e.stopPropagation(); } }, true);
  window.addEventListener("scroll", letakkan, true);
  window.addEventListener("resize", letakkan);
  new MutationObserver(() => pasangInfo()).observe(document.body, { childList: true, subtree: true });
  pasangInfo();
}

// Untuk halaman Panduan: semua penjelasan berurutan
export function semuaInfo() {
  return Object.entries(INFO).map(([kunci, [judul, isi, tips]]) => ({ kunci, judul, isi, tips }));
}
