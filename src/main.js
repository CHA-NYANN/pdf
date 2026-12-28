// LUNPIA - Layanan Unit PDF Integrasi Akurat. Pengendali aplikasi: Beranda, membuka berkas, dan menghubungkan fitur.
import "./gaya.css";
import { pasangTema } from "./ui/tema.js";
import { pasangPembaruan, cekCangkangAndroid, pembaruanWindows } from "./layanan/pembaruan.js";
import { ikon } from "./ui/ikon.js";
import { mulaiInfo } from "./ui/info.js";
import { bukaDialog, konfirmasi, pesan, toast, muat, selesaiMuat, jeda, esc } from "./ui/dialog.js";
import { Dokumen } from "./inti/dokumen.js";
import { bacaKeywords } from "./inti/riwayat.js";
import { bukaPdf, infoHalaman, bacaIzin, bacaKataKunci, bacaInfoDokumen, SandiDiperlukan } from "./layanan/pdfjs.js";
import { pilihBerkas, daftarTerbaru, catatTerbaru, hapusTerbaru, bukaTerbaru, ukuranTeks, kenaliBerkas, daftarTtd, hapusTtd } from "./layanan/berkas.js";
import { dukungBagikan, ambilBerkasDibagikan } from "./layanan/bagikan.js";
import { jenisGambar } from "./layanan/gambar.js";
import { buatQrPng } from "./layanan/qr.js";
import "./layanan/rasterisasi.js"; // memasang penggambar halaman untuk Sensor Permanen
import { Editor, htmlEditor } from "./tampilan/editor.js";
import { Fitur } from "./tampilan/fitur.js";
import { Alat } from "./tampilan/alat.js";
import { TampilanData, htmlData } from "./tampilan/data.js";
import { bukaMasukan, masukanAktif } from "./tampilan/masukan.js";
import { VERSI, UNDUHAN, INSTANSI, KOMPRES_URL } from "./konfigurasi.js";

// Beranda dikelompokkan seperti LUNPIA 2.x: [id, judul, ikon, [[aksi, ikon, judul, keterangan]]]
const KATEGORI = [
  ["konversi", "Konversi Dokumen", "berkas", [
    ["berkaspdf", "berkas", "Berkas ke PDF", "Ubah gambar dan teks menjadi PDF"],
    ["scan", "kamera", "Scan ke PDF", "Foto dokumen dengan kamera menjadi PDF"],
    ["pdfgambar", "gambar", "PDF ke Gambar", "Simpan tiap halaman sebagai JPG atau PNG"],
  ]],
  ["alat", "Alat PDF", "pisah", [
    ["buka", "buka", "Buka PDF", "Lihat dan sunting dokumen"],
    ["gabung", "gabung", "Gabung PDF", "Satukan beberapa berkas"],
    ["pisah", "pisah", "Pisah PDF", "Pecah menjadi beberapa berkas"],
    ["putar", "putar", "Putar PDF", "Perbaiki arah halaman"],
    ["nomor", "nomor", "Nomor Halaman", "Angka, romawi, atau huruf"],
    ["watermark", "watermark", "Watermark", "Tulisan atau logo samar di setiap halaman"],
    ["formulir", "formulir", "Isi Formulir PDF", "Isi kolom formulir lalu ratakan menjadi PDF biasa"],
    ["potong", "potong", "Potong Halaman", "Buang tepi kosong atau bagian yang tidak perlu"],
    ["ukuran", "ukuran", "Standarkan Ukuran", "Samakan semua halaman ke A4, F4, dan lainnya"],
    ["metadata", "metadata", "Metadata", "Judul, penulis, subjek, dan kata kunci"],
    ["sensor", "sensor", "Sensor Permanen", "Tutup bagian dokumen dengan kotak hitam yang tidak bisa dibuka lagi"],
    ["ttd", "ttd", "Tanda Tangan Manual", "Tempel tanda tangan atau paraf"],
    ["ttdotomatis", "ttdOtomatis", "Tanda Tangan Otomatis", "Tempel di banyak halaman sekaligus"],
    ["sandi", "kunciSandi", "Password", "Lindungi dengan kata sandi"],
    ["kunci", "gembok", "Kunci PDF", "Cegah perubahan isi"],
    ["bukakunci", "gembokBuka", "Buka Kunci PDF", "Simpan salinan tanpa kata sandi"],
    ["kompres", "kompres", "Kompres PDF", "Perkecil ukuran berkas"],
  ]],
  ["qr", "QR Code", "qr", [
    ["qrbuat", "qr", "Pembuat QR Code", "Ubah tautan menjadi QR Code"],
    ["qrpindai", "qrPindai", "Pemindai QR Code", "Baca QR Code dari gambar atau kamera"],
  ]],
  ["data", "Ekstraksi Data", "database", [
    ["data", "database", "Baca Struktur Data", "Lihat dan ekspor tabel dari SQL atau Excel"],
  ]],
];

const PERLU_UBAH = ["putar", "pisah", "gabung", "hapus", "nomor", "watermark", "potong", "ukuran", "metadata", "teks", "gambar", "sandi", "kunci", "bentuk", "sensor"];
const PERLU_TTD = ["ttd", "ttdotomatis"];

class IzinDitolak extends Error {}
class BerkasBukanPdf extends Error {}

class Aplikasi {
  constructor() {
    this.dok = null;
    this.pdfCache = new Map();
    this.promptPasang = null;
    this.tampilanSekarang = "beranda";
    this.akar = document.getElementById("app");
    this.akar.innerHTML = `<div class="tampilan beranda-wadah" id="beranda"></div><div class="tampilan editor-wadah" id="editorWadah" hidden>${htmlEditor()}</div><div class="tampilan data-wadah" id="dataWadah" hidden>${htmlData()}</div>`;
    this.editor = new Editor(document.getElementById("editorWadah"), this);
    this.fitur = new Fitur(this);
    this.alat = new Alat(this);
    this.data = new TampilanData(document.getElementById("dataWadah"), this);
    this.terapkanTombolI();
    this.gambarBeranda();
    this.pasangPeristiwaGlobal();
    mulaiInfo();
    if (!dukungBagikan()) { const t = document.querySelector('.bilah-alat [data-aksi="bagikan"]'); if (t) (t.closest(".info-bungkus") || t).hidden = true; }
    this.terimaDariAplikasiLain();
  }

  // ---------- nama petugas (dicatat di riwayat perubahan) ----------
  petugas() {
    try { return localStorage.getItem("lunpia.petugas") || (window.lunpiaDesktop && window.lunpiaDesktop.pengguna) || ""; } catch (e) { return (window.lunpiaDesktop && window.lunpiaDesktop.pengguna) || ""; }
  }
  aturPetugas(nama) { try { if (nama) localStorage.setItem("lunpia.petugas", nama); } catch (e) { /* penyimpanan dinonaktifkan */ } }

  // ---------- pengaturan ----------
  // Tombol "i" bisa disembunyikan oleh pengguna yang sudah paham; pilihan disimpan di perangkat.
  tombolISembunyi() { try { return localStorage.getItem("lunpia.tombolI") === "sembunyi"; } catch (e) { return false; } }
  terapkanTombolI() { document.documentElement.dataset.tombolI = this.tombolISembunyi() ? "sembunyi" : "tampil"; }
  aturTombolI(sembunyi) { try { localStorage.setItem("lunpia.tombolI", sembunyi ? "sembunyi" : "tampil"); } catch (e) { /* penyimpanan dinonaktifkan */ } this.terapkanTombolI(); }

  async bukaPengaturan() {
    const isi = document.createElement("div");
    isi.innerHTML = `<section class="pengaturan-bagian"><h3>Tampilan</h3>
        <div class="pengaturan-baris"><span class="pengaturan-label">Tema</span>
          <div class="pilih-tema" role="group" aria-label="Tema tampilan"><button type="button" data-tema-pilih="terang" aria-pressed="true">Terang</button><button type="button" data-tema-pilih="gelap" aria-pressed="false">Gelap</button></div></div>
        <label class="pengaturan-baris"><span class="pengaturan-label">Tombol penjelasan (i)<small>Tampilkan tombol i di setiap tombol</small></span>
          <input type="checkbox" class="saklar" role="switch" data-saklar-i ${this.tombolISembunyi() ? "" : "checked"}></label></section>
      <section class="pengaturan-bagian"><h3>Tanda tangan tersimpan</h3>
        <div class="pengaturan-baris"><span class="pengaturan-label"><span data-jumlah-ttd>Memeriksa…</span><small>Disimpan hanya di perangkat ini</small></span>
          <button type="button" class="tombol kecil bahaya" data-hapus-semua-ttd disabled>${ikon("hapus")}<span>Hapus semua</span></button></div></section>
      ${window.lunpiaDesktop ? "" : `<section class="pengaturan-bagian"><h3>Pasang LUNPIA</h3>
        <p class="bantu">Pasang supaya bisa dibuka dari ikon di layar dan tetap berjalan tanpa internet.</p>
        <div class="pasang-tombol">
          <button type="button" class="tombol utama" data-pasang="peramban">${ikon("peramban")}<span>Dari Chrome / Edge</span></button>
          <button type="button" class="tombol" data-pasang="windows">${ikon("monitor")}<span>Unduh untuk Windows</span></button>
          <button type="button" class="tombol" data-pasang="android">${ikon("hp")}<span>Unduh untuk Android</span></button>
          <button type="button" class="tombol" data-pasang="iphone">${ikon("hp")}<span>Unduh untuk iPhone</span></button>
        </div></section>`}`;
    pasangTema(isi);
    isi.querySelector("[data-saklar-i]").addEventListener("change", (e) => this.aturTombolI(!e.target.checked));
    const jumlahTtd = async () => {
      const n = (await daftarTtd()).length;
      isi.querySelector("[data-jumlah-ttd]").textContent = n ? `${n} tanda tangan atau paraf` : "Belum ada";
      isi.querySelector("[data-hapus-semua-ttd]").disabled = !n;
    };
    jumlahTtd();
    isi.querySelector("[data-hapus-semua-ttd]").addEventListener("click", async () => {
      if (!(await konfirmasi("Hapus semua tanda tangan tersimpan?", "Semua gambar tanda tangan dan paraf dihapus dari perangkat ini.", { ya: "Hapus semua", bahaya: true }))) return;
      await hapusTtd(null);
      this.fitur.ttdSesi = [];
      await jumlahTtd();
      toast("Tanda tangan tersimpan dihapus.", { jenis: "sukses" });
    });
    isi.addEventListener("click", (e) => { const p = e.target.closest("[data-pasang]"); if (p) this.pasangAplikasi(p.dataset.pasang); });
    const dialog = bukaDialog({ judul: "Pengaturan", isi, tombol: [{ teks: "Selesai", jenis: "utama", nilai: true }] });
    this.perbaruiTombolPasang();
    await dialog;
  }

  // ---------- Beranda ----------
  gambarBeranda() {
    const el = document.getElementById("beranda");
    const kategori = KATEGORI.map(([id, judul, ik, aksi]) => `<section class="kategori" id="kat-${id}"><h2>${ikon(ik)}<span>${judul}</span></h2>
        <div class="kisi-aksi">${aksi.filter(([a]) => a !== "buka").map(([a, ikn, j, s]) => `<button type="button" class="kartu-aksi" data-aksi-cepat="${a}" data-info="aksi-${a}" data-info-blok="1">
          <span class="kartu-ikon">${ikon(ikn)}</span><span class="kartu-teks"><strong>${j}</strong><small>${s}</small></span></button>`).join("")}</div></section>`).join("");
    el.innerHTML = `<header class="kepala-aplikasi">
        <div class="merek"><img src="/ikon/logo-lunpia.svg" alt="" width="40" height="40"><div><strong>LUNPIA</strong><span>Layanan Unit PDF Integrasi Akurat</span></div></div>
        <div class="kepala-aksi">
          <div class="instansi" title="${INSTANSI}"><img src="/aset/bpom-logo.png" alt="Logo Badan POM"><span>${INSTANSI}</span></div>
          ${masukanAktif() ? `<button type="button" class="tombol hantu tombol-masukan" data-masukan aria-label="Kirim masukan" title="Laporkan bug atau usulkan fitur">${ikon("masukan")}<span>Masukan</span></button>` : ""}
          <button type="button" class="ikon-tombol pengaturan" data-pengaturan aria-label="Pengaturan" title="Pengaturan">${ikon("pengaturan")}</button>
        </div>
      </header>
      <main class="beranda">
        <section class="lanjut" hidden></section>
        <section class="sambutan">
          <h1>Buka PDF Anda</h1>
          <p>Lihat atau sunting PDF. Semua berkas diproses di perangkat Anda${KOMPRES_URL ? ", kecuali bila Anda sendiri memilih Kompres mendalam (online)" : ""}.</p>
          <button type="button" class="tombol utama" data-aksi-cepat="buka">${ikon("buka")}<span>Pilih berkas</span></button>
        </section>
        <nav class="nav-bawah" aria-label="Pindah ke bagian">${[...KATEGORI.map(([id, judul, ik]) => [id, judul, ik]), ["terbaru", "Berkas Terbaru", "riwayat"]].map(([id, judul, ik]) => `<button type="button" data-ke="kat-${id}" aria-label="${judul}" title="${judul}">${ikon(ik)}</button>`).join("")}</nav>
        <nav class="kategori-nav" aria-label="Kategori alat">${KATEGORI.map(([id, judul]) => `<button type="button" class="chip" data-ke="kat-${id}">${judul}</button>`).join("")}<button type="button" class="chip" data-ke="kat-terbaru">Berkas Terbaru</button></nav>
        ${kategori}
        <p class="bantu seret">Atau seret berkas ke jendela ini: PDF untuk disunting, gambar/teks menjadi PDF, SQL/Excel untuk Ekstraksi Data.</p>
        <section class="kategori" id="kat-terbaru"><div class="judul-baris"><h2 data-info="berkas-terbaru">Berkas Terbaru</h2>
            <button type="button" class="tombol kecil hantu" data-hapus-terbaru data-info="hapus-terbaru">${ikon("hapus")}<span>Hapus daftar</span></button></div>
          <div class="tabel-wadah"><table class="tabel-terbaru"><thead><tr><th>Nama berkas</th><th>Dibuka</th><th>Ukuran</th><th><span class="sr">Aksi</span></th></tr></thead><tbody><tr><td colspan="4" class="bantu">Memuat…</td></tr></tbody></table></div></section>
      </main>
      <footer class="kaki-aplikasi">
        ${masukanAktif() ? `<button type="button" class="tombol" data-masukan>${ikon("masukan")}<span>Laporkan bug atau usulkan fitur</span></button>` : ""}
        <div class="kaki-instansi"><img src="/aset/bpom-logo.png" alt=""><span>${INSTANSI}</span></div>
        <div class="kaki-versi">LUNPIA v${VERSI}</div></footer>`;
    pasangTema(el);
    this.pasangNavBawah(el);
    el.addEventListener("click", (e) => {
      const k = e.target.closest("[data-aksi-cepat]");
      if (k) return this.aksiCepat(k.dataset.aksiCepat);
      if (e.target.closest("[data-pengaturan]")) return this.bukaPengaturan();
      if (e.target.closest("[data-masukan]")) return bukaMasukan(this.petugas());
      const ke = e.target.closest("[data-ke]");
      if (ke) { const t = document.getElementById(ke.dataset.ke); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      if (e.target.closest("[data-lanjut]")) return this.tampil("editor");
      if (e.target.closest("[data-hapus-terbaru]")) return this.kosongkanTerbaru();
      const p = e.target.closest("[data-pasang]");
      if (p) return this.pasangAplikasi(p.dataset.pasang);
      const t = e.target.closest("[data-terbaru]");
      if (t) return this.bukaDariTerbaru(t.dataset.terbaru);
      const h = e.target.closest("[data-hapus-satu]");
      if (h) { hapusTerbaru(h.dataset.hapusSatu).then(() => this.isiTerbaru()); }
    });
    this.isiTerbaru();
    this.perbaruiTombolPasang();
  }

  // Navigasi bawah di HP: tombol ikon untuk melompat ke bagian Beranda; yang menyala mengikuti gulir,
  // kecuali setelah diketuk: pilihan pengguna dipertahankan sampai pengguna menggulir sendiri.
  pasangNavBawah(el) {
    const tombol = [...el.querySelectorAll(".nav-bawah [data-ke]")];
    let pilihan = null;
    const nyalakan = (aktif) => tombol.forEach((b, i) => { b.classList.toggle("aktif", i === aktif); if (i === aktif) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    const tandai = () => {
      if (pilihan !== null) return;
      const batas = el.getBoundingClientRect().top + el.clientHeight * 0.35;
      let aktif = 0;
      tombol.forEach((b, i) => { const sec = document.getElementById(b.dataset.ke); if (sec && sec.getBoundingClientRect().top <= batas) aktif = i; });
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) aktif = tombol.length - 1; // sudah di dasar halaman
      nyalakan(aktif);
    };
    el.addEventListener("scroll", tandai, { passive: true });
    window.addEventListener("resize", tandai);
    for (const ev of ["touchstart", "wheel", "keydown"]) el.addEventListener(ev, () => { pilihan = null; }, { passive: true });
    tombol.forEach((b, i) => b.addEventListener("click", () => { pilihan = i; nyalakan(i); }));
    tandai();
  }

  async isiTerbaru() {
    const tb = document.querySelector(".tabel-terbaru tbody");
    if (!tb) return;
    this.terbaru = await daftarTerbaru();
    if (!this.terbaru.length) { tb.innerHTML = `<tr><td colspan="4" class="bantu">Belum ada berkas yang dibuka.</td></tr>`; return; }
    const fmt = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    tb.innerHTML = this.terbaru.map((t) => `<tr><td><button type="button" class="tautan-berkas" data-terbaru="${esc(t.id)}">${ikon("berkas")}<span>${esc(t.nama)}</span></button></td>
      <td>${esc(fmt.format(new Date(t.waktu)))}</td><td>${ukuranTeks(t.ukuran)}</td>
      <td><button type="button" class="ikon-tombol kecil" data-hapus-satu="${esc(t.id)}" aria-label="Hapus dari daftar">${ikon("tutup")}</button></td></tr>`).join("");
  }

  async kosongkanTerbaru() {
    if (!(await konfirmasi("Hapus daftar Berkas Terbaru?", "Daftar dan salinan berkas yang tersimpan di perangkat ini dihapus. Berkas asli di folder Anda tidak terhapus.", { ya: "Hapus daftar", bahaya: true }))) return;
    await hapusTerbaru(null);
    this.isiTerbaru();
  }

  async bukaDariTerbaru(id) {
    const t = (this.terbaru || []).find((x) => x.id === id);
    if (!t) return;
    try {
      const b = await bukaTerbaru(t);
      await this.bukaBanyak([b], b.nama);
    } catch (e) { this.galat("Berkas tidak bisa dibuka", e); }
  }

  // ---------- membuka berkas ----------
  async mintaSandi(nama, salah) {
    const isi = document.createElement("div");
    isi.innerHTML = `<p>${salah ? '<strong class="teks-bahaya">Kata sandi salah.</strong> ' : ""}Berkas <strong>${esc(nama)}</strong> dilindungi kata sandi.</p>
      <div class="isian"><label for="f-buka-pw" data-info="sandi-buka">Kata sandi</label><input id="f-buka-pw" type="password" autocomplete="current-password"></div>`;
    const r = await bukaDialog({ judul: "Masukkan kata sandi", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Buka", jenis: "utama", nilai: true }] });
    if (!r || !r.nilai) return null;
    return isi.querySelector("#f-buka-pw").value;
  }

  // Memasukkan berkas PDF ke dokumen pada posisi tertentu. Mengembalikan true bila berhasil.
  // awal = berkas pembentuk dokumen baru (izin, Keywords, dan riwayat diambil dari berkas pertama).
  async imporBerkas(dok, daftar, posisi, awal, ket) {
    const halamanBaru = [];
    try {
      for (let i = 0; i < daftar.length; i++) {
        const b = daftar[i];
        const kenal = kenaliBerkas(b.bytes);
        if (!kenal.pdf) throw new BerkasBukanPdf(`"${b.nama}" tidak bisa dibuka sebagai PDF (${kenal.jenis}, ${ukuranTeks(b.bytes.length)}). ${kenal.saran}`);
        let sandi = null, pdf = null, salah = false;
        for (;;) {
          muat(`Membuka ${b.nama}…`, daftar.length > 1 ? (i / daftar.length) * 100 : null);
          await jeda();
          try { pdf = await bukaPdf(b.bytes, sandi); break; } catch (e) {
            if (!(e instanceof SandiDiperlukan)) throw e;
            selesaiMuat();
            sandi = await this.mintaSandi(b.nama, salah || e.salah);
            salah = true;
            if (sandi === null) return false;
          }
        }
        const info = await infoHalaman(pdf);
        const izin = await bacaIzin(pdf);
        // berkas yang dikunci pemiliknya hanya boleh dibuka sendirian; menggabungkannya berarti mengubah isinya
        if (izin && !izin.editing && (daftar.length > 1 || !awal)) { pdf.destroy(); throw new IzinDitolak(`"${b.nama}" dikunci pemiliknya (tidak boleh diubah), jadi tidak bisa digabung dengan berkas lain.`); }
        if (awal && i === 0) {
          dok.izin = daftar.length > 1 ? null : izin;
          const kk = bacaKeywords(await bacaKataKunci(pdf));
          dok.infoAsli = await bacaInfoDokumen(pdf);
          dok.kataKunci = kk.bersih;
          dok.log = kk.log;
        }
        const { id } = dok.tambahSumber({ bytes: b.bytes, nama: b.nama, sandi, info });
        this.pdfCache.set(id, pdf);
        halamanBaru.push(...dok.halamanDariSumber(id, info));
      }
      selesaiMuat();
      if (!halamanBaru.length) { toast("Berkas tidak berisi halaman.", { jenis: "peringatan" }); return false; }
      dok.sisipkanHalaman(halamanBaru, posisi, awal, ket);
      return true;
    } catch (e) {
      selesaiMuat();
      if (e instanceof IzinDitolak) toast(e.message, { jenis: "peringatan", lama: 8000 });
      else if (e instanceof BerkasBukanPdf) pesan("Berkas bukan PDF", `<p>${esc(e.message)}</p>`);
      else this.galat("Berkas tidak bisa dibuka", e);
      return false;
    }
  }

  imporKeDokumen(daftar, posisi, ket) {
    if (this.dok && this.dok.izin && !this.dok.izin.editing) { toast("Berkas ini dikunci pemiliknya (tidak boleh diubah).", { jenis: "peringatan" }); return false; }
    return this.imporBerkas(this.dok, daftar, posisi, false, ket);
  }

  async pdfSumber(id) {
    if (this.pdfCache.has(id)) return this.pdfCache.get(id);
    const s = this.dok.sumber.get(id);
    const pdf = await bukaPdf(s.bytes, s.sandi);
    this.pdfCache.set(id, pdf);
    return pdf;
  }

  async bukaBanyak(daftar, nama) {
    if (this.dok && this.dok.adaPerubahan && !(await konfirmasi("Tutup dokumen ini?", "Ada perubahan yang belum disimpan. Dokumen baru akan menggantikannya.", { ya: "Ya, tutup", bahaya: true }))) return false;
    const dok = new Dokumen(nama || (daftar[0] && daftar[0].nama) || "Dokumen.pdf");
    dok.petugas = this.petugas();
    const lama = this.pdfCache;
    this.pdfCache = new Map();
    const ket = daftar.length > 1 ? { aksi: "Gabung PDF", detail: daftar.map((b) => b.nama).join(", ") } : undefined;
    if (!(await this.imporBerkas(dok, daftar, 0, true, ket))) { for (const p of this.pdfCache.values()) p.destroy(); this.pdfCache = lama; return false; }
    for (const p of lama.values()) { try { p.destroy(); } catch (e) { /* abaikan */ } }
    this.dok = dok;
    this.editor.pasang(dok);
    this.tampil("editor");
    for (const b of daftar) if (b.handle !== undefined) catatTerbaru(b);
    return true;
  }

  // Membuka hasil sebuah alat (mis. Kompres) langsung di penyunting lalu menjalankan alat lanjutan ("Lanjutkan ke alat lain").
  async lanjutkanKe({ bytes, nama }, aksi) {
    if (!(await this.bukaBanyak([{ nama, bytes, ukuran: bytes.length }], nama))) return false;
    if (aksi && aksi !== "editor") setTimeout(() => this.aksi(aksi), 80);
    return true;
  }

  async bukaSatu() {
    const [b] = await pilihBerkas({ jenis: "pdf" });
    if (!b) return false;
    return this.bukaBanyak([b], b.nama);
  }

  tampil(nama) {
    this.tampilanSekarang = nama;
    document.getElementById("beranda").hidden = nama !== "beranda";
    document.getElementById("editorWadah").hidden = nama !== "editor";
    document.getElementById("dataWadah").hidden = nama !== "data";
    document.title = nama === "editor" && this.dok ? `${this.dok.nama} - LUNPIA` : nama === "data" ? "Ekstraksi Data - LUNPIA" : "LUNPIA - Layanan Unit PDF Integrasi Akurat";
    if (nama === "beranda") {
      this.isiTerbaru();
      const l = document.querySelector(".lanjut");
      if (l) {
        l.hidden = !this.dok;
        if (this.dok) l.innerHTML = `<button type="button" class="kartu-lanjut" data-lanjut data-info="lanjutkan" data-info-blok="1">${ikon("berkas")}<span><strong>Lanjutkan: ${esc(this.dok.nama)}</strong><small>${this.dok.jumlah} halaman${this.dok.adaPerubahan ? " · ada perubahan yang belum disimpan" : ""}</small></span></button>`;
      }
    }
  }

  // ---------- aksi ----------
  async aksiCepat(a) {
    if (a === "buka") return this.bukaSatu();
    if (a === "gabung") return this.fitur.gabung({ baru: true });
    if (a === "berkaspdf") return this.alat.berkasKePdf();
    if (a === "scan") return this.alat.scanKePdf();
    if (a === "kompres") return this.alat.kompres();
    if (a === "qrbuat") return this.alat.qrBuat();
    if (a === "qrpindai") return this.alat.qrPindai();
    if (a === "data") { this.tampil("data"); if (!this.data.tabel.length) this.data.bukaBerkas(); return; }
    if (!(await this.bukaSatu())) return;
    setTimeout(() => this.aksi(a), 60);
  }

  // true bila berkas yang sedang dibuka mengizinkan tindakan ini
  boleh(a) {
    const izin = this.dok && this.dok.izin;
    if (!izin) return true;
    if (a === "formulir") return !!(izin.filling_forms || izin.editing); // mengisi formulir punya izin sendiri
    if (PERLU_UBAH.includes(a)) return !!izin.editing;
    if (PERLU_TTD.includes(a)) return !!izin.signing;
    return true;
  }

  async aksi(a) {
    const f = this.fitur;
    if (!this.boleh(a)) { toast("Berkas ini dikunci pemiliknya: tindakan ini tidak diizinkan. Lihat izin di pemberitahuan atas.", { jenis: "peringatan", lama: 6000 }); return; }
    if (["teks", "gambar", "ttd", "ttdotomatis"].includes(a)) this.editor.aturMode(null); // kembali ke mode geser supaya tempelannya bisa dipindah
    switch (a) {
      case "beranda": return this.tampil("beranda"); // dokumen tetap terbuka; bisa dilanjutkan dari Beranda
      case "buka": return this.bukaSatu();
      case "simpan": return f.simpan();
      case "pdfgambar": return f.simpan({ formatAwal: "jpg", akhiran: "_gambar" });
      case "bagikan": return f.bagikanDokumen();
      case "urung": return this.dok && this.dok.urungkan();
      case "ulang": return this.dok && this.dok.ulangi();
      case "riwayat": return this.editor.bukaRiwayat();
      case "putar": return f.putar();
      case "pisah": return f.pisah();
      case "gabung": return f.gabung();
      case "hapus": return this.alat.hapusHalaman();
      case "nomor": return f.nomor();
      case "watermark": return f.watermark();
      case "formulir": return f.formulir();
      case "potong": return f.potong();
      case "ukuran": return f.ukuran();
      case "metadata": return f.metadata();
      case "ttd": return f.ttd();
      case "ttdotomatis": return f.ttdOtomatis();
      case "teks": return f.teks();
      case "gambar": return f.gambar();
      case "koreksi": return this.editor.alihKoreksi();
      case "bentuk": return this.editor.alihBentuk();
      case "sensor": return this.editor.alihSensor();
      case "banding": return this.editor.banding.alih();
      case "sandi": return f.sandi();
      case "kunci": return f.kunci();
      case "bukakunci": return f.bukaKunci();
    }
  }

  galat(judul, e) {
    console.error(e);
    pesan(judul, `<p>${esc((e && e.message) || String(e))}</p><p class="bantu">Bila berulang, catat nama berkas dan langkahnya lalu laporkan.</p>`);
  }

  // ---------- pemasangan ----------
  terpasang() { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; }
  perbaruiTombolPasang() {
    const b = document.querySelector('[data-pasang="peramban"]');
    if (!b) return;
    if (this.terpasang()) { b.disabled = true; b.querySelector("span").textContent = "Sudah terpasang"; }
  }
  // iPhone tidak punya berkas pemasang: "unduh" di sini adalah petunjuk menambahkan LUNPIA ke Layar Utama lewat Safari.
  // Dari perangkat lain (PC/Android) ditampilkan juga QR Code alamat situs untuk dipindai dengan kamera iPhone.
  async petunjukIphone() {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const alamat = location.origin + "/";
    let qr = null;
    if (!ios) { try { qr = await buatQrPng(alamat, { logo: true }); } catch (e) { /* QR hanya pelengkap */ } }
    const isi = document.createElement("div");
    isi.innerHTML = `<p>Di iPhone, LUNPIA tidak diunduh dari App Store. Cukup <strong>tambahkan ke Layar Utama</strong>: ikonnya muncul seperti aplikasi biasa, terbuka layar penuh, dan tetap bisa dipakai tanpa internet. Gratis.</p>
      <ol class="langkah-pasang">
        <li>Buka <strong>${esc(alamat.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</strong> di <strong>Safari</strong>${ios ? "" : " pada iPhone"}.</li>
        <li>Ketuk tombol <strong>Bagikan</strong> (kotak dengan panah ke atas) di bagian bawah layar.</li>
        <li>Gulir ke bawah, pilih <strong>Tambah ke Layar Utama</strong>.</li>
        <li>Ketuk <strong>Tambah</strong> di pojok kanan atas.</li>
      </ol>
      <p class="bantu">Memakai Chrome di iPhone? Langkahnya sama lewat menu Bagikan. Hasil simpan masuk ke aplikasi <strong>Berkas</strong> (folder Unduhan).</p>
      ${qr ? `<div class="qr-iphone"><img src="${qr.url}" alt="QR Code alamat LUNPIA"><span>Pindai dengan kamera iPhone untuk membuka alamat ini di Safari.</span></div>` : ""}`;
    await bukaDialog({ judul: "Pasang di iPhone", isi, tombol: [{ teks: "Mengerti", jenis: "utama", nilai: true }] });
    if (qr) URL.revokeObjectURL(qr.url);
  }

  async pasangAplikasi(jenis) {
    if (jenis === "iphone") return this.petunjukIphone();
    if (jenis === "peramban") {
      if (this.promptPasang) {
        this.promptPasang.prompt();
        const r = await this.promptPasang.userChoice;
        if (r && r.outcome === "accepted") toast("LUNPIA sedang dipasang.", { jenis: "sukses" });
        this.promptPasang = null;
        return;
      }
      const android = /android/i.test(navigator.userAgent), ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const langkah = ios
        ? "<ol><li>Buka halaman ini di <strong>Safari</strong>.</li><li>Ketuk tombol <strong>Bagikan</strong> (kotak dengan panah ke atas).</li><li>Pilih <strong>Tambah ke Layar Utama</strong>.</li></ol>"
        : android
          ? "<ol><li>Buka halaman ini di <strong>Chrome</strong>.</li><li>Ketuk menu <strong>⋮</strong> di kanan atas.</li><li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.</li></ol>"
          : "<ol><li>Buka halaman ini di <strong>Chrome</strong> atau <strong>Edge</strong>.</li><li>Klik ikon <strong>Instal</strong> di ujung kanan kolom alamat, atau menu <strong>⋮</strong> → <strong>Simpan dan bagikan / Aplikasi</strong> → <strong>Instal LUNPIA</strong>.</li></ol>";
      return pesan("Pasang LUNPIA", `${this.terpasang() ? "<p>LUNPIA sudah terpasang di perangkat ini.</p>" : ""}<p>Peramban ini belum menawarkan pemasangan otomatis. Pasang secara manual:</p>${langkah}`);
    }
    const url = UNDUHAN[jenis];
    const luar = !!url && new URL(url, location.href).origin !== location.origin;
    try {
      if (!url) throw new Error("belum diatur");
      if (!luar) { // berkas di situs ini: pastikan benar-benar ada (bukan halaman cadangan index.html)
        const r = await fetch(url, { method: "HEAD", cache: "no-store" });
        const tipe = r.headers.get("content-type") || "";
        if (!r.ok || tipe.includes("text/html")) throw new Error("tidak ada");
      }
    } catch (e) {
      return pesan("Berkas pemasang belum tersedia", "<p>Berkas pemasang untuk " + (jenis === "windows" ? "Windows" : "Android") + " belum diunggah ke server ini.</p><p>Sementara itu, gunakan <strong>Pasang dari Chrome / Edge</strong>: hasilnya sama, LUNPIA terpasang sebagai aplikasi.</p>");
    }
    const a = document.createElement("a");
    a.href = url; a.download = url.split("/").pop();
    document.body.appendChild(a); a.click(); a.remove();
    toast("Unduhan dimulai. Buka berkasnya setelah selesai untuk memasang.", { jenis: "sukses" });
  }

  // ---------- berkas yang diseret atau dibagikan ke LUNPIA ----------
  terimaBerkas(daftar) {
    const pdf = [], data = [], lain = [];
    for (const b of daftar) {
      if (/\.pdf$/i.test(b.nama) || b.tipe === "application/pdf" || kenaliBerkas(b.bytes).pdf) pdf.push(b);
      else if (/\.(sql|xlsx|xls|xlsm)$/i.test(b.nama)) data.push(b);
      else if (/\.txt$/i.test(b.nama) || jenisGambar(b.bytes)) lain.push(b);
    }
    if (pdf.length) {
      if (this.dok && !document.getElementById("editorWadah").hidden) this.fitur.gabung({ berkasAwal: pdf });
      else this.bukaBanyak(pdf, pdf.length > 1 ? "Gabungan.pdf" : pdf[0].nama);
    } else if (data.length) {
      this.tampil("data");
      this.data.bukaBerkasDari(data[0]);
    } else if (lain.length) this.alat.berkasKePdf(lain);
    else toast("Berkas ini tidak dikenali. Yang bisa dibuka: PDF, gambar, teks (.txt), SQL, atau Excel (.xlsx).", { jenis: "peringatan" });
  }

  // "Bagikan -> LUNPIA" dari WhatsApp dan aplikasi lain (lihat public/sw-bagikan.js)
  async terimaDariAplikasiLain() {
    if (!new URLSearchParams(location.search).has("bagikan")) return;
    history.replaceState(null, "", location.pathname);
    try {
      const daftar = await ambilBerkasDibagikan();
      if (daftar.length) this.terimaBerkas(daftar);
      else toast("Berkas yang dibagikan tidak terbaca. Coba bagikan sekali lagi.", { jenis: "peringatan", lama: 7000 });
    } catch (e) { this.galat("Berkas yang dibagikan tidak bisa dibuka", e); }
  }

  // ---------- peristiwa global ----------
  pasangPeristiwaGlobal() {
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); this.promptPasang = e; });
    window.addEventListener("appinstalled", () => { this.promptPasang = null; this.perbaruiTombolPasang(); toast("LUNPIA terpasang.", { jenis: "sukses" }); });
    window.addEventListener("beforeunload", (e) => { if (this.dok && this.dok.adaPerubahan) { e.preventDefault(); e.returnValue = ""; } });
    document.addEventListener("keydown", (e) => {
      if (document.querySelector("dialog[open]")) return;
      const editorTampil = !document.getElementById("editorWadah").hidden;
      const ketik = e.target.closest && e.target.closest("input, textarea, [contenteditable=true]");
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "o") { e.preventDefault(); this.bukaSatu(); return; }
      if (!editorTampil || !this.dok) return;
      if (ctrl && e.key.toLowerCase() === "s") { e.preventDefault(); this.fitur.simpan(); }
      else if (ketik) return;
      else if (e.key === "Escape" && this.editor.mode) { e.preventDefault(); this.editor.aturMode(null); }
      else if (ctrl && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); this.dok.urungkan(); }
      else if (ctrl && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); this.dok.ulangi(); }
      else if (ctrl && (e.key === "=" || e.key === "+")) { e.preventDefault(); this.editor.aturZoom(this.editor.zoom * 1.2); }
      else if (ctrl && e.key === "-") { e.preventDefault(); this.editor.aturZoom(this.editor.zoom / 1.2); }
      else if ((e.key === "Delete" || e.key === "Backspace") && this.editor.terpilih && this.editor.bolehUbah) { e.preventDefault(); this.editor.hapusTerpilih(); }
    });
    // seret berkas ke jendela: PDF untuk disunting, SQL/Excel ke Ekstraksi Data, gambar/teks menjadi PDF
    window.addEventListener("dragover", (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files") && !e.target.closest(".dropzone")) { e.preventDefault(); document.body.classList.add("seret-aktif"); } });
    window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("seret-aktif"); });
    window.addEventListener("drop", async (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files.length || e.target.closest(".dropzone")) return;
      e.preventDefault();
      document.body.classList.remove("seret-aktif");
      if (document.querySelector("dialog[open]")) return;
      const daftar = [];
      for (const f of e.dataTransfer.files) daftar.push({ nama: f.name, ukuran: f.size, bytes: new Uint8Array(await f.arrayBuffer()), handle: null, tipe: f.type });
      this.terimaBerkas(daftar);
    });
    // dibuka lewat "Buka dengan LUNPIA" (aplikasi terpasang di PC)
    if ("launchQueue" in window) {
      window.launchQueue.setConsumer(async (params) => {
        if (!params.files || !params.files.length) return;
        const daftar = [];
        for (const h of params.files) { const f = await h.getFile(); daftar.push({ nama: f.name, ukuran: f.size, bytes: new Uint8Array(await f.arrayBuffer()), handle: h }); }
        this.bukaBanyak(daftar, daftar.length > 1 ? "Gabungan.pdf" : daftar[0].nama);
      });
    }
  }
}

const app = new Aplikasi();
window.__lunpia = app; // untuk pengujian otomatis

const desktop = window.lunpiaDesktop; // ada bila berjalan sebagai aplikasi Windows (Electron, lihat folder desktop/)
if (desktop) {
  // berkas di dalam paket aplikasi sudah tersedia tanpa internet; service worker tidak diperlukan
  pembaruanWindows(app, desktop); // sebelum saatBukaBerkas, yang memberi tahu proses utama bahwa halaman siap
  desktop.saatBukaBerkas((daftar) => {
    const b = daftar.map((x) => ({ nama: x.nama, ukuran: x.ukuran, bytes: new Uint8Array(x.bytes), handle: null }));
    app.bukaBanyak(b, b.length > 1 ? "Gabungan.pdf" : b[0].nama);
  });
} else {
  pasangPembaruan(app);
  cekCangkangAndroid(() => app.pasangAplikasi("android"));
}
