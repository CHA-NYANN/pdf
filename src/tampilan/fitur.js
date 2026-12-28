// Dialog untuk setiap fitur: putar, pisah, gabung, nomor halaman, tanda tangan (manual dan otomatis), teks, gambar,
// password, kunci, dan simpan.
import { ikon } from "../ui/ikon.js";
import { bukaDialog, konfirmasi, esc, toast, muat, selesaiMuat, jeda, pesan } from "../ui/dialog.js";
import { bacaRentang, bacaKelompok, ringkasRentang } from "../inti/rentang.js";
import { buatPdf, pdfDariGambar, IZIN_PENUH } from "../inti/buatpdf.js";
import { kompresPdf, TINGKAT } from "../layanan/kompres.js";
import { NOMOR_BAWAAN } from "../inti/dokumen.js";
import { GAYA_NOMOR, CONTOH_AWAL, bacaNomorAwal, susunTeksNomor, formatAngka } from "../inti/nomor.js";
import { ukuranTampil } from "../inti/geometri.js";
import { KERTAS, NAMA_KERTAS, ORIENTASI, ukuranSasaran, sudahSesuai, namaUkuran } from "../inti/ukuran.js";
import { WATERMARK_BAWAAN, bersihkanWatermark, ringkasWatermark } from "../inti/watermark.js";
import { htmlWatermark, htmlPotong } from "./editor.js";
import { bersihkanPotong, dariPersen, deteksiTepi } from "../inti/potong.js";
import { bacaKolom, isiKolom } from "../inti/formulir.js";
import { gambarHalaman } from "../layanan/pdfjs.js";
import { urutkanBerkas, pindahButir } from "../inti/urutan.js";
import { htmlAlatUrut, htmlPegangan, pasangSeret } from "../ui/seret.js";
import { pilihBerkas, simpanBerkas, simpanBanyak, namaDasar, ukuranTeks, daftarTtd, simpanTtd, hapusTtd } from "../layanan/berkas.js";
import { muatGambar, jenisGambar, olahTandaTangan, siapkanGambarPdf, gabungTtdTeks } from "../layanan/gambar.js";
import { aksiBagikan, bagikan, bisaBagikan } from "../layanan/bagikan.js";

const CM = 72 / 2.54; // poin per sentimeter

function acakSandi() {
  const a = new Uint8Array(24);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join("");
}

function el(html) { const d = document.createElement("div"); d.innerHTML = html; return d; }
// "2026-12-17" -> "17 Desember 2026"
function tanggalPanjang(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "";
}
function hariIni() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

export class Fitur {
  constructor(app) {
    this.app = app;
    this.ttdSesi = []; // tanda tangan yang sudah diunggah selama aplikasi dibuka: { png, url, lebar, tinggi, nama }
    this.ttdKet = { nama: "", pakaiTanggal: false }; // nama/tanggal terakhir, hanya selama aplikasi dibuka (PC bisa dipakai bersama)
  }
  get dok() { return this.app.dok; }
  get editor() { return this.app.editor; }
  aktif() { return this.editor.halamanAktif; }

  // ---------- Putar ----------
  async putar() {
    const dok = this.dok;
    const isi = el(`<div class="isian"><label for="f-putar-hal" data-info="putar-halaman">Halaman</label>
        <input id="f-putar-hal" type="text" inputmode="numeric" placeholder="Kosong = semua halaman (1-${dok.jumlah})" autocomplete="off">
        <div class="bantu">Halaman yang sedang dipilih: ${this.aktif() + 1}. <button type="button" class="tautan" data-isi-aktif>Pakai halaman ini</button></div></div>
      <fieldset class="pilihan-arah"><legend data-info="putar-arah">Arah putar</legend>
        <label class="pilih-kartu"><input type="radio" name="arah" value="90" checked>${ikon("putar")}<span>90° ke kanan</span></label>
        <label class="pilih-kartu"><input type="radio" name="arah" value="-90">${ikon("putarKiri")}<span>90° ke kiri</span></label>
        <label class="pilih-kartu"><input type="radio" name="arah" value="180">${ikon("putar")}<span>180° (balik)</span></label></fieldset>
      <p class="galat" hidden></p>`);
    isi.querySelector("[data-isi-aktif]").onclick = () => { isi.querySelector("#f-putar-hal").value = String(this.aktif() + 1); };
    let halaman = [];
    const r = await bukaDialog({ judul: "Putar Halaman", info: "alat-putar", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Putar", jenis: "utama", nilai: true, sebelum: () => {
      const b = bacaRentang(isi.querySelector("#f-putar-hal").value, dok.jumlah);
      const g = isi.querySelector(".galat");
      if (b.galat) { g.textContent = b.galat; g.hidden = false; return false; }
      halaman = b.halaman;
    } }] });
    if (!r || !r.nilai) return;
    const derajat = parseInt(isi.querySelector("input[name=arah]:checked").value, 10);
    dok.putarHalaman(halaman.map((n) => n - 1), derajat);
    toast(`${halaman.length} halaman diputar.`, { aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // ---------- Pisah ----------
  async pisah() {
    const dok = this.dok;
    const n = dok.jumlah;
    const isi = el(`<fieldset><legend data-info="pisah-mode">Cara memisah</legend>
        <label class="pilih-baris"><input type="radio" name="mode" value="pilih" checked> <span data-info="pisah-pilih">Ambil halaman tertentu menjadi satu berkas</span></label>
        <input id="f-pisah-pilih" type="text" placeholder="Contoh: 1, 3-5" autocomplete="off">
        <label class="pilih-baris"><input type="radio" name="mode" value="tiap"> <span data-info="pisah-tiap">Pisah tiap sekian halaman</span></label>
        <div class="sebaris"><input id="f-pisah-tiap" type="number" min="1" max="${n}" value="1"> <span>halaman per berkas</span></div>
        <label class="pilih-baris"><input type="radio" name="mode" value="kelompok"> <span data-info="pisah-kelompok">Kelompok sendiri (titik koma = berkas baru)</span></label>
        <input id="f-pisah-kelompok" type="text" placeholder="Contoh: 1-3; 4-6; 7" autocomplete="off"></fieldset>
      <div class="isian"><label for="f-pisah-nama" data-info="pisah-nama">Awalan nama berkas</label><input id="f-pisah-nama" type="text" value="${esc(namaDasar(dok.nama))}_bagian"></div>
      <p class="pratinjau" aria-live="polite"></p><p class="galat" hidden></p>`);
    const hitung = () => {
      const mode = isi.querySelector("input[name=mode]:checked").value;
      if (mode === "pilih") { const b = bacaRentang(isi.querySelector("#f-pisah-pilih").value, n); return b.galat ? { galat: b.galat } : { kelompok: [b.halaman] }; }
      if (mode === "tiap") {
        const k = parseInt(isi.querySelector("#f-pisah-tiap").value, 10);
        if (!(k >= 1)) return { galat: "Isi jumlah halaman per berkas (minimal 1)." };
        const kel = []; for (let i = 1; i <= n; i += k) kel.push(Array.from({ length: Math.min(k, n - i + 1) }, (_, j) => i + j));
        return { kelompok: kel };
      }
      const b = bacaKelompok(isi.querySelector("#f-pisah-kelompok").value, n);
      return b.galat ? { galat: b.galat } : { kelompok: b.kelompok };
    };
    const pratinjau = () => {
      const h = hitung();
      isi.querySelector(".pratinjau").textContent = h.galat ? "" : `Hasil: ${h.kelompok.length} berkas — ` + h.kelompok.slice(0, 6).map((k, i) => `#${i + 1}: hal. ${ringkasRentang(k)}`).join("; ") + (h.kelompok.length > 6 ? "; …" : "");
    };
    isi.addEventListener("input", (e) => {
      const peta = { "f-pisah-pilih": "pilih", "f-pisah-tiap": "tiap", "f-pisah-kelompok": "kelompok" };
      if (peta[e.target.id]) isi.querySelector(`input[name=mode][value=${peta[e.target.id]}]`).checked = true;
      isi.querySelector(".galat").hidden = true;
      pratinjau();
    });
    isi.addEventListener("change", pratinjau);
    let kelompok = null;
    const r = await bukaDialog({ judul: "Pisah PDF", info: "alat-pisah", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Proses", jenis: "utama", nilai: true, sebelum: () => {
      const h = hitung();
      if (h.galat) { const g = isi.querySelector(".galat"); g.textContent = h.galat; g.hidden = false; return false; }
      kelompok = h.kelompok;
    } }] });
    if (!r || !r.nilai) return;
    const awalan = isi.querySelector("#f-pisah-nama").value.trim() || "bagian";
    const hasil = [];
    try {
      for (let i = 0; i < kelompok.length; i++) {
        muat(`Membuat berkas ${i + 1} dari ${kelompok.length}…`, (i / kelompok.length) * 100);
        await jeda();
        const { bytes } = await buatPdf(dok, { pilih: kelompok[i].map((x) => x - 1) });
        hasil.push({ nama: kelompok.length === 1 ? awalan + ".pdf" : `${awalan}_${i + 1}.pdf`, bytes });
      }
      selesaiMuat();
      const s = hasil.length === 1 ? await simpanBerkas(hasil[0].bytes, hasil[0].nama) : await simpanBanyak(hasil, awalan);
      if (!s) return;
      const aksi = aksiBagikan(hasil, (e) => this.app.galat("Tidak bisa membagikan", e));
      if (hasil.length === 1) toast(`Tersimpan: ${s.nama}` + (s.cara === "unduh" ? " (folder Unduhan)" : ""), { jenis: "sukses", lama: 10000, aksi });
      else if (s.cara === "folder") toast(`${s.jumlah} berkas tersimpan di folder ${s.folder}.`, { jenis: "sukses", lama: 10000, aksi });
      else toast(`${s.jumlah} berkas dikemas dalam ${s.nama} (folder Unduhan).`, { jenis: "sukses", lama: 10000, aksi });
    } catch (e) { selesaiMuat(); this.app.galat("Gagal memisah PDF", e); }
  }

  // ---------- Gabung ----------
  // baru = true: dari Beranda, hasilnya dokumen baru. berkasAwal = berkas yang sudah dipilih.
  async gabung({ baru = false, berkasAwal = null } = {}) {
    let daftar = berkasAwal || await pilihBerkas({ jenis: "pdf", banyak: true });
    if (!daftar.length) return;
    const isi = el(`<p class="bantu">Berkas digabung dari atas ke bawah.</p>${htmlAlatUrut()}<ol class="daftar-gabung" data-info="gabung-daftar" data-info-letak="sebaris"></ol>
      <button type="button" class="tombol kecil" data-tambah>${ikon("gabung")}<span>Tambah berkas lain</span></button>
      ${baru ? "" : `<fieldset><legend data-info="gabung-posisi">Letakkan halaman baru</legend>
        <label class="pilih-baris"><input type="radio" name="posisi" value="akhir" checked> Di akhir dokumen</label>
        <label class="pilih-baris"><input type="radio" name="posisi" value="setelah"> Setelah halaman ${this.aktif() + 1} (halaman yang dipilih)</label>
        <label class="pilih-baris"><input type="radio" name="posisi" value="awal"> Di awal dokumen</label>
        <label class="pilih-baris"><input type="radio" name="posisi" value="nomor"> Di halaman nomor <input id="f-gabung-nomor" type="number" min="1" max="${this.dok ? this.dok.jumlah : 1}" placeholder="1-${this.dok ? this.dok.jumlah : 1}" style="width:90px"></label></fieldset>`}`);
    const ol = isi.querySelector(".daftar-gabung");
    let gambarDaftar = () => {
      ol.innerHTML = daftar.map((b, i) => `<li>${htmlPegangan()}<span class="nama-berkas">${ikon("berkas")} ${esc(b.nama)} <small>${ukuranTeks(b.ukuran)}</small></span>
        <span class="aksi-kecil"><button type="button" class="ikon-tombol kecil" data-gerak="${i}:-1" aria-label="Naikkan" ${i === 0 ? "disabled" : ""}>${ikon("atas")}</button>
        <button type="button" class="ikon-tombol kecil" data-gerak="${i}:1" aria-label="Turunkan" ${i === daftar.length - 1 ? "disabled" : ""}>${ikon("bawah")}</button>
        <button type="button" class="ikon-tombol kecil bahaya" data-buang="${i}" aria-label="Keluarkan dari daftar">${ikon("tutup")}</button></span></li>`).join("");
    };
    const gambarAlatUrut = () => { for (const u of isi.querySelectorAll("[data-urut]")) u.disabled = daftar.length < 2; };
    const gambarSemua = gambarDaftar;
    gambarDaftar = () => { gambarSemua(); gambarAlatUrut(); };
    gambarDaftar();
    pasangSeret(ol, (dari, ke) => { daftar = pindahButir(daftar, dari, ke); gambarDaftar(); });
    isi.addEventListener("click", async (e) => {
      const g = e.target.closest("[data-gerak]"), b = e.target.closest("[data-buang]"), t = e.target.closest("[data-tambah]"), u = e.target.closest("[data-urut]");
      if (u) { daftar = urutkanBerkas(daftar, u.dataset.urut); gambarDaftar(); }
      if (g) { const [i, d] = g.dataset.gerak.split(":").map(Number); [daftar[i], daftar[i + d]] = [daftar[i + d], daftar[i]]; gambarDaftar(); }
      if (b) { daftar.splice(Number(b.dataset.buang), 1); gambarDaftar(); }
      if (t) { const lagi = await pilihBerkas({ jenis: "pdf", banyak: true }); daftar = daftar.concat(lagi); gambarDaftar(); }
    });
    isi.addEventListener("input", (e) => { if (e.target.id === "f-gabung-nomor") { const r = isi.querySelector("input[name=posisi][value=nomor]"); if (r) r.checked = true; } });
    const r = await bukaDialog({ judul: baru ? "Gabung PDF" : "Gabung dengan PDF lain", info: baru ? "aksi-gabung" : "alat-gabung", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Gabungkan", jenis: "utama", nilai: true, sebelum: () => {
      if (daftar.length === 0 || (baru && daftar.length < 1)) { toast("Pilih minimal satu berkas.", { jenis: "peringatan" }); return false; }
      if (!baru && isi.querySelector("input[name=posisi]:checked").value === "nomor") {
        const n = parseInt(isi.querySelector("#f-gabung-nomor").value, 10);
        if (!(n >= 1 && n <= this.dok.jumlah)) { toast(`Isi nomor halaman 1 sampai ${this.dok.jumlah}.`, { jenis: "peringatan" }); return false; }
      }
    } }] });
    if (!r || !r.nilai) return;
    const posisi = baru ? "akhir" : isi.querySelector("input[name=posisi]:checked").value;
    if (baru) { await this.app.bukaBanyak(daftar, daftar.length > 1 ? "Gabungan.pdf" : daftar[0].nama); return; }
    const sisip = posisi === "awal" ? 0 : posisi === "setelah" ? this.aktif() + 1 : posisi === "nomor" ? parseInt(isi.querySelector("#f-gabung-nomor").value, 10) - 1 : this.dok.jumlah;
    const jumlahAwal = this.dok.jumlah;
    const ok = await this.app.imporKeDokumen(daftar, sisip, { aksi: "Gabung PDF", detail: daftar.map((b) => b.nama).join(", ") + ` (di posisi ${sisip + 1})` });
    if (ok) toast(`${this.dok.jumlah - jumlahAwal} halaman ditambahkan.`, { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => this.dok.urungkan() } });
  }

  // ---------- Nomor halaman ----------
  async nomor() {
    const dok = this.dok;
    const n = Object.assign({}, NOMOR_BAWAAN, dok.nomor || {});
    const pilihanFormat = ["Halaman {n} dari {total} halaman", "{n}", "Lembar {n} dari {total} lembar", "{n} / {total}", "Halaman {n}"];
    const posisi = [["kanan-bawah", "Kanan bawah"], ["tengah-bawah", "Tengah bawah"], ["kiri-bawah", "Kiri bawah"], ["kanan-atas", "Kanan atas"], ["tengah-atas", "Tengah atas"], ["kiri-atas", "Kiri atas"]];
    const idKeIndeks = n.target ? dok.halaman.map((h, i) => (n.target.includes(h.id) ? i + 1 : 0)).filter(Boolean) : [];
    const targetTeks = n.target ? ringkasRentang(idKeIndeks) : "";
    const isi = el(`<div class="isian"><label for="f-no-format" data-info="nomor-format">Bentuk tulisan</label>
        <input id="f-no-format" type="text" list="f-no-daftar" value="${esc(n.format)}">
        <datalist id="f-no-daftar">${pilihanFormat.map((f) => `<option value="${esc(f)}">`).join("")}</datalist>
        <div class="chip-baris">${pilihanFormat.map((f) => `<button type="button" class="chip" data-format="${esc(f)}">${esc(f.replace("{n}", "1").replace("{total}", String(dok.jumlah)))}</button>`).join("")}</div></div>
      <div class="kisi-2"><div class="isian"><label for="f-no-gaya" data-info="nomor-gaya">Gaya nomor</label>
        <select id="f-no-gaya">${GAYA_NOMOR.map(([v, t]) => `<option value="${v}" ${v === (n.gaya || "arab") ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="isian"><label for="f-no-posisi" data-info="nomor-posisi">Letak</label>
        <select id="f-no-posisi">${posisi.map(([v, t]) => `<option value="${v}" ${v === n.posisi ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="isian"><label for="f-no-halaman" data-info="nomor-mulai">Halaman yang diberi nomor</label><input id="f-no-halaman" type="text" placeholder="Kosong = semua (1-${dok.jumlah})" value="${esc(targetTeks)}" autocomplete="off"></div>
      <div class="isian"><label for="f-no-awal" data-info="nomor-awal">Nomor awal</label><input id="f-no-awal" type="text" placeholder="Kosong = mengikuti urutan" value="${n.awal ? esc(formatAngka(n.awal, n.gaya || "arab")) : ""}" autocomplete="off"></div>
      <div class="isian"><label for="f-no-ukuran" data-info="nomor-ukuran">Ukuran huruf</label><input id="f-no-ukuran" type="number" min="5" max="36" value="${n.ukuran}"></div></div>
      <p class="pratinjau">Contoh pada halaman pertama yang bernomor: <strong class="contoh-nomor"></strong></p><p class="galat" hidden></p>`);
    const baca = () => {
      const g = isi.querySelector("#f-no-gaya").value;
      const b = bacaRentang(isi.querySelector("#f-no-halaman").value, dok.jumlah);
      const awalTeks = isi.querySelector("#f-no-awal").value.trim();
      const awal = awalTeks ? bacaNomorAwal(awalTeks, g) : null;
      return { gaya: g, rentang: b, awalTeks, awal };
    };
    const contoh = () => {
      const { gaya, rentang, awal } = baca();
      const pertama = rentang.galat || !rentang.halaman.length ? 1 : rentang.halaman[0];
      isi.querySelector(".contoh-nomor").textContent = susunTeksNomor(isi.querySelector("#f-no-format").value, awal || pertama, dok.jumlah, gaya);
    };
    isi.addEventListener("input", contoh);
    isi.addEventListener("change", (e) => {
      if (e.target.id === "f-no-gaya") { const a = isi.querySelector("#f-no-awal"); if (a.value.trim() && bacaNomorAwal(a.value, e.target.value) === null) a.value = ""; a.placeholder = "Kosong = mengikuti urutan (contoh: " + CONTOH_AWAL[e.target.value] + ")"; }
      contoh();
    });
    isi.addEventListener("click", (e) => { const c = e.target.closest("[data-format]"); if (c) { isi.querySelector("#f-no-format").value = c.dataset.format; contoh(); } });
    contoh();
    const tombol = [{ teks: "Batal", nilai: "batal" }];
    if (dok.nomor) tombol.push({ teks: "Hapus nomor", jenis: "bahaya", nilai: "hapus" });
    tombol.push({ teks: dok.nomor ? "Perbarui" : "Tambahkan nomor", jenis: "utama", nilai: "pasang", sebelum: () => {
      const galat = isi.querySelector(".galat");
      const tampil = (t) => { galat.textContent = t; galat.hidden = false; return false; };
      if (!isi.querySelector("#f-no-format").value.includes("{n}")) return tampil("Bentuk tulisan harus memuat {n} (tempat nomor halaman).");
      const { rentang, awalTeks, awal } = baca();
      if (rentang.galat) return tampil(rentang.galat);
      if (awalTeks && awal === null) return tampil("Nomor awal tidak sesuai gaya yang dipilih (angka, romawi, atau huruf).");
      galat.hidden = true;
    } });
    const r = await bukaDialog({ judul: "Nomor Halaman", info: "alat-nomor", isi, tombol });
    if (!r || r.nilai === "batal") return;
    if (r.nilai === "hapus") { dok.aturNomor(null, { aksi: "Nomor Halaman", detail: "Nomor halaman dihapus" }); toast("Nomor halaman dihapus."); return; }
    const { gaya, rentang, awal } = baca();
    const semua = !rentang.halaman.length || rentang.halaman.length === dok.jumlah;
    const format = isi.querySelector("#f-no-format").value;
    const letak = isi.querySelector("#f-no-posisi").value;
    dok.aturNomor({
      format, posisi: letak, gaya, awal,
      ukuran: Math.max(5, Math.min(36, parseFloat(isi.querySelector("#f-no-ukuran").value) || 9)),
      target: semua ? null : rentang.halaman.map((x) => dok.halaman[x - 1].id),
    }, { aksi: "Nomor Halaman", detail: `Format: ${format}, gaya: ${gaya}, halaman: ${semua ? "semua" : ringkasRentang(rentang.halaman)}, letak: ${letak}` });
    toast("Nomor halaman ditambahkan. Lihat hasilnya di setiap halaman, lalu Simpan.", { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // ---------- Watermark ----------
  async watermark() {
    const dok = this.dok;
    const ada = dok.watermark;
    const w0 = bersihkanWatermark(ada || {});
    const gambarAda = ada && ada.jenis === "gambar" ? dok.gambar.get(ada.gambar) : null;
    let gambarBaru = null; // { png, url, lebar, tinggi, nama } yang dipilih di dialog ini
    const idKeIndeks = w0.target ? dok.halaman.map((h, i) => (w0.target.includes(h.id) ? i + 1 : 0)).filter(Boolean) : [];
    const isi = el(`<fieldset class="pilihan-arah"><legend data-info="watermark-jenis">Jenis</legend>
        <label class="pilih-kartu"><input type="radio" name="wmjenis" value="teks" ${w0.jenis === "teks" ? "checked" : ""}>${ikon("teks")}<span>Tulisan</span></label>
        <label class="pilih-kartu"><input type="radio" name="wmjenis" value="gambar" ${w0.jenis === "gambar" ? "checked" : ""}>${ikon("gambar")}<span>Gambar</span></label></fieldset>
      <div class="wm-teks"><div class="isian"><label for="f-wm-teks" data-info="watermark-teks">Tulisan</label><input id="f-wm-teks" type="text" maxlength="80" value="${esc(w0.teks)}" autocomplete="off"></div>
        <div class="kisi-2"><div class="isian"><label for="f-wm-ukuran" data-info="watermark-ukuran">Ukuran huruf</label><input id="f-wm-ukuran" type="number" min="8" max="400" value="${w0.ukuran}"></div>
          <div class="isian"><label for="f-wm-warna" data-info="watermark-warna">Warna</label><input id="f-wm-warna" type="color" value="${esc(w0.warna)}"></div></div></div>
      <div class="wm-gambar" hidden><div class="isian"><label data-info="watermark-gambar">Gambar</label>
          <div class="sebaris"><button type="button" class="tombol kecil" data-pilih-gambar>${ikon("gambar")}<span>Pilih gambar…</span></button> <span class="bantu" data-nama-gambar>${gambarAda ? "Gambar yang sudah terpasang" : "Belum dipilih"}</span></div></div>
        <div class="isian"><label for="f-wm-skala" data-info="watermark-skala">Lebar gambar</label><div class="rentang-baris"><input id="f-wm-skala" type="range" min="5" max="100" step="5" value="${Math.round(w0.skala * 100)}"><output>${Math.round(w0.skala * 100)}%</output></div></div></div>
      <div class="isian"><label for="f-wm-kep" data-info="watermark-kepekatan">Kepekatan</label><div class="rentang-baris"><input id="f-wm-kep" type="range" min="5" max="100" step="5" value="${Math.round(w0.kepekatan * 100)}"><output>${Math.round(w0.kepekatan * 100)}%</output></div></div>
      <div class="kisi-2"><div class="isian"><label for="f-wm-sudut" data-info="watermark-sudut">Sudut (derajat)</label><input id="f-wm-sudut" type="number" min="-180" max="180" value="${w0.sudut}">
          <div class="chip-baris">${[0, 45, 90, -45].map((d) => `<button type="button" class="chip" data-sudut="${d}">${d}°</button>`).join("")}</div></div>
        <div class="isian"><label for="f-wm-pola" data-info="watermark-pola">Pola</label><select id="f-wm-pola"><option value="tengah" ${w0.pola === "tengah" ? "selected" : ""}>Di tengah halaman</option><option value="ubin" ${w0.pola === "ubin" ? "selected" : ""}>Diulang memenuhi halaman</option></select></div></div>
      <div class="isian"><label for="f-wm-hal" data-info="watermark-halaman">Halaman yang diberi watermark</label><input id="f-wm-hal" type="text" placeholder="Kosong = semua (1-${dok.jumlah})" value="${esc(w0.target ? ringkasRentang(idKeIndeks) : "")}" autocomplete="off"></div>
      <div class="pratinjau-watermark" aria-label="Pratinjau watermark"></div><p class="bantu" style="text-align:center">Pratinjau halaman ${this.aktif() + 1}</p><p class="galat" hidden></p>`);
    const q = (s) => isi.querySelector(s);
    const jenis = () => q("input[name=wmjenis]:checked").value;
    const baca = () => {
      const r = bacaRentang(q("#f-wm-hal").value, dok.jumlah);
      const semua = !r.galat && (!r.halaman.length || r.halaman.length === dok.jumlah);
      const opsi = bersihkanWatermark({
        jenis: jenis(), teks: q("#f-wm-teks").value, ukuran: q("#f-wm-ukuran").value, warna: q("#f-wm-warna").value,
        kepekatan: q("#f-wm-kep").value / 100, sudut: q("#f-wm-sudut").value, pola: q("#f-wm-pola").value, skala: q("#f-wm-skala").value / 100,
        target: semua || r.galat ? null : r.halaman.map((x) => dok.halaman[x - 1].id),
      });
      return { opsi, rentang: r };
    };
    const ukur = document.createElement("canvas").getContext("2d");
    const pratinjau = () => {
      const { opsi } = baca();
      const wadah = q(".pratinjau-watermark");
      const h = dok.halaman[this.aktif()] || dok.halaman[0];
      const t = ukuranTampil(h.box, dok.sudut(h));
      const s = 150 / t.w;
      wadah.style.aspectRatio = `${t.w} / ${t.h}`;
      const sementara = Object.assign({}, opsi, { target: null, gambar: "baru" });
      const palsu = { watermark: sementara, halaman: [{ id: "x" }], gambar: new Map() };
      const g = gambarBaru || gambarAda;
      if (g) palsu.gambar.set("baru", g);
      wadah.innerHTML = (opsi.jenis === "gambar" && !g) ? "" : htmlWatermark(palsu, 0, s, ukur, t);
    };
    const tampilJenis = () => { q(".wm-teks").hidden = jenis() !== "teks"; q(".wm-gambar").hidden = jenis() !== "gambar"; };
    tampilJenis();
    pratinjau();
    isi.addEventListener("input", (e) => {
      if (e.target.type === "range") e.target.parentElement.querySelector("output").textContent = e.target.value + "%";
      q(".galat").hidden = true;
      pratinjau();
    });
    isi.addEventListener("change", () => { tampilJenis(); pratinjau(); });
    isi.addEventListener("click", async (e) => {
      const c = e.target.closest("[data-sudut]");
      if (c) { q("#f-wm-sudut").value = c.dataset.sudut; pratinjau(); return; }
      if (!e.target.closest("[data-pilih-gambar]")) return;
      const [b] = await pilihBerkas({ jenis: "gambar" });
      if (!b) return;
      if (!jenisGambar(b.bytes)) { const g = q(".galat"); g.textContent = "Pilih berkas gambar (JPG, PNG, WEBP, BMP, atau GIF)."; g.hidden = false; return; }
      try {
        const { img } = await muatGambar(b.bytes, b.tipe);
        const g = await olahTandaTangan(img, { hapusLatar: false, pangkas: false });
        gambarBaru = { png: g.png, url: g.url, lebar: g.lebar, tinggi: g.tinggi, nama: b.nama };
        q("[data-nama-gambar]").textContent = b.nama;
        q(".galat").hidden = true;
        pratinjau();
      } catch (er) { const g = q(".galat"); g.textContent = "Gambar tidak bisa dibaca: " + ((er && er.message) || er); g.hidden = false; }
    });
    const tombol = [{ teks: "Batal", nilai: "batal" }];
    if (ada) tombol.push({ teks: "Hapus watermark", jenis: "bahaya", nilai: "hapus" });
    tombol.push({ teks: ada ? "Perbarui" : "Pasang watermark", jenis: "utama", nilai: "pasang", sebelum: () => {
      const galat = q(".galat");
      const tampil = (t) => { galat.textContent = t; galat.hidden = false; return false; };
      const { opsi, rentang } = baca();
      if (rentang.galat) return tampil(rentang.galat);
      if (opsi.jenis === "teks" && !opsi.teks.trim()) return tampil("Isi tulisan watermark.");
      if (opsi.jenis === "gambar" && !gambarBaru && !gambarAda) return tampil("Pilih gambar untuk watermark.");
      galat.hidden = true;
    } });
    const r = await bukaDialog({ judul: "Watermark", info: "alat-watermark", isi, tombol });
    if (!r || r.nilai === "batal") return;
    if (r.nilai === "hapus") { dok.aturWatermark(null, { aksi: "Watermark", detail: "Watermark dihapus" }); toast("Watermark dihapus.", { aksi: { teks: "Urungkan", fn: () => dok.urungkan() } }); return; }
    const { opsi } = baca();
    if (opsi.jenis === "gambar") opsi.gambar = gambarBaru ? dok.daftarGambar(gambarBaru.png, gambarBaru.url, gambarBaru.lebar, gambarBaru.tinggi) : ada.gambar;
    else opsi.gambar = null;
    dok.aturWatermark(opsi, { aksi: "Watermark", detail: ringkasWatermark(opsi) });
    toast("Watermark dipasang. Lihat hasilnya di setiap halaman, lalu Simpan.", { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // ---------- Standarkan ukuran halaman ----------
  // ---------- Isi Formulir PDF ----------
  async formulir() {
    const dok = this.dok;
    const idSumber = [...new Set(dok.halaman.map((h) => h.sumber))];
    const grup = [];
    try {
      muat("Membaca kolom formulir…");
      await jeda();
      for (const id of idSumber) {
        let kolom = [];
        try { kolom = await bacaKolom(dok.sumber.get(id)); } catch (e) { kolom = []; }
        const ada = kolom.map((k) => { const i = k.halaman >= 0 ? dok.halaman.findIndex((h) => h.sumber === id && h.indeks === k.halaman) : -1; return Object.assign({}, k, { urut: i }); }).filter((k) => k.halaman < 0 || k.urut >= 0);
        ada.sort((a, b) => (a.urut < 0 ? 1e9 : a.urut) - (b.urut < 0 ? 1e9 : b.urut));
        if (ada.length) grup.push({ id, nama: dok.sumber.get(id).nama, kolom: ada });
      }
    } finally { selesaiMuat(); }
    if (!grup.length) { pesan("Tidak ada kolom formulir", "<p>PDF ini tidak punya kolom formulir yang bisa diisi. Untuk menulis di atas dokumen biasa, pakai alat <strong>Teks</strong>.</p>"); return; }
    const banyakSumber = grup.length > 1;
    let nomor = 0;
    const baris = (g, k) => {
      const id = "f-form-" + (nomor++);
      k.idDom = id;
      const hal = k.urut >= 0 ? `<small class="bantu"> · halaman ${k.urut + 1}</small>` : "";
      const label = `<label for="${id}" data-info="formulir-kolom">${esc(k.nama)}${hal}</label>`;
      const mati = k.bacaSaja ? " disabled" : "";
      let kontrol;
      if (k.jenis === "teks") kontrol = k.banyakBaris ? `<textarea id="${id}" rows="3"${k.maksPanjang ? ` maxlength="${k.maksPanjang}"` : ""}${mati}>${esc(k.nilai)}</textarea>` : `<input id="${id}" type="text" value="${esc(k.nilai)}"${k.maksPanjang ? ` maxlength="${k.maksPanjang}"` : ""} autocomplete="off"${mati}>`;
      else if (k.jenis === "centang") return `<div class="isian isian-centang"><label class="pilih-baris" for="${id}"><input id="${id}" type="checkbox" ${k.nilai ? "checked" : ""}${mati}> <span>${esc(k.nama)}${hal}</span></label></div>`;
      else kontrol = `<select id="${id}"${mati}><option value=""></option>${k.pilihan.map((o) => `<option value="${esc(o)}" ${(Array.isArray(k.nilai) ? k.nilai[0] : k.nilai) === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
      return `<div class="isian">${label}${kontrol}</div>`;
    };
    const isi = el(`<p class="bantu">Isi kolom di bawah, lalu tekan <strong>Isi dan ratakan</strong>. Hanya kolom yang Anda ubah yang ditulis. Hasilnya diratakan: isian menjadi bagian halaman dan tidak bisa diubah lagi (bisa diurungkan).</p>
      <div class="daftar-formulir">${grup.map((g) => `${banyakSumber ? `<h3 class="judul-formulir">${esc(g.nama)}</h3>` : ""}${g.kolom.map((k) => baris(g, k)).join("")}`).join("")}</div><p class="galat" hidden></p>`);
    const nilaiDom = (k) => { const e = isi.querySelector("#" + k.idDom); return k.jenis === "centang" ? e.checked : e.value; };
    const awal = (k) => k.jenis === "daftar" ? (k.nilai[0] || "") : k.nilai;
    const ubah = []; // { g, nilai: { nama: v } }
    const r = await bukaDialog({ judul: "Isi Formulir PDF", info: "aksi-formulir", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Isi dan ratakan", jenis: "utama", nilai: true, sebelum: () => {
      ubah.length = 0;
      for (const g of grup) {
        const nilai = {};
        for (const k of g.kolom) if (!k.bacaSaja && nilaiDom(k) !== awal(k)) nilai[k.nama] = nilaiDom(k);
        if (Object.keys(nilai).length) ubah.push({ g, nilai });
      }
      if (!ubah.length) { const gl = isi.querySelector(".galat"); gl.textContent = "Belum ada kolom yang diubah."; gl.hidden = false; return false; }
    } }] });
    if (!r || !r.nilai) return;
    const daftar = [], gagal = [];
    let jumlah = 0;
    try {
      muat("Mengisi formulir…");
      await jeda();
      for (const { g, nilai } of ubah) {
        const h = await isiKolom(dok.sumber.get(g.id), nilai);
        daftar.push({ id: g.id, bytes: h.bytes });
        jumlah += Object.keys(nilai).length - h.gagal.length;
        gagal.push(...h.gagal);
      }
    } catch (e) { selesaiMuat(); this.app.galat("Formulir tidak bisa diisi", e); return; }
    selesaiMuat();
    if (jumlah <= 0) { pesan("Formulir tidak diisi", `<p>Tidak ada kolom yang berhasil ditulis.</p><ul>${gagal.map((x) => `<li><strong>${esc(x.nama)}</strong>: ${esc(x.alasan)}</li>`).join("")}</ul>`); return; }
    dok.gantiSumber(daftar, { aksi: "Isi Formulir", detail: `${jumlah} kolom diisi dan diratakan` });
    toast(`${jumlah} kolom diisi dan diratakan.${gagal.length ? ` ${gagal.length} kolom dilewati: ${gagal.map((x) => x.nama).join(", ")}.` : ""}`, { jenis: gagal.length ? "peringatan" : "sukses", lama: gagal.length ? 9000 : 6000, aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // Menggambar satu halaman (sebagaimana tampak, sudah diputar) ke kanvas kecil untuk pratinjau dan deteksi tepi
  async kanvasHalaman(h, lebarCss) {
    const pdf = await this.app.pdfSumber(h.sumber);
    const hal = await pdf.getPage(h.indeks + 1);
    const sudut = this.dok.sudut(h);
    const vp = hal.getViewport({ scale: 1, rotation: sudut });
    const k = document.createElement("canvas");
    await gambarHalaman(hal, k, lebarCss / vp.width, sudut).promise;
    return k;
  }

  // ---------- Potong halaman (Crop) ----------
  async potong() {
    const dok = this.dok;
    const adaPotong = dok.halaman.some((h) => h.potong);
    const isi = el(`<fieldset class="pilihan-arah"><legend data-info="potong-mode">Cara memotong</legend>
        <label class="pilih-kartu"><input type="radio" name="ptmode" value="manual" checked>${ikon("potong")}<span>Atur sendiri</span></label>
        <label class="pilih-kartu"><input type="radio" name="ptmode" value="otomatis">${ikon("ttdOtomatis")}<span>Otomatis</span></label></fieldset>
      <div class="pt-manual"><div class="kisi-4">${[["kiri", "Kiri"], ["atas", "Atas"], ["kanan", "Kanan"], ["bawah", "Bawah"]].map(([k, t]) => `<div class="isian"><label for="f-pt-${k}" data-info="potong-sisi">${t} (%)</label><input id="f-pt-${k}" type="number" min="0" max="45" step="1" value="0" inputmode="decimal"></div>`).join("")}</div></div>
      <div class="pt-otomatis" hidden><div class="isian"><label for="f-pt-bantalan" data-info="potong-bantalan">Ruang di sekeliling isi (%)</label><input id="f-pt-bantalan" type="number" min="0" max="20" step="0.5" value="1.5" inputmode="decimal"></div>
        <p class="bantu">LUNPIA mencari tepi isi tiap halaman lalu membuang ruang kosong di luarnya. Tiap halaman dipotong menurut isinya sendiri.</p></div>
      <div class="isian"><label for="f-pt-hal" data-info="potong-halaman">Halaman yang dipotong</label><input id="f-pt-hal" type="text" placeholder="Kosong = semua (1-${dok.jumlah})" autocomplete="off"></div>
      <div class="pratinjau-potong" aria-label="Pratinjau potongan"></div><p class="bantu" style="text-align:center">Pratinjau halaman ${this.aktif() + 1}</p>
      <p class="bantu">Bagian yang dipotong hanya disembunyikan, tidak dihapus dari berkas. Untuk menutup data rahasia pakai Sensor Permanen.</p><p class="bantu pt-status" role="status" hidden></p><p class="galat" hidden></p>`);
    const q = (x) => isi.querySelector(x);
    const mode = () => q("input[name=ptmode]:checked").value;
    const hPrev = dok.halaman[this.aktif()] || dok.halaman[0];
    let kanvasPrev = null;
    const potongDariIsian = () => dariPersen({ kiri: q("#f-pt-kiri").value, atas: q("#f-pt-atas").value, kanan: q("#f-pt-kanan").value, bawah: q("#f-pt-bawah").value });
    const potongOtomatis = (k, bantalan) => {
      const ctx = k.getContext("2d", { willReadFrequently: true });
      return deteksiTepi(ctx.getImageData(0, 0, k.width, k.height).data, k.width, k.height, { bantalan: Math.max(0, bantalan) / 100 });
    };
    const gambarPratinjau = () => {
      const w = q(".pratinjau-potong");
      if (!kanvasPrev) return;
      const p = mode() === "manual" ? potongDariIsian() : potongOtomatis(kanvasPrev, parseFloat(q("#f-pt-bantalan").value) || 0);
      w.querySelectorAll(".potong-lapisan").forEach((x) => x.remove());
      w.insertAdjacentHTML("beforeend", htmlPotong({ potong: p }));
    };
    this.kanvasHalaman(hPrev, 220).then((k) => { kanvasPrev = k; q(".pratinjau-potong").prepend(k); gambarPratinjau(); }).catch(() => { q(".pratinjau-potong").hidden = true; });
    const tampilMode = () => { q(".pt-manual").hidden = mode() !== "manual"; q(".pt-otomatis").hidden = mode() !== "otomatis"; gambarPratinjau(); };
    isi.addEventListener("input", () => { q(".galat").hidden = true; gambarPratinjau(); });
    isi.addEventListener("change", tampilMode);
    let hasil = null; // { peta, ringkas }
    const tombol = [{ teks: "Batal", nilai: "batal" }];
    if (adaPotong) tombol.push({ teks: "Hapus potongan", jenis: "bahaya", nilai: "hapus" });
    tombol.push({ teks: "Potong", jenis: "utama", nilai: "potong", sebelum: async () => {
      const galat = q(".galat");
      const r = bacaRentang(q("#f-pt-hal").value, dok.jumlah);
      if (r.galat) { galat.textContent = r.galat; galat.hidden = false; return false; }
      const sasaran = (r.halaman.length ? r.halaman : dok.halaman.map((_, i) => i + 1)).map((n) => dok.halaman[n - 1]);
      const peta = new Map();
      if (mode() === "manual") {
        const p = potongDariIsian();
        if (!p) { galat.textContent = "Isi minimal satu sisi yang akan dibuang (persen)."; galat.hidden = false; return false; }
        for (const h of sasaran) peta.set(h.id, p);
        hasil = { peta, dipotong: sasaran.length, dilewati: 0, ringkas: `kiri ${Math.round(p.l * 100)}%, atas ${Math.round(p.t * 100)}%, kanan ${Math.round(p.r * 100)}%, bawah ${Math.round(p.b * 100)}%` };
      } else {
        const bantalan = parseFloat(q("#f-pt-bantalan").value) || 0, status = q(".pt-status");
        let dipotong = 0, dilewati = 0;
        try {
          for (let i = 0; i < sasaran.length; i++) {
            status.hidden = false; status.textContent = `Mencari tepi isi… halaman ${i + 1} dari ${sasaran.length}`;
            await jeda();
            const p = potongOtomatis(await this.kanvasHalaman(sasaran[i], 260), bantalan);
            if (p) { peta.set(sasaran[i].id, p); dipotong++; } else dilewati++;
          }
        } finally { status.hidden = true; }
        if (!dipotong) { galat.textContent = "Tidak ada ruang kosong yang bisa dibuang: halaman kosong, atau isinya sudah memenuhi halaman."; galat.hidden = false; return false; }
        hasil = { peta, dipotong, dilewati, ringkas: `otomatis, ruang sisa ${bantalan}%` };
      }
    } });
    const r = await bukaDialog({ judul: "Potong Halaman", info: "aksi-potong", isi, tombol });
    if (!r || r.nilai === "batal") return;
    if (r.nilai === "hapus") {
      const peta = new Map(dok.halaman.filter((h) => h.potong).map((h) => [h.id, null]));
      dok.aturPotong(peta, { aksi: "Crop", detail: "Potongan dihapus" });
      toast("Potongan dihapus.", { aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
      return;
    }
    if (!hasil) return;
    dok.aturPotong(hasil.peta, { aksi: "Crop", detail: `${hasil.dipotong} halaman, ${hasil.ringkas}` });
    toast(`${hasil.dipotong} halaman dipotong${hasil.dilewati ? ` (${hasil.dilewati} dilewati: kosong atau tidak ada yang bisa dibuang)` : ""}. Berlaku saat Simpan.`, { jenis: "sukses", lama: 6000, aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  async ukuran() {
    const dok = this.dok;
    const o = Object.assign({ kertas: "A4", orientasi: "ikuti" }, dok.ukuranHalaman || {});
    const isi = el(`<div class="isian"><label for="f-uk-kertas" data-info="ukuran-kertas">Ukuran kertas</label>
        <select id="f-uk-kertas">${Object.keys(KERTAS).map((k) => `<option value="${k}" ${k === o.kertas ? "selected" : ""}>${NAMA_KERTAS[k]}</option>`).join("")}</select></div>
      <fieldset><legend data-info="ukuran-arah">Arah halaman</legend>${ORIENTASI.map(([v, t]) => `<label class="pilih-baris"><input type="radio" name="ukarah" value="${v}" ${v === o.orientasi ? "checked" : ""}> ${t}</label>`).join("")}</fieldset>
      <p class="pratinjau" aria-live="polite"></p>
      <p class="bantu">Isi halaman diperkecil atau diperbesar sampai muat tanpa terpotong dan tanpa diregangkan, lalu diletakkan di tengah. Tautan dan isian formulir pada halaman yang diubah ukurannya tidak ikut terbawa. Perubahan berlaku saat Simpan; di layar halaman tetap tampil dengan ukuran aslinya.</p>`);
    const hitung = () => {
      const kertas = isi.querySelector("#f-uk-kertas").value, arah = isi.querySelector("input[name=ukarah]:checked").value;
      let ubah = 0;
      for (const h of dok.halaman) {
        const t = ukuranTampil(h.box, dok.sudut(h));
        const s = ukuranSasaran(kertas, arah, t.w, t.h);
        if (!sudahSesuai(t.w, t.h, s.W, s.H)) ubah++;
      }
      isi.querySelector(".pratinjau").textContent = ubah ? `${ubah} dari ${dok.jumlah} halaman akan disesuaikan.` : `Semua halaman sudah berukuran ini; tidak ada yang berubah.`;
    };
    isi.addEventListener("change", hitung);
    hitung();
    const tombol = [{ teks: "Batal", nilai: "batal" }];
    if (dok.ukuranHalaman) tombol.push({ teks: "Hapus pengaturan", jenis: "bahaya", nilai: "hapus" });
    tombol.push({ teks: dok.ukuranHalaman ? "Perbarui" : "Terapkan", jenis: "utama", nilai: "pasang" });
    const r = await bukaDialog({ judul: "Standarkan Ukuran", info: "alat-ukuran", isi, tombol });
    if (!r || r.nilai === "batal") return;
    if (r.nilai === "hapus") { dok.aturUkuran(null, { aksi: "Standarkan Ukuran", detail: "Pengaturan ukuran dihapus" }); toast("Pengaturan ukuran dihapus."); return; }
    const opsi = { kertas: isi.querySelector("#f-uk-kertas").value, orientasi: isi.querySelector("input[name=ukarah]:checked").value };
    dok.aturUkuran(opsi, { aksi: "Standarkan Ukuran", detail: namaUkuran(opsi) });
    toast(`Ukuran ${namaUkuran(opsi)} akan diterapkan saat Simpan.`, { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // ---------- Metadata ----------
  async metadata() {
    const dok = this.dok;
    const m = dok.meta || { judul: dok.infoAsli.judul || namaDasar(dok.nama), penulis: dok.infoAsli.penulis, subjek: dok.infoAsli.subjek, kataKunci: dok.kataKunci, tanpaPembuat: false };
    const isi = el(`<div class="isian"><label for="f-md-judul" data-info="meta-judul">Judul</label><input id="f-md-judul" type="text" value="${esc(m.judul)}" autocomplete="off"></div>
      <div class="isian"><label for="f-md-penulis" data-info="meta-penulis">Penulis</label><input id="f-md-penulis" type="text" value="${esc(m.penulis)}" autocomplete="off"></div>
      <div class="isian"><label for="f-md-subjek" data-info="meta-subjek">Subjek</label><input id="f-md-subjek" type="text" value="${esc(m.subjek)}" autocomplete="off"></div>
      <div class="isian"><label for="f-md-kata" data-info="meta-kata">Kata kunci</label><input id="f-md-kata" type="text" value="${esc(m.kataKunci)}" autocomplete="off"></div>
      <label class="pilih-baris"><input type="checkbox" id="f-md-pembuat" ${m.tanpaPembuat ? "checked" : ""}> <span data-info="meta-pembuat">Jangan cantumkan LUNPIA sebagai pembuat berkas</span></label>
      <p><button type="button" class="tombol kecil" data-kosongkan>Kosongkan semua isian</button></p>`);
    isi.addEventListener("click", (e) => {
      if (!e.target.closest("[data-kosongkan]")) return;
      for (const id of ["judul", "penulis", "subjek", "kata"]) isi.querySelector("#f-md-" + id).value = "";
      isi.querySelector("#f-md-pembuat").checked = true;
    });
    const tombol = [{ teks: "Batal", nilai: "batal" }];
    if (dok.meta) tombol.push({ teks: "Kembalikan bawaan", jenis: "bahaya", nilai: "hapus" });
    tombol.push({ teks: "Terapkan", jenis: "utama", nilai: "pasang" });
    const r = await bukaDialog({ judul: "Metadata", info: "alat-metadata", isi, tombol });
    if (!r || r.nilai === "batal") return;
    if (r.nilai === "hapus") { dok.aturMeta(null, { aksi: "Metadata", detail: "Kembali ke bawaan" }); toast("Metadata kembali ke bawaan."); return; }
    const v = (id) => isi.querySelector("#f-md-" + id).value.trim();
    dok.aturMeta({ judul: v("judul"), penulis: v("penulis"), subjek: v("subjek"), kataKunci: v("kata"), tanpaPembuat: isi.querySelector("#f-md-pembuat").checked }, { aksi: "Metadata", detail: "Judul, penulis, subjek, atau kata kunci diubah" });
    toast("Metadata diatur. Berlaku saat Simpan.", { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // ---------- Tanda tangan: memilih dan menyiapkan gambar ----------
  async pilihTandaTangan(judul, infoKunci, tambahan) {
    let tersimpan = await daftarTtd();
    const sesi = this.ttdSesi.filter((t) => !tersimpan.some((x) => x.url === t.url));
    let bolehSimpan = false;
    try { bolehSimpan = localStorage.getItem("lunpia.simpanTtd") === "ya"; } catch (e) { /* abaikan */ }
    const isi = el(`${tersimpan.length ? `<div class="isian isian-tersimpan"><span class="label" data-info="ttd-tersimpan">Tersimpan di perangkat ini</span>
          <div class="ttd-sesi">${tersimpan.map((t) => `<span class="ttd-simpanan"><button type="button" class="ttd-pilih" data-simpanan="${t.id}" aria-label="Pakai tanda tangan tersimpan"><img src="${t.url}" alt=""></button><button type="button" class="ttd-buang" data-hapus-ttd="${t.id}" aria-label="Hapus tanda tangan tersimpan" title="Hapus dari perangkat">${ikon("tutup")}</button></span>`).join("")}</div></div>` : ""}
      ${sesi.length ? `<div class="isian"><span class="label" data-info="ttd-terpakai">Tanda tangan yang tadi dipakai</span>
          <div class="ttd-sesi">${sesi.map((t, i) => `<button type="button" class="ttd-pilih" data-sesi="${i}" aria-label="Pakai tanda tangan ${i + 1}"><img src="${t.url}" alt=""></button>`).join("")}</div></div>` : ""}
      <div class="isian"><span class="label" data-info="ttd-berkas">${tersimpan.length ? "Atau gambar lain" : "Gambar tanda tangan"}</span>
        <button type="button" class="tombol" data-unggah>${ikon("unduh", "putar-180")}<span>Pilih gambar (JPG/PNG)</span></button> <span class="nama-unggah bantu"></span></div>
      <label class="pilih-baris"><input type="checkbox" id="f-ttd-latar" checked> <span data-info="ttd-latar">Hapus latar putih</span></label>
      <div class="isian"><label for="f-ttd-teliti" data-info="ttd-ketelitian">Ketelitian hapus latar</label><input id="f-ttd-teliti" type="range" min="0" max="100" value="50"></div>
      <div class="pratinjau-ttd papan-catur"><span class="bantu">Belum ada gambar.</span></div>
      <div class="kisi-2"><div class="isian"><label for="f-ttd-nama" data-info="ttd-nama">Nama di bawahnya</label><input id="f-ttd-nama" type="text" maxlength="80" placeholder="Kosong = tanpa nama" autocomplete="off" value="${esc(this.ttdKet.nama)}"></div>
        <div class="isian"><label class="pilih-baris"><input type="checkbox" id="f-ttd-pakai-tgl" ${this.ttdKet.pakaiTanggal ? "checked" : ""}> <span data-info="ttd-tanggal">Tambahkan tanggal</span></label><input id="f-ttd-tgl" type="date" aria-label="Tanggal" value="${hariIni()}"></div></div>
      <label class="pilih-baris baris-simpan-ttd"><input type="checkbox" id="f-ttd-simpan" ${bolehSimpan ? "checked" : ""}> <span data-info="ttd-simpan">Simpan di perangkat ini untuk dipakai lagi</span></label>
      ${tambahan || ""}<p class="galat" hidden></p>`);
    let sumber = null; // { img, nama }
    let hasil = null;  // { png, url, lebar, tinggi }
    const kotak = isi.querySelector(".pratinjau-ttd");
    const barisSimpan = isi.querySelector(".baris-simpan-ttd");
    // nama lalu tanggal, sesuai urutan yang tertulis di bawah tanda tangan
    const keterangan = () => [isi.querySelector("#f-ttd-nama").value.trim(), isi.querySelector("#f-ttd-pakai-tgl").checked ? tanggalPanjang(isi.querySelector("#f-ttd-tgl").value) : ""].filter(Boolean);
    const tampilPratinjau = () => {
      if (!hasil) return;
      kotak.innerHTML = `<div class="ttd-pratinjau-isi"><img src="${hasil.url}" alt="Pratinjau tanda tangan">${keterangan().map((t) => `<span class="ttd-ket">${esc(t)}</span>`).join("")}</div>`;
    };
    // memilih tanda tangan (tersimpan atau sesi): kotak "simpan" disembunyikan bila sudah tersimpan
    const pakai = (t, tombol, sudahTersimpan) => {
      sumber = null; hasil = t;
      isi.querySelectorAll(".ttd-pilih").forEach((x) => x.classList.toggle("dipilih", x === tombol));
      tampilPratinjau();
      barisSimpan.hidden = !!sudahTersimpan;
      isi.querySelector(".galat").hidden = true;
    };
    const olah = async () => {
      if (!sumber) return;
      hasil = await olahTandaTangan(sumber.img, { hapusLatar: isi.querySelector("#f-ttd-latar").checked, ketelitian: parseInt(isi.querySelector("#f-ttd-teliti").value, 10) });
      tampilPratinjau();
    };
    let tunda = null;
    isi.addEventListener("input", (e) => { if (["f-ttd-nama", "f-ttd-pakai-tgl", "f-ttd-tgl"].includes(e.target.id)) tampilPratinjau(); });
    isi.addEventListener("input", (e) => { if (e.target.id === "f-ttd-teliti" || e.target.id === "f-ttd-latar") { clearTimeout(tunda); tunda = setTimeout(olah, 120); } });
    isi.addEventListener("click", async (e) => {
      const s = e.target.closest("[data-sesi]");
      if (s) { pakai(sesi[Number(s.dataset.sesi)], s, false); return; }
      const d = e.target.closest("[data-simpanan]");
      if (d) { pakai(tersimpan.find((x) => x.id === d.dataset.simpanan), d, true); return; }
      const h = e.target.closest("[data-hapus-ttd]");
      if (h) {
        const id = h.dataset.hapusTtd, t = tersimpan.find((x) => x.id === id);
        if (!(await konfirmasi("Hapus tanda tangan tersimpan?", "Gambar ini dihapus dari perangkat. Tanda tangan yang sudah ditempel di dokumen tidak berubah.", { ya: "Hapus", bahaya: true }))) return;
        await hapusTtd(id);
        tersimpan = tersimpan.filter((x) => x.id !== id);
        this.ttdSesi = this.ttdSesi.filter((x) => !t || x.url !== t.url);
        h.closest(".ttd-simpanan").remove();
        if (!tersimpan.length) { const bagian = isi.querySelector(".isian-tersimpan"); if (bagian) bagian.remove(); }
        if (hasil && t && hasil.url === t.url) { hasil = null; kotak.innerHTML = `<span class="bantu">Belum ada gambar.</span>`; barisSimpan.hidden = false; }
        return;
      }
      if (e.target.closest("[data-unggah]")) {
        const [b] = await pilihBerkas({ jenis: "gambar" });
        if (!b) return;
        if (!jenisGambar(b.bytes)) { const g = isi.querySelector(".galat"); g.textContent = "Berkas bukan gambar JPG atau PNG."; g.hidden = false; return; }
        try {
          const { img } = await muatGambar(b.bytes, b.tipe);
          sumber = { img, nama: b.nama };
          isi.querySelector(".nama-unggah").textContent = b.nama;
          isi.querySelectorAll(".ttd-pilih").forEach((x) => x.classList.remove("dipilih"));
          isi.querySelector(".galat").hidden = true;
          barisSimpan.hidden = false;
          await olah();
        } catch (err) { const g = isi.querySelector(".galat"); g.textContent = err.message; g.hidden = false; }
      }
    });
    if (tersimpan.length) pakai(tersimpan[0], isi.querySelector(".ttd-pilih"), true); // yang terakhir dipakai langsung terpilih
    const r = await bukaDialog({ judul, info: infoKunci, isi, lebar: "560px", tombol: [{ teks: "Batal", nilai: false }, { teks: "Tempel", jenis: "utama", nilai: true, sebelum: () => {
      if (!hasil) { const g = isi.querySelector(".galat"); g.textContent = "Pilih gambar tanda tangan dulu."; g.hidden = false; return false; }
    } }] });
    if (!r || !r.nilai) return null;
    const sudahTersimpan = tersimpan.some((x) => x.url === hasil.url);
    const mintaSimpan = isi.querySelector("#f-ttd-simpan").checked;
    if (!sudahTersimpan) { try { localStorage.setItem("lunpia.simpanTtd", mintaSimpan ? "ya" : "tidak"); } catch (e) { /* abaikan */ } }
    if (sudahTersimpan || mintaSimpan) await simpanTtd(hasil); // memperbarui urutan "terakhir dipakai"
    if (!this.ttdSesi.some((t) => t.url === hasil.url)) this.ttdSesi.unshift(Object.assign({ nama: sumber ? sumber.nama : "" }, hasil));
    this.ttdSesi = this.ttdSesi.slice(0, 6);
    this.ttdKet = { nama: isi.querySelector("#f-ttd-nama").value.trim(), pakaiTanggal: isi.querySelector("#f-ttd-pakai-tgl").checked };
    const ket = keterangan();
    const jadi = await gabungTtdTeks(hasil, ket); // yang disimpan di perangkat tetap tanda tangannya saja
    const id = this.dok.daftarGambar(jadi.png, jadi.url, jadi.lebar, jadi.tinggi);
    return { id, rasio: jadi.tinggi / jadi.lebar, ket, el: isi };
  }

  // ukuran tanda tangan dalam pecahan halaman tampilan, lebar tetap dalam cm (sama di semua halaman)
  kotakTtd(h, lebarCm, rasio, cu, cv) {
    const t = ukuranTampil(h.box, this.dok.sudut(h));
    const w = Math.min(0.9, (lebarCm * CM) / t.w);
    const hh = Math.min(0.9, (lebarCm * CM * rasio) / t.h);
    return { u: Math.max(0, Math.min(1 - w, cu - w / 2)), v: Math.max(0, Math.min(1 - hh, cv - hh / 2)), w, h: hh };
  }

  async ttd() {
    const p = await this.pilihTandaTangan("Tanda Tangan", "alat-ttd");
    if (!p) return;
    const i = this.aktif();
    const h = this.dok.halaman[i];
    const k = this.kotakTtd(h, 4, p.rasio, 0.72, 0.82);
    const t = this.dok.tambahTempelan(i, Object.assign({ jenis: "gambar", gambar: p.id }, k), false, { aksi: "Tanda Tangan Manual", detail: `Halaman ${i + 1}${p.ket.length ? ", " + p.ket.join(", ") : ""}` });
    this.editor.pilihTempelan(t.id);
    toast(`Tanda tangan ditempel di halaman ${i + 1}. Geser untuk memindah, tarik pojok kanan bawah untuk mengubah ukuran.`, { lama: 7000 });
  }

  async ttdOtomatis() {
    const dok = this.dok;
    const i = this.aktif();
    const acuan = this.acuanPosisi(i);
    const posisi = [["kanan-bawah", "Kanan bawah"], ["tengah-bawah", "Tengah bawah"], ["kiri-bawah", "Kiri bawah"], ["kanan-tengah", "Kanan tengah"], ["kanan-atas", "Kanan atas"], ["kiri-atas", "Kiri atas"]];
    const tambahan = `<div class="kisi-2"><div class="isian"><label for="f-oto-hal" data-info="otomatis-halaman">Halaman tujuan</label>
        <input id="f-oto-hal" type="text" placeholder="Kosong = semua (1-${dok.jumlah})" autocomplete="off"></div>
      <div class="isian"><label for="f-oto-lebar" data-info="otomatis-ukuran">Lebar tanda tangan (cm)</label><input id="f-oto-lebar" type="number" min="1" max="15" step="0.5" value="${acuan ? acuan.lebarCm.toFixed(1) : "4"}"></div></div>
      <div class="isian"><label for="f-oto-posisi" data-info="otomatis-posisi">Posisi</label>
        <select id="f-oto-posisi">${acuan ? `<option value="ikut" selected>Samakan dengan tanda tangan di halaman ${i + 1}</option>` : ""}${posisi.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>`;
    const p = await this.pilihTandaTangan("Tanda Tangan Otomatis", "alat-ttdotomatis", tambahan);
    if (!p) return;
    const f = p.el;
    const b = bacaRentang(f.querySelector("#f-oto-hal").value, dok.jumlah);
    if (b.galat) { await pesan("Halaman tujuan tidak valid", `<p>${esc(b.galat)}</p>`); return; }
    const lebarCm = Math.max(1, Math.min(15, parseFloat(f.querySelector("#f-oto-lebar").value) || 4));
    const pos = f.querySelector("#f-oto-posisi").value;
    const tepi = 0.06;
    const pusat = { "kanan-bawah": [0.78, 0.86], "tengah-bawah": [0.5, 0.86], "kiri-bawah": [0.22, 0.86], "kanan-tengah": [0.8, 0.5], "kanan-atas": [0.8, 0.1], "kiri-atas": [0.2, 0.1] };
    dok.catat();
    for (const n of b.halaman) {
      const h = dok.halaman[n - 1];
      let cu, cv;
      if (pos === "ikut" && acuan) { cu = acuan.cu; cv = acuan.cv; } else { [cu, cv] = pusat[pos]; }
      const k = this.kotakTtd(h, lebarCm, p.rasio, Math.max(tepi, Math.min(1 - tepi, cu)), Math.max(tepi, Math.min(1 - tepi, cv)));
      dok.tambahTempelan(n - 1, Object.assign({ jenis: "gambar", gambar: p.id }, k), true);
    }
    dok.catatLog("Tanda Tangan Otomatis", `Halaman ${ringkasRentang(b.halaman)}, lebar ${lebarCm} cm${p.ket.length ? ", " + p.ket.join(", ") : ""}`);
    toast(`Tanda tangan ditempel di ${b.halaman.length} halaman (${ringkasRentang(b.halaman)}).`, { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // posisi acuan dari tanda tangan yang dipilih (atau yang terakhir) di halaman aktif
  acuanPosisi(i) {
    const h = this.dok.halaman[i];
    if (!h) return null;
    const pilih = h.tempelan.find((t) => t.id === this.editor.terpilih && t.jenis === "gambar") || [...h.tempelan].reverse().find((t) => t.jenis === "gambar");
    if (!pilih) return null;
    const tampil = ukuranTampil(h.box, this.dok.sudut(h));
    return { cu: pilih.u + pilih.w / 2, cv: pilih.v + pilih.h / 2, lebarCm: (pilih.w * tampil.w) / CM };
  }

  async salinTempelan(id) {
    const c = this.dok.cariTempelan(id);
    if (!c) return;
    const isi = el(`<div class="isian"><label for="f-salin-hal" data-info="otomatis-halaman">Salin ke halaman</label>
      <input id="f-salin-hal" type="text" placeholder="Kosong = semua halaman lain" autocomplete="off"></div><p class="galat" hidden></p>`);
    let tujuan = [];
    const r = await bukaDialog({ judul: "Salin ke halaman lain", info: "tempelan-salin", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Salin", jenis: "utama", nilai: true, sebelum: () => {
      const b = bacaRentang(isi.querySelector("#f-salin-hal").value, this.dok.jumlah);
      if (b.galat) { const g = isi.querySelector(".galat"); g.textContent = b.galat; g.hidden = false; return false; }
      tujuan = b.halaman.filter((n) => n - 1 !== c.halaman);
    } }] });
    if (!r || !r.nilai || !tujuan.length) return;
    const asal = this.dok.halaman[c.halaman];
    const tAsal = ukuranTampil(asal.box, this.dok.sudut(asal));
    const lebarPt = c.tempelan.w * tAsal.w, tinggiPt = c.tempelan.h * tAsal.h;
    const cu = c.tempelan.u + c.tempelan.w / 2, cv = c.tempelan.v + c.tempelan.h / 2;
    this.dok.catat();
    for (const n of tujuan) {
      const h = this.dok.halaman[n - 1];
      let salinan;
      if (c.tempelan.jenis === "teks") salinan = Object.assign({}, c.tempelan); // teks: pojok kiri atas yang sama, ukuran huruf tetap
      else {
        const t = ukuranTampil(h.box, this.dok.sudut(h));
        const w = Math.min(0.9, lebarPt / t.w), hh = Math.min(0.9, tinggiPt / t.h);
        salinan = Object.assign({}, c.tempelan, { u: Math.max(0, Math.min(1 - w, cu - w / 2)), v: Math.max(0, Math.min(1 - hh, cv - hh / 2)), w, h: hh });
      }
      delete salinan.id;
      this.dok.tambahTempelan(n - 1, salinan, true);
    }
    this.dok.catatLog(c.tempelan.jenis === "teks" ? "Salin Teks" : "Salin Tanda Tangan", `Dari halaman ${c.halaman + 1} ke halaman ${ringkasRentang(tujuan)}`);
    toast(`Disalin ke ${tujuan.length} halaman.`, { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => this.dok.urungkan() } });
  }

  // ---------- Teks ----------
  teks() {
    const i = this.aktif();
    const t = this.dok.tambahTempelan(i, { jenis: "teks", teks: "Ketik teks di sini", u: 0.3, v: 0.45, w: 0.4, h: 0.03, ukuran: 12, warna: "#000000" }, false, { aksi: "Tambah Teks", detail: `Halaman ${i + 1}` });
    this.editor.pilihTempelan(t.id);
    setTimeout(() => this.editor.ubahTeks(t.id), 50);
  }

  // ---------- Gambar ----------
  async gambar() {
    const [b] = await pilihBerkas({ jenis: "gambar" });
    if (!b) return;
    const jenis = jenisGambar(b.bytes);
    if (!jenis) { await pesan("Bukan gambar", "<p>Pilih berkas gambar (JPG, PNG, WEBP, BMP, atau GIF).</p>"); return; }
    const i = this.aktif();
    const isi = el(`<p class="bantu">${esc(b.nama)}</p><fieldset><legend data-info="gambar-mode">Cara menambahkan</legend>
      <label class="pilih-baris"><input type="radio" name="mode" value="tempel" checked> Tempel di halaman ${i + 1} (bisa digeser dan diubah ukurannya)</label>
      <label class="pilih-baris"><input type="radio" name="mode" value="setelah"> Jadikan halaman baru setelah halaman ${i + 1}</label>
      <label class="pilih-baris"><input type="radio" name="mode" value="akhir"> Jadikan halaman baru di akhir dokumen</label></fieldset>`);
    const r = await bukaDialog({ judul: "Tambah Gambar", info: "alat-gambar", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Tambahkan", jenis: "utama", nilai: true }] });
    if (!r || !r.nilai) return;
    const mode = isi.querySelector("input[name=mode]:checked").value;
    try {
      if (mode === "tempel") {
        const { img } = await muatGambar(b.bytes, b.tipe);
        const g = await olahTandaTangan(img, { hapusLatar: false, pangkas: false });
        const id = this.dok.daftarGambar(g.png, g.url, g.lebar, g.tinggi);
        const h = this.dok.halaman[i];
        const k = this.kotakTtd(h, 8, g.tinggi / g.lebar, 0.5, 0.4);
        const t = this.dok.tambahTempelan(i, Object.assign({ jenis: "gambar", gambar: id }, k), false, { aksi: "Tambah Gambar", detail: `Halaman ${i + 1}` });
        this.editor.pilihTempelan(t.id);
      } else {
        const pdf = await pdfDariGambar([await siapkanGambarPdf(b.bytes)]);
        await this.app.imporKeDokumen([{ nama: b.nama, bytes: pdf, ukuran: pdf.length }], mode === "akhir" ? this.dok.jumlah : i + 1, { aksi: "Tambah Gambar", detail: `${b.nama} sebagai halaman baru` });
        toast("Gambar ditambahkan sebagai halaman baru.", { jenis: "sukses", aksi: { teks: "Urungkan", fn: () => this.dok.urungkan() } });
      }
    } catch (e) { this.app.galat("Gambar tidak bisa ditambahkan", e); }
  }

  // ---------- Password dan Kunci ----------
  async sandi() {
    const isi = el(`<p class="peringatan-kotak">${ikon("peringatan")}<span>Kata sandi <strong>tidak bisa dipulihkan</strong>. Bila lupa, berkas tidak bisa dibuka siapa pun.</span></p>
      <div class="isian"><label for="f-pw-1" data-info="sandi-isi">Kata sandi</label><div class="sebaris"><input id="f-pw-1" type="password" autocomplete="new-password">
        <button type="button" class="ikon-tombol" data-lihat aria-label="Tampilkan kata sandi">${ikon("mata")}</button></div></div>
      <div class="isian"><label for="f-pw-2" data-info="sandi-ulang">Ulangi kata sandi</label><input id="f-pw-2" type="password" autocomplete="new-password"></div>
      <p class="galat" hidden></p>`);
    isi.querySelector("[data-lihat]").onclick = () => { isi.querySelectorAll("input").forEach((x) => { x.type = x.type === "password" ? "text" : "password"; }); };
    let sandi = "";
    const r = await bukaDialog({ judul: "Simpan dengan Password", info: "alat-sandi", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Lanjut simpan", jenis: "utama", nilai: true, sebelum: () => {
      const a = isi.querySelector("#f-pw-1").value, b = isi.querySelector("#f-pw-2").value, g = isi.querySelector(".galat");
      if (a.length < 4) { g.textContent = "Kata sandi minimal 4 karakter."; g.hidden = false; return false; }
      if (a !== b) { g.textContent = "Kedua kata sandi tidak sama."; g.hidden = false; return false; }
      sandi = a;
    } }] });
    if (!r || !r.nilai) return;
    await this.simpan({ enkripsi: { userPassword: sandi, ownerPassword: acakSandi(), permissions: IZIN_PENUH }, akhiran: "_password", pesanSukses: "Berkas berpassword tersimpan", catatan: { aksi: "Password Protection", detail: "Disimpan dengan kata sandi buka" } });
  }

  async kunci() {
    const isi = el(`<p>Berkas bisa dibuka siapa saja tanpa kata sandi, tetapi <strong>tidak bisa diubah</strong>, diberi komentar, atau diisi formulir di pembaca PDF.</p>
      <label class="pilih-baris"><input type="checkbox" id="f-kunci-cetak" checked> <span data-info="kunci-cetak">Izinkan mencetak</span></label>
      <label class="pilih-baris"><input type="checkbox" id="f-kunci-salin" checked> <span data-info="kunci-salin">Izinkan menyalin teks</span></label>
      <p class="bantu">Catatan: penguncian ini dihormati oleh pembaca PDF umum (Adobe, Edge, Chrome). Ini bukan pengganti tanda tangan digital bersertifikat.</p>`);
    const r = await bukaDialog({ judul: "Kunci PDF", info: "alat-kunci", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Lanjut simpan", jenis: "utama", nilai: true }] });
    if (!r || !r.nilai) return;
    const izin = {
      printing: isi.querySelector("#f-kunci-cetak").checked ? "highResolution" : false,
      copying: isi.querySelector("#f-kunci-salin").checked,
      contentAccessibility: true, modifying: false, annotating: false, fillingForms: false, documentAssembly: false,
    };
    await this.simpan({ enkripsi: { userPassword: "", ownerPassword: acakSandi(), permissions: izin }, akhiran: "_terkunci", pesanSukses: "Berkas terkunci tersimpan", catatan: { aksi: "Lock Document (Read-Only)", detail: `Cetak ${izin.printing ? "boleh" : "dilarang"}, salin ${izin.copying ? "boleh" : "dilarang"}` } });
  }

  // Buka Kunci: simpan salinan tanpa kata sandi dari berkas yang sudah dibuka dengan kata sandinya.
  // Pembatasan pemilik (tidak boleh diubah, dsb.) sengaja TIDAK dihapus: itu pengaman yang dipasang pemiliknya.
  async bukaKunci() {
    const dok = this.dok;
    if (!dok || dok.jumlah === 0) return;
    const berSandi = [...dok.sumber.values()].some((s) => typeof s.sandi === "string");
    if (dok.izin && !dok.izin.editing) {
      await pesan("Berkas dikunci pemiliknya", `<p>Berkas ini dibatasi oleh pemiliknya (misalnya tidak boleh diubah). LUNPIA tidak menghapus pembatasan seperti itu. Bila Anda berhak mengubahnya, minta berkas yang tidak dikunci kepada pemiliknya.</p>${berSandi ? '<p class="bantu">Kata sandi buka sudah benar, tetapi pembatasan pemilik tetap berlaku.</p>' : ""}`);
      return;
    }
    if (!berSandi) {
      await pesan("Berkas ini tidak memakai kata sandi", `<p>Berkas ini bisa dibuka tanpa kata sandi, jadi tidak ada yang perlu dibuka kuncinya. Untuk menyimpan salinan biasa, tekan Simpan.</p>`);
      return;
    }
    const ya = await bukaDialog({ judul: "Buka Kunci PDF", info: "aksi-bukakunci", isi: `<p>Berkas dibuka dengan kata sandi yang Anda masukkan tadi. Salinan yang disimpan <strong>tidak memakai kata sandi lagi</strong>, jadi siapa pun yang menerimanya bisa membukanya.</p><p class="bantu">Berkas aslinya tidak diubah.</p>`, tombol: [{ teks: "Batal", nilai: false }, { teks: "Lanjut simpan", jenis: "utama", nilai: true }] });
    if (!ya || !ya.nilai) return;
    await this.simpan({ akhiran: "_unlocked", judul: "Simpan salinan tanpa kata sandi", pesanSukses: "Salinan tanpa kata sandi tersimpan", catatan: { aksi: "Buka Kunci", detail: "Disimpan tanpa kata sandi buka" } });
  }

  // ---------- Bagikan ----------
  // PDF dibuat dulu, baru tombol "Bagikan" ditampilkan: lembar bagikan hanya boleh dibuka langsung dari ketukan.
  async bagikanDokumen() {
    const dok = this.dok;
    if (!dok || dok.jumlah === 0) return;
    const adaTtd = dok.halaman.some((h) => h.tempelan.some((t) => t.jenis === "gambar"));
    const nama = namaDasar(dok.nama) + (adaTtd ? "_sign" : dok.adaPerubahan ? "_edit" : "") + ".pdf";
    let bytes;
    try {
      muat("Menyiapkan PDF…");
      await jeda();
      bytes = (await buatPdf(dok, { judul: namaDasar(nama), petugas: this.app.petugas() })).bytes;
      selesaiMuat();
    } catch (e) { selesaiMuat(); this.app.galat("Gagal menyiapkan PDF", e); return; }
    const daftar = [{ bytes, nama }];
    if (!bisaBagikan(daftar)) { await pesan("Tidak bisa dibagikan langsung", "<p>Perangkat atau peramban ini tidak mendukung berbagi berkas. Simpan dulu, lalu kirim berkasnya dari aplikasi tujuan.</p>"); return; }
    await bukaDialog({ judul: "Siap dibagikan", info: "alat-bagikan", isi: `<p>${ikon("berkas")} <strong>${esc(nama)}</strong> · ${ukuranTeks(bytes.length)}</p><p class="bantu">Pilih aplikasi tujuan (misalnya WhatsApp) setelah menekan Bagikan.</p>`, tombol: [{ teks: "Batal", nilai: false }, { teks: "Bagikan", jenis: "utama", nilai: true, sebelum: async () => {
      try { return await bagikan(daftar); } catch (e) { this.app.galat("Tidak bisa membagikan", e); }
    } }] });
  }

  // ---------- Simpan ----------
  async simpan({ enkripsi = null, akhiran = null, pesanSukses = "Tersimpan", catatan = null, formatAwal = "pdf", judul = null } = {}) {
    const dok = this.dok;
    if (!dok || dok.jumlah === 0) { toast("Tidak ada halaman untuk disimpan.", { jenis: "peringatan" }); return false; }
    const adaTtd = dok.halaman.some((h) => h.tempelan.some((t) => t.jenis === "gambar"));
    const dasar = namaDasar(dok.nama) + (akhiran || (adaTtd ? "_sign" : "_edit"));
    const petugas = this.app.petugas() || dok.petugas || "";
    const isi = el(`${enkripsi ? "" : `<fieldset><legend data-info="simpan-format">Format</legend>
        <label class="pilih-baris"><input type="radio" name="fmt" value="pdf" checked> PDF (.pdf)</label>
        <label class="pilih-baris"><input type="radio" name="fmt" value="jpg"> Gambar JPG (.jpg)</label>
        <label class="pilih-baris"><input type="radio" name="fmt" value="png"> Gambar PNG (.png)</label>
        <small class="bantu" data-catatan-gambar hidden>${dok.jumlah > 1 ? "Dokumen banyak halaman disimpan sebagai satu berkas ZIP berisi gambar per halaman." : "Satu gambar untuk halaman ini."}</small></fieldset>`}
      <div class="isian"><label for="f-simpan-nama" data-info="simpan-nama">Nama berkas</label><input id="f-simpan-nama" type="text" value="${esc(dasar + ".pdf")}"></div>
      ${enkripsi ? "" : `<div class="isian pdf-saja"><label for="f-simpan-kompres" data-info="simpan-kompres">Ukuran berkas</label><select id="f-simpan-kompres"><option value="">Asli (tanpa kompresi)</option>${Object.entries(TINGKAT).map(([k, t]) => `<option value="${k}">${esc(t.nama)}</option>`).join("")}</select></div>`}
      <div class="isian pdf-saja"><label for="f-simpan-petugas" data-info="simpan-petugas">Nama petugas</label><input id="f-simpan-petugas" type="text" value="${esc(petugas)}" placeholder="Dicatat di riwayat perubahan" autocomplete="name"></div>
      <label class="pilih-baris pdf-saja"><input type="checkbox" id="f-simpan-riwayat" ${dok.catatRiwayat ? "checked" : ""}> <span data-info="simpan-riwayat">Catat riwayat perubahan di berkas</span></label>
      <p class="bantu">${dok.jumlah} halaman${dok.nomor ? ", dengan nomor halaman" : ""}${dok.watermark ? ", dengan watermark" : ""}${dok.ukuranHalaman ? ", ukuran " + namaUkuran(dok.ukuranHalaman) : ""}${adaTtd ? ", dengan tanda tangan" : ""}${enkripsi ? (enkripsi.userPassword ? ", dengan password" : ", terkunci") : ""}.</p>`);
    const ubahEkstensi = () => {
      const f = (isi.querySelector("input[name=fmt]:checked") || { value: "pdf" }).value;
      const kolom = isi.querySelector("#f-simpan-nama");
      const ext = f === "pdf" ? ".pdf" : f === "png" ? ".png" : ".jpg";
      kolom.value = kolom.value.replace(/\.(pdf|png|jpe?g|zip)$/i, "") + ext;
      isi.querySelectorAll(".pdf-saja").forEach((x) => { x.hidden = f !== "pdf"; });
      const c = isi.querySelector("[data-catatan-gambar]"); if (c) c.hidden = f === "pdf";
    };
    isi.addEventListener("change", (e) => { if (e.target.name === "fmt") ubahEkstensi(); });
    if (!enkripsi && formatAwal !== "pdf") { const rb = isi.querySelector(`input[name=fmt][value=${formatAwal}]`); if (rb) { rb.checked = true; ubahEkstensi(); } } // "PDF ke gambar": dialog Simpan langsung berformat gambar
    const r = await bukaDialog({ judul: judul || (formatAwal !== "pdf" && !enkripsi ? "PDF ke gambar" : "Simpan"), info: "alat-simpan", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Simpan", jenis: "utama", nilai: true }] });
    if (!r || !r.nilai) return false;
    const fmt = (isi.querySelector("input[name=fmt]:checked") || { value: "pdf" }).value;
    let nama = isi.querySelector("#f-simpan-nama").value.trim() || dasar + (fmt === "pdf" ? ".pdf" : "." + fmt);
    const namaPetugas = isi.querySelector("#f-simpan-petugas").value.trim();
    this.app.aturPetugas(namaPetugas);
    dok.petugas = namaPetugas;
    dok.catatRiwayat = isi.querySelector("#f-simpan-riwayat").checked;
    try {
      if (fmt !== "pdf") { // gambar JPG/PNG (ZIP bila banyak halaman)
        const hasil = await this.app.alat.dokumenKeGambar(dok, fmt, (i, n) => muat(`Membuat gambar halaman ${i} dari ${n}…`, ((i - 1) / n) * 100), namaPetugas);
        selesaiMuat();
        if (hasil.banyak) nama = nama.replace(/\.(png|jpe?g|zip)$/i, "") + ".zip";
        const s = await simpanBerkas(hasil.bytes, nama, hasil.mime);
        if (!s) return false;
        toast(`Gambar tersimpan: ${s.nama}` + (s.cara === "unduh" ? " (folder Unduhan)" : ""), { jenis: "sukses", lama: 10000, aksi: aksiBagikan([{ bytes: hasil.bytes, nama: s.nama, mime: hasil.mime }], (e) => this.app.galat("Tidak bisa membagikan", e)) });
        return true;
      }
      muat("Menyiapkan PDF…");
      await jeda();
      let { bytes, hurufDiganti } = await buatPdf(dok, { enkripsi, judul: namaDasar(nama), petugas: namaPetugas, catatan });
      const kompres = enkripsi ? "" : isi.querySelector("#f-simpan-kompres").value;
      let infoKompres = "";
      if (kompres) {
        try {
          muat("Mengompres gambar…", 0);
          const h = await kompresPdf(bytes, { mode: kompres }, (p) => muat("Mengompres gambar…", p * 100));
          infoKompres = h.lebihKecil ? ` Dikompres ${Math.round(((h.awal - h.akhir) / h.awal) * 100)}% (${ukuranTeks(h.awal)} → ${ukuranTeks(h.akhir)}).` : " Berkas sudah ringkas, ukuran tidak berubah.";
          bytes = h.bytes;
        } catch (e) { infoKompres = " Kompresi gagal, berkas disimpan tanpa kompresi."; console.error(e); }
      }
      selesaiMuat();
      const s = await simpanBerkas(bytes, nama);
      if (!s) return false;
      if (!enkripsi) dok.adaPerubahan = false;
      this.editor.perbaruiStatus();
      toast(`${pesanSukses}: ${s.nama}` + (s.cara === "unduh" ? " (folder Unduhan)." : ".") + infoKompres, { jenis: "sukses", lama: 10000, aksi: aksiBagikan([{ bytes, nama: s.nama }], (e) => this.app.galat("Tidak bisa membagikan", e)) });
      if (hurufDiganti) toast(`${hurufDiganti} huruf khusus di teks tempelan diganti tanda tanya karena tidak didukung huruf PDF standar.`, { jenis: "peringatan", lama: 9000 });
      return true;
    } catch (e) { selesaiMuat(); this.app.galat("Gagal menyimpan", e); return false; }
  }
}
