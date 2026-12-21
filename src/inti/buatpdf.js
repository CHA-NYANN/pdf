// Membuat berkas PDF hasil dari model Dokumen: urutan halaman, putaran, tanda tangan/gambar/teks, nomor halaman,
// dan (bila diminta) password atau kunci izin. Berjalan sepenuhnya di perangkat pengguna.
import { PDFDocument, StandardFonts, rgb, degrees, BlendMode, LineCapStyle } from "@cantoo/pdf-lib";
import { kotakKeGambar, keRuangPdf, ukuranTampil, normalSudut } from "./geometri.js";
import { garisTanda, TEBAL_GARIS, KEPEKATAN_STABILO } from "./tanda.js";
import { entriBaru, tulisKeywords } from "./riwayat.js";
import { adalahBentuk, geometriBentuk, tebalAman, warnaAman } from "./bentuk.js";
import { namaHurufPdf, dasarTeks } from "./huruf.js";

// Izin penuh untuk PDF berkata sandi: sandi hanya mengatur siapa yang boleh MEMBUKA. (pdf-lib melarang semua tindakan bila izin
// tidak disebut, sehingga berkas bersandi tidak bisa dicetak atau disalin.)
export const IZIN_PENUH = Object.freeze({ printing: "highResolution", modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true });

export const MARGIN_NOMOR = 24; // poin dari tepi halaman
// Jarak garis dasar teks dari atas kotaknya, dalam kelipatan ukuran huruf. Sama dengan tampilan layar (line-height 1.25,
// huruf Helvetica/Arial), sehingga posisi teks di PDF sama dengan yang terlihat saat menyunting.
export const DASAR_TEKS = 0.97;
export const SPASI_BARIS = 1.25;

async function muatSumber(s) {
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
  const keluar = await PDFDocument.create();
  keluar.setProducer("LUNPIA - Layanan Unit PDF Integrasi Akurat");
  keluar.setCreator("LUNPIA");
  if (opsi.judul) keluar.setTitle(opsi.judul);
  keluar.setModificationDate(new Date());
  // Riwayat perubahan ditanam di Keywords (format LUNPIA 2.x). opsi.catatan = baris tambahan khusus berkas ini
  // (mis. "Password Protection"); opsi.petugas mengisi baris yang belum punya nama.
  const petugas = opsi.petugas || dok.petugas || "Pengguna";
  if (dok.catatRiwayat) {
    let log = dok.log.slice();
    if (opsi.catatan) log.unshift(entriBaru(opsi.catatan.aksi, opsi.catatan.detail, null));
    log = log.map((e) => Object.assign({}, e, { user: e.user || petugas }));
    const kata = tulisKeywords(dok.kataKunci, log);
    if (kata) keluar.setKeywords([kata]);
  } else if (dok.kataKunci) keluar.setKeywords([dok.kataKunci]);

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

  const font = await keluar.embedFont(StandardFonts.Helvetica);
  const hurufTertanam = new Map([["Helvetica", font]]); // huruf teks bebas ditanam sekali per jenis
  const gambarTertanam = new Map();
  let hurufDiganti = 0;

  for (const i of urutan) {
    const h = dok.halaman[i];
    const kunci = h.sumber + ":" + h.indeks;
    let hal = salinan.get(kunci);
    if (terpakai.has(kunci)) [hal] = await keluar.copyPages(dokSumber.get(h.sumber), [h.indeks]); // halaman yang sama dipakai dua kali
    terpakai.add(kunci);
    keluar.addPage(hal);

    const sudut = normalSudut((hal.getRotation().angle || 0) + (h.putar || 0));
    hal.setRotation(degrees(sudut));
    const box = hal.getCropBox();
    const tampil = ukuranTampil(box, sudut);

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

    const teksNomor = dok.teksNomor(i);
    if (teksNomor) {
      const aman = amankanTeks(font, teksNomor);
      const ukuran = dok.nomor.ukuran || 9;
      const letak = letakNomor(dok.nomor.posisi, font.widthOfTextAtSize(aman.teks, ukuran), ukuran, tampil);
      const p = keRuangPdf(box, sudut, letak.u, letak.v);
      hal.drawText(aman.teks, { x: p.x, y: p.y, size: ukuran, font, color: rgb(0, 0, 0), rotate: degrees(sudut) });
    }
  }

  if (opsi.enkripsi) keluar.encrypt(opsi.enkripsi);
  const bytes = await keluar.save();
  return { bytes, hurufDiganti };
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
