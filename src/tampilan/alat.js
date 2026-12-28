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
import { kompresPdf, kompresKeTarget, TINGKAT } from "../layanan/kompres.js";
import { kompresDiServer, kompresOnlineTersedia } from "../layanan/kompresServer.js";
import { aksiBagikan } from "../layanan/bagikan.js";
import { urutkanBerkas, pindahButir } from "../inti/urutan.js";
import { MODE_SCAN, olahPiksel } from "../inti/scan.js";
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

  // ---------- Scan ke PDF (kamera atau galeri) ----------
  async scanKePdf() {
    const MAKS_SISI = 2400, MAKS_HALAMAN = 40;
    let item = [];          // [{ bytes (JPEG asli), kecil: ImageBitmap (untuk gambar mini), putar: 0|90|180|270 }]
    let aliran = null;
    const isi = el(`<div class="scan-kamera"><video playsinline muted autoplay></video><p class="bantu scan-pesan" hidden></p></div>
      <div class="scan-aksi"><button type="button" class="tombol utama" data-ambil>${ikon("kamera")}<span>Ambil foto</span></button>
        <button type="button" class="tombol" data-galeri>${ikon("gambar")}<span>Dari galeri…</span></button></div>
      <fieldset class="scan-mode"><legend data-info="scan-mode">Tampilan hasil</legend>${MODE_SCAN.map(([k, t, ket], i) => `<label class="kartu-pilih"><input type="radio" name="scanmode" value="${k}" ${k === "dokumen" ? "checked" : ""}><span><strong>${t}</strong><small>${ket}</small></span></label>`).join("")}</fieldset>
      <div class="scan-daftar" data-info="scan-daftar" data-info-letak="sebaris"></div>
      <p class="bantu scan-kosong">Belum ada foto. Arahkan kamera ke dokumen yang rata dan terang, lalu tekan Ambil foto. Tiap foto menjadi satu halaman.</p><p class="galat" hidden></p>`);
    const q = (s) => isi.querySelector(s);
    const video = q("video");
    const mode = () => q("input[name=scanmode]:checked").value;
    const tampilPesan = (t) => { const p = q(".scan-pesan"); p.textContent = t || ""; p.hidden = !t; };
    const berhenti = () => { if (aliran) { aliran.getTracks().forEach((t) => t.stop()); aliran = null; } video.srcObject = null; };
    // Gambar mini: foto diputar dan diolah sesuai mode, 140 piksel lebar
    const gambarMini = (it, kanvas) => {
      const b = it.kecil, miring = it.putar % 180 !== 0;
      const lebarAsli = miring ? b.height : b.width, tinggiAsli = miring ? b.width : b.height;
      const s = 140 / lebarAsli;
      kanvas.width = Math.max(1, Math.round(lebarAsli * s)); kanvas.height = Math.max(1, Math.round(tinggiAsli * s));
      const c = kanvas.getContext("2d", { willReadFrequently: true });
      c.save(); c.translate(kanvas.width / 2, kanvas.height / 2); c.rotate((it.putar * Math.PI) / 180);
      c.drawImage(b, (-b.width * s) / 2, (-b.height * s) / 2, b.width * s, b.height * s); c.restore();
      if (mode() !== "warna") { const d = c.getImageData(0, 0, kanvas.width, kanvas.height); olahPiksel(d.data, d.width, d.height, mode()); c.putImageData(d, 0, 0); }
    };
    const gambarDaftar = () => {
      q(".scan-kosong").hidden = item.length > 0;
      q(".scan-daftar").innerHTML = item.map((_, i) => `<figure class="scan-mini" data-i="${i}"><canvas aria-label="Halaman ${i + 1}"></canvas><figcaption>${i + 1}</figcaption>
        <span class="aksi-kecil"><button type="button" class="ikon-tombol kecil" data-kiri="${i}" aria-label="Geser ke depan" ${i === 0 ? "disabled" : ""}>${ikon("atas")}</button>
        <button type="button" class="ikon-tombol kecil" data-kanan="${i}" aria-label="Geser ke belakang" ${i === item.length - 1 ? "disabled" : ""}>${ikon("bawah")}</button>
        <button type="button" class="ikon-tombol kecil" data-putar="${i}" aria-label="Putar 90 derajat">${ikon("putar")}</button>
        <button type="button" class="ikon-tombol kecil bahaya" data-buang="${i}" aria-label="Buang foto ini">${ikon("tutup")}</button></span></figure>`).join("");
      item.forEach((it, i) => gambarMini(it, q(`.scan-mini[data-i="${i}"] canvas`)));
    };
    const tambahBerkas = async (bytes) => {
      if (item.length >= MAKS_HALAMAN) { const g = q(".galat"); g.textContent = `Paling banyak ${MAKS_HALAMAN} halaman sekali scan.`; g.hidden = false; return; }
      const bmp = await createImageBitmap(new Blob([bytes]), { imageOrientation: "from-image" });
      const s = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
      const kecil = await createImageBitmap(bmp, { resizeWidth: Math.max(1, Math.round(bmp.width * s)), resizeHeight: Math.max(1, Math.round(bmp.height * s)), resizeQuality: "medium" });
      bmp.close && bmp.close();
      item.push({ bytes, kecil, putar: 0 });
      q(".galat").hidden = true;
      gambarDaftar();
    };
    const ambilFoto = async () => {
      if (!aliran || !video.videoWidth) return;
      const s = Math.min(1, MAKS_SISI / Math.max(video.videoWidth, video.videoHeight));
      const k = document.createElement("canvas");
      k.width = Math.round(video.videoWidth * s); k.height = Math.round(video.videoHeight * s);
      k.getContext("2d").drawImage(video, 0, 0, k.width, k.height);
      const blob = await new Promise((ok) => k.toBlob(ok, "image/jpeg", 0.92));
      await tambahBerkas(new Uint8Array(await blob.arrayBuffer()));
    };
    isi.addEventListener("click", async (e) => {
      const t = (a) => e.target.closest(a);
      if (t("[data-ambil]")) return ambilFoto();
      if (t("[data-galeri]")) { const daftar = await pilihBerkas({ jenis: "gambar", banyak: true }); for (const b of daftar) if (jenisGambar(b.bytes)) await tambahBerkas(b.bytes); return; }
      const gk = t("[data-kiri]"), gn = t("[data-kanan]"), pt = t("[data-putar]"), bg = t("[data-buang]");
      if (gk) { const i = +gk.dataset.kiri; [item[i - 1], item[i]] = [item[i], item[i - 1]]; }
      else if (gn) { const i = +gn.dataset.kanan; [item[i + 1], item[i]] = [item[i], item[i + 1]]; }
      else if (pt) { const it = item[+pt.dataset.putar]; it.putar = (it.putar + 90) % 360; }
      else if (bg) { const [x] = item.splice(+bg.dataset.buang, 1); x.kecil.close && x.kecil.close(); }
      else return;
      gambarDaftar();
    });
    isi.addEventListener("change", (e) => { if (e.target.name === "scanmode") gambarDaftar(); });
    // kamera: bila tidak ada atau ditolak, tombol galeri tetap bisa dipakai
    (async () => {
      try {
        aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false });
        video.srcObject = aliran;
        await video.play().catch(() => {});
      } catch (er) {
        q("[data-ambil]").disabled = true; video.hidden = true;
        tampilPesan(er && er.name === "NotAllowedError" ? "Izin kamera ditolak. Izinkan kamera di pengaturan peramban, atau pakai Dari galeri." : "Kamera tidak ditemukan atau tidak bisa dibuka. Anda tetap bisa memilih foto lewat Dari galeri.");
      }
    })();
    const hasil = await bukaDialog({ judul: "Scan ke PDF", info: "aksi-scan", isi, tombol: [{ teks: "Batal", nilai: false }, { teks: "Buat PDF", jenis: "utama", nilai: true, sebelum: () => {
      if (!item.length) { const g = q(".galat"); g.textContent = "Ambil atau pilih minimal satu foto dulu."; g.hidden = false; return false; }
    } }] });
    berhenti();
    if (!hasil || !hasil.nilai) { item.forEach((x) => x.kecil.close && x.kecil.close()); return; }
    try {
      muat("Membuat PDF…");
      await jeda();
      const m = mode(), susunan = [];
      for (let i = 0; i < item.length; i++) {
        const it = item[i];
        const bmp = await createImageBitmap(new Blob([it.bytes]), { imageOrientation: "from-image" });
        const miring = it.putar % 180 !== 0, s = Math.min(1, MAKS_SISI / Math.max(bmp.width, bmp.height));
        const W = Math.round((miring ? bmp.height : bmp.width) * s), H = Math.round((miring ? bmp.width : bmp.height) * s);
        const k = document.createElement("canvas"); k.width = W; k.height = H;
        const c = k.getContext("2d", { willReadFrequently: true });
        c.save(); c.translate(W / 2, H / 2); c.rotate((it.putar * Math.PI) / 180); c.drawImage(bmp, (-bmp.width * s) / 2, (-bmp.height * s) / 2, bmp.width * s, bmp.height * s); c.restore();
        bmp.close && bmp.close();
        if (m !== "warna") { const d = c.getImageData(0, 0, W, H); olahPiksel(d.data, W, H, m); c.putImageData(d, 0, 0); }
        const png = m === "hitamputih"; // hitam putih paling kecil dan tajam sebagai PNG
        const blob = await new Promise((ok) => k.toBlob(ok, png ? "image/png" : "image/jpeg", 0.88));
        susunan.push(await siapkanGambarPdf(new Uint8Array(await blob.arrayBuffer())));
        it.kecil.close && it.kecil.close();
        await jeda();
      }
      const bytes = await pdfDariBerkas(susunan);
      selesaiMuat();
      const t = new Date(), dua = (n) => String(n).padStart(2, "0");
      const nama = `Scan_${t.getFullYear()}${dua(t.getMonth() + 1)}${dua(t.getDate())}-${dua(t.getHours())}${dua(t.getMinutes())}.pdf`;
      if (await this.app.bukaBanyak([{ nama, bytes, ukuran: bytes.length }], nama)) this.dok.adaPerubahan = true;
      this.app.editor.perbaruiStatus();
      toast(`${susunan.length} foto menjadi PDF. Tekan Simpan untuk menyimpannya, atau pakai Potong untuk merapikan tepinya.`, { jenis: "sukses", lama: 7000 });
    } catch (e) { selesaiMuat(); this.app.galat("Scan tidak bisa dijadikan PDF", e); }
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
      <div class="kompres-tata"><div class="kompres-kiri"><div class="dropzone kompres-zona" tabindex="0" role="button" data-info="kompres-berkas" data-info-letak="sebaris"><div class="kompres-pratinjau">${ikon("kompres")}</div><strong class="kompres-nama">Klik untuk memilih PDF</strong><small class="kompres-ukuran">Belum ada berkas</small></div>${kompresOnlineTersedia() ? `<fieldset class="kompres-online"><legend data-info="kompres-online">Kompres mendalam (online, pilihan)</legend>
        <label class="pilih-baris"><input type="checkbox" id="f-kt-online"> <span>Proses di server (Ghostscript)</span></label>
        <small class="bantu">Lebih kecil dari kompres biasa karena font dan isi vektor ikut dipadatkan. <strong>Berkas dikirim lewat internet ke server</strong> dan dihapus segera setelah selesai. Jangan dipakai untuk dokumen rahasia. Tanda tangan digital dan isian formulir bisa hilang.</small>
        <small class="bantu kt-online-nonaktif" hidden>Tidak tersedia untuk berkas yang diberi password.</small></fieldset>` : ""}</div>
      <div class="kompres-opsi"><fieldset class="kompres-tingkat"><legend data-info="kompres-tingkat">Tingkat kompresi</legend>${kartu}</fieldset>
      <fieldset class="kompres-target"><legend data-info="kompres-target">Ukuran sasaran (pilihan)</legend>
        <select id="f-kt-pilih" aria-label="Ukuran sasaran"><option value="">Tidak dibatasi: pakai tingkat di atas</option>${[["200000", "200 KB"], ["500000", "500 KB"], ["1000000", "1 MB"], ["2000000", "2 MB"], ["5000000", "5 MB"]].map(([v, t]) => `<option value="${v}">Paling besar ${t}</option>`).join("")}<option value="kustom">Ukuran lain…</option></select>
        <div class="sebaris kt-kustom" hidden><input id="f-kt-nilai" type="number" min="0.05" step="0.05" value="1" aria-label="Ukuran sasaran dalam MB"> <span>MB</span></div>
        <small class="bantu kt-catatan" hidden>Tingkat dipilih otomatis: yang paling lembut yang masih memenuhi ukuran sasaran.</small></fieldset>
</div></div>
      <div class="bilah-kompres" hidden><div class="bilah"><div class="bilah-isi"></div></div><small class="bantu">Memproses… jangan tutup jendela ini.</small></div><p class="galat" hidden></p>`);
    const galat = isi.querySelector(".galat");
    let lanjutan = null, pilihLanjut = null; // hasil yang sudah disimpan, dan alat yang dipilih di panel "Lanjutkan ke alat lain"
    isi.addEventListener("change", (e) => {
      if (e.target.id !== "f-kt-pilih") return;
      const ada = !!e.target.value;
      isi.querySelector(".kt-kustom").hidden = e.target.value !== "kustom";
      isi.querySelector(".kt-catatan").hidden = !ada;
      isi.querySelectorAll("input[name=tingkat]").forEach((r) => { r.disabled = ada; });
      isi.querySelector(".kompres-tingkat").classList.toggle("nonaktif", ada);
    });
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
      berkas = { nama: b.nama, bytes: b.bytes, ukuran: b.ukuran, sandi, halaman: pdf.numPages };
      const cbOnline = isi.querySelector("#f-kt-online");
      if (cbOnline) { cbOnline.disabled = sandi !== null; if (sandi !== null) cbOnline.checked = false; isi.querySelector(".kt-online-nonaktif").hidden = sandi === null; } // berkas bersandi tidak pernah dikirim ke server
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
    isi.addEventListener("click", (e) => {
      const b = e.target.closest("[data-lanjut]");
      if (!b) return;
      pilihLanjut = b.dataset.lanjut;
      isi.closest("dialog").querySelector(".dialog-x").click();
    });
    await bukaDialog({ judul: "Kompres PDF", info: "aksi-kompres", isi, tombol: [{ teks: "Tutup", nilai: false }, { teks: "Kompres dan simpan", jenis: "utama", nilai: true, sebelum: async (d) => {
      if (!berkas) { galat.textContent = "Pilih berkas PDF dulu."; galat.hidden = false; return false; }
      galat.hidden = true;
      const mode = isi.querySelector("input[name=tingkat]:checked").value;
      let target = 0;
      const pt = isi.querySelector("#f-kt-pilih").value;
      if (pt === "kustom") {
        const mb = parseFloat(isi.querySelector("#f-kt-nilai").value);
        if (!(mb >= 0.02)) { galat.textContent = "Isi ukuran sasaran minimal 0,02 MB."; galat.hidden = false; return false; }
        target = Math.round(mb * 1e6);
      } else if (pt) target = parseInt(pt, 10);
      const bilah = isi.querySelector(".bilah-kompres");
      bilah.hidden = false;
      d.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      try {
        await jeda();
        const opsiKompres = { mode, sandi: berkas.sandi, enkripsi: berkas.sandi ? { userPassword: berkas.sandi, ownerPassword: berkas.sandi + "·" + Math.random().toString(36).slice(2), permissions: IZIN_PENUH } : null };
        const lapor = (p) => { isi.querySelector(".bilah-isi").style.width = Math.round(p * 100) + "%"; };
        const online = !!(isi.querySelector("#f-kt-online") || {}).checked && berkas.sandi === null;
        let hasil;
        if (online) {
          hasil = await kompresDiServer(berkas.bytes, { mode, target, kemajuan: lapor });
          // hasil server diperiksa dulu: harus terbaca dan jumlah halamannya sama, kalau tidak jangan disimpan
          let cekPdf = null;
          try { cekPdf = await bukaPdf(hasil.bytes, null); if (cekPdf.numPages !== berkas.halaman) throw new Error("jumlah halaman berubah"); } catch (e) { throw new Error("Hasil dari server tidak lolos pemeriksaan (" + ((e && e.message) || e) + "), jadi tidak disimpan. Coba kompres di perangkat (matikan pilihan online)."); } finally { cekPdf && cekPdf.destroy(); }
        } else hasil = target ? await kompresKeTarget(berkas.bytes, target, opsiKompres, lapor) : await kompresPdf(berkas.bytes, opsiKompres, lapor);
        isi.querySelector(".bilah-isi").style.width = "100%";
        const s = await simpanBerkas(hasil.bytes, namaDasar(berkas.nama) + "_LUNPIA_Compressed.pdf");
        if (!s) { d.querySelectorAll("button").forEach((b) => { b.disabled = false; }); return false; }
        let pesanHasil = hasil.lebihKecil
          ? `PDF dikompres: berkurang ${persen(hasil.awal, hasil.akhir)}% (${ukuranTeks(hasil.awal)} → ${ukuranTeks(hasil.akhir)}).`
          : `Berkas sudah sangat ringkas, jadi ukurannya tidak berubah (${ukuranTeks(hasil.awal)}). Salinan disimpan.`;
        if (online) pesanHasil += " (diproses di server kompres)";
        let jenisToast = "sukses";
        if (target) {
          if (hasil.sudahMemenuhi) pesanHasil = `Berkas sudah ${ukuranTeks(hasil.awal)}, di bawah ukuran sasaran ${ukuranTeks(target)}. Salinan disimpan.`;
          else if (hasil.tercapai) pesanHasil += ` Ukuran sasaran ${ukuranTeks(target)} tercapai.`;
          else { pesanHasil = `Ukuran sasaran ${ukuranTeks(target)} belum tercapai: yang terkecil bisa dicapai ${ukuranTeks(hasil.akhir)} (kompresi terkuat). ${hasil.gambarTotal === 0 ? "Berkas ini tidak berisi gambar yang bisa diperkecil." : "Kualitas gambar turun jauh."}`; jenisToast = "peringatan"; }
        }
        setTimeout(() => toast(pesanHasil + (s.cara === "unduh" ? " Tersimpan di folder Unduhan." : ""), { jenis: jenisToast, lama: 10000, aksi: aksiBagikan([{ bytes: hasil.bytes, nama: s.nama }], (e) => this.app.galat("Tidak bisa membagikan", e)) }), 100);
        // Panel hasil: ringkasan dan "Lanjutkan ke alat lain" (hasilnya langsung dibuka di penyunting, tanpa unduh dan pilih ulang)
        lanjutan = { bytes: hasil.bytes, nama: s.nama };
        const chip = (a, ik, t) => `<button type="button" class="chip-lanjut" data-lanjut="${a}">${ikon(ik)}<span>${t}</span></button>`;
        isi.innerHTML = `<div class="hasil-kompres" data-uji="hasil-kompres"><h3>${ikon("centang")}<span>Hasil siap</span></h3>
          <p class="ukuran-hasil"><strong>${ukuranTeks(hasil.awal)}</strong> → <strong>${ukuranTeks(hasil.akhir)}</strong>${hasil.lebihKecil ? ` (berkurang ${persen(hasil.awal, hasil.akhir)}%)` : ""}</p>
          <p class="bantu">Tersimpan sebagai <strong>${esc(s.nama)}</strong>${s.cara === "unduh" ? " di folder Unduhan" : ""}.</p>
          <h3 class="judul-lanjut">Lanjutkan ke alat lain</h3><p class="bantu">Hasil langsung dibuka di penyunting, tidak perlu memilih berkas lagi.</p>
          <div class="kisi-lanjut">${chip("editor", "berkas", "Atur halaman")}${chip("watermark", "watermark", "Tambah watermark")}${chip("nomor", "nomor", "Nomor halaman")}${chip("ukuran", "ukuran", "Standarkan ukuran (A4/F4)")}${chip("metadata", "metadata", "Metadata")}${chip("sensor", "sensor", "Sensor permanen")}${chip("putar", "putar", "Putar PDF")}${chip("pisah", "pisah", "Pisah PDF")}${chip("pdfgambar", "gambar", "PDF ke gambar")}</div></div>`;
        d.querySelectorAll("button").forEach((b) => { b.disabled = false; }); // termasuk tombol X: chip lanjutan menutup dialog lewat X
        d.querySelectorAll(".dialog-kaki button").forEach((b, k) => { if (k === 0) b.textContent = "Selesai"; else b.hidden = true; });
        return false; // dialog tetap terbuka untuk panel hasil; ditutup lewat Selesai atau salah satu alat lanjutan
      } catch (e) {
        d.querySelectorAll("button").forEach((b) => { b.disabled = false; });
        bilah.hidden = true;
        galat.textContent = "Gagal mengompres: " + ((e && e.message) || e);
        galat.hidden = false;
        return false;
      }
    } }] });
    if (pilihLanjut && lanjutan) await this.app.lanjutkanKe(lanjutan, pilihLanjut);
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
