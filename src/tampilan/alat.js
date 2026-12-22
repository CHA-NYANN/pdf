// Dialog untuk alat-alat selain penyuntingan halaman: Berkas ke PDF, QR Code (buat dan pindai), Kompres PDF,
// hapus/pindah halaman, daftar izin berkas, dan Simpan sebagai gambar.
import { zipSync } from "fflate";
import { ikon } from "../ui/ikon.js";
import { bukaDialog, esc, toast, muat, selesaiMuat, jeda, pesan } from "../ui/dialog.js";
import { bacaRentang, ringkasRentang } from "../inti/rentang.js";
import { pdfDariBerkas, buatPdf, IZIN_PENUH } from "../inti/buatpdf.js";
import { pilihBerkas, simpanBerkas, bacaTeks, namaDasar, ukuranTeks } from "../layanan/berkas.js";
import { jenisGambar, siapkanGambarPdf } from "../layanan/gambar.js";
import { bukaPdf, bacaIzin, LABEL_IZIN, halamanKeBlob, gambarHalaman, SandiDiperlukan } from "../layanan/pdfjs.js";
import { buatQrPng, pindaiGambar, mulaiKamera } from "../layanan/qr.js";
import { kompresPdf, TINGKAT } from "../layanan/kompres.js";
import { aksiBagikan } from "../layanan/bagikan.js";
import { urutkanBerkas, pindahButir } from "../inti/urutan.js";
import { htmlAlatUrut, htmlPegangan, pasangSeret } from "../ui/seret.js";

function el(html) { const d = document.createElement("div"); d.innerHTML = html; return d; }
const persen = (a, b) => Math.round(((a - b) / a) * 100);

export class Alat {
  constructor(app) { this.app = app; }
  get dok() { return this.app.dok; }

  // ---------- Berkas ke PDF (gambar dan teks) ----------
  async berkasKePdf(berkasAwal) {
    let daftar = berkasAwal || await pilihBerkas({ jenis: "campur", banyak: true });
    if (!daftar.length) return;
    const jenisDari = (b) => (/\.txt$/i.test(b.nama) || b.tipe === "text/plain" ? "txt" : jenisGambar(b.bytes) ? "gambar" : null);
    const isi = el(`<p class="bantu">Berkas digabung menjadi satu PDF menurut urutan di bawah. Gambar tidak diregangkan; teks panjang bersambung ke halaman berikutnya.</p>
      ${htmlAlatUrut()}<ol class="daftar-gabung" data-info="berkas-daftar" data-info-letak="sebaris"></ol>
      <button type="button" class="tombol kecil" data-tambah>${ikon("gabung")}<span>Tambah berkas lain</span></button><p class="galat" hidden></p>`);
    const ol = isi.querySelector(".daftar-gabung");
    let gambarDaftar = () => {
      ol.innerHTML = daftar.map((b, i) => { const j = jenisDari(b); return `<li>${htmlPegangan()}<span class="nama-berkas">${ikon(j === "txt" ? "txt" : j === "gambar" ? "gambar" : "peringatan")} ${esc(b.nama)} <small>${j ? ukuranTeks(b.ukuran) : "tidak dikenali, dilewati"}</small></span>
        <span class="aksi-kecil"><button type="button" class="ikon-tombol kecil" data-gerak="${i}:-1" aria-label="Naikkan" ${i === 0 ? "disabled" : ""}>${ikon("atas")}</button>
        <button type="button" class="ikon-tombol kecil" data-gerak="${i}:1" aria-label="Turunkan" ${i === daftar.length - 1 ? "disabled" : ""}>${ikon("bawah")}</button>
        <button type="button" class="ikon-tombol kecil bahaya" data-buang="${i}" aria-label="Keluarkan dari daftar">${ikon("tutup")}</button></span></li>`; }).join("");
    };
    const gambarSemua = gambarDaftar;
    gambarDaftar = () => { gambarSemua(); for (const u of isi.querySelectorAll("[data-urut]")) u.disabled = daftar.length < 2; };
    gambarDaftar();
    pasangSeret(ol, (dari, ke) => { daftar = pindahButir(daftar, dari, ke); gambarDaftar(); });
    isi.addEventListener("click", async (e) => {
      const g = e.target.closest("[data-gerak]"), b = e.target.closest("[data-buang]"), t = e.target.closest("[data-tambah]"), u = e.target.closest("[data-urut]");
      if (u) { daftar = urutkanBerkas(daftar, u.dataset.urut); gambarDaftar(); }
      if (g) { const [i, d] = g.dataset.gerak.split(":").map(Number); [daftar[i], daftar[i + d]] = [daftar[i + d], daftar[i]]; gambarDaftar(); }
      if (b) { daftar.splice(Number(b.dataset.buang), 1); gambarDaftar(); }
      if (t) { daftar = daftar.concat(await pilihBerkas({ jenis: "campur", banyak: true })); gambarDaftar(); }
    });
    const r = await bukaDialog({ judul: "Berkas ke PDF", info: "aksi-berkaspdf", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Buat PDF", jenis: "utama", nilai: true, sebelum: () => {
      if (!daftar.some((b) => jenisDari(b))) { const g = isi.querySelector(".galat"); g.textContent = "Pilih minimal satu gambar atau berkas teks (.txt)."; g.hidden = false; return false; }
    } }] });
    if (!r || !r.nilai) return;
    try {
      muat("Membuat PDF…");
      await jeda();
      const susunan = [];
      for (const b of daftar) {
        const j = jenisDari(b);
        if (j === "txt") susunan.push({ jenis: "txt", teks: bacaTeks(b.bytes) });
        else if (j === "gambar") susunan.push(await siapkanGambarPdf(b.bytes));
      }
      const bytes = await pdfDariBerkas(susunan);
      selesaiMuat();
      const nama = (daftar.length === 1 ? namaDasar(daftar[0].nama.replace(/\.[^.]+$/, "")) : "Berkas") + ".pdf";
      const lewat = daftar.length - susunan.length;
      if (await this.app.bukaBanyak([{ nama, bytes, ukuran: bytes.length }], nama)) this.dok.adaPerubahan = true;
      this.app.editor.perbaruiStatus();
      toast(`${susunan.length} berkas menjadi PDF. Tekan Simpan untuk menyimpannya.${lewat ? ` ${lewat} berkas dilewati karena bukan gambar atau teks.` : ""}`, { jenis: lewat ? "peringatan" : "sukses", lama: 7000 });
    } catch (e) { selesaiMuat(); this.app.galat("Berkas tidak bisa diubah menjadi PDF", e); }
  }

  // ---------- Hapus dan pindah halaman ----------
  async hapusHalaman() {
    const dok = this.dok;
    const aktif = this.app.editor.halamanAktif;
    if (dok.jumlah <= 1) { toast("Dokumen harus punya minimal satu halaman.", { jenis: "peringatan" }); return; }
    const isi = el(`<fieldset><legend data-info="hapus-mode">Yang dihapus</legend>
        <label class="pilih-baris"><input type="radio" name="mode" value="satu" checked> Halaman yang sedang dipilih (halaman ${aktif + 1})</label>
        <label class="pilih-baris"><input type="radio" name="mode" value="rentang"> Beberapa halaman sekaligus</label>
        <input id="f-hapus-rentang" type="text" placeholder="Contoh: 1, 3-5, 9" autocomplete="off" data-info="hapus-rentang" data-info-letak="sebaris"></fieldset><p class="galat" hidden></p>`);
    isi.addEventListener("input", (e) => { if (e.target.id === "f-hapus-rentang") isi.querySelector("input[name=mode][value=rentang]").checked = true; });
    let buang = [];
    const r = await bukaDialog({ judul: "Hapus Halaman", info: "alat-hapus", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Hapus", jenis: "bahaya", nilai: true, sebelum: () => {
      const g = isi.querySelector(".galat");
      if (isi.querySelector("input[name=mode]:checked").value === "satu") buang = [aktif + 1];
      else {
        const b = bacaRentang(isi.querySelector("#f-hapus-rentang").value, dok.jumlah);
        if (b.galat || !b.halaman.length) { g.textContent = b.galat || "Tulis nomor halaman yang akan dihapus."; g.hidden = false; return false; }
        buang = b.halaman;
      }
      if (buang.length >= dok.jumlah) { g.textContent = "Tidak bisa menghapus semua halaman. Sisakan minimal satu."; g.hidden = false; return false; }
    } }] });
    if (!r || !r.nilai) return;
    dok.hapusHalaman(buang.map((n) => n - 1));
    toast(`Halaman ${ringkasRentang(buang)} dihapus.`, { aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  async pindahKe(i) {
    const dok = this.dok;
    const isi = el(`<p>Pindahkan halaman <strong>${i + 1}</strong> ke posisi baru.</p>
      <div class="isian"><label for="f-pindah" data-info="pindah-posisi">Posisi tujuan (1 - ${dok.jumlah})</label><input id="f-pindah" type="number" min="1" max="${dok.jumlah}" value="${i + 1}"></div><p class="galat" hidden></p>`);
    let tujuan = i;
    const r = await bukaDialog({ judul: "Pindahkan Halaman", info: "hal-tombol", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Pindahkan", jenis: "utama", nilai: true, sebelum: () => {
      const n = parseInt(isi.querySelector("#f-pindah").value, 10);
      if (!(n >= 1 && n <= dok.jumlah)) { const g = isi.querySelector(".galat"); g.textContent = `Isi angka 1 sampai ${dok.jumlah}.`; g.hidden = false; return false; }
      tujuan = n - 1;
    } }] });
    if (!r || !r.nilai || tujuan === i) return;
    dok.pindahHalaman(i, tujuan);
    this.app.editor.halamanAktif = tujuan;
    this.app.editor.gulirKe(tujuan);
    toast(`Halaman ${i + 1} dipindah ke posisi ${tujuan + 1}.`, { aksi: { teks: "Urungkan", fn: () => dok.urungkan() } });
  }

  // ---------- Izin berkas ----------
  lihatIzin(izin) {
    const baris = LABEL_IZIN.map(([k, label]) => `<li class="izin-baris ${izin[k] ? "ya" : "tidak"}">${ikon(izin[k] ? "centang" : "tutup")}<span>${label}</span><small>${izin[k] ? "diizinkan" : "tidak diizinkan"}</small></li>`).join("");
    return bukaDialog({ judul: "Izin Berkas", info: "izin-banner", isi: `<ul class="daftar-izin">${baris}</ul><p class="bantu">Pemilik berkas menetapkan izin ini. LUNPIA menghormatinya: tombol yang tidak diizinkan dinonaktifkan.</p>`, tombol: [{ teks: "Tutup", jenis: "utama", nilai: true }] });
  }

  // ---------- QR Code: membuat ----------
  async qrBuat() {
    let png = null;
    const isi = el(`<div class="isian"><label for="f-qr-isi" data-info="qr-isi">Tautan atau tulisan</label><input id="f-qr-isi" type="text" placeholder="https://…" autocomplete="off"></div>
      <fieldset><legend data-info="qr-jenis">Jenis QR Code</legend>
        <label class="pilih-baris"><input type="radio" name="qr-jenis" value="logo" checked> Dengan logo BBPOM di tengah</label>
        <label class="pilih-baris"><input type="radio" name="qr-jenis" value="polos"> QR Code polos (tanpa logo)</label></fieldset>
      <div class="qr-hasil papan-catur" data-info="qr-hasil" data-info-letak="sebaris"><span class="bantu">QR Code akan tampil di sini.</span></div><p class="galat" hidden></p>`);
    const kotak = isi.querySelector(".qr-hasil"), galat = isi.querySelector(".galat");
    let tunda = null, urut = 0;
    const buat = async () => {
      const teks = isi.querySelector("#f-qr-isi").value.trim();
      const saya = ++urut;
      if (!teks) { png = null; kotak.innerHTML = `<span class="bantu">QR Code akan tampil di sini.</span>`; galat.hidden = true; return; }
      try {
        const h = await buatQrPng(teks, { logo: isi.querySelector("input[name=qr-jenis]:checked").value === "logo" });
        if (saya !== urut) return;
        png = h; galat.hidden = true;
        kotak.innerHTML = `<img src="${h.url}" alt="QR Code">`;
      } catch (e) { if (saya !== urut) return; png = null; kotak.innerHTML = ""; const msg = typeof e === "string" ? e : (e && e.message) || String(e); galat.textContent = /overflow|too long/i.test(msg) ? "Tulisan terlalu panjang untuk dijadikan QR Code." : msg; galat.hidden = false; }
    };
    isi.addEventListener("input", () => { clearTimeout(tunda); tunda = setTimeout(buat, 200); });
    isi.addEventListener("change", buat);
    const r = await bukaDialog({ judul: "Pembuat QR Code", info: "aksi-qrbuat", isi, tombol: [{ teks: "Tutup", nilai: false }, { teks: "Simpan PNG", jenis: "utama", nilai: true, sebelum: async () => {
      if (!png) { galat.textContent = "Isi tautan atau tulisan dulu."; galat.hidden = false; return false; }
      const bersih = isi.querySelector("#f-qr-isi").value.trim().replace(/[^a-zA-Z0-9]/g, "_").slice(0, 20);
      const bytes = new Uint8Array(await png.blob.arrayBuffer());
      const s = await simpanBerkas(bytes, `QR_${bersih}_LUNPIA.png`, "image/png");
      if (!s) return false;
      toast(`QR Code tersimpan: ${s.nama}` + (s.cara === "unduh" ? " (folder Unduhan)" : ""), { jenis: "sukses", lama: 10000, aksi: aksiBagikan([{ bytes, nama: s.nama, mime: "image/png" }], (e) => this.app.galat("Tidak bisa membagikan", e)) });
    } }] });
    if (png) URL.revokeObjectURL(png.url);
    return r;
  }

  // ---------- QR Code: memindai ----------
  async qrPindai() {
    let kamera = null, hasil = "";
    const isi = el(`<p class="bantu">Pilih gambar, seret ke kotak ini, atau tempel dengan Ctrl+V.</p>
      <div class="dropzone" tabindex="0" role="button" data-info="qr-sumber" data-info-letak="sebaris">${ikon("kamera")}<strong>Klik, seret, atau tempel gambar QR Code</strong></div>
      <div class="kamera-kotak" hidden><video muted playsinline></video><button type="button" class="tombol kecil" data-kamera-stop>Matikan kamera</button></div>
      <button type="button" class="tombol" data-kamera data-info="qr-kamera" data-info-letak="sebaris">${ikon("kamera")}<span>Pindai dengan kamera</span></button>
      <div class="isian qr-pindai-hasil"><label for="f-qr-hasil" data-info="qr-hasil-pindai">Hasil pindai</label><textarea id="f-qr-hasil" rows="3" readonly placeholder="Menunggu gambar…"></textarea></div>
      <div class="aksi-baris"><button type="button" class="tombol kecil" data-salin disabled>${ikon("salin")}<span>Salin</span></button><button type="button" class="tombol kecil utama" data-buka disabled>${ikon("tautan")}<span>Buka tautan</span></button></div>`);
    const area = isi.querySelector("#f-qr-hasil"), tSalin = isi.querySelector("[data-salin]"), tBuka = isi.querySelector("[data-buka]");
    const kotakKamera = isi.querySelector(".kamera-kotak"), video = isi.querySelector("video");
    const tampilHasil = (t) => {
      hasil = t === null ? "" : t;
      area.value = t === null ? "Tidak ada QR Code yang terbaca. Pastikan gambarnya jelas dan QR Code terlihat utuh." : t;
      tSalin.disabled = t === null || t === "";
      tBuka.disabled = !/^https?:\/\//i.test(hasil);
    };
    const hentikanKamera = () => { if (kamera) { kamera.berhenti(); kamera = null; } kotakKamera.hidden = true; };
    const proses = async (berkas) => {
      if (!berkas) return;
      hentikanKamera();
      area.value = "Memindai…";
      try { tampilHasil(await pindaiGambar(berkas)); } catch (e) { tampilHasil(null); area.value = "Gambar tidak bisa dibaca."; }
    };
    const pilih = async () => { const [b] = await pilihBerkas({ jenis: "gambar" }); if (b) await proses(new Blob([b.bytes], { type: b.tipe || "image/png" })); };
    const zona = isi.querySelector(".dropzone");
    zona.addEventListener("click", pilih);
    zona.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pilih(); } });
    zona.addEventListener("dragover", (e) => { e.preventDefault(); zona.classList.add("sedang"); });
    zona.addEventListener("dragleave", () => zona.classList.remove("sedang"));
    zona.addEventListener("drop", (e) => { e.preventDefault(); e.stopPropagation(); zona.classList.remove("sedang"); const f = e.dataTransfer.files[0]; if (f && f.type.startsWith("image/")) proses(f); else tampilHasil(null); });
    const tempel = (e) => { const it = [...(e.clipboardData ? e.clipboardData.items : [])].find((x) => x.kind === "file" && x.type.startsWith("image/")); if (it) { e.preventDefault(); proses(it.getAsFile()); } };
    document.addEventListener("paste", tempel);
    isi.querySelector("[data-kamera]").addEventListener("click", async () => {
      hentikanKamera();
      kotakKamera.hidden = false;
      area.value = "Membuka kamera…";
      kamera = await mulaiKamera(video, (t) => { tampilHasil(t); kotakKamera.hidden = true; kamera = null; }, (m) => { kotakKamera.hidden = true; area.value = m; });
      if (!kotakKamera.hidden) area.value = "Arahkan kamera ke QR Code…";
    });
    isi.querySelector("[data-kamera-stop]").addEventListener("click", () => { hentikanKamera(); area.value = ""; });
    tSalin.addEventListener("click", async () => { try { await navigator.clipboard.writeText(hasil); toast("Hasil disalin.", { jenis: "sukses", lama: 2000 }); } catch (e) { area.select(); toast("Salin dengan Ctrl+C.", { lama: 3000 }); } });
    tBuka.addEventListener("click", () => { window.open(hasil, "_blank", "noopener,noreferrer"); });
    await bukaDialog({ judul: "Pemindai QR Code", info: "aksi-qrpindai", isi, tombol: [{ teks: "Tutup", jenis: "utama", nilai: true }] });
    document.removeEventListener("paste", tempel);
    hentikanKamera();
  }

  // ---------- Kompres PDF ----------
  async kompres() {
    let berkas = null; // { nama, bytes, ukuran, sandi }
    const kartu = Object.entries(TINGKAT).map(([k, t]) => `<label class="kartu-pilih"><input type="radio" name="tingkat" value="${k}" ${k === "recommended" ? "checked" : ""}><span><strong>${t.nama}</strong><small>${t.ket}</small></span></label>`).join("");
    const isi = el(`<p class="bantu">Gambar di dalam PDF diperkecil; teks tetap bisa dipilih dan dicari. Berkas asli tidak berubah.</p>
      <div class="kompres-tata"><div class="dropzone kompres-zona" tabindex="0" role="button" data-info="kompres-berkas" data-info-letak="sebaris"><div class="kompres-pratinjau">${ikon("kompres")}</div><strong class="kompres-nama">Klik untuk memilih PDF</strong><small class="kompres-ukuran">Belum ada berkas</small></div>
      <fieldset><legend data-info="kompres-tingkat">Tingkat kompresi</legend>${kartu}</fieldset></div>
      <div class="bilah-kompres" hidden><div class="bilah"><div class="bilah-isi"></div></div><small class="bantu">Memproses… jangan tutup jendela ini.</small></div><p class="galat" hidden></p>`);
    const galat = isi.querySelector(".galat");
    const pilih = async () => {
      const [b] = await pilihBerkas({ jenis: "pdf" });
      if (!b) return;
      galat.hidden = true;
      let sandi = null;
      let pdf = null;
      for (let salah = false; ;) {
        try { pdf = await bukaPdf(b.bytes, sandi); break; } catch (e) {
          if (!(e instanceof SandiDiperlukan)) { galat.textContent = e.message; galat.hidden = false; return; }
          sandi = await this.app.mintaSandi(b.nama, salah || e.salah);
          if (sandi === null) return;
          salah = true;
        }
      }
      const izin = await bacaIzin(pdf);
      if (izin && !izin.editing) { pdf.destroy(); galat.textContent = "Berkas ini dikunci pemiliknya (tidak boleh diubah), jadi tidak bisa dikompres."; galat.hidden = false; return; }
      berkas = { nama: b.nama, bytes: b.bytes, ukuran: b.ukuran, sandi };
      isi.querySelector(".kompres-nama").textContent = b.nama;
      isi.querySelector(".kompres-ukuran").textContent = `Ukuran asli: ${ukuranTeks(b.ukuran)} · ${pdf.numPages} halaman`;
      try {
        const hal = await pdf.getPage(1);
        const k = document.createElement("canvas");
        const vp0 = hal.getViewport({ scale: 1 });
        await gambarHalaman(hal, k, 150 / Math.max(vp0.width, vp0.height), 0).promise;
        k.className = "kompres-gambar";
        isi.querySelector(".kompres-pratinjau").replaceChildren(k);
      } catch (e) { /* pratinjau hanya pelengkap */ }
      pdf.destroy();
    };
    const zona = isi.querySelector(".dropzone");
    zona.addEventListener("click", pilih);
    zona.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pilih(); } });
    await bukaDialog({ judul: "Kompres PDF", info: "aksi-kompres", isi, tombol: [{ teks: "Tutup", nilai: false }, { teks: "Kompres dan simpan", jenis: "utama", nilai: true, sebelum: async (d) => {
      if (!berkas) { galat.textContent = "Pilih berkas PDF dulu."; galat.hidden = false; return false; }
      galat.hidden = true;
      const mode = isi.querySelector("input[name=tingkat]:checked").value;
      const bilah = isi.querySelector(".bilah-kompres");
      bilah.hidden = false;
      d.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      try {
        await jeda();
        const hasil = await kompresPdf(berkas.bytes, { mode, sandi: berkas.sandi, enkripsi: berkas.sandi ? { userPassword: berkas.sandi, ownerPassword: berkas.sandi + "·" + Math.random().toString(36).slice(2), permissions: IZIN_PENUH } : null }, (p) => { isi.querySelector(".bilah-isi").style.width = Math.round(p * 100) + "%"; });
        isi.querySelector(".bilah-isi").style.width = "100%";
        const s = await simpanBerkas(hasil.bytes, namaDasar(berkas.nama) + "_LUNPIA_Compressed.pdf");
        if (!s) { d.querySelectorAll("button").forEach((b) => { b.disabled = false; }); return false; }
        const pesanHasil = hasil.lebihKecil
          ? `PDF dikompres: berkurang ${persen(hasil.awal, hasil.akhir)}% (${ukuranTeks(hasil.awal)} → ${ukuranTeks(hasil.akhir)}).`
          : `Berkas sudah sangat ringkas, jadi ukurannya tidak berubah (${ukuranTeks(hasil.awal)}). Salinan disimpan.`;
        setTimeout(() => toast(pesanHasil + (s.cara === "unduh" ? " Tersimpan di folder Unduhan." : ""), { jenis: "sukses", lama: 10000, aksi: aksiBagikan([{ bytes: hasil.bytes, nama: s.nama }], (e) => this.app.galat("Tidak bisa membagikan", e)) }), 100);
      } catch (e) {
        d.querySelectorAll("button").forEach((b) => { b.disabled = false; });
        bilah.hidden = true;
        galat.textContent = "Gagal mengompres: " + ((e && e.message) || e);
        galat.hidden = false;
        return false;
      }
    } }] });
  }

  // ---------- Simpan sebagai gambar ----------
  // Mengembalikan { bytes, mime, banyak } (satu gambar, atau ZIP bila banyak halaman). Gambar dibuat dari PDF yang sama dengan
  // Simpan PDF, jadi tanda tangan, teks, dan nomor halaman ikut tergambar.
  async dokumenKeGambar(dok, format, kemajuan, petugas) {
    const { bytes } = await buatPdf(dok, { petugas });
    const pdf = await bukaPdf(bytes, null);
    try {
      const ext = format === "png" ? "png" : "jpg";
      const files = {};
      for (let i = 1; i <= pdf.numPages; i++) {
        kemajuan && kemajuan(i, pdf.numPages);
        await jeda();
        const blob = await halamanKeBlob(await pdf.getPage(i), { skala: 3, format });
        files[`Halaman_${String(i).padStart(String(pdf.numPages).length, "0")}.${ext}`] = new Uint8Array(await blob.arrayBuffer());
      }
      const nama = Object.keys(files);
      if (nama.length === 1) return { bytes: files[nama[0]], mime: format === "png" ? "image/png" : "image/jpeg", banyak: false };
      return { bytes: zipSync(files, { level: 0 }), mime: "application/zip", banyak: true };
    } finally { pdf.destroy(); }
  }
}
