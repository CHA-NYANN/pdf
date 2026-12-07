// Layar penyunting: bilah alat, halaman bergulir, tanda tangan/teks/gambar yang bisa digeser, zoom, dan bilah status.
import { ikon } from "../ui/ikon.js";
import { esc, toast } from "../ui/dialog.js";
import { gambarHalaman } from "../layanan/pdfjs.js";
import { ukuranTampil } from "../inti/geometri.js";
import { letakNomor, DASAR_TEKS, SPASI_BARIS } from "../inti/buatpdf.js";

const PX_PER_PT = 96 / 72;
const ZOOM_MIN = 0.25, ZOOM_MAKS = 4;

const ALAT = [
  ["Berkas", [["beranda", "beranda", "Beranda"], ["buka", "buka", "Buka"], ["simpan", "simpan", "Simpan"], ["bagikan", "bagikan", "Bagikan"], ["urung", "urung", "Urungkan"], ["ulang", "ulang", "Ulangi"], ["riwayat", "riwayat", "Riwayat"]]],
  ["Halaman", [["putar", "putar", "Putar"], ["pisah", "pisah", "Pisah"], ["gabung", "gabung", "Gabung"], ["hapus", "hapus", "Hapus"], ["nomor", "nomor", "Nomor"]]],
  ["Penyunting", [["ttd", "ttd", "Tanda Tangan"], ["ttdotomatis", "ttdOtomatis", "TTD Otomatis"], ["teks", "teks", "Teks"], ["gambar", "gambar", "Gambar"]]],
  ["Keamanan", [["sandi", "kunciSandi", "Password"], ["kunci", "gembok", "Kunci"]]],
];

export function htmlEditor() {
  const kelompok = ALAT.map(([judul, isi]) => `<div class="alat-kelompok" role="group" aria-label="${judul}">
      <div class="alat-isi">${isi.map(([aksi, ik, label]) => `<button type="button" class="alat" data-aksi="${aksi}" data-info="alat-${aksi}">${ikon(ik)}<span>${label}</span></button>`).join("")}</div>
      <div class="alat-judul">${judul}</div></div>`).join("");
  return `<div class="editor">
    <div class="bilah-alat" role="toolbar" aria-label="Alat">${kelompok}</div>
    <div class="banner-izin" hidden><span class="banner-teks" data-info="izin-banner" data-info-letak="sebaris">${ikon("gembok")}<span>Berkas ini punya izin terbatas. Sebagian fitur dinonaktifkan.</span></span>
      <span class="banner-aksi"><button type="button" class="tombol kecil" data-izin="lihat">Lihat izin</button><button type="button" class="ikon-tombol kecil" data-izin="tutup" aria-label="Tutup pemberitahuan">${ikon("tutup")}</button></span></div>
    <div class="ruang-wadah">
      <div class="ruang" tabindex="-1"><div class="daftar-halaman"></div></div>
      <aside class="panel-riwayat" hidden aria-label="Riwayat perubahan">
        <header><strong>Riwayat Perubahan</strong><button type="button" class="ikon-tombol kecil" data-riwayat="tutup" aria-label="Tutup riwayat">${ikon("tutup")}</button></header>
        <label class="riwayat-petugas">Nama petugas <input type="text" data-petugas placeholder="Nama Anda" autocomplete="name" data-info="riwayat-petugas" data-info-letak="sebaris"></label>
        <div class="riwayat-daftar"></div>
      </aside>
    </div>
    <div class="zoom-kontrol" role="group" aria-label="Zoom">
      <button type="button" class="ikon-tombol" data-zoom="kecil" data-info="zoom-kecil" aria-label="Perkecil">${ikon("perkecil")}</button>
      <span class="zoom-angka">100%</span>
      <button type="button" class="ikon-tombol" data-zoom="besar" data-info="zoom-besar" aria-label="Perbesar">${ikon("perbesar")}</button>
      <button type="button" class="ikon-tombol" data-zoom="lebar" data-info="zoom-lebar" aria-label="Pas lebar">${ikon("pasLebar")}</button>
      <button type="button" class="ikon-tombol" data-zoom="halaman" data-info="zoom-halaman" aria-label="Satu halaman penuh">${ikon("pasHalaman")}</button>
      <button type="button" class="ikon-tombol teks-tombol" data-zoom="seratus" data-info="zoom-100" aria-label="Ukuran asli">1:1</button>
      <button type="button" class="ikon-tombol" data-zoom="geser" data-info="zoom-geser" aria-label="Alat geser" aria-pressed="false">${ikon("tangan")}</button>
    </div>
    <footer class="bilah-status"><span class="status-kiri"></span></footer>
  </div>`;
}

export class Editor {
  constructor(akar, app) {
    this.akar = akar;
    this.app = app;
    this.dok = null;
    this.zoom = 1;
    this.halamanAktif = 0;
    this.terpilih = null; // id tempelan
    this.elHalaman = new Map(); // id halaman -> { el, kanvas, lapisan, digambar: "skala|sudut", tugas }
    this.pan = false;
    this.ruang = akar.querySelector(".ruang");
    this.daftar = akar.querySelector(".daftar-halaman");
    this.amati = new IntersectionObserver((es) => this.saatTerlihat(es), { root: this.ruang, rootMargin: "800px 0px", threshold: [0, 0.01] });
    this.pasangPeristiwa();
  }

  // ---------- memasang dokumen ----------
  pasang(dok) {
    if (this.lepas) this.lepas();
    this.dok = dok;
    this.halamanAktif = 0;
    this.terpilih = null;
    this.daftar.innerHTML = "";
    this.elHalaman.clear();
    this.akar.querySelector(".banner-izin").hidden = !dok.izin;
    this.akar.querySelector(".panel-riwayat").hidden = true;
    this.lepas = dok.dengar((jenis) => {
      if (jenis === "log") { this.gambarRiwayat(); this.perbaruiStatus(); return; }
      if (jenis === "struktur") this.susunHalaman();
      this.gambarTempelan();
      this.perbaruiStatus();
      this.gambarRiwayat();
    });
    this.susunHalaman();
    requestAnimationFrame(() => { this.pasLebar(true); this.ruang.scrollTop = 0; });
  }

  // ---------- susunan halaman (dengan elemen yang dipakai ulang) ----------
  susunHalaman() {
    const dok = this.dok;
    const ada = new Set();
    dok.halaman.forEach((h, i) => {
      ada.add(h.id);
      let e = this.elHalaman.get(h.id);
      if (!e) e = this.buatElHalaman(h);
      e.el.dataset.urutan = String(i);
      e.label.textContent = "Halaman " + (i + 1);
      e.tombolNaik.disabled = i === 0 || !this.bolehUbah;
      e.tombolTurun.disabled = i === dok.jumlah - 1 || !this.bolehUbah;
      this.aturUkuran(h, e);
      this.daftar.appendChild(e.el); // memindah elemen ke urutan baru tanpa menggambar ulang
    });
    for (const [id, e] of this.elHalaman) if (!ada.has(id)) { this.amati.unobserve(e.el); e.el.remove(); this.elHalaman.delete(id); }
    if (this.halamanAktif >= dok.jumlah) this.halamanAktif = Math.max(0, dok.jumlah - 1);
    this.tandaiAktif();
    this.gambarTempelan();
    this.perbaruiStatus();
    this.perbaruiTombol();
    if (dok.jumlah === 0) this.daftar.innerHTML = `<div class="kosong">Semua halaman sudah dihapus. Gunakan Urungkan (Ctrl+Z) atau Gabung untuk menambah halaman.</div>`;
    else { const k = this.daftar.querySelector(".kosong"); if (k) k.remove(); }
  }

  buatElHalaman(h) {
    const el = document.createElement("section");
    el.className = "hal";
    el.dataset.id = h.id;
    // satu tombol i untuk keempat tombol: empat tombol i kecil saling menumpuk di layar HP
    el.innerHTML = `<div class="hal-bar"><span class="hal-label"></span><span class="hal-tombol" data-info="hal-tombol" data-info-letak="sebaris">
        <button type="button" class="ikon-tombol kecil" data-hal="naik" title="Naikkan halaman" aria-label="Naikkan halaman">${ikon("atas")}</button>
        <button type="button" class="ikon-tombol kecil" data-hal="turun" title="Turunkan halaman" aria-label="Turunkan halaman">${ikon("bawah")}</button>
        <button type="button" class="ikon-tombol kecil" data-hal="pindah" title="Pindahkan ke posisi…" aria-label="Pindahkan halaman ke posisi lain">${ikon("urutan")}</button>
        <button type="button" class="ikon-tombol kecil" data-hal="putar" title="Putar halaman ini 90° ke kanan" aria-label="Putar halaman ini">${ikon("putar")}</button>
        <button type="button" class="ikon-tombol kecil bahaya" data-hal="hapus" title="Hapus halaman ini" aria-label="Hapus halaman">${ikon("hapus")}</button></span></div>
      <div class="lembar"><canvas aria-hidden="true"></canvas><div class="lapisan"></div><div class="memuat-halaman">Memuat…</div></div>`;
    const e = { el, kanvas: el.querySelector("canvas"), lapisan: el.querySelector(".lapisan"), lembar: el.querySelector(".lembar"), label: el.querySelector(".hal-label"), tombolNaik: el.querySelector('[data-hal="naik"]'), tombolTurun: el.querySelector('[data-hal="turun"]'), digambar: "", tugas: null, terlihat: false };
    this.elHalaman.set(h.id, e);
    this.amati.observe(el);
    return e;
  }

  tampilDari(h) { return ukuranTampil(h.box, this.dok.sudut(h)); }
  skala() { return this.zoom * PX_PER_PT; }

  aturUkuran(h, e) {
    const t = this.tampilDari(h);
    const s = this.skala();
    e.lembar.style.width = Math.round(t.w * s) + "px";
    e.lembar.style.height = Math.round(t.h * s) + "px";
    const kunci = s.toFixed(3) + "|" + this.dok.sudut(h);
    if (e.digambar !== kunci && e.terlihat) this.gambar(h, e);
  }

  saatTerlihat(entri) {
    for (const en of entri) {
      const id = en.target.dataset.id;
      const e = this.elHalaman.get(id);
      if (!e) continue;
      e.terlihat = en.isIntersecting;
      const h = this.dok.halaman.find((x) => x.id === id);
      if (!h) continue;
      if (e.terlihat) this.gambar(h, e);
      else if (e.digambar) { // halaman jauh dilepas dari memori (penting di HP)
        if (e.tugas) { try { e.tugas.cancel(); } catch (x) { /* abaikan */ } }
        e.kanvas.width = 1; e.kanvas.height = 1; e.digambar = ""; e.lembar.classList.remove("siap");
      }
    }
    this.cariAktifDariGulir();
  }

  async gambar(h, e) {
    const sudut = this.dok.sudut(h);
    const kunci = this.skala().toFixed(3) + "|" + sudut;
    if (e.digambar === kunci) return;
    e.digambar = kunci;
    if (e.tugas) { try { e.tugas.cancel(); } catch (x) { /* abaikan */ } }
    try {
      const pdf = await this.app.pdfSumber(h.sumber);
      const hal = await pdf.getPage(h.indeks + 1);
      if (e.digambar !== kunci) return;
      e.tugas = gambarHalaman(hal, e.kanvas, this.skala(), sudut);
      await e.tugas.promise;
      e.lembar.classList.add("siap");
    } catch (err) {
      if (err && err.name === "RenderingCancelledException") return;
      e.digambar = "";
      e.lembar.querySelector(".memuat-halaman").textContent = "Halaman tidak bisa ditampilkan";
      console.error(err);
    }
  }

  gambarUlangSemua() {
    this.dok.halaman.forEach((h) => { const e = this.elHalaman.get(h.id); if (e) this.aturUkuran(h, e); });
    this.gambarTempelan();
  }

  // ---------- tempelan dan nomor halaman ----------
  gambarTempelan() {
    if (!this.dok) return;
    const s = this.skala();
    const ukur = document.createElement("canvas").getContext("2d");
    this.dok.halaman.forEach((h, i) => {
      const e = this.elHalaman.get(h.id);
      if (!e) return;
      const t = this.tampilDari(h);
      const bagian = [];
      for (const tp of h.tempelan) {
        const pilih = tp.id === this.terpilih ? " terpilih" : "";
        const pos = `left:${(tp.u * 100).toFixed(4)}%;top:${(tp.v * 100).toFixed(4)}%;`;
        if (tp.jenis === "gambar") {
          const g = this.dok.gambar.get(tp.gambar);
          bagian.push(`<div class="tempel gambar${pilih}" data-tempel="${tp.id}" style="${pos}width:${(tp.w * 100).toFixed(4)}%;height:${(tp.h * 100).toFixed(4)}%"><img src="${g ? g.url : ""}" alt="" draggable="false"><span class="pegangan" data-pegangan="1" aria-hidden="true"></span></div>`);
        } else if (tp.jenis === "teks") {
          const px = (tp.ukuran || 12) * s;
          bagian.push(`<div class="tempel teks${pilih}" data-tempel="${tp.id}" style="${pos}font-size:${px.toFixed(2)}px;color:${esc(tp.warna || "#000000")}"><div class="teks-isi">${esc(tp.teks || "")}</div></div>`);
        }
      }
      const teksNomor = this.dok.teksNomor(i);
      if (teksNomor) {
        const ukuran = this.dok.nomor.ukuran || 9;
        ukur.font = ukuran + "px Helvetica, Arial, sans-serif";
        const lebar = ukur.measureText(teksNomor).width;
        const l = letakNomor(this.dok.nomor.posisi, lebar, ukuran, t);
        const atas = (l.v * t.h - DASAR_TEKS * ukuran) * s;
        bagian.push(`<div class="nomor-halaman" style="left:${(l.u * t.w * s).toFixed(2)}px;top:${atas.toFixed(2)}px;font-size:${(ukuran * s).toFixed(2)}px">${esc(teksNomor)}</div>`);
      }
      e.lapisan.innerHTML = bagian.join("");
    });
    this.tampilkanAlatTempelan();
  }

  pilihTempelan(id) {
    this.terpilih = id;
    this.akar.querySelectorAll(".tempel.terpilih").forEach((x) => x.classList.remove("terpilih"));
    if (id) { const el = this.akar.querySelector(`[data-tempel="${id}"]`); if (el) el.classList.add("terpilih"); }
    this.tampilkanAlatTempelan();
  }

  tampilkanAlatTempelan() {
    let bilah = this.akar.querySelector(".alat-tempel");
    const c = this.terpilih && this.dok ? this.dok.cariTempelan(this.terpilih) : null;
    if (!c) { if (bilah) bilah.remove(); return; }
    const elT = this.akar.querySelector(`[data-tempel="${this.terpilih}"]`);
    if (!elT) { if (bilah) bilah.remove(); return; }
    if (!bilah || bilah.dataset.untuk !== this.terpilih) {
      if (bilah) bilah.remove();
      bilah = document.createElement("div");
      bilah.className = "alat-tempel";
      bilah.dataset.untuk = this.terpilih;
      const t = c.tempelan;
      bilah.innerHTML = (t.jenis === "teks"
        ? `<label class="mini" data-info="tempelan-ukuran">Ukuran <input type="number" min="4" max="96" step="1" value="${t.ukuran || 12}" data-ubah="ukuran"></label>
           <label class="mini" data-info="tempelan-warna">Warna <input type="color" value="${esc(t.warna || "#000000")}" data-ubah="warna"></label>`
        : `<button type="button" class="tombol kecil" data-tempel-aksi="salin" data-info="tempelan-salin">${ikon("salin")}<span>Salin ke halaman lain</span></button>`)
        + `<button type="button" class="tombol kecil bahaya" data-tempel-aksi="hapus" data-info="tempelan-hapus">${ikon("hapus")}<span>Hapus</span></button>`;
      bilah.addEventListener("pointerdown", (ev) => ev.stopPropagation());
      bilah.addEventListener("change", (ev) => {
        const k = ev.target.dataset.ubah;
        if (!k) return;
        let nilai = ev.target.value;
        if (k === "ukuran") nilai = Math.max(4, Math.min(96, parseFloat(nilai) || 12));
        this.dok.ubahTempelan(this.terpilih, { [k]: nilai });
      });
      bilah.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-tempel-aksi]");
        if (!b) return;
        if (b.dataset.tempelAksi === "hapus") this.hapusTerpilih();
        else if (b.dataset.tempelAksi === "salin") this.app.fitur.salinTempelan(this.terpilih);
      });
      elT.closest(".hal").appendChild(bilah);
    }
    // letakkan di atas tempelan (atau di bawahnya bila terlalu dekat tepi atas halaman)
    const hal = elT.closest(".hal");
    const rH = hal.getBoundingClientRect(), rT = elT.getBoundingClientRect();
    bilah.style.left = Math.max(4, Math.min(rT.left - rH.left, rH.width - bilah.offsetWidth - 4)) + "px";
    const atas = rT.top - rH.top - bilah.offsetHeight - 8;
    bilah.style.top = (atas < 30 ? rT.bottom - rH.top + 8 : atas) + "px";
  }

  hapusTerpilih() {
    if (!this.terpilih) return;
    const id = this.terpilih;
    this.terpilih = null;
    this.dok.hapusTempelan(id);
    toast("Tempelan dihapus.", { aksi: { teks: "Urungkan", fn: () => this.dok.urungkan() } });
  }

  // ---------- peristiwa ----------
  pasangPeristiwa() {
    this.akar.querySelector(".bilah-alat").addEventListener("click", (e) => {
      const b = e.target.closest("[data-aksi]");
      if (b && !b.disabled) this.app.aksi(b.dataset.aksi);
    });
    this.akar.querySelector(".zoom-kontrol").addEventListener("click", (e) => {
      const b = e.target.closest("[data-zoom]");
      if (!b) return;
      ({ kecil: () => this.aturZoom(this.zoom / 1.2), besar: () => this.aturZoom(this.zoom * 1.2), lebar: () => this.pasLebar(), halaman: () => this.pasHalaman(), seratus: () => this.aturZoom(1), geser: () => this.aturPan(!this.pan) })[b.dataset.zoom]();
    });
    this.daftar.addEventListener("click", (e) => {
      const b = e.target.closest("[data-hal]");
      const hal = e.target.closest(".hal");
      if (hal) { this.halamanAktif = parseInt(hal.dataset.urutan, 10); this.tandaiAktif(); this.perbaruiStatus(); }
      if (!b) return;
      const i = parseInt(hal.dataset.urutan, 10);
      const aksi = b.dataset.hal;
      if (aksi === "naik") { this.dok.pindahHalaman(i, i - 1); this.halamanAktif = i - 1; this.gulirKe(i - 1); }
      else if (aksi === "turun") { this.dok.pindahHalaman(i, i + 1); this.halamanAktif = i + 1; this.gulirKe(i + 1); }
      else if (aksi === "pindah") this.app.alat.pindahKe(i);
      else if (aksi === "putar") this.dok.putarHalaman([i], 90);
      else if (aksi === "hapus") {
        if (this.dok.jumlah <= 1) { toast("Dokumen harus punya minimal satu halaman.", { jenis: "peringatan" }); return; }
        this.dok.hapusHalaman([i]);
        toast(`Halaman ${i + 1} dihapus.`, { aksi: { teks: "Urungkan", fn: () => this.dok.urungkan() } });
      }
      this.tandaiAktif();
    });
    // geser dan ubah ukuran tempelan (mouse, jari, pena)
    this.daftar.addEventListener("pointerdown", (e) => this.mulaiGeser(e));
    this.daftar.addEventListener("dblclick", (e) => {
      const el = e.target.closest(".tempel.teks");
      if (el) this.ubahTeks(el.dataset.tempel);
    });
    this.akar.querySelector(".banner-izin").addEventListener("click", (e) => {
      const b = e.target.closest("[data-izin]");
      if (!b) return;
      if (b.dataset.izin === "tutup") this.akar.querySelector(".banner-izin").hidden = true;
      else if (this.dok && this.dok.izin) this.app.alat.lihatIzin(this.dok.izin);
    });
    this.akar.querySelector(".panel-riwayat").addEventListener("click", (e) => { if (e.target.closest("[data-riwayat='tutup']")) this.bukaRiwayat(false); });
    this.akar.querySelector(".panel-riwayat").addEventListener("input", (e) => {
      if (e.target.matches("[data-petugas]")) { this.app.aturPetugas(e.target.value.trim()); if (this.dok) this.dok.petugas = e.target.value.trim(); }
    });
    this.ruang.addEventListener("scroll", () => { this.cariAktifDariGulir(); this.tampilkanAlatTempelan(); }, { passive: true });
    // Ctrl + roda tetikus = zoom
    this.ruang.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      this.aturZoom(this.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { passive: false });
    let ubahLebar = null;
    window.addEventListener("resize", () => { clearTimeout(ubahLebar); ubahLebar = setTimeout(() => this.tampilkanAlatTempelan(), 150); });
  }

  // alat geser (tangan): menyeret dengan mouse menggeser halaman, bukan memindah tempelan
  aturPan(nyala) {
    this.pan = nyala;
    this.ruang.classList.toggle("geser", nyala);
    const b = this.akar.querySelector('[data-zoom="geser"]');
    b.setAttribute("aria-pressed", String(nyala));
    b.classList.toggle("nyala", nyala);
  }
  mulaiPan(e) {
    if (e.button !== 0 || e.pointerType === "touch") return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, l0 = this.ruang.scrollLeft, t0 = this.ruang.scrollTop;
    this.ruang.classList.add("menggeser");
    const gerak = (ev) => { this.ruang.scrollLeft = l0 - (ev.clientX - x0); this.ruang.scrollTop = t0 - (ev.clientY - y0); };
    const selesai = () => { window.removeEventListener("pointermove", gerak); window.removeEventListener("pointerup", selesai); window.removeEventListener("pointercancel", selesai); this.ruang.classList.remove("menggeser"); };
    window.addEventListener("pointermove", gerak); window.addEventListener("pointerup", selesai); window.addEventListener("pointercancel", selesai);
  }

  mulaiGeser(e) {
    if (this.pan) { this.mulaiPan(e); return; }
    const elT = e.target.closest(".tempel");
    if (!elT) {
      if (this.terpilih && !e.target.closest(".alat-tempel")) this.pilihTempelan(null);
      return;
    }
    if (elT.querySelector("[contenteditable=true]")) return; // sedang mengetik
    e.preventDefault();
    const id = elT.dataset.tempel;
    this.pilihTempelan(id);
    const c = this.dok.cariTempelan(id);
    const lembar = elT.closest(".lembar");
    const r = lembar.getBoundingClientRect();
    const t = c.tempelan;
    const ubahUkuran = !!e.target.closest("[data-pegangan]");
    const awal = { x: e.clientX, y: e.clientY, u: t.u, v: t.v, w: t.w, h: t.h };
    let sudahCatat = false;
    elT.setPointerCapture(e.pointerId);
    const gerak = (ev) => {
      const du = (ev.clientX - awal.x) / r.width, dv = (ev.clientY - awal.y) / r.height;
      if (!sudahCatat && Math.abs(ev.clientX - awal.x) + Math.abs(ev.clientY - awal.y) < 3) return;
      if (!sudahCatat) { this.dok.catat(); sudahCatat = true; }
      if (ubahUkuran) {
        const rasio = awal.h / awal.w; // perbandingan gambar dijaga
        const w = Math.max(0.03, Math.min(1 - t.u, awal.w + du));
        const h = w * rasio;
        if (t.v + h <= 1) { t.w = w; t.h = h; elT.style.width = (w * 100) + "%"; elT.style.height = (h * 100) + "%"; }
      } else {
        const tinggi = t.jenis === "teks" ? elT.offsetHeight / r.height : t.h;
        const lebar = t.jenis === "teks" ? elT.offsetWidth / r.width : t.w;
        t.u = Math.max(0, Math.min(1 - Math.min(lebar, 1), awal.u + du));
        t.v = Math.max(0, Math.min(1 - Math.min(tinggi, 1), awal.v + dv));
        elT.style.left = (t.u * 100) + "%"; elT.style.top = (t.v * 100) + "%";
      }
      this.tampilkanAlatTempelan();
    };
    const selesai = () => {
      elT.removeEventListener("pointermove", gerak);
      elT.removeEventListener("pointerup", selesai);
      elT.removeEventListener("pointercancel", selesai);
      if (sudahCatat) this.dok.kabari("tempelan");
    };
    elT.addEventListener("pointermove", gerak);
    elT.addEventListener("pointerup", selesai);
    elT.addEventListener("pointercancel", selesai);
  }

  ubahTeks(id) {
    const el = this.akar.querySelector(`[data-tempel="${id}"] .teks-isi`);
    if (!el) return;
    const c = this.dok.cariTempelan(id);
    el.contentEditable = "true";
    el.focus();
    const rng = document.createRange(); rng.selectNodeContents(el);
    const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(rng);
    const selesai = () => {
      el.removeEventListener("blur", selesai);
      el.contentEditable = "false";
      const teks = el.innerText.replace(/\r/g, "").replace(/\n$/, "");
      if (teks.trim() === "") { this.dok.hapusTempelan(id); return; }
      if (teks !== c.tempelan.teks) this.dok.ubahTempelan(id, { teks });
    };
    el.addEventListener("blur", selesai);
    el.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); el.blur(); } ev.stopPropagation(); });
  }

  // ---------- zoom dan gulir ----------
  aturZoom(z, pertahankan) {
    const lama = this.zoom;
    this.zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAKS, z));
    const rasioGulir = this.ruang.scrollHeight ? this.ruang.scrollTop / this.ruang.scrollHeight : 0;
    this.gambarUlangSemua();
    if (!pertahankan && lama !== this.zoom) this.ruang.scrollTop = rasioGulir * this.ruang.scrollHeight;
    this.akar.querySelector(".zoom-angka").textContent = Math.round(this.zoom * 100) + "%";
    this.perbaruiStatus();
  }
  pasLebar(awal) {
    const h = this.dok && this.dok.halaman[this.halamanAktif];
    if (!h) return;
    const t = this.tampilDari(h);
    const lebarRuang = this.ruang.clientWidth - (window.innerWidth < 700 ? 16 : 48);
    this.aturZoom(Math.min(awal ? 1.5 : ZOOM_MAKS, lebarRuang / (t.w * PX_PER_PT)), awal);
  }
  pasHalaman() {
    const h = this.dok && this.dok.halaman[this.halamanAktif];
    if (!h) return;
    const t = this.tampilDari(h);
    this.aturZoom(Math.min((this.ruang.clientWidth - 48) / (t.w * PX_PER_PT), (this.ruang.clientHeight - 70) / (t.h * PX_PER_PT)));
    this.gulirKe(this.halamanAktif);
  }
  gulirKe(i) {
    const h = this.dok.halaman[i];
    const e = h && this.elHalaman.get(h.id);
    if (e) this.ruang.scrollTop = e.el.offsetTop - 8;
  }
  cariAktifDariGulir() {
    if (!this.dok || this.dok.jumlah === 0) return;
    const tengah = this.ruang.scrollTop + this.ruang.clientHeight * 0.35;
    let terbaik = this.halamanAktif;
    for (const [, e] of this.elHalaman) {
      const atas = e.el.offsetTop, bawah = atas + e.el.offsetHeight;
      if (atas <= tengah && bawah >= tengah) { terbaik = parseInt(e.el.dataset.urutan, 10); break; }
    }
    if (terbaik !== this.halamanAktif) { this.halamanAktif = terbaik; this.tandaiAktif(); this.perbaruiStatus(); }
  }
  tandaiAktif() {
    for (const [, e] of this.elHalaman) e.el.classList.toggle("aktif", parseInt(e.el.dataset.urutan, 10) === this.halamanAktif);
  }

  perbaruiStatus() {
    if (!this.dok) return;
    const n = this.dok.jumlah;
    this.akar.querySelector(".status-kiri").textContent = `${this.dok.nama}  ·  Halaman ${n ? this.halamanAktif + 1 : 0} dari ${n}  ·  Zoom ${Math.round(this.zoom * 100)}%${this.dok.adaPerubahan ? "  ·  belum disimpan" : ""}`;
    this.perbaruiTombol();
  }
  // izin berkas dari pemiliknya (null = bebas)
  get bolehUbah() { const z = this.dok && this.dok.izin; return !z || z.editing; }
  get bolehTandatangan() { const z = this.dok && this.dok.izin; return !z || z.signing; }
  perbaruiTombol() {
    if (!this.dok) return;
    const set = (aksi, nonaktif) => { const b = this.akar.querySelector(`[data-aksi="${aksi}"]`); if (b) b.disabled = nonaktif; };
    set("urung", !this.dok.bisaUrung);
    set("ulang", !this.dok.bisaUlang);
    const kosong = this.dok.jumlah === 0;
    set("simpan", kosong);
    set("bagikan", kosong);
    ["putar", "pisah", "gabung", "hapus", "nomor", "teks", "gambar", "sandi", "kunci"].forEach((a) => set(a, kosong || !this.bolehUbah));
    ["ttd", "ttdotomatis"].forEach((a) => set(a, kosong || !this.bolehTandatangan));
    set("riwayat", kosong);
    for (const b of this.akar.querySelectorAll(".hal-tombol [data-hal='putar'], .hal-tombol [data-hal='hapus'], .hal-tombol [data-hal='pindah']")) b.disabled = !this.bolehUbah;
  }

  // ---------- riwayat perubahan ----------
  bukaRiwayat(buka) {
    const p = this.akar.querySelector(".panel-riwayat");
    p.hidden = buka === undefined ? !p.hidden : !buka;
    if (!p.hidden) { this.gambarRiwayat(); p.querySelector("[data-petugas]").value = this.app.petugas() || this.dok.petugas || ""; }
  }
  gambarRiwayat() {
    const p = this.akar.querySelector(".panel-riwayat");
    if (p.hidden || !this.dok) return;
    const d = p.querySelector(".riwayat-daftar");
    if (!this.dok.log.length) { d.innerHTML = `<div class="riwayat-kosong">Belum ada perubahan.</div>`; return; }
    d.innerHTML = this.dok.log.map((l) => `<div class="riwayat-item"><span class="riwayat-waktu">${esc(l.timestamp)}</span><div class="riwayat-aksi">${esc(l.action)}</div><div class="riwayat-user">${l.user ? "👤 " + esc(l.user) : "👤 <em>nama diisi saat menyimpan</em>"}</div><div class="riwayat-detail">${esc(l.details || "-")}</div></div>`).join("");
  }
}
