// Uji inti LUNPIA tanpa tampilan: node tes/inti.test.mjs
// Hasil dibaca ulang dengan pdf.js (pembaca yang sama dengan aplikasi) dan Poppler (pembaca independen) bila ada.
import { PDFDocument, StandardFonts, rgb, degrees } from "@cantoo/pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { bacaRentang, bacaKelompok, ringkasRentang } from "../src/inti/rentang.js";
import { keRuangPdf, ukuranTampil, kotakKeGambar } from "../src/inti/geometri.js";
import { Dokumen } from "../src/inti/dokumen.js";
import { buatPdf, pdfDariGambar } from "../src/inti/buatpdf.js";

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + String(info).slice(0, 300) : "")); };
const dekat = (a, b, tol) => Math.abs(a - b) <= tol;
const buka = (bytes, password) => pdfjs.getDocument({ data: new Uint8Array(bytes), password, isEvalSupported: false, verbosity: 0 }).promise;
const sementara = (nama, bytes) => { const f = path.join(os.tmpdir(), "lunpia_" + nama); fs.writeFileSync(f, bytes); return f; };
const poppler = (args) => { try { return execFileSync("pdfinfo", args, { encoding: "utf8" }); } catch (e) { return "GALAT " + String(e.stderr || e.message); } };

// PNG RGBA kecil berwarna merah, disusun langsung dengan zlib Node
import zlib from "zlib";
function pngPolos(lebar, tinggi, [r, g, b, a]) {
  const crcTab = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const x of buf) c = crcTab[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const potong = (jenis, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const isi = Buffer.concat([Buffer.from(jenis), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(isi)); return Buffer.concat([len, isi, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(lebar, 0); ihdr.writeUInt32BE(tinggi, 4); ihdr[8] = 8; ihdr[9] = 6;
  const baris = Buffer.alloc(tinggi * (1 + lebar * 4));
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) baris.set([r, g, b, a], y * (1 + lebar * 4) + 1 + x * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), potong("IHDR", ihdr), potong("IDAT", zlib.deflateSync(baris)), potong("IEND", Buffer.alloc(0))]);
}
const PNG_MERAH = pngPolos(8, 8, [220, 20, 20, 255]);

// Dokumen sumber: 4 halaman A4 dengan /Rotate asli 0, 90, 180, 270 dan teks penanda
async function sumberUji() {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  [0, 90, 180, 270].forEach((r, i) => { const p = d.addPage([595, 842]); p.drawText("ASLI-" + (i + 1), { x: 60, y: 780, size: 14, font: f }); p.setRotation(degrees(r)); });
  return d.save();
}
async function infoSumber(bytes) {
  const d = await buka(bytes);
  const info = [];
  for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i); const [x1, y1, x2, y2] = p.view; info.push({ box: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }, rotasi: p.rotate }); }
  return info;
}
// Letak dan arah sebuah teks sebagaimana tampil di layar (pecahan 0..1, kiri atas = 0,0)
async function letakTeks(bytes, nomorHalaman, cari, password) {
  const d = await buka(bytes, password);
  const p = await d.getPage(nomorHalaman);
  const vp = p.getViewport({ scale: 1 });
  const tc = await p.getTextContent();
  const it = tc.items.find((x) => x.str.includes(cari));
  if (!it) return null;
  const m = pdfjs.Util.transform(vp.transform, it.transform);
  return { u: m[4] / vp.width, v: m[5] / vp.height, tegak: m[0] > 0 && Math.abs(m[1]) < 1e-6, rotate: p.rotate, w: vp.width, h: vp.height };
}

console.log("[1] Rentang halaman");
cek("'1, 3-5' -> 1,3,4,5", bacaRentang("1, 3-5", 10).halaman.join() === "1,3,4,5");
cek("kosong = semua", bacaRentang("", 4).halaman.join() === "1,2,3,4");
cek("'5-3' dibalik jadi 3-5, tanda pisah panjang diterima", bacaRentang("5–3", 6).halaman.join() === "3,4,5");
cek("halaman di luar dokumen ditolak dengan pesan jelas", /tidak ada.*12 halaman/.test(bacaRentang("1-13", 12).galat || ""), bacaRentang("1-13", 12).galat);
cek("huruf ditolak", !!bacaRentang("satu", 3).galat);
cek("kelompok '1-3; 4-6; 7'", JSON.stringify(bacaKelompok("1-3; 4-6; 7", 7).kelompok) === "[[1,2,3],[4,5,6],[7]]");
cek("ringkas [1,2,3,5,7,8] -> '1-3, 5, 7-8'", ringkasRentang([1, 2, 3, 5, 7, 8]) === "1-3, 5, 7-8");

console.log("\n[2] Geometri: titik tampilan -> ruang PDF -> kembali sama (semua sudut)");
const box = { x: 10, y: 20, width: 595, height: 842 };
for (const s of [0, 90, 180, 270]) {
  const t = ukuranTampil(box, s);
  // pojok kiri atas tampilan harus menjadi titik yang dipetakan viewer ke (0,0); periksa dengan transformasi pdf.js
  const dv = await PDFDocument.create(); const pv = dv.addPage([1, 1]);
  pv.setMediaBox(box.x, box.y, box.width, box.height); pv.setRotation(degrees(s));
  const vp = (await (await buka(await dv.save())).getPage(1)).getViewport({ scale: 1 });
  let maks = 0;
  for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0.3, 0.8], [0.9, 0.95]]) {
    const p = keRuangPdf(box, s, u, v);
    const [dx, dy] = vp.convertToViewportPoint(p.x, p.y);
    maks = Math.max(maks, Math.abs(dx - u * t.w), Math.abs(dy - v * t.h));
  }
  cek(`sudut ${s}: dicocokkan dengan transformasi pdf.js (selisih maks ${maks.toFixed(6)} pt)`, maks < 1e-6);
}

console.log("\n[3] Buat PDF: putar, nomor halaman, tanda tangan, teks pada halaman berotasi");
const srcBytes = await sumberUji();
const dok = new Dokumen("uji");
const info = await infoSumber(srcBytes);
const { id } = dok.tambahSumber({ bytes: new Uint8Array(srcBytes), nama: "uji.pdf", info });
dok.sisipkanHalaman(dok.halamanDariSumber(id, info), 0, true);
cek("rotasi asli terbaca 0/90/180/270", dok.halaman.map((h) => h.rotasiAsli).join() === "0,90,180,270");
dok.putarHalaman([0], 90); // halaman 1 diputar pengguna ke kanan
const idImg = dok.daftarGambar(new Uint8Array(PNG_MERAH), "data:merah", 4, 4);
dok.halaman.forEach((_, i) => {
  dok.tambahTempelan(i, { jenis: "gambar", gambar: idImg, u: 0.7, v: 0.8, w: 0.2, h: 0.1 }, true);
  dok.tambahTempelan(i, { jenis: "teks", teks: "PARAF-" + (i + 1), u: 0.1, v: 0.1, w: 0.3, h: 0.05, ukuran: 12, warna: "#1f3a93" }, true);
});
dok.aturNomor({});
const { bytes: hasil } = await buatPdf(dok, { judul: "Uji" });
const dH = await buka(hasil);
const rot = []; for (let i = 1; i <= 4; i++) rot.push((await dH.getPage(i)).rotate);
cek("putaran tersimpan: halaman 1 = 0+90, lainnya tetap", rot.join() === "90,90,180,270", rot.join());
for (let i = 1; i <= 4; i++) {
  const n = await letakTeks(hasil, i, "Halaman " + i + " dari 4 halaman");
  cek(`hal ${i} (rotasi ${rot[i - 1]}): nomor tegak di kanan bawah layar (u=${n && n.u.toFixed(2)}, v=${n && n.v.toFixed(2)})`, !!n && n.tegak && n.u > 0.55 && n.v > 0.9, JSON.stringify(n));
  const t = await letakTeks(hasil, i, "PARAF-" + i);
  cek(`hal ${i}: teks tempelan tegak di kiri atas sesuai posisi (u=${t && t.u.toFixed(3)}, v=${t && t.v.toFixed(3)})`, !!t && t.tegak && dekat(t.u, 0.1, 0.002) && dekat(t.v, 0.1 + (0.97 * 12) / t.h, 0.003), JSON.stringify(t));
}
// tanda tangan (gambar): periksa matriks gambar lewat daftar perintah pdf.js -> pojok gambar di layar
async function kotakGambar(bytes, nomor) {
  const d = await buka(bytes); const p = await d.getPage(nomor); const vp = p.getViewport({ scale: 1 });
  const ops = await p.getOperatorList();
  let ctm = [1, 0, 0, 1, 0, 0]; const tumpuk = [];
  for (let k = 0; k < ops.fnArray.length; k++) {
    const fn = ops.fnArray[k], a = ops.argsArray[k];
    if (fn === pdfjs.OPS.save) tumpuk.push(ctm.slice());
    else if (fn === pdfjs.OPS.restore) ctm = tumpuk.pop() || ctm;
    else if (fn === pdfjs.OPS.transform) ctm = pdfjs.Util.transform(ctm, a);
    else if (fn === pdfjs.OPS.paintImageXObject) {
      const m = pdfjs.Util.transform(vp.transform, ctm);
      const titik = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]);
      const xs = titik.map((t) => t[0] / vp.width), ys = titik.map((t) => t[1] / vp.height);
      return { u: Math.min(...xs), v: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), tegak: m[0] > 0 && m[3] < 0 };
    }
  }
  return null;
}
for (let i = 1; i <= 4; i++) {
  const g = await kotakGambar(hasil, i);
  cek(`hal ${i}: tanda tangan tegak tepat di kotak (0.70, 0.80, 0.20 x 0.10) -> ${g && [g.u, g.v, g.w, g.h].map((x) => x.toFixed(3)).join(", ")}`, !!g && g.tegak && dekat(g.u, 0.7, 1e-3) && dekat(g.v, 0.8, 1e-3) && dekat(g.w, 0.2, 1e-3) && dekat(g.h, 0.1, 1e-3), JSON.stringify(g));
}
const ukuranSatu = hasil.length;
dok.halaman.forEach((_, i) => dok.tambahTempelan(i, { jenis: "gambar", gambar: idImg, u: 0.1, v: 0.5, w: 0.1, h: 0.1 }, true));
const { bytes: hasil2 } = await buatPdf(dok);
cek("gambar yang sama di banyak halaman hanya disimpan sekali (ukuran naik < 1 KB)", hasil2.length - ukuranSatu < 1024, hasil2.length - ukuranSatu);

console.log("\n[4] Urutan, hapus, urungkan, pilih sebagian");
dok.pindahHalaman(3, 0);
cek("pindah halaman 4 ke depan", dok.halaman.map((h) => h.indeks).join() === "3,0,1,2");
dok.hapusHalaman([1]);
cek("hapus halaman", dok.jumlah === 3);
dok.urungkan(); dok.urungkan();
cek("urungkan dua kali kembali ke urutan semula", dok.halaman.map((h) => h.indeks).join() === "0,1,2,3" && dok.jumlah === 4);
dok.ulangi();
cek("ulangi", dok.halaman.map((h) => h.indeks).join() === "3,0,1,2");
const { bytes: sebagian } = await buatPdf(dok, { pilih: [1, 2] });
const dS = await buka(sebagian);
const teksS = (await (await dS.getPage(1)).getTextContent()).items.map((x) => x.str).join(" ");
cek("pisah: hanya halaman terpilih, isi benar (ASLI-1)", dS.numPages === 2 && teksS.includes("ASLI-1"), teksS);

console.log("\n[5] Password dan kunci");
const { bytes: berpw } = await buatPdf(dok, { enkripsi: { userPassword: "Lab-2026", ownerPassword: "pemilik-x" } });
let tolak = false; try { await buka(berpw); } catch (e) { tolak = /password/i.test(e.name + e.message); }
cek("berpassword: tidak terbuka tanpa sandi", tolak);
cek("berpassword: terbuka dengan sandi", (await buka(berpw, "Lab-2026")).numPages === 4);
const { bytes: kunci } = await buatPdf(dok, { enkripsi: { userPassword: "", ownerPassword: "pemilik-x", permissions: { printing: "highResolution", copying: true, modifying: false, annotating: false, fillingForms: false, contentAccessibility: true, documentAssembly: false } } });
const piK = poppler([sementara("kunci.pdf", kunci)]);
cek("terkunci: terbuka tanpa sandi; cetak/salin boleh, ubah/catatan tidak (Poppler)", /print:yes/.test(piK) && /copy:yes/.test(piK) && /change:no/.test(piK) && /addNotes:no/.test(piK), (piK.match(/Encrypted:.*/) || [piK.slice(0, 120)])[0]);
const dok2 = new Dokumen("buka-berpw");
const info2 = await infoSumber(kunci);
const s2 = dok2.tambahSumber({ bytes: new Uint8Array(kunci), nama: "kunci.pdf", info: info2 });
dok2.sisipkanHalaman(dok2.halamanDariSumber(s2.id, info2), 0, true);
const { bytes: dariKunci } = await buatPdf(dok2);
cek("berkas terkunci (tanpa sandi buka) bisa disunting dan disimpan biasa", (await buka(dariKunci)).numPages === 4);
const pwBytes = (await buatPdf(dok2, { enkripsi: { userPassword: "abc", ownerPassword: "def" } })).bytes;
const dok3 = new Dokumen("pw");
const info3 = await (async () => { const d = await buka(pwBytes, "abc"); const o = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i); const [a, b, c, e] = p.view; o.push({ box: { x: a, y: b, width: c - a, height: e - b }, rotasi: p.rotate }); } return o; })();
const s3 = dok3.tambahSumber({ bytes: new Uint8Array(pwBytes), nama: "pw.pdf", sandi: "abc", info: info3 });
dok3.sisipkanHalaman(dok3.halamanDariSumber(s3.id, info3), 0, true);
cek("berkas berpassword (sandi benar) bisa disunting dan disimpan tanpa password", (await buka((await buatPdf(dok3)).bytes)).numPages === 4);

console.log("\n[6] Gambar ke PDF dan huruf di luar Latin");
const pdfImg = await pdfDariGambar([{ jenis: "png", bytes: PNG_MERAH }]);
const dI = await buka(pdfImg); const pI = await dI.getPage(1);
cek("gambar persegi -> 1 halaman A4 tegak", dI.numPages === 1 && Math.round(pI.view[2]) === 595 && Math.round(pI.view[3]) === 842);
const dok4 = new Dokumen("huruf");
const s4 = dok4.tambahSumber({ bytes: new Uint8Array(srcBytes), nama: "x.pdf", info });
dok4.sisipkanHalaman(dok4.halamanDariSumber(s4.id, info).slice(0, 1), 0, true);
dok4.tambahTempelan(0, { jenis: "teks", teks: "Kadar ≤ 5 µg ± 0,2 °C ✓", u: 0.1, v: 0.3, w: 0.5, h: 0.05, ukuran: 12 }, true);
const r4 = await buatPdf(dok4);
const t4 = await letakTeks(r4.bytes, 1, "Kadar");
cek("huruf yang tidak dikenal Helvetica diganti '?' tanpa gagal simpan (µ ± ° tetap)", !!t4 && r4.hurufDiganti === 2, r4.hurufDiganti);

console.log(`\nRINGKAS: ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
