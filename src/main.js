// LUNPIA - Layanan Unit PDF Integrasi Akurat. Pengendali aplikasi: Beranda, membuka berkas, dan menghubungkan fitur.
import "./gaya.css";
import { registerSW } from "virtual:pwa-register";
import { ikon } from "./ui/ikon.js";
import { mulaiInfo, semuaInfo } from "./ui/info.js";
import { bukaDialog, konfirmasi, pesan, toast, muat, selesaiMuat, jeda, esc } from "./ui/dialog.js";
import { Dokumen } from "./inti/dokumen.js";
import { pdfDariGambar } from "./inti/buatpdf.js";
import { bukaPdf, infoHalaman, SandiDiperlukan } from "./layanan/pdfjs.js";
import { pilihBerkas, daftarTerbaru, catatTerbaru, hapusTerbaru, bukaTerbaru, ukuranTeks } from "./layanan/berkas.js";
import { jenisGambar } from "./layanan/gambar.js";
import { Editor, htmlEditor } from "./tampilan/editor.js";
import { Fitur } from "./tampilan/fitur.js";
import { VERSI, INSTANSI, UNDUHAN } from "./konfigurasi.js";

const AKSI_CEPAT = [
  ["buka", "buka", "Buka PDF", "Lihat dan sunting dokumen"],
  ["gabung", "gabung", "Gabung PDF", "Satukan beberapa berkas"],
  ["pisah", "pisah", "Pisah PDF", "Pecah menjadi beberapa berkas"],
  ["putar", "putar", "Putar PDF", "Perbaiki arah halaman"],
  ["gambarpdf", "gambar", "Gambar ke PDF", "Ubah foto menjadi PDF"],
  ["ttd", "ttd", "Tanda Tangan PDF", "Tempel tanda tangan atau paraf"],
  ["nomor", "nomor", "Nomor Halaman", "Halaman 1 dari N halaman"],
  ["sandi", "kunciSandi", "Password", "Lindungi dengan kata sandi"],
  ["kunci", "gembok", "Kunci PDF", "Cegah perubahan isi"],
];

class Aplikasi {
  constructor() {
    this.dok = null;
    this.pdfCache = new Map();
    this.promptPasang = null;
    this.akar = document.getElementById("app");
    this.akar.innerHTML = `<div class="tampilan beranda-wadah" id="beranda"></div><div class="tampilan editor-wadah" id="editorWadah" hidden>${htmlEditor()}</div>`;
    this.editor = new Editor(document.getElementById("editorWadah"), this);
    this.fitur = new Fitur(this);
    this.gambarBeranda();
    this.pasangPeristiwaGlobal();
    mulaiInfo();
  }

  // ---------- Beranda ----------
  gambarBeranda() {
    const el = document.getElementById("beranda");
    el.innerHTML = `<header class="kepala-aplikasi">
        <div class="merek"><img src="/ikon/ikon-192.png" alt="" width="40" height="40"><div><strong>LUNPIA</strong><span>Layanan Unit PDF Integrasi Akurat</span></div></div>
        <button type="button" class="tombol hantu" data-panduan data-info="panduan">${ikon("bantuan")}<span>Panduan</span></button>
      </header>
      <main class="beranda">
        <section class="lanjut" hidden></section>
        <section class="sambutan"><h1>Selamat datang di LUNPIA</h1><p>Apa yang ingin Anda kerjakan dengan dokumen hari ini? Semua berkas diproses di perangkat ini, tidak dikirim ke mana pun.</p></section>
        <section><h2>Aksi Cepat</h2>
          <div class="kisi-aksi">${AKSI_CEPAT.map(([a, ik, j, s]) => `<button type="button" class="kartu-aksi" data-aksi-cepat="${a}" data-info="aksi-${a}" data-info-blok="1">
            <span class="kartu-ikon">${ikon(ik)}</span><span class="kartu-teks"><strong>${j}</strong><small>${s}</small></span></button>`).join("")}</div>
          <p class="bantu seret">Atau seret berkas PDF ke jendela ini untuk membukanya.</p></section>
        <section><div class="judul-baris"><h2 data-info="berkas-terbaru">Berkas Terbaru</h2>
            <button type="button" class="tombol kecil hantu" data-hapus-terbaru data-info="hapus-terbaru">${ikon("hapus")}<span>Hapus daftar</span></button></div>
          <div class="tabel-wadah"><table class="tabel-terbaru"><thead><tr><th>Nama berkas</th><th>Dibuka</th><th>Ukuran</th><th><span class="sr">Aksi</span></th></tr></thead><tbody><tr><td colspan="4" class="bantu">Memuat…</td></tr></tbody></table></div></section>
        <section class="pasang"${window.lunpiaDesktop ? " hidden" : ""}><h2>Pasang Aplikasi</h2>
          <p class="bantu">Pasang LUNPIA supaya bisa dibuka dari ikon di layar dan tetap berjalan tanpa internet.</p>
          <div class="pasang-tombol">
            <button type="button" class="tombol besar utama" data-pasang="peramban" data-info="pasang-chrome">${ikon("peramban")}<span>Pasang dari Chrome / Edge</span></button>
            <button type="button" class="tombol besar" data-pasang="windows" data-info="unduh-windows">${ikon("monitor")}<span>Unduh untuk Windows</span></button>
            <button type="button" class="tombol besar" data-pasang="android" data-info="unduh-android">${ikon("hp")}<span>Unduh untuk Android</span></button>
          </div></section>
      </main>
      <footer class="kaki-aplikasi">LUNPIA v${VERSI} · ${INSTANSI}</footer>`;
    el.addEventListener("click", (e) => {
      const k = e.target.closest("[data-aksi-cepat]");
      if (k) return this.aksiCepat(k.dataset.aksiCepat);
      if (e.target.closest("[data-panduan]")) return this.panduan();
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
  async imporBerkas(dok, daftar, posisi, awal) {
    const halamanBaru = [];
    try {
      for (let i = 0; i < daftar.length; i++) {
        const b = daftar[i];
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
        const { id } = dok.tambahSumber({ bytes: b.bytes, nama: b.nama, sandi, info });
        this.pdfCache.set(id, pdf);
        halamanBaru.push(...dok.halamanDariSumber(id, info));
      }
      selesaiMuat();
      if (!halamanBaru.length) { toast("Berkas tidak berisi halaman.", { jenis: "peringatan" }); return false; }
      dok.sisipkanHalaman(halamanBaru, posisi, awal);
      return true;
    } catch (e) { selesaiMuat(); this.galat("Berkas tidak bisa dibuka", e); return false; }
  }

  imporKeDokumen(daftar, posisi) { return this.imporBerkas(this.dok, daftar, posisi, false); }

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
    const lama = this.pdfCache;
    this.pdfCache = new Map();
    if (!(await this.imporBerkas(dok, daftar, 0, true))) { for (const p of this.pdfCache.values()) p.destroy(); this.pdfCache = lama; return false; }
    for (const p of lama.values()) { try { p.destroy(); } catch (e) { /* abaikan */ } }
    this.dok = dok;
    this.editor.pasang(dok);
    this.tampil("editor");
    for (const b of daftar) if (b.handle !== undefined) catatTerbaru(b);
    return true;
  }

  async bukaSatu() {
    const [b] = await pilihBerkas({ jenis: "pdf" });
    if (!b) return false;
    return this.bukaBanyak([b], b.nama);
  }

  tampil(nama) {
    document.getElementById("beranda").hidden = nama !== "beranda";
    document.getElementById("editorWadah").hidden = nama !== "editor";
    document.title = nama === "editor" && this.dok ? `${this.dok.nama} - LUNPIA` : "LUNPIA - Layanan Unit PDF Integrasi Akurat";
    if (nama === "beranda") {
      this.isiTerbaru();
      const l = document.querySelector(".lanjut");
      if (l) {
        l.hidden = !this.dok;
        if (this.dok) l.innerHTML = `<button type="button" class="kartu-lanjut" data-lanjut>${ikon("berkas")}<span><strong>Lanjutkan: ${esc(this.dok.nama)}</strong><small>${this.dok.jumlah} halaman${this.dok.adaPerubahan ? " · ada perubahan yang belum disimpan" : ""}</small></span></button>`;
      }
    }
  }

  // ---------- aksi ----------
  async aksiCepat(a) {
    if (a === "buka") return this.bukaSatu();
    if (a === "gabung") return this.fitur.gabung({ baru: true });
    if (a === "gambarpdf") return this.gambarKePdf();
    if (!(await this.bukaSatu())) return;
    const peta = { pisah: "pisah", putar: "putar", ttd: "ttd", nomor: "nomor", sandi: "sandi", kunci: "kunci" };
    if (peta[a]) setTimeout(() => this.fitur[peta[a]](), 60);
  }

  async gambarKePdf() {
    const daftar = await pilihBerkas({ jenis: "gambar", banyak: true });
    if (!daftar.length) return;
    const bagus = daftar.filter((b) => jenisGambar(b.bytes));
    if (bagus.length < daftar.length) toast(`${daftar.length - bagus.length} berkas dilewati karena bukan JPG/PNG.`, { jenis: "peringatan" });
    if (!bagus.length) return;
    try {
      muat(`Mengubah ${bagus.length} gambar…`);
      await jeda();
      const pdf = await pdfDariGambar(bagus.map((b) => ({ jenis: jenisGambar(b.bytes), bytes: b.bytes })));
      selesaiMuat();
      const nama = bagus.length === 1 ? bagus[0].nama.replace(/\.(png|jpe?g)$/i, "") + ".pdf" : "Gambar.pdf";
      if (await this.bukaBanyak([{ nama, bytes: pdf, ukuran: pdf.length }], nama)) this.dok.adaPerubahan = true;
      this.editor.perbaruiStatus();
      toast(`${bagus.length} gambar menjadi ${bagus.length} halaman. Tekan Simpan untuk menyimpan PDF-nya.`, { jenis: "sukses", lama: 7000 });
    } catch (e) { selesaiMuat(); this.galat("Gambar tidak bisa diubah", e); }
  }

  async aksi(a) {
    const f = this.fitur;
    switch (a) {
      case "beranda": return this.tampil("beranda"); // dokumen tetap terbuka; bisa dilanjutkan dari Beranda
      case "buka": return this.bukaSatu();
      case "simpan": return f.simpan();
      case "urung": return this.dok && this.dok.urungkan();
      case "ulang": return this.dok && this.dok.ulangi();
      case "putar": return f.putar();
      case "pisah": return f.pisah();
      case "gabung": return f.gabung();
      case "nomor": return f.nomor();
      case "ttd": return f.ttd();
      case "ttdotomatis": return f.ttdOtomatis();
      case "teks": return f.teks();
      case "gambar": return f.gambar();
      case "sandi": return f.sandi();
      case "kunci": return f.kunci();
    }
  }

  galat(judul, e) {
    console.error(e);
    pesan(judul, `<p>${esc((e && e.message) || String(e))}</p><p class="bantu">Bila berulang, catat nama berkas dan langkahnya lalu laporkan.</p>`);
  }

  panduan() {
    const kelompok = [["Beranda", "aksi-"], ["Bilah alat", "alat-"], ["Tampilan dan halaman", "zoom-|hal-"], ["Isian di dialog", "putar-|pisah-|gabung-|nomor-|ttd-|otomatis-|gambar-|sandi-|kunci-|simpan-|tempelan-"], ["Lainnya", "berkas-|hapus-|pasang-|unduh-|panduan"]];
    const semua = semuaInfo();
    const isi = kelompok.map(([judul, pola]) => {
      const re = new RegExp("^(" + pola + ")");
      const item = semua.filter((x) => re.test(x.kunci));
      return `<h3>${judul}</h3><dl class="panduan">${item.map((x) => `<dt>${esc(x.judul)}</dt><dd>${esc(x.isi)}${x.tips ? ` <span class="bantu">${esc(x.tips)}</span>` : ""}</dd>`).join("")}</dl>`;
    }).join("");
    bukaDialog({ judul: "Panduan LUNPIA", isi: `<div class="panduan-isi">${isi}</div>`, lebar: "720px" });
  }

  // ---------- pemasangan ----------
  terpasang() { return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; }
  perbaruiTombolPasang() {
    const b = document.querySelector('[data-pasang="peramban"]');
    if (!b) return;
    if (this.terpasang()) { b.disabled = true; b.querySelector("span").textContent = "Sudah terpasang"; }
  }
  async pasangAplikasi(jenis) {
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
      else if (ctrl && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); this.dok.urungkan(); }
      else if (ctrl && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) { e.preventDefault(); this.dok.ulangi(); }
      else if (ctrl && (e.key === "=" || e.key === "+")) { e.preventDefault(); this.editor.aturZoom(this.editor.zoom * 1.2); }
      else if (ctrl && e.key === "-") { e.preventDefault(); this.editor.aturZoom(this.editor.zoom / 1.2); }
      else if ((e.key === "Delete" || e.key === "Backspace") && this.editor.terpilih) { e.preventDefault(); this.editor.hapusTerpilih(); }
    });
    // seret berkas ke jendela
    window.addEventListener("dragover", (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { e.preventDefault(); document.body.classList.add("seret-aktif"); } });
    window.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("seret-aktif"); });
    window.addEventListener("drop", async (e) => {
      if (!e.dataTransfer || !e.dataTransfer.files.length) return;
      e.preventDefault();
      document.body.classList.remove("seret-aktif");
      if (document.querySelector("dialog[open]")) return;
      const daftar = [];
      for (const f of e.dataTransfer.files) if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") daftar.push({ nama: f.name, ukuran: f.size, bytes: new Uint8Array(await f.arrayBuffer()), handle: null });
      if (!daftar.length) { toast("Hanya berkas PDF yang bisa diseret ke sini.", { jenis: "peringatan" }); return; }
      if (this.dok && !document.getElementById("editorWadah").hidden) this.fitur.gabung({ berkasAwal: daftar });
      else this.bukaBanyak(daftar, daftar.length > 1 ? "Gabungan.pdf" : daftar[0].nama);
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
  desktop.saatBukaBerkas((daftar) => {
    const b = daftar.map((x) => ({ nama: x.nama, ukuran: x.ukuran, bytes: new Uint8Array(x.bytes), handle: null }));
    app.bukaBanyak(b, b.length > 1 ? "Gabungan.pdf" : b[0].nama);
  });
} else {
  const perbarui = registerSW({
    onNeedRefresh() { toast("Versi baru LUNPIA tersedia.", { aksi: { teks: "Muat ulang", fn: () => perbarui(true) }, lama: 120000 }); },
    onOfflineReady() { toast("LUNPIA siap dipakai tanpa internet.", { jenis: "sukses", lama: 3000 }); },
  });
}
