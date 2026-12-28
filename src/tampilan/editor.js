// Layar penyunting: bilah alat, halaman bergulir, tanda tangan/teks/gambar yang bisa digeser, tanda koreksi (coret, garis
// bawah, stabilo), tampilan bandingkan dua halaman, zoom, dan bilah status.
import { ikon } from "../ui/ikon.js";
import { esc, toast } from "../ui/dialog.js";
import { gambarHalaman, pdfjsLib } from "../layanan/pdfjs.js";
import { ukuranTampil } from "../inti/geometri.js";
import { letakNomor, DASAR_TEKS } from "../inti/buatpdf.js";
import { berlakuUntuk, letakWatermark } from "../inti/watermark.js";
import { bersihkanPotong } from "../inti/potong.js";
import { ALAT_TANDA, adalahTanda, TEBAL_GARIS } from "../inti/tanda.js";
import { ALAT_BENTUK, adalahBentuk, buatBentuk, svgBentuk, warnaAman, WARNA_BENTUK, TEBAL_BAWAAN, PILIHAN_TEBAL } from "../inti/bentuk.js";
import { KELUARGA_HURUF, keluargaAman, gayaHuruf } from "../inti/huruf.js";
import { PanelBanding, htmlBanding } from "./banding.js";

const PX_PER_PT = 96 / 72;
const ZOOM_MIN = 0.25, ZOOM_MAKS = 4;

const ALAT = [
  ["Berkas", [["beranda", "beranda", "Beranda"], ["buka", "buka", "Buka"], ["simpan", "simpan", "Simpan"], ["bagikan", "bagikan", "Bagikan"], ["urung", "urung", "Urungkan"], ["ulang", "ulang", "Ulangi"], ["riwayat", "riwayat", "Riwayat"], ["metadata", "metadata", "Metadata"]]],
  ["Halaman", [["putar", "putar", "Putar"], ["pisah", "pisah", "Pisah"], ["gabung", "gabung", "Gabung"], ["hapus", "hapus", "Hapus"], ["nomor", "nomor", "Nomor"], ["watermark", "watermark", "Watermark"], ["potong", "potong", "Potong"], ["ukuran", "ukuran", "Ukuran"], ["banding", "banding", "Bandingkan"]]],
  ["Penyunting", [["ttd", "ttd", "Tanda Tangan"], ["ttdotomatis", "ttdOtomatis", "TTD Otomatis"], ["teks", "teks", "Teks"], ["formulir", "formulir", "Formulir"], ["gambar", "gambar", "Gambar"], ["koreksi", "coret", "Koreksi"], ["bentuk", "bentuk", "Gambar Bebas"]]],
  ["Keamanan", [["sensor", "sensor", "Sensor"], ["sandi", "kunciSandi", "Password"], ["kunci", "gembok", "Kunci"]]],
];

// Area yang akan dipotong (Crop): bayangan di luar area dan garis putus-putus di tepinya. Hanya pratinjau; PDF dipotong saat dibuat.
export function htmlPotong(h) {
  const p = bersihkanPotong(h && h.potong);
  if (!p) return "";
  const pct = (x) => (x * 100).toFixed(3) + "%";
  const sisi = (gaya) => `<div class="potong-bayang" style="${gaya}"></div>`;
  return `<div class="potong-lapisan" aria-hidden="true">${sisi(`left:0;top:0;width:100%;height:${pct(p.t)}`)}${sisi(`left:0;bottom:0;width:100%;height:${pct(p.b)}`)}${sisi(`left:0;top:${pct(p.t)};width:${pct(p.l)};bottom:${pct(p.b)}`)}${sisi(`right:0;top:${pct(p.t)};width:${pct(p.r)};bottom:${pct(p.b)}`)}<div class="potong-tepi" style="left:${pct(p.l)};top:${pct(p.t)};right:${pct(p.r)};bottom:${pct(p.b)}"></div></div>`;
}

// Watermark satu halaman (teks atau gambar, satu atau banyak salinan) untuk pratinjau di layar. t = ukuran tampilan dalam poin,
// s = piksel per poin. Posisinya dari letakWatermark(), jadi sama dengan PDF hasil.
export function htmlWatermark(dok, i, s, ukur, t) {
  const w = dok.watermark;
  if (!w || !berlakuUntuk(w, dok.halaman[i])) return "";
  const pos = (l) => `left:${(l.pu * 100).toFixed(3)}%;top:${(l.pv * 100).toFixed(3)}%;opacity:${w.kepekatan};transform:translate(-50%,-50%) rotate(${-l.sudut}deg);`;
  if (w.jenis === "gambar") {
    const g = dok.gambar.get(w.gambar);
    if (!g) return "";
    const lebar = w.skala * t.w, tinggi = lebar * (g.tinggi / g.lebar);
    return letakWatermark(w, t, lebar, tinggi, [lebar / 2, tinggi / 2]).map((l) => `<img class="watermark-halaman" src="${g.url}" alt="" draggable="false" style="${pos(l)}width:${(w.skala * 100).toFixed(3)}%">`).join("");
  }
  if (!w.teks) return "";
  ukur.font = `bold ${w.ukuran}px Helvetica, Arial, sans-serif`;
  const lebar = ukur.measureText(w.teks).width;
  return letakWatermark(w, t, lebar, w.ukuran, [lebar / 2, w.ukuran * 0.36]).map((l) => `<div class="watermark-halaman" style="${pos(l)}font-size:${(w.ukuran * s).toFixed(2)}px;color:${esc(w.warna)}">${esc(w.teks)}</div>`).join("");
}

// Isi lapisan satu halaman (tempelan + nomor halaman). interaktif = false untuk panel bandingkan: tanpa pegangan dan tanpa
// data-tempel, supaya pencarian elemen di penyunting tidak mengenai salinannya.
export function htmlLapisan(dok, i, s, ukur, { terpilih = null, interaktif = true } = {}) {
  const h = dok.halaman[i];
  const t = ukuranTampil(h.box, dok.sudut(h));
  const bagian = [];
  for (const tp of h.tempelan) {
    const pilih = interaktif && tp.id === terpilih ? " terpilih" : "";
    const id = interaktif ? ` data-tempel="${tp.id}"` : "";
    const pegangan = interaktif ? `<span class="pegangan" data-pegangan="1" aria-hidden="true"></span>` : "";
    const pos = `left:${(tp.u * 100).toFixed(4)}%;top:${(tp.v * 100).toFixed(4)}%;`;
    const kotak = () => `${pos}width:${(tp.w * 100).toFixed(4)}%;height:${(tp.h * 100).toFixed(4)}%;`;
    if (tp.jenis === "gambar") {
      const g = dok.gambar.get(tp.gambar);
      bagian.push(`<div class="tempel gambar${pilih}"${id} style="${kotak()}"><img src="${g ? g.url : ""}" alt="" draggable="false">${pegangan}</div>`);
    } else if (tp.jenis === "teks") {
      const px = (tp.ukuran || 12) * s;
      // garis dasar tiap huruf di layar sudah dipakai sebagai dasarTeks() saat PDF dibuat, jadi tidak perlu digeser
      bagian.push(`<div class="tempel teks${pilih}"${id} style="${pos}font-size:${px.toFixed(2)}px;color:${esc(tp.warna || "#000000")};${gayaHuruf(tp)}"><div class="teks-isi">${esc(tp.teks || "")}</div></div>`);
    } else if (adalahBentuk(tp)) {
      bagian.push(`<div class="tempel bentuk ${tp.jenis}${pilih}"${id} style="${kotak()}">${svgBentuk(tp, t, s)}${pegangan}</div>`);
    } else if (tp.jenis === "sensor") {
      bagian.push(`<div class="tempel sensor${pilih}"${id} style="${kotak()}">${pegangan}</div>`);
    } else if (adalahTanda(tp)) {
      bagian.push(`<div class="tempel tanda ${tp.jenis} arah-${tp.arah || 0}${pilih}"${id} style="${kotak()}--warna:${esc(tp.warna || ALAT_TANDA[tp.jenis].warna)};--tebal:${Math.max(1, TEBAL_GARIS * s).toFixed(2)}px">${pegangan}</div>`);
    }
  }
  const teksNomor = dok.teksNomor(i);
  if (teksNomor) {
    const ukuran = dok.nomor.ukuran || 9;
    ukur.font = ukuran + "px Helvetica, Arial, sans-serif";
    const lebar = ukur.measureText(teksNomor).width;
    const l = letakNomor(dok.nomor.posisi, lebar, ukuran, t);
    const atas = (l.v * t.h - DASAR_TEKS * ukuran) * s;
    bagian.push(`<div class="nomor-halaman" style="left:${(l.u * t.w * s).toFixed(2)}px;top:${atas.toFixed(2)}px;font-size:${(ukuran * s).toFixed(2)}px">${esc(teksNomor)}</div>`);
  }
  bagian.push(htmlWatermark(dok, i, s, ukur, t));
  bagian.push(htmlPotong(h));
  return bagian.join("");
}

// bilah kecil yang muncul selama mode koreksi
function htmlBilahKoreksi() {
  return `<div class="bilah-koreksi" data-bilah="tanda" role="toolbar" aria-label="Alat koreksi" hidden>
    ${Object.entries(ALAT_TANDA).map(([k, a]) => `<button type="button" class="tombol kecil" data-tanda="${k}" aria-pressed="false" aria-label="${a.nama}" title="${a.nama}">${ikon(k === "garisbawah" ? "garisBawah" : k)}<span>${a.nama}</span></button>`).join("")}
    <label class="warna-koreksi" data-info="koreksi-warna" data-info-letak="sebaris"><input type="color" data-warna aria-label="Warna tanda"></label>
    <button type="button" class="tombol kecil utama" data-tanda="selesai">Selesai</button></div>`;
}

// bilah kecil selama mode sensor permanen
function htmlBilahSensor() {
  return `<div class="bilah-koreksi bilah-sensor" data-bilah="sensor" role="toolbar" aria-label="Sensor permanen" hidden>
    <span class="bantu-sensor" data-info="sensor-bilah" data-info-letak="sebaris">Seret di halaman untuk menutup bagian yang disensor</span>
    <button type="button" class="tombol kecil utama" data-sensor="selesai">Selesai</button></div>`;
}

// bilah kecil untuk gambar bebas (pena, garis, panah, kotak, elips)
function htmlBilahBentuk() {
  const ikonAlat = { pena: "pena", garis: "garisLurus", panah: "panah", kotak: "kotak", elips: "elips" };
  return `<div class="bilah-koreksi bilah-bentuk" data-bilah="bentuk" role="toolbar" aria-label="Alat gambar bebas" hidden>
    ${Object.entries(ALAT_BENTUK).map(([k, a]) => `<button type="button" class="tombol kecil" data-bentuk="${k}" aria-pressed="false" aria-label="${a.nama}" title="${a.nama}">${ikon(ikonAlat[k])}<span>${a.nama}</span></button>`).join("")}
    <label class="warna-koreksi" data-info="bentuk-warna" data-info-letak="sebaris"><input type="color" data-bentuk-warna aria-label="Warna garis"></label>
    <label class="mini" data-info="bentuk-tebal" data-info-letak="sebaris"><select data-bentuk-tebal aria-label="Tebal garis">${PILIHAN_TEBAL.map(([n, l]) => `<option value="${n}">${l}</option>`).join("")}</select></label>
    <button type="button" class="tombol kecil utama" data-bentuk="selesai">Selesai</button></div>`;
}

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
      ${htmlBanding()}
      ${htmlBilahKoreksi()}
      ${htmlBilahBentuk()}
      ${htmlBilahSensor()}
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
    this.mode = null; // null, atau "coret" | "garisbawah" | "stabilo" | "pena" | "garis" | "panah" | "kotak" | "elips"
    this.warnaTanda = Object.fromEntries(Object.entries(ALAT_TANDA).map(([k, a]) => [k, a.warna]));
    this.alatTerakhir = "coret";
    this.bentukTerakhir = "pena";
    this.warnaBentuk = WARNA_BENTUK;
    this.tebalBentuk = TEBAL_BAWAAN;
    this.ruang = akar.querySelector(".ruang");
    this.daftar = akar.querySelector(".daftar-halaman");
    this.amati = new IntersectionObserver((es) => this.saatTerlihat(es), { root: this.ruang, rootMargin: "800px 0px", threshold: [0, 0.01] });
    this.pasangPeristiwa();
    this.banding = new PanelBanding(akar, this);
  }

  // ---------- memasang dokumen ----------
  pasang(dok) {
    if (this.lepas) this.lepas();
    this.dok = dok;
    this.halamanAktif = 0;
    this.terpilih = null;
    this.aturMode(null);
    this.banding.tutup();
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
      this.banding.perbarui(jenis);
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
      if (e.sumber !== undefined && e.sumber !== h.sumber) { // berkas sumbernya diganti (mis. Isi Formulir): gambar ulang halaman ini
        e.digambar = null;
        this.amati.unobserve(e.el); this.amati.observe(e.el); // pengamat memanggil ulang bila halaman sedang terlihat
      }
      e.sumber = h.sumber;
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
    const kunci = this.skala().toFixed(3) + "|" + sudut + "|" + h.sumber;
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
      if (e) e.lapisan.innerHTML = htmlLapisan(this.dok, i, s, ukur, { terpilih: this.terpilih });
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
      const salin = `<button type="button" class="tombol kecil" data-tempel-aksi="salin" data-info="tempelan-salin">${ikon("salin")}<span>Salin ke halaman lain</span></button>`;
      const warna = `<label class="mini" data-info="tempelan-warna">Warna <input type="color" value="${esc(t.warna || "#000000")}" data-ubah="warna"></label>`;
      const huruf = `<label class="mini" data-info="tempelan-huruf">Huruf <select data-ubah="font">${Object.entries(KELUARGA_HURUF).map(([k, f]) => `<option value="${k}"${keluargaAman(t.font) === k ? " selected" : ""}>${f.nama}</option>`).join("")}</select></label>`
        + `<label class="mini gaya-huruf tebal" title="Tebal" data-info="tempelan-gaya"><input type="checkbox" data-ubah="tebal"${t.tebal ? " checked" : ""} aria-label="Tebal"><span>B</span></label>`
        + `<label class="mini gaya-huruf miring" title="Miring" data-info="tempelan-gaya"><input type="checkbox" data-ubah="miring"${t.miring ? " checked" : ""} aria-label="Miring"><span>I</span></label>`;
      const tebalGaris = `<label class="mini" data-info="bentuk-tebal">Tebal <select data-ubah="tebalGaris">${PILIHAN_TEBAL.map(([n, l]) => `<option value="${n}"${Math.abs((t.tebalGaris || TEBAL_BAWAAN) - n) < 0.01 ? " selected" : ""}>${l}</option>`).join("")}</select></label>`;
      bilah.innerHTML = (t.jenis === "teks"
        ? `<label class="mini" data-info="tempelan-ukuran">Ukuran <input type="number" min="4" max="96" step="1" value="${t.ukuran || 12}" data-ubah="ukuran"></label>${huruf}${warna}${salin}`
        : t.jenis === "sensor" ? ""
        : adalahBentuk(t) ? `${warna}${tebalGaris}`
        : adalahTanda(t) ? warna : salin)
        + `<button type="button" class="tombol kecil bahaya" data-tempel-aksi="hapus" data-info="tempelan-hapus">${ikon("hapus")}<span>Hapus</span></button>`;
      bilah.addEventListener("pointerdown", (ev) => ev.stopPropagation());
      bilah.addEventListener("change", (ev) => {
        const k = ev.target.dataset.ubah;
        if (!k) return;
        let nilai = ev.target.type === "checkbox" ? ev.target.checked : ev.target.value;
        if (k === "ukuran") nilai = Math.max(4, Math.min(96, parseFloat(nilai) || 12));
        if (k === "tebalGaris") nilai = Number(nilai) || TEBAL_BAWAAN;
        if (k === "warna" && adalahBentuk(t)) nilai = warnaAman(nilai);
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
    this.akar.querySelector('[data-bilah="tanda"]').addEventListener("click", (e) => {
      const b = e.target.closest("[data-tanda]");
      if (b) this.aturMode(b.dataset.tanda === "selesai" ? null : b.dataset.tanda);
    });
    this.akar.querySelector('[data-bilah="tanda"] [data-warna]').addEventListener("input", (e) => { if (this.mode && !this.modeBentuk) this.warnaTanda[this.mode] = e.target.value; });
    const bilahBentuk = this.akar.querySelector('[data-bilah="bentuk"]');
    bilahBentuk.addEventListener("click", (e) => {
      const b = e.target.closest("[data-bentuk]");
      if (b) this.aturMode(b.dataset.bentuk === "selesai" ? null : b.dataset.bentuk);
    });
    this.akar.querySelector('[data-bilah="sensor"]').addEventListener("click", (e) => { if (e.target.closest('[data-sensor="selesai"]')) this.aturMode(null); });
    bilahBentuk.querySelector("[data-bentuk-warna]").addEventListener("input", (e) => { this.warnaBentuk = e.target.value; });
    bilahBentuk.querySelector("[data-bentuk-tebal]").addEventListener("change", (e) => { this.tebalBentuk = Number(e.target.value) || TEBAL_BAWAAN; });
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
    if (nyala) this.aturMode(null);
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

  // ---------- tanda koreksi ----------
  get modeBentuk() { return !!this.mode && Object.prototype.hasOwnProperty.call(ALAT_BENTUK, this.mode); }
  get modeSensor() { return this.mode === "sensor"; }
  get modeTanda() { return !!this.mode && !this.modeBentuk && !this.modeSensor; }
  aturMode(mode) {
    if (mode && !this.bolehUbah) mode = null;
    this.mode = mode;
    const bentuk = this.modeBentuk;
    if (mode) { if (bentuk) this.bentukTerakhir = mode; else this.alatTerakhir = mode; this.aturPan(false); this.pilihTempelan(null); }
    this.ruang.classList.toggle("koreksi", !!mode);
    const sensor = this.modeSensor;
    this.ruang.classList.toggle("gambar-bebas", bentuk || sensor); // sentuhan jari dipakai menggambar, bukan menggulir
    this.ruang.classList.toggle("sensor-aktif", sensor);
    this.akar.querySelector('[data-bilah="sensor"]').hidden = !sensor;
    const bilah = this.akar.querySelector('[data-bilah="tanda"]');
    bilah.hidden = !this.modeTanda;
    for (const b of bilah.querySelectorAll("[data-tanda]:not([data-tanda='selesai'])")) b.setAttribute("aria-pressed", String(b.dataset.tanda === mode));
    if (this.modeTanda) bilah.querySelector("[data-warna]").value = this.warnaTanda[mode];
    const bilahB = this.akar.querySelector('[data-bilah="bentuk"]');
    bilahB.hidden = !bentuk;
    for (const b of bilahB.querySelectorAll("[data-bentuk]:not([data-bentuk='selesai'])")) b.setAttribute("aria-pressed", String(b.dataset.bentuk === mode));
    if (bentuk) { bilahB.querySelector("[data-bentuk-warna]").value = this.warnaBentuk; bilahB.querySelector("[data-bentuk-tebal]").value = String(this.tebalBentuk); }
    this.tandaiTombolAlat("koreksi", this.modeTanda);
    this.tandaiTombolAlat("bentuk", bentuk);
    this.tandaiTombolAlat("sensor", sensor);
  }
  // tombol Koreksi dan Gambar Bebas di bilah alat: nyalakan alat terakhir, atau matikan bila kelompoknya sedang aktif
  alihKoreksi() { this.aturMode(this.modeTanda ? null : this.alatTerakhir); }
  alihBentuk() { this.aturMode(this.modeBentuk ? null : this.bentukTerakhir); }
  alihSensor() { this.aturMode(this.modeSensor ? null : "sensor"); }
  tandaiTombolAlat(aksi, nyala) {
    const b = this.akar.querySelector(`[data-aksi="${aksi}"]`);
    if (b) { b.setAttribute("aria-pressed", String(nyala)); b.classList.toggle("nyala", nyala); }
  }

  // Menyeret di atas halaman membuat tanda. Sentuhan tegak tetap menggulir (touch-action: pan-y): peramban lalu
  // mengirim pointercancel dan goresan dibatalkan.
  mulaiTanda(e, lembar) {
    if (e.button !== 0) return;
    e.preventDefault();
    const hal = lembar.closest(".hal");
    const i = parseInt(hal.dataset.urutan, 10);
    const jenis = this.mode;
    const r = lembar.getBoundingClientRect();
    const titik = (ev) => [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))];
    const [x0, y0] = titik(e);
    let x1 = x0, y1 = y0;
    const bayang = document.createElement("div");
    bayang.className = `tempel tanda ${jenis} arah-0 bayang`;
    bayang.style.setProperty("--warna", this.warnaTanda[jenis]);
    bayang.style.setProperty("--tebal", Math.max(1, TEBAL_GARIS * this.skala()) + "px");
    lembar.appendChild(bayang);
    try { lembar.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
    const gambar = () => {
      const kotak = this.kotakTanda(jenis, this.dok.halaman[i], x0, y0, x1, y1, null);
      Object.assign(bayang.style, { left: kotak.u * 100 + "%", top: kotak.v * 100 + "%", width: kotak.w * 100 + "%", height: kotak.h * 100 + "%" });
    };
    const gerak = (ev) => { [x1, y1] = titik(ev); gambar(); };
    const lepas = () => { lembar.removeEventListener("pointermove", gerak); lembar.removeEventListener("pointerup", selesai); lembar.removeEventListener("pointercancel", batal); };
    const batal = () => { lepas(); bayang.remove(); };
    const selesai = async (ev) => {
      [x1, y1] = titik(ev);
      lepas();
      const pendek = Math.abs(x1 - x0) * r.width < 6;
      if (pendek) { // ketukan: pilih tanda yang ada di titik itu
        bayang.remove();
        const kena = [...lembar.querySelectorAll(".lapisan .tempel.tanda")].reverse().find((el) => { const k = el.getBoundingClientRect(); return ev.clientX >= k.left && ev.clientX <= k.right && ev.clientY >= k.top - 3 && ev.clientY <= k.bottom + 3; });
        if (kena) { this.aturMode(null); this.pilihTempelan(kena.dataset.tempel); }
        return;
      }
      const h = this.dok.halaman[i];
      let baris = null;
      try { baris = await this.cariBaris(h, x0, y0, x1); } catch (x) { console.warn("[LUNPIA] baris teks tidak terbaca", x); }
      bayang.remove();
      if (this.dok.halaman[i] !== h) return; // dokumen berubah selagi teks dibaca
      const kotak = this.kotakTanda(jenis, h, x0, y0, x1, y1, baris);
      this.dok.tambahTempelan(i, Object.assign({ jenis, warna: this.warnaTanda[jenis], arah: 0 }, kotak), false, { aksi: ALAT_TANDA[jenis].riwayat, detail: `Halaman ${i + 1}` });
    };
    lembar.addEventListener("pointermove", gerak);
    lembar.addEventListener("pointerup", selesai);
    lembar.addEventListener("pointercancel", batal);
    gambar();
  }

  // Menyeret di atas halaman menggambar pena, garis, panah, kotak, atau elips. Pena mengikuti seluruh goresan; bentuk lain
  // hanya memakai titik awal dan titik akhir. Ketukan pendek di atas gambar yang sudah ada memilihnya.
  mulaiBentuk(e, lembar) {
    if (e.button !== 0) return;
    e.preventDefault();
    const hal = lembar.closest(".hal");
    const i = parseInt(hal.dataset.urutan, 10);
    const h = this.dok.halaman[i];
    const jenis = this.mode;
    const sasaran = e.target.closest(".tempel.bentuk");
    const r = lembar.getBoundingClientRect();
    const t = this.tampilDari(h);
    const titikPt = (ev) => [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * t.w, Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)) * t.h];
    const titik = [titikPt(e)];
    const tebal = this.tebalBentuk, warna = this.warnaBentuk;
    const bayang = document.createElement("div");
    bayang.className = "tempel bentuk bayang";
    lembar.appendChild(bayang);
    try { lembar.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
    const gambar = () => {
      const b = buatBentuk(jenis, titik, tebal, warna, t);
      if (!b) { bayang.innerHTML = ""; return; }
      Object.assign(bayang.style, { left: b.u * 100 + "%", top: b.v * 100 + "%", width: b.w * 100 + "%", height: b.h * 100 + "%" });
      bayang.innerHTML = svgBentuk(b, t, this.skala());
    };
    const gerak = (ev) => {
      const p = titikPt(ev);
      if (jenis === "pena") titik.push(p); else titik[1] = p;
      gambar();
    };
    const lepas = () => { lembar.removeEventListener("pointermove", gerak); lembar.removeEventListener("pointerup", selesai); lembar.removeEventListener("pointercancel", batal); };
    const batal = () => { lepas(); bayang.remove(); };
    const selesai = (ev) => {
      lepas();
      bayang.remove();
      const p = titikPt(ev);
      if (jenis === "pena") titik.push(p); else titik[1] = p;
      const panjang = Math.hypot((p[0] - titik[0][0]) * this.skala(), (p[1] - titik[0][1]) * this.skala());
      if (panjang < 4 && titik.length < 3) { // ketukan: pilih gambar yang ada di titik itu
        if (sasaran) { this.aturMode(null); this.pilihTempelan(sasaran.dataset.tempel); }
        return;
      }
      if (this.dok.halaman[i] !== h) return;
      const b = buatBentuk(jenis, titik, tebal, warna, t);
      if (!b) return;
      this.dok.tambahTempelan(i, b, false, { aksi: ALAT_BENTUK[jenis].riwayat, detail: `Halaman ${i + 1}` });
    };
    lembar.addEventListener("pointermove", gerak);
    lembar.addEventListener("pointerup", selesai);
    lembar.addEventListener("pointercancel", batal);
  }

  // Menyeret di atas halaman menggambar kotak sensor (hitam pekat). Ketukan pendek di atas kotak yang ada memilihnya.
  mulaiSensor(e, lembar) {
    if (e.button !== 0) return;
    e.preventDefault();
    const hal = lembar.closest(".hal");
    const i = parseInt(hal.dataset.urutan, 10);
    const h = this.dok.halaman[i];
    const sasaran = e.target.closest(".tempel.sensor");
    const r = lembar.getBoundingClientRect();
    const titik = (ev) => [Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))];
    const [x0, y0] = titik(e);
    let x1 = x0, y1 = y0;
    const bayang = document.createElement("div");
    bayang.className = "tempel sensor bayang";
    lembar.appendChild(bayang);
    try { lembar.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
    const kotak = () => ({ u: Math.min(x0, x1), v: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) });
    const gambar = () => { const k = kotak(); Object.assign(bayang.style, { left: k.u * 100 + "%", top: k.v * 100 + "%", width: k.w * 100 + "%", height: k.h * 100 + "%" }); };
    const gerak = (ev) => { [x1, y1] = titik(ev); gambar(); };
    const lepas = () => { lembar.removeEventListener("pointermove", gerak); lembar.removeEventListener("pointerup", selesai); lembar.removeEventListener("pointercancel", batal); };
    const batal = () => { lepas(); bayang.remove(); };
    const selesai = (ev) => {
      [x1, y1] = titik(ev);
      lepas();
      bayang.remove();
      const k = kotak();
      if (k.w * r.width < 6 || k.h * r.height < 6) { // ketukan atau goresan terlalu kecil
        if (sasaran) { this.aturMode(null); this.pilihTempelan(sasaran.dataset.tempel); }
        return;
      }
      if (this.dok.halaman[i] !== h) return;
      this.dok.tambahTempelan(i, Object.assign({ jenis: "sensor" }, k), false, { aksi: "Sensor Permanen", detail: `Halaman ${i + 1}` });
    };
    lembar.addEventListener("pointermove", gerak);
    lembar.addEventListener("pointerup", selesai);
    lembar.addEventListener("pointercancel", batal);
    gambar();
  }

  // Kotak tanda dari goresan (pecahan halaman). baris = { dasar, ukuran } dalam poin bila goresan mengenai baris teks,
  // sehingga garisnya rapi mengikuti tulisan; bila tidak (mis. hasil pindai), mengikuti letak goresan.
  kotakTanda(jenis, h, x0, y0, x1, y1, baris) {
    const t = this.tampilDari(h);
    const u = Math.min(x0, x1), w = Math.max(0.004, Math.abs(x1 - x0));
    let atas, tinggi; // dalam poin
    if (jenis === "stabilo") {
      const seret = Math.abs(y1 - y0) * t.h;
      if (seret > (baris ? baris.ukuran : 14)) { atas = Math.min(y0, y1) * t.h; tinggi = seret; } // blok beberapa baris
      else if (baris) { atas = baris.dasar - baris.ukuran * 0.88; tinggi = baris.ukuran * 1.14; }
      else { atas = y0 * t.h - 6; tinggi = 12; }
    } else if (jenis === "coret") {
      tinggi = 10;
      atas = (baris ? baris.dasar - baris.ukuran * 0.3 : y0 * t.h) - tinggi / 2;
    } else {
      tinggi = 6;
      atas = (baris ? baris.dasar + baris.ukuran * 0.14 : y0 * t.h) - tinggi;
    }
    const tinggiPecahan = tinggi / t.h;
    return { u, v: Math.max(0, Math.min(1 - tinggiPecahan, atas / t.h)), w: Math.min(w, 1 - u), h: tinggiPecahan };
  }

  // Baris teks PDF di bawah awal goresan (hanya teks yang terbaca mendatar di tampilan sekarang)
  async cariBaris(h, x0, y0, x1) {
    const pdf = await this.app.pdfSumber(h.sumber);
    const hal = await pdf.getPage(h.indeks + 1);
    const vp = hal.getViewport({ scale: 1, rotation: this.dok.sudut(h) });
    const kiri = Math.min(x0, x1) * vp.width, kanan = Math.max(x0, x1) * vp.width, y = y0 * vp.height;
    let terbaik = null;
    for (const item of (await hal.getTextContent()).items) {
      if (!item.str || !item.str.trim()) continue;
      const m = pdfjsLib.Util.transform(vp.transform, item.transform);
      if (Math.abs(m[1]) > 0.01 || m[0] <= 0) continue;
      const ukuran = Math.hypot(m[2], m[3]), dasar = m[5];
      if (y < dasar - ukuran * 1.15 || y > dasar + ukuran * 0.4 || kanan < m[4] || kiri > m[4] + item.width) continue;
      const jauh = Math.abs(y - (dasar - ukuran * 0.35));
      if (!terbaik || jauh < terbaik.jauh) terbaik = { dasar, ukuran, jauh };
    }
    return terbaik;
  }

  mulaiGeser(e) {
    if (this.pan) { this.mulaiPan(e); return; }
    if (this.mode) { const lembar = e.target.closest(".lembar"); if (lembar) (this.modeSensor ? this.mulaiSensor(e, lembar) : this.modeBentuk ? this.mulaiBentuk(e, lembar) : this.mulaiTanda(e, lembar)); return; }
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
      if (ubahUkuran && adalahBentuk(t)) { // gambar bebas: lebar dan tinggi bebas, bentuknya ikut menyesuaikan
        t.w = Math.max(0.01, Math.min(1 - t.u, awal.w + du)); elT.style.width = t.w * 100 + "%";
        t.h = Math.max(0.006, Math.min(1 - t.v, awal.h + dv)); elT.style.height = t.h * 100 + "%";
        elT.querySelector("svg").outerHTML = svgBentuk(t, this.tampilDari(this.dok.halaman[c.halaman]), this.skala());
      } else if (ubahUkuran && t.jenis === "sensor") { // sensor: lebar dan tinggi bebas
        t.w = Math.max(0.01, Math.min(1 - t.u, awal.w + du)); elT.style.width = t.w * 100 + "%";
        t.h = Math.max(0.006, Math.min(1 - t.v, awal.h + dv)); elT.style.height = t.h * 100 + "%";
      } else if (ubahUkuran && adalahTanda(t)) {
        const tegak = (t.arah || 0) % 180 !== 0, blok = t.jenis === "stabilo";
        if (blok || !tegak) { t.w = Math.max(0.01, Math.min(1 - t.u, awal.w + du)); elT.style.width = t.w * 100 + "%"; }
        if (blok || tegak) { t.h = Math.max(0.006, Math.min(1 - t.v, awal.h + dv)); elT.style.height = t.h * 100 + "%"; }
      } else if (ubahUkuran) {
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
    ["putar", "pisah", "gabung", "hapus", "nomor", "watermark", "potong", "ukuran", "metadata", "teks", "gambar", "sensor", "sandi", "kunci"].forEach((a) => set(a, kosong || !this.bolehUbah));
    ["ttd", "ttdotomatis"].forEach((a) => set(a, kosong || !this.bolehTandatangan));
    set("formulir", kosong || !(!this.dok.izin || this.dok.izin.filling_forms || this.dok.izin.editing));
    set("koreksi", kosong || !this.bolehUbah);
    set("bentuk", kosong || !this.bolehUbah);
    set("banding", kosong);
    if (this.mode && (kosong || !this.bolehUbah)) this.aturMode(null);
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
