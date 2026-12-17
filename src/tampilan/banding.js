// Tampilan bandingkan: dokumen yang sama di panel kedua, digulir dan diperbesar sendiri, untuk membandingkan dua halaman
// yang berbeda saat mengoreksi. Hanya untuk dibaca; penyuntingan tetap di panel utama, dan hasilnya langsung tampak di sini.
// Di layar lebar panel ada di kanan, di HP di bawah (lihat gaya.css).
import { ikon } from "../ui/ikon.js";
import { gambarHalaman } from "../layanan/pdfjs.js";
import { ukuranTampil } from "../inti/geometri.js";
import { htmlLapisan } from "./editor.js";

const PX_PER_PT = 96 / 72;

export function htmlBanding() {
  const tombol = (aksi, ik, label) => `<button type="button" class="ikon-tombol kecil" data-banding="${aksi}" title="${label}" aria-label="${label}">${ik}</button>`;
  return `<aside class="panel-banding" hidden aria-label="Halaman pembanding">
    <header>
      ${tombol("sebelum", ikon("kiri"), "Halaman sebelumnya")}
      <label class="banding-nomor">Halaman <input type="number" min="1" step="1" inputmode="numeric" data-banding-halaman aria-label="Nomor halaman pembanding"> <span class="banding-jumlah"></span></label>
      ${tombol("sesudah", ikon("kanan"), "Halaman berikutnya")}
      <span class="banding-sela"></span>
      ${tombol("kecil", ikon("perkecil"), "Perkecil panel pembanding")}
      ${tombol("besar", ikon("perbesar"), "Perbesar panel pembanding")}
      ${tombol("lebar", ikon("pasLebar"), "Pas lebar panel pembanding")}
      ${tombol("tutup", ikon("tutup"), "Tutup pembanding")}
    </header>
    <div class="banding-ruang" tabindex="-1"><div class="banding-daftar"></div></div>
  </aside>`;
}

export class PanelBanding {
  constructor(akar, editor) {
    this.editor = editor;
    this.panel = akar.querySelector(".panel-banding");
    this.wadah = akar.querySelector(".ruang-wadah");
    this.akarEditor = akar.querySelector(".editor");
    this.ruang = this.panel.querySelector(".banding-ruang");
    this.daftar = this.panel.querySelector(".banding-daftar");
    this.isian = this.panel.querySelector("[data-banding-halaman]");
    this.halaman = 0; // indeks halaman yang sedang tampak
    this.zoom = 1;
    this.pas = true; // true = zoom mengikuti lebar panel
    this.el = new Map(); // id halaman -> { el, lembar, kanvas, lapisan, digambar, tugas, terlihat }
    this.amati = new IntersectionObserver((es) => this.saatTerlihat(es), { root: this.ruang, rootMargin: "600px 0px", threshold: [0, 0.01] });
    this.panel.querySelector("header").addEventListener("click", (e) => {
      const b = e.target.closest("[data-banding]");
      if (!b) return;
      ({ sebelum: () => this.ke(this.halaman - 1), sesudah: () => this.ke(this.halaman + 1), kecil: () => this.aturZoom(this.zoom / 1.2), besar: () => this.aturZoom(this.zoom * 1.2), lebar: () => this.pasLebar(), tutup: () => this.tutup(true) })[b.dataset.banding]();
    });
    const lompat = () => this.ke((parseInt(this.isian.value, 10) || 1) - 1);
    this.isian.addEventListener("change", lompat);
    this.isian.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); lompat(); } });
    this.ruang.addEventListener("scroll", () => this.cariHalaman(), { passive: true });
    let tunda = null;
    window.addEventListener("resize", () => { clearTimeout(tunda); tunda = setTimeout(() => { if (this.terbuka && this.pas) this.pasLebar(); }, 150); });
  }

  get terbuka() { return !this.panel.hidden; }
  get dok() { return this.editor.dok; }

  alih() { if (this.terbuka) this.tutup(true); else this.buka(); }

  buka() {
    if (!this.dok || !this.dok.jumlah) return;
    this.panel.hidden = false;
    this.wadah.classList.add("terbelah");
    this.akarEditor.classList.add("dibandingkan");
    this.editor.tandaiTombolAlat("banding", true);
    this.pas = true;
    this.susun();
    this.editor.pasLebar(); // panel utama menyempit
    this.pasLebar();
    this.ke(Math.min(this.editor.halamanAktif + 1, this.dok.jumlah - 1)); // mulai dari halaman berikutnya
  }

  // susunUlang: lebarkan lagi panel utama (tidak perlu saat dokumen diganti)
  tutup(susunUlang) {
    if (!this.terbuka) return;
    this.panel.hidden = true;
    this.wadah.classList.remove("terbelah");
    this.akarEditor.classList.remove("dibandingkan");
    this.editor.tandaiTombolAlat("banding", false);
    for (const [, e] of this.el) { this.amati.unobserve(e.el); if (e.tugas) { try { e.tugas.cancel(); } catch (x) { /* abaikan */ } } }
    this.el.clear();
    this.daftar.innerHTML = "";
    if (susunUlang) this.editor.pasLebar();
  }

  // dipanggil setiap dokumen berubah
  perbarui(jenis) {
    if (!this.terbuka || jenis === "log") return;
    if (!this.dok.jumlah) { this.tutup(true); return; }
    if (jenis === "struktur") this.susun();
    else this.gambarLapisan();
  }

  susun() {
    const ada = new Set();
    this.dok.halaman.forEach((h, i) => {
      ada.add(h.id);
      let e = this.el.get(h.id);
      if (!e) {
        const el = document.createElement("section");
        el.className = "banding-hal";
        el.dataset.id = h.id;
        el.innerHTML = `<div class="banding-label"></div><div class="lembar"><canvas aria-hidden="true"></canvas><div class="lapisan"></div><div class="memuat-halaman">Memuat…</div></div>`;
        e = { el, label: el.querySelector(".banding-label"), lembar: el.querySelector(".lembar"), kanvas: el.querySelector("canvas"), lapisan: el.querySelector(".lapisan"), digambar: "", tugas: null, terlihat: false };
        this.el.set(h.id, e);
        this.amati.observe(el);
      }
      e.el.dataset.urutan = String(i);
      e.label.textContent = "Halaman " + (i + 1);
      this.aturUkuran(h, e);
      this.daftar.appendChild(e.el);
    });
    for (const [id, e] of this.el) if (!ada.has(id)) { this.amati.unobserve(e.el); e.el.remove(); this.el.delete(id); }
    this.isian.max = String(this.dok.jumlah);
    this.panel.querySelector(".banding-jumlah").textContent = "dari " + this.dok.jumlah;
    this.halaman = Math.min(this.halaman, this.dok.jumlah - 1);
    this.gambarLapisan();
  }

  aturUkuran(h, e) {
    const t = ukuranTampil(h.box, this.dok.sudut(h));
    const s = this.zoom * PX_PER_PT;
    e.lembar.style.width = Math.round(t.w * s) + "px";
    e.lembar.style.height = Math.round(t.h * s) + "px";
    if (e.terlihat) this.gambar(h, e);
  }

  saatTerlihat(entri) {
    for (const en of entri) {
      const e = this.el.get(en.target.dataset.id);
      const h = e && this.dok.halaman.find((x) => x.id === en.target.dataset.id);
      if (!h) continue;
      e.terlihat = en.isIntersecting;
      if (e.terlihat) this.gambar(h, e);
      else if (e.digambar) { if (e.tugas) { try { e.tugas.cancel(); } catch (x) { /* abaikan */ } } e.kanvas.width = 1; e.kanvas.height = 1; e.digambar = ""; e.lembar.classList.remove("siap"); }
    }
  }

  async gambar(h, e) {
    const skala = this.zoom * PX_PER_PT, sudut = this.dok.sudut(h);
    const kunci = skala.toFixed(3) + "|" + sudut;
    if (e.digambar === kunci) return;
    e.digambar = kunci;
    if (e.tugas) { try { e.tugas.cancel(); } catch (x) { /* abaikan */ } }
    try {
      const pdf = await this.editor.app.pdfSumber(h.sumber);
      const hal = await pdf.getPage(h.indeks + 1);
      if (e.digambar !== kunci) return;
      e.tugas = gambarHalaman(hal, e.kanvas, skala, sudut);
      await e.tugas.promise;
      e.lembar.classList.add("siap");
    } catch (err) {
      if (err && err.name === "RenderingCancelledException") return;
      e.digambar = "";
      e.lembar.querySelector(".memuat-halaman").textContent = "Halaman tidak bisa ditampilkan";
      console.error(err);
    }
  }

  gambarLapisan() {
    const ukur = document.createElement("canvas").getContext("2d");
    const s = this.zoom * PX_PER_PT;
    this.dok.halaman.forEach((h, i) => {
      const e = this.el.get(h.id);
      if (e) e.lapisan.innerHTML = htmlLapisan(this.dok, i, s, ukur, { interaktif: false });
    });
  }

  aturZoom(z, otomatis) {
    this.pas = !!otomatis;
    this.zoom = Math.max(0.2, Math.min(4, z));
    const i = this.halaman;
    this.dok.halaman.forEach((h) => { const e = this.el.get(h.id); if (e) this.aturUkuran(h, e); });
    this.gambarLapisan();
    this.ke(i);
  }

  pasLebar() {
    const h = this.dok && this.dok.halaman[this.halaman];
    if (!h) return;
    const t = ukuranTampil(h.box, this.dok.sudut(h));
    this.aturZoom(Math.min(2, (this.ruang.clientWidth - (window.innerWidth < 700 ? 16 : 32)) / (t.w * PX_PER_PT)), true);
  }

  ke(i) {
    this.halaman = Math.max(0, Math.min(this.dok.jumlah - 1, i));
    const e = this.el.get(this.dok.halaman[this.halaman].id);
    if (e) this.ruang.scrollTop = e.el.offsetTop - 8;
    this.isian.value = String(this.halaman + 1);
  }

  cariHalaman() {
    const tengah = this.ruang.scrollTop + this.ruang.clientHeight * 0.35;
    for (const [, e] of this.el) {
      if (e.el.offsetTop <= tengah && e.el.offsetTop + e.el.offsetHeight >= tengah) {
        const i = parseInt(e.el.dataset.urutan, 10);
        if (i !== this.halaman && document.activeElement !== this.isian) { this.halaman = i; this.isian.value = String(i + 1); }
        break;
      }
    }
  }
}
