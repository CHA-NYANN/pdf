// Tombol "i": penjelasan singkat untuk setiap tombol dan hal penting.
// SEMUA TEKS PENJELASAN ADA DI DAFTAR INFO DI BAWAH. Ubah teks di sini saja, tidak perlu menyentuh berkas lain.
// Cara pakai di HTML: beri atribut data-info="kunci" pada elemen; tombol i ditambahkan otomatis.
//   data-info-letak="pojok"   -> tombol i kecil di pojok kanan atas elemen (untuk tombol dan kartu)
//   data-info-letak="sebaris" -> tombol i tepat setelah isi elemen (untuk label isian)

export const INFO = {
  // ---------- Beranda ----------
  "aksi-buka": ["Buka PDF", "Membuka satu berkas PDF untuk dilihat dan disunting.", "Berkas asli tidak berubah sampai Anda menekan Simpan."],
  "aksi-gabung": ["Gabung PDF", "Menggabungkan beberapa PDF menjadi satu berkas.", "Pilih semua berkasnya sekaligus, lalu atur urutannya sebelum digabung."],
  "aksi-pisah": ["Pisah PDF", "Memecah satu PDF menjadi beberapa berkas.", "Bisa ambil halaman tertentu, pisah tiap sekian halaman, atau per kelompok halaman."],
  "aksi-putar": ["Putar PDF", "Memutar halaman yang miring atau terbalik.", "Bisa semua halaman atau halaman tertentu saja, misalnya 1, 3-5."],
  "aksi-gambarpdf": ["Gambar ke PDF", "Mengubah foto atau gambar (JPG/PNG) menjadi PDF, satu gambar satu halaman.", "Bisa memilih banyak gambar sekaligus. Gambar tidak diregangkan."],
  "aksi-ttd": ["Tanda Tangan PDF", "Menempelkan gambar tanda tangan atau paraf ke halaman PDF.", "Siapkan foto atau hasil pindai tanda tangan di kertas putih; latar putih bisa dihapus otomatis."],
  "aksi-nomor": ["Nomor Halaman", "Menambahkan tulisan seperti \"Halaman 1 dari 12 halaman\" di setiap halaman.", "Letak dan bentuk tulisannya bisa diatur. Tetap tegak walau halamannya diputar."],
  "aksi-sandi": ["Password", "Menyimpan PDF yang hanya bisa dibuka dengan kata sandi.", "Kata sandi tidak bisa dipulihkan. Catat baik-baik sebelum membagikan berkas."],
  "aksi-kunci": ["Kunci PDF", "Menyimpan PDF yang bisa dibuka siapa saja tetapi tidak bisa diubah.", "Pembaca tetap bisa melihat dan (bila diizinkan) mencetak atau menyalin teks."],
  "berkas-terbaru": ["Berkas Terbaru", "Daftar PDF yang terakhir dibuka di perangkat ini. Klik untuk membuka lagi.", "Di HP isi berkas ikut disimpan di perangkat ini; tekan \"Hapus daftar\" bila perangkat dipakai bersama."],
  "hapus-terbaru": ["Hapus daftar", "Mengosongkan daftar Berkas Terbaru dan salinan berkas yang tersimpan di perangkat ini.", "Berkas asli di folder Anda tidak ikut terhapus."],
  "pasang-chrome": ["Pasang dari peramban", "Memasang LUNPIA sebagai aplikasi dari Chrome atau Edge, di PC, laptop, maupun HP.", "Setelah terpasang, LUNPIA punya ikon sendiri dan tetap bisa dipakai tanpa internet."],
  "unduh-windows": ["Unduh untuk Windows", "Mengunduh pemasang LUNPIA untuk Windows (berkas .exe).", "Jalankan berkasnya lalu ikuti langkahnya. Bila Windows memperingatkan, pilih \"More info\" lalu \"Run anyway\"."],
  "unduh-android": ["Unduh untuk Android", "Mengunduh LUNPIA untuk HP Android (berkas .apk).", "Buka berkasnya di HP. Bila diminta, izinkan pemasangan dari sumber ini."],
  "panduan": ["Panduan", "Menampilkan semua penjelasan tombol LUNPIA dalam satu halaman.", "Isinya sama dengan tombol i di setiap tombol."],

  // ---------- Bilah alat editor ----------
  "alat-beranda": ["Beranda", "Kembali ke halaman awal.", "Dokumen ini tetap terbuka dan bisa dilanjutkan dari tombol \"Lanjutkan\" di Beranda."],
  "alat-buka": ["Buka", "Membuka PDF lain untuk dikerjakan.", "Dokumen yang sedang dibuka akan ditutup."],
  "alat-simpan": ["Simpan", "Menyimpan hasil kerja sebagai PDF baru.", "Berkas asli tidak ditimpa kecuali Anda memilih nama dan tempat yang sama. Pintasan: Ctrl+S."],
  "alat-urung": ["Urungkan", "Membatalkan langkah terakhir.", "Pintasan: Ctrl+Z."],
  "alat-ulang": ["Ulangi", "Mengembalikan langkah yang baru diurungkan.", "Pintasan: Ctrl+Y."],
  "alat-putar": ["Putar", "Memutar halaman 90° ke kanan, 90° ke kiri, atau 180°.", "Bisa semua halaman atau halaman tertentu saja."],
  "alat-pisah": ["Pisah", "Memecah dokumen ini menjadi beberapa berkas PDF.", "Dokumen yang sedang dikerjakan tidak berubah."],
  "alat-gabung": ["Gabung", "Menambahkan halaman dari PDF lain ke dokumen ini.", "Bisa di akhir dokumen atau setelah halaman yang sedang dipilih."],
  "alat-nomor": ["Nomor Halaman", "Menambah atau mengubah tulisan nomor halaman di setiap halaman.", "Nomor langsung terlihat di layar sebelum disimpan."],
  "alat-ttd": ["Tanda Tangan", "Menempel gambar tanda tangan atau paraf di halaman yang sedang dipilih.", "Setelah tertempel, geser untuk memindah dan tarik pojok kanan bawah untuk mengubah ukuran."],
  "alat-ttdotomatis": ["Tanda Tangan Otomatis", "Menempel tanda tangan yang sama di banyak halaman sekaligus, di posisi yang sama.", "Cocok untuk paraf di setiap lembar. Ukurannya sama di semua halaman."],
  "alat-teks": ["Teks", "Menambahkan tulisan bebas di halaman yang sedang dipilih.", "Klik dua kali kotak teks untuk mengubah isinya."],
  "alat-gambar": ["Gambar", "Menempel gambar di halaman, atau menjadikannya halaman baru.", "Format JPG atau PNG."],
  "alat-sandi": ["Password", "Menyimpan dokumen ini dengan kata sandi untuk membukanya.", "Kata sandi tidak bisa dipulihkan."],
  "alat-kunci": ["Kunci", "Menyimpan dokumen ini dalam keadaan terkunci: bisa dibuka, tetapi tidak bisa diubah.", "Pilih apakah pembaca boleh mencetak dan menyalin teks."],
  "zoom-kecil": ["Perkecil", "Memperkecil tampilan halaman.", "Pintasan: Ctrl + tanda minus."],
  "zoom-besar": ["Perbesar", "Memperbesar tampilan halaman.", "Pintasan: Ctrl + tanda plus."],
  "zoom-lebar": ["Pas lebar", "Menyesuaikan lebar halaman dengan lebar layar.", ""],
  "zoom-halaman": ["Satu halaman penuh", "Menampilkan satu halaman utuh di layar.", ""],
  "hal-tombol": ["Tombol halaman", "Panah atas: pindahkan halaman ini satu posisi lebih awal. Panah bawah: satu posisi lebih akhir. Putar: memutar halaman ini saja 90° ke kanan. Tempat sampah: menghapus halaman ini dari dokumen.", "Semuanya bisa dibatalkan dengan Urungkan (Ctrl+Z)."],

  // ---------- Dialog ----------
  "putar-halaman": ["Halaman yang diputar", "Kosongkan untuk semua halaman, atau tulis nomornya: 1, 3-5.", "Tanda koma memisahkan nomor, tanda minus untuk rentang."],
  "putar-arah": ["Arah putar", "90° kanan = searah jarum jam, 90° kiri = berlawanan jarum jam, 180° = membalik.", ""],
  "pisah-mode": ["Cara memisah", "Pilih salah satu: ambil halaman tertentu jadi satu berkas, pisah tiap sekian halaman, atau tulis kelompok halaman sendiri.", ""],
  "pisah-pilih": ["Ambil halaman tertentu", "Halaman yang ditulis digabung menjadi SATU berkas baru. Contoh: 1, 3-5.", ""],
  "pisah-tiap": ["Pisah tiap N halaman", "Dokumen dipotong rata. Contoh: 12 halaman dipisah tiap 3 menjadi 4 berkas.", ""],
  "pisah-kelompok": ["Kelompok sendiri", "Tiap kelompok menjadi satu berkas. Pisahkan kelompok dengan titik koma. Contoh: 1-3; 4-6; 7.", ""],
  "pisah-nama": ["Awalan nama berkas", "Nama berkas hasil. Akan ditambah nomor urut: _1, _2, dan seterusnya.", ""],
  "gabung-daftar": ["Urutan berkas", "Berkas digabung dari atas ke bawah. Gunakan panah untuk mengubah urutan.", ""],
  "gabung-posisi": ["Letak sisipan", "Halaman dari berkas lain ditaruh di akhir dokumen atau setelah halaman yang sedang dipilih.", ""],
  "nomor-format": ["Bentuk tulisan", "{n} diganti nomor halaman, {total} diganti jumlah halaman.", "Contoh: Halaman {n} dari {total} halaman."],
  "nomor-posisi": ["Letak nomor", "Posisi tulisan di halaman sebagaimana terlihat di layar.", ""],
  "nomor-ukuran": ["Ukuran huruf", "Ukuran tulisan nomor halaman, dalam poin. Bawaan 9.", ""],
  "nomor-mulai": ["Mulai dari halaman", "Halaman sebelum nomor ini tidak diberi tulisan (misalnya halaman sampul).", "Nomornya tetap mengikuti urutan halaman sebenarnya."],
  "ttd-berkas": ["Gambar tanda tangan", "Pilih foto atau hasil pindai tanda tangan (JPG/PNG).", "Hasil terbaik: tanda tangan tinta gelap di kertas putih polos, difoto lurus."],
  "ttd-latar": ["Hapus latar putih", "Membuat bagian putih/terang di sekitar tanda tangan menjadi tembus pandang.", "Matikan bila tanda tangan ikut terhapus."],
  "ttd-ketelitian": ["Ketelitian hapus latar", "Geser ke kanan bila masih ada bayangan abu-abu, ke kiri bila goresan tanda tangan ikut hilang.", ""],
  "ttd-terpakai": ["Tanda tangan yang tadi dipakai", "Pilih untuk memakai lagi tanda tangan yang sudah diunggah selama aplikasi dibuka.", ""],
  "otomatis-halaman": ["Halaman tujuan", "Halaman yang diberi tanda tangan. Kosongkan untuk semua halaman, atau tulis 1, 3-5.", ""],
  "otomatis-posisi": ["Posisi", "Letak tanda tangan di setiap halaman tujuan.", "\"Samakan dengan halaman ini\" memakai posisi tanda tangan yang sudah Anda geser di halaman yang dipilih."],
  "otomatis-ukuran": ["Lebar tanda tangan", "Lebar dalam sentimeter, sama di semua halaman.", ""],
  "gambar-mode": ["Cara menambahkan", "Tempel di halaman (bisa digeser dan diubah ukurannya) atau jadikan halaman baru.", ""],
  "sandi-isi": ["Kata sandi", "Kata sandi untuk membuka berkas. Minimal 4 karakter.", "Tidak ada cara memulihkan kata sandi yang lupa."],
  "sandi-ulang": ["Ulangi kata sandi", "Ketik ulang untuk memastikan tidak salah ketik.", ""],
  "kunci-cetak": ["Izinkan mencetak", "Bila dicentang, pembaca masih boleh mencetak berkas.", ""],
  "kunci-salin": ["Izinkan menyalin teks", "Bila dicentang, pembaca masih boleh menyalin teks dari berkas.", ""],
  "simpan-nama": ["Nama berkas", "Nama berkas PDF yang akan disimpan.", "Di PC Anda bisa memilih folder; di HP berkas masuk ke folder Unduhan."],
  "sandi-buka": ["Berkas berpassword", "Berkas ini dilindungi kata sandi. Isi kata sandinya untuk membuka.", ""],
  "tempelan-ukuran": ["Ukuran huruf", "Ukuran tulisan, dalam poin.", ""],
  "tempelan-warna": ["Warna tulisan", "Warna teks yang ditempel.", ""],
  "tempelan-hapus": ["Hapus tempelan", "Menghapus tanda tangan, teks, atau gambar yang sedang dipilih.", "Pintasan: tombol Delete."],
  "tempelan-salin": ["Salin ke halaman lain", "Menempel tanda tangan atau gambar ini di posisi yang sama pada halaman lain.", ""],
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
