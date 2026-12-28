// Membuat berkas PDF hasil dari model Dokumen: urutan halaman, putaran, tanda tangan/gambar/teks, nomor halaman,
// dan (bila diminta) password atau kunci izin. Berjalan sepenuhnya di perangkat pengguna.
import { PDFDocument, StandardFonts, rgb, degrees, BlendMode, LineCapStyle } from "@cantoo/pdf-lib";
import { kotakKeGambar, keRuangPdf, ukuranTampil, normalSudut } from "./geometri.js";
import { garisTanda, TEBAL_GARIS, KEPEKATAN_STABILO } from "./tanda.js";
import { entriBaru, tulisKeywords } from "./riwayat.js";
import { adalahBentuk, geometriBentuk, tebalAman, warnaAman } from "./bentuk.js";
import { namaHurufPdf, dasarTeks } from "./huruf.js";
import { ukuranSasaran, sudahSesuai, penempatan } from "./ukuran.js";
import { berlakuUntuk, letakWatermark } from "./watermark.js";
import { bersihkanPotong } from "./potong.js";

// Izin penuh untuk PDF berkata sandi: sandi hanya mengatur siapa yang boleh MEMBUKA. (pdf-lib melarang semua tindakan bila izin
// tidak disebut, sehingga berkas bersandi tidak bisa dicetak atau disalin.)
export const IZIN_PENUH = Object.freeze({ printing: "highResolution", modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true });

export const MARGIN_NOMOR = 24; // poin dari tepi halaman
export const DPI_SENSOR = 200; // ketajaman halaman yang disensor (diubah menjadi gambar)

// Penggambar halaman untuk sensor permanen: async (bytesPdf, [indeksHalaman 0-berbasis], dpi) -> Map(indeks -> { bytes: JPEG,
// ptLebar, ptTinggi }). Aplikasi memasangnya sekali saat dimulai (layanan/rasterisasi.js); tes memasang penggambar sendiri.
let rasterisasiBawaan = null;
export function pasangRasterisasi(fn) { rasterisasiBawaan = fn; }
// Jarak garis dasar teks dari atas kotaknya, dalam kelipatan ukuran huruf. Sama dengan tampilan layar (line-height 1.25,
// huruf Helvetica/Arial), sehingga posisi teks di PDF sama dengan yang terlihat saat menyunting.
export const DASAR_TEKS = 0.97;
export const SPASI_BARIS = 1.25;
export const PUSAT_HURUF = 0.36; // tinggi pusat huruf kapital Helvetica di atas garis dasar, kelipatan ukuran huruf (watermark teks)

export async function muatSumber(s) {
  const opsi = { updateMetadata: false };
  if (s.sandi !== null && s.sandi !== undefined) return PDFDocument.load(s.bytes, Object.assign(opsi, { password: s.sandi }));
  try {
    return await PDFDocument.load(s.bytes, opsi);
  } catch (e) {
    // berkas yang hanya dikunci izinnya (tanpa sandi buka) tetap terenkripsi: dibuka dengan sandi kosong
    if (/encrypt/i.test(String(e && e.message))) return PDFDocument.load(s.bytes, Object.assign(opsi, { password: "" }));
    throw e;
  }
}

function warnaRgb(hex) {
  const m = String(hex || "#000000").replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return rgb(0, 0, 0);
  return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
}

// Huruf bawaan PDF (Helvetica) hanya mengenal huruf Latin dasar; huruf lain diganti "?" supaya penyimpanan tidak gagal.
export function amankanTeks(font, teks) {
  const dukung = new Set(font.getCharacterSet());
  let ganti = 0;
  const hasil = Array.from(String(teks)).map((c) => {
    if (c === "\n" || dukung.has(c.codePointAt(0))) return c;
    ganti++;
    return "?";
  }).join("");
  return { teks: hasil, ganti };
}

// Letak teks nomor halaman dalam koordinat tampilan (pecahan): titik garis dasar kiri.
export function letakNomor(posisi, lebarTeks, ukuran, tampil) {
  const m = MARGIN_NOMOR;
  const [hor, ver] = String(posisi || "kanan-bawah").split("-");
  let x = hor === "kiri" ? m : hor === "tengah" ? (tampil.w - lebarTeks) / 2 : tampil.w - m - lebarTeks;
  const yDasar = ver === "atas" ? m + ukuran : tampil.h - m;
  return { u: x / tampil.w, v: yDasar / tampil.h };
}

export async function buatPdf(dok, opsi) {
  opsi = opsi || {};
  const urutan = opsi.pilih || dok.halaman.map((_, i) => i);
  const meta = dok.meta; // null = bawaan LUNPIA; selain itu isian dialog Metadata dipakai apa adanya
  // tanpaPembuat: tidak ada Producer/Creator sama sekali (pdf-lib menulis miliknya sendiri bila updateMetadata tidak dimatikan)
  const bukaDok = () => PDFDocument.create(meta && meta.tanpaPembuat ? { updateMetadata: false } : undefined);
  const kataDasar = meta && typeof meta.kataKunci === "string" ? meta.kataKunci : dok.kataKunci;
  // Riwayat perubahan ditanam di Keywords (format LUNPIA 2.x). opsi.catatan = baris tambahan khusus berkas ini
  // (mis. "Password Protection"); opsi.petugas mengisi baris yang belum punya nama.
  const petugas = opsi.petugas || dok.petugas || "Pengguna";
  let kataFinal = kataDasar;
  if (dok.catatRiwayat) {
    let log = dok.log.slice();
    if (opsi.catatan) log.unshift(entriBaru(opsi.catatan.aksi, opsi.catatan.detail, null));
    log = log.map((e) => Object.assign({}, e, { user: e.user || petugas }));
    kataFinal = tulisKeywords(kataDasar, log);
  }
  const isiInfo = (d) => { // properti berkas: dipakai untuk dokumen sementara dan (bila ada sensor) dokumen akhir
    if (!(meta && meta.tanpaPembuat)) {
      d.setProducer("LUNPIA - Layanan Unit PDF Integrasi Akurat");
      d.setCreator("LUNPIA");
    }
    const judul = meta ? meta.judul : opsi.judul;
    if (judul) d.setTitle(judul);
    if (meta && meta.penulis) d.setAuthor(meta.penulis);
    if (meta && meta.subjek) d.setSubject(meta.subjek);
    d.setModificationDate(new Date());
    if (kataFinal) d.setKeywords([kataFinal]);
  };
  const keluar = await bukaDok();
  isiInfo(keluar);

  // 1. Salin halaman per sumber dalam satu panggilan supaya sumber daya bersama (huruf, gambar) tidak tergandakan
  const dokSumber = new Map();
  const perlu = new Map(); // idSumber -> indeks unik
  for (const i of urutan) {
    const h = dok.halaman[i];
    if (!h) throw new Error("Halaman " + (i + 1) + " tidak ada.");
    if (!perlu.has(h.sumber)) perlu.set(h.sumber, []);
    if (!perlu.get(h.sumber).includes(h.indeks)) perlu.get(h.sumber).push(h.indeks);
  }
  const salinan = new Map(); // "src:indeks" -> PDFPage
  for (const [idSumber, indeks] of perlu) {
    const s = dok.sumber.get(idSumber);
    if (!s) throw new Error("Berkas sumber tidak ditemukan.");
    const d = await muatSumber(s);
    dokSumber.set(idSumber, d);
    const hasil = await keluar.copyPages(d, indeks);
    indeks.forEach((ix, k) => salinan.set(idSumber + ":" + ix, hasil[k]));
  }
  const terpakai = new Set();
  const halamanSensor = []; // urutan halaman keluaran yang memuat kotak sensor

  const font = await keluar.embedFont(StandardFonts.Helvetica);
  const hurufTertanam = new Map([["Helvetica", font]]); // huruf teks bebas ditanam sekali per jenis
  const ambilHuruf = async (nama) => { // nama kunci StandardFonts, ditanam sekali
    let f = hurufTertanam.get(nama);
    if (!f) { f = await keluar.embedFont(StandardFonts[nama]); hurufTertanam.set(nama, f); }
    return f;
  };
  const gambarTertanam = new Map();
  let hurufDiganti = 0;

  let posisiKeluar = -1;
  for (const i of urutan) {
    posisiKeluar++;
    const h = dok.halaman[i];
    const kunci = h.sumber + ":" + h.indeks;
    let hal = salinan.get(kunci);
    if (terpakai.has(kunci)) [hal] = await keluar.copyPages(dokSumber.get(h.sumber), [h.indeks]); // halaman yang sama dipakai dua kali
    terpakai.add(kunci);
    keluar.addPage(hal);

    let sudut = normalSudut((hal.getRotation().angle || 0) + (h.putar || 0));
    hal.setRotation(degrees(sudut));
    let box = hal.getCropBox();
    let tampil = ukuranTampil(box, sudut);

    for (const t of h.tempelan || []) {
      if (t.jenis === "gambar") {
        let img = gambarTertanam.get(t.gambar);
        if (!img) {
          const g = dok.gambar.get(t.gambar);
          if (!g) continue;
          img = await keluar.embedPng(g.png);
          gambarTertanam.set(t.gambar, img);
        }
        const k = kotakKeGambar(box, sudut, t);
        hal.drawImage(img, { x: k.x, y: k.y, width: k.width, height: k.height, rotate: degrees(k.rotate) });
      } else if (t.jenis === "sensor") {
        // kotak hitam pekat; halaman ini nanti diubah menjadi gambar (lihat di bawah) supaya teks di bawahnya hilang sungguhan
        const k = kotakKeGambar(box, sudut, t);
        hal.drawRectangle({ x: k.x, y: k.y, width: k.width, height: k.height, rotate: degrees(k.rotate), color: rgb(0, 0, 0), opacity: 1 });
        if (!halamanSensor.includes(posisiKeluar)) halamanSensor.push(posisiKeluar);
      } else if (t.jenis === "stabilo") {
        const k = kotakKeGambar(box, sudut, t);
        hal.drawRectangle({ x: k.x, y: k.y, width: k.width, height: k.height, rotate: degrees(k.rotate), color: warnaRgb(t.warna), opacity: KEPEKATAN_STABILO, blendMode: BlendMode.Multiply });
      } else if (t.jenis === "coret" || t.jenis === "garisbawah") {
        const [u1, v1, u2, v2] = garisTanda(t);
        hal.drawLine({ start: keRuangPdf(box, sudut, u1, v1), end: keRuangPdf(box, sudut, u2, v2), thickness: TEBAL_GARIS, color: warnaRgb(t.warna) });
      } else if (adalahBentuk(t)) {
        // garis-garis bentuk dihitung dalam poin tampilan (sama dengan layar), lalu tiap ruas digambar dengan ujung bulat
        const g = geometriBentuk(t, tampil);
        const x0 = t.u * tampil.w, y0 = t.v * tampil.h, tebal = tebalAman(t.tebalGaris), warna = warnaRgb(warnaAman(t.warna));
        const keRuang = ([px, py]) => keRuangPdf(box, sudut, (x0 + px) / tampil.w, (y0 + py) / tampil.h);
        for (const garis of g.garis) {
          const p = garis.titik;
          const jumlah = garis.tutup ? p.length : p.length - 1;
          for (let k = 0; k < jumlah; k++) hal.drawLine({ start: keRuang(p[k]), end: keRuang(p[(k + 1) % p.length]), thickness: tebal, color: warna, lineCap: LineCapStyle.Round });
        }
      } else if (t.jenis === "teks") {
        const ukuran = t.ukuran || 12;
        const namaHuruf = namaHurufPdf(t);
        let hurufTeks = hurufTertanam.get(namaHuruf);
        if (!hurufTeks) { hurufTeks = await keluar.embedFont(StandardFonts[namaHuruf]); hurufTertanam.set(namaHuruf, hurufTeks); }
        const aman = amankanTeks(hurufTeks, t.teks || "");
        hurufDiganti += aman.ganti;
        aman.teks.split("\n").forEach((baris, k) => {
          const vDasar = t.v + ((k * SPASI_BARIS + dasarTeks(t)) * ukuran) / tampil.h;
          const p = keRuangPdf(box, sudut, t.u, vDasar);
          hal.drawText(baris, { x: p.x, y: p.y, size: ukuran, font: hurufTeks, color: warnaRgb(t.warna), rotate: degrees(sudut) });
        });
      }
    }

    // Potong (Crop): CropBox halaman diperkecil SETELAH semua tempelan digambar (tempelan memakai koordinat halaman penuh),
    // dan sebelum nomor halaman, watermark, serta standarkan ukuran supaya ketiganya mengikuti halaman yang sudah dipotong.
    const potong = bersihkanPotong(h.potong);
    if (potong) {
      const a = keRuangPdf(box, sudut, potong.l, potong.t), z = keRuangPdf(box, sudut, 1 - potong.r, 1 - potong.b);
      const kx = Math.min(a.x, z.x), ky = Math.min(a.y, z.y), kl = Math.abs(z.x - a.x), kt = Math.abs(z.y - a.y);
      hal.setCropBox(kx, ky, kl, kt);
      hal.setMediaBox(kx, ky, kl, kt); // banyak program (mis. pdftoppm, pencetak) hanya memakai MediaBox; keduanya disamakan
      box = hal.getCropBox();
      tampil = ukuranTampil(box, sudut);
    }

    // Standarkan ukuran: halaman yang sudah jadi (dengan tanda tangan dan lain-lain) ditaruh di tengah halaman kosong
    // berukuran sasaran. Halaman yang sudah sesuai tidak disentuh. Tautan dan isian formulir di halaman yang diubah
    // tidak ikut terbawa (hanya gambar isi halaman).
    if (dok.ukuranHalaman) {
      const sas = ukuranSasaran(dok.ukuranHalaman.kertas, dok.ukuranHalaman.orientasi, tampil.w, tampil.h);
      if (!sudahSesuai(tampil.w, tampil.h, sas.W, sas.H)) {
        const pos = penempatan(box, sudut, sas.W, sas.H);
        // halaman kosong tanpa isi sama sekali (tidak punya /Contents) tidak bisa ditanam; cukup diganti halaman kosong
        const emb = hal.node.Contents() ? await keluar.embedPage(hal, { left: box.x, bottom: box.y, right: box.x + box.width, top: box.y + box.height }) : null;
        keluar.removePage(keluar.getPageCount() - 1); // halaman lama (baru saja ditambahkan) diganti halaman berukuran sasaran
        hal = keluar.addPage([sas.W, sas.H]);
        if (emb) hal.drawPage(emb, { x: pos.x, y: pos.y, xScale: pos.skala, yScale: pos.skala, rotate: degrees(pos.rotate) });
        box = hal.getCropBox();
        sudut = 0;
        tampil = { w: sas.W, h: sas.H };
      }
    }

    const teksNomor = dok.teksNomor(i);
    if (teksNomor) {
      const aman = amankanTeks(font, teksNomor);
      const ukuran = dok.nomor.ukuran || 9;
      const letak = letakNomor(dok.nomor.posisi, font.widthOfTextAtSize(aman.teks, ukuran), ukuran, tampil);
      const p = keRuangPdf(box, sudut, letak.u, letak.v);
      hal.drawText(aman.teks, { x: p.x, y: p.y, size: ukuran, font, color: rgb(0, 0, 0), rotate: degrees(sudut) });
    }

    // Watermark paling akhir (di atas isi), memakai ukuran halaman akhir.
    const wm = dok.watermark;
    if (wm && berlakuUntuk(wm, h)) {
      if (wm.jenis === "gambar") {
        const g = dok.gambar.get(wm.gambar);
        if (g) {
          let img = gambarTertanam.get(wm.gambar);
          if (!img) { img = await keluar.embedPng(g.png); gambarTertanam.set(wm.gambar, img); }
          const lebar = wm.skala * tampil.w, tinggi = lebar * (g.tinggi / g.lebar);
          for (const l of letakWatermark(wm, tampil, lebar, tinggi, [lebar / 2, tinggi / 2])) {
            const p = keRuangPdf(box, sudut, l.u, l.v);
            hal.drawImage(img, { x: p.x, y: p.y, width: lebar, height: tinggi, rotate: degrees(l.sudut + sudut), opacity: wm.kepekatan });
          }
        }
      } else if (wm.teks) {
        const hurufWm = await ambilHuruf("HelveticaBold");
        const aman = amankanTeks(hurufWm, wm.teks);
        hurufDiganti += aman.ganti;
        const lebar = hurufWm.widthOfTextAtSize(aman.teks, wm.ukuran);
        for (const l of letakWatermark(wm, tampil, lebar, wm.ukuran, [lebar / 2, wm.ukuran * PUSAT_HURUF])) {
          const p = keRuangPdf(box, sudut, l.u, l.v);
          hal.drawText(aman.teks, { x: p.x, y: p.y, size: wm.ukuran, font: hurufWm, color: warnaRgb(wm.warna), opacity: wm.kepekatan, rotate: degrees(l.sudut + sudut) });
        }
      }
    }
  }

  let akhir = keluar;
  if (halamanSensor.length) akhir = await gantiHalamanSensor();
  if (opsi.enkripsi) akhir.encrypt(opsi.enkripsi);
  const bytes = await akhir.save();
  return { bytes, hurufDiganti, halamanSensor };

  // Sensor permanen: halaman yang memuat kotak sensor digambar menjadi satu gambar, lalu dokumen akhir DIBANGUN ULANG dari
  // halaman-halaman yang tersisa. Membangun ulang itu penting: pdf-lib tidak membuang objek yang sudah tidak dipakai, sehingga
  // bila halaman lama sekadar dihapus, teks aslinya masih tersimpan di dalam berkas. Di dokumen baru hanya objek yang
  // terjangkau dari halaman ikut disalin. Bila halaman tidak bisa digambar, penyimpanan GAGAL (tidak pernah menghasilkan berkas
  // yang kotaknya hanya menutupi teks).
  async function gantiHalamanSensor() {
    const gambarkan = opsi.rasterisasi || rasterisasiBawaan;
    if (!gambarkan) throw new Error("Sensor permanen memerlukan penggambar halaman, tetapi tidak tersedia di sini.");
    const sementara = await keluar.save();
    const peta = await gambarkan(sementara, halamanSensor.slice(), DPI_SENSOR);
    const baru = await bukaDok();
    isiInfo(baru);
    const n = keluar.getPageCount();
    for (let k = 0; k < n; k++) {
      if (!halamanSensor.includes(k)) { const [p] = await baru.copyPages(keluar, [k]); baru.addPage(p); continue; }
      const g = peta && peta.get(k);
      if (!g || !g.bytes || !g.bytes.length) throw new Error(`Halaman ${k + 1} tidak bisa diubah menjadi gambar, jadi sensornya tidak disimpan.`);
      const img = await baru.embedJpg(g.bytes);
      const p = baru.addPage([g.ptLebar, g.ptTinggi]);
      p.drawImage(img, { x: 0, y: 0, width: g.ptLebar, height: g.ptTinggi });
    }
    return baru;
  }
}

// Teks biasa -> halaman A4 (Helvetica 11 pt, tepi 2 cm). Baris panjang dilipat per kata dan teks yang panjang
// bersambung ke halaman berikutnya (LUNPIA 2.x memotong teks yang melebihi satu halaman).
function tambahHalamanTeks(d, font, teks) {
  const W = 595, H = 842, M = 56, ukuran = 11, tinggiBaris = 14.5, lebarMaks = W - 2 * M;
  const aman = amankanTeks(font, String(teks).replace(/\r\n?/g, "\n").replace(/\t/g, "    ")).teks;
  const baris = [];
  for (const paragraf of aman.split("\n")) {
    if (paragraf === "") { baris.push(""); continue; }
    let sekarang = "";
    for (const kata of paragraf.match(/\S+\s*|\s+/g) || []) { // pecah per kata; spasi menempel di kata sebelumnya (tanpa lookbehind: iOS lama tidak mengenalnya)
      const coba = sekarang + kata;
      if (font.widthOfTextAtSize(coba.trimEnd(), ukuran) <= lebarMaks) { sekarang = coba; continue; }
      if (sekarang) baris.push(sekarang.trimEnd());
      let sisa = kata;
      while (font.widthOfTextAtSize(sisa.trimEnd(), ukuran) > lebarMaks) { // kata lebih panjang dari satu baris
        let n = sisa.length;
        while (n > 1 && font.widthOfTextAtSize(sisa.slice(0, n), ukuran) > lebarMaks) n--;
        baris.push(sisa.slice(0, n));
        sisa = sisa.slice(n);
      }
      sekarang = sisa;
    }
    baris.push(sekarang.trimEnd());
  }
  let hal = d.addPage([W, H]);
  let y = H - M - ukuran;
  for (const b of baris) {
    if (y < M) { hal = d.addPage([W, H]); y = H - M - ukuran; }
    if (b) hal.drawText(b, { x: M, y, size: ukuran, font, color: rgb(0, 0, 0) });
    y -= tinggiBaris;
  }
}

// Berkas campuran -> PDF, satu halaman per gambar dan satu atau lebih halaman per berkas teks.
// daftar: [{ jenis: "jpg"|"png", bytes } | { jenis: "txt", teks }]
// Gambar diletakkan di tengah halaman A4 (tegak/mendatar mengikuti bentuk gambar), tepi 20 poin, tanpa meregang.
export async function pdfDariBerkas(daftar) {
  const d = await PDFDocument.create();
  d.setProducer("LUNPIA - Layanan Unit PDF Integrasi Akurat");
  let font = null;
  for (const g of daftar) {
    if (g.jenis === "txt") {
      font = font || (await d.embedFont(StandardFonts.Helvetica));
      tambahHalamanTeks(d, font, g.teks || "");
      continue;
    }
    const img = g.jenis === "jpg" ? await d.embedJpg(g.bytes) : await d.embedPng(g.bytes);
    const mendatar = img.width > img.height;
    const [W, H] = mendatar ? [842, 595] : [595, 842];
    const tepi = 20;
    const skala = Math.min((W - 2 * tepi) / img.width, (H - 2 * tepi) / img.height);
    const w = img.width * skala, h = img.height * skala;
    const hal = d.addPage([W, H]);
    hal.drawImage(img, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
  }
  return d.save();
}
export const pdfDariGambar = pdfDariBerkas;
