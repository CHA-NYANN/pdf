// Uji Potong halaman (Crop PDF): node tes/potong.test.mjs (butuh Poppler)
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { bersihkanPotong, dariPersen, deteksiTepi, kotakPotong, MAKS_SISI } from "../src/inti/potong.js";
import { buatPdf } from "../src/inti/buatpdf.js";
import { cek, dekat, adaPoppler, dokumenDari, infoPdf, piksel, kotakWarna, teksPdf, tulisTmp, ringkas } from "./bantu.mjs";

if (!adaPoppler) { console.log("Poppler tidak ada: tes dilewati"); process.exit(0); }

console.log("[1] Logika murni");
cek("bersihkanPotong: kosong -> null", bersihkanPotong(null) === null && bersihkanPotong({ l: 0, t: 0, r: 0, b: 0 }) === null);
cek("bersihkanPotong: nilai di atas batas dipangkas ke 0,45", bersihkanPotong({ l: 0.9, t: 0, r: 0, b: 0 }).l === MAKS_SISI);
const berhadapan = bersihkanPotong({ l: 0.45, t: 0, r: 0.45, b: 0.45 });
cek("sisi berhadapan tidak melebihi 90%", dekat(berhadapan.l + berhadapan.r, 0.9, 1e-9) && berhadapan.l + berhadapan.r <= 0.9 + 1e-9);
cek("bersihkanPotong: angka aneh dan negatif aman", bersihkanPotong({ l: "abc", t: -1, r: NaN, b: undefined }) === null);
const dp = dariPersen({ kiri: 10, atas: 20, kanan: 5, bawah: 0 });
cek("dariPersen: persen -> pecahan", dekat(dp.l, 0.1, 1e-9) && dekat(dp.t, 0.2, 1e-9) && dekat(dp.r, 0.05, 1e-9) && dp.b === 0);
cek("kotakPotong", (() => { const k = kotakPotong({ l: 0.1, t: 0.2, r: 0.3, b: 0.4 }); return dekat(k.u0, 0.1, 1e-9) && dekat(k.v0, 0.2, 1e-9) && dekat(k.u1, 0.7, 1e-9) && dekat(k.v1, 0.6, 1e-9); })());

// piksel sintetis 200 x 300 putih dengan blok gelap di x 50..149, y 80..219
const buatPiksel = (w, h, kotak, bising = []) => {
  const b = new Uint8ClampedArray(w * h * 4).fill(255);
  const isi = (x, y, v) => { const i = (y * w + x) * 4; b[i] = b[i + 1] = b[i + 2] = v; };
  for (let y = kotak.y0; y <= kotak.y1; y++) for (let x = kotak.x0; x <= kotak.x1; x++) isi(x, y, 20);
  for (const [x, y] of bising) isi(x, y, 0);
  return b;
};
let px = buatPiksel(200, 300, { x0: 50, y0: 80, x1: 149, y1: 219 });
let tp = deteksiTepi(px, 200, 300, { bantalan: 0 });
cek("deteksiTepi: tepi isi terbaca tepat", tp && dekat(tp.l, 50 / 200, 0.006) && dekat(tp.t, 80 / 300, 0.006) && dekat(tp.r, 50 / 200, 0.006) && dekat(tp.b, 80 / 300, 0.006), JSON.stringify(tp));
tp = deteksiTepi(px, 200, 300, { bantalan: 0.02 });
cek("deteksiTepi: bantalan menyisakan ruang", tp && dekat(tp.l, 0.25 - 0.02, 0.006), JSON.stringify(tp));
px = buatPiksel(200, 300, { x0: 50, y0: 80, x1: 149, y1: 219 }, [[3, 3], [196, 296], [10, 290]]);
tp = deteksiTepi(px, 200, 300, { bantalan: 0 });
cek("deteksiTepi: titik debu di pojok tidak mengacaukan", tp && dekat(tp.l, 0.25, 0.006) && dekat(tp.t, 80 / 300, 0.006), JSON.stringify(tp));
cek("deteksiTepi: halaman putih kosong -> null", deteksiTepi(buatPiksel(100, 100, { x0: 0, y0: 0, x1: -1, y1: -1 }), 100, 100) === null);
px = buatPiksel(100, 100, { x0: 0, y0: 0, x1: 99, y1: 99 });
cek("deteksiTepi: isi sudah memenuhi halaman -> null (tidak ada yang dipotong)", deteksiTepi(px, 100, 100) === null);
const alfa = new Uint8ClampedArray(50 * 50 * 4); // semua transparan
cek("deteksiTepi: piksel transparan dianggap kosong", deteksiTepi(alfa, 50, 50) === null);

console.log("\n[2] PDF hasil");
async function sumber(opsi = {}) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([400, 600]);
  p.drawRectangle({ x: 50, y: 100, width: 300, height: 400, color: rgb(0.9, 0.05, 0.05) }); // layar: x 50..350, atas 100..500
  p.drawText("ISI-TENGAH", { x: 150, y: 300, size: 18, font: f, color: rgb(1, 1, 1) });
  if (opsi.rotasi) p.setRotation({ type: "degrees", angle: opsi.rotasi });
  d.addPage([400, 600]).drawText("HALAMAN-DUA", { x: 40, y: 540, size: 18, font: f });
  return Buffer.from(await d.save());
}
const potongSemua = (dok, p, indeks = [0]) => dok.aturPotong(new Map(indeks.map((i) => [dok.halaman[i].id, p])), { aksi: "Potong", detail: "uji" });

let dok = await dokumenDari(await sumber());
let { bytes } = await buatPdf(dok);
let info = infoPdf(bytes);
cek("tanpa potong: ukuran asli 400 x 600", dekat(info.ukuran[0][0], 400, 0.5) && dekat(info.ukuran[0][1], 600, 0.5), info.ukuran[0]);

potongSemua(dok, { l: 0.1, t: 0.2, r: 0.1, b: 0.1 });
({ bytes } = await buatPdf(dok));
info = infoPdf(bytes);
cek("potong 10/20/10/10%: halaman 1 menjadi 320 x 420", dekat(info.ukuran[0][0], 320, 0.5) && dekat(info.ukuran[0][1], 420, 0.5), info.ukuran[0]);
cek("halaman 2 tidak ikut terpotong", dekat(info.ukuran[1][0], 400, 0.5) && dekat(info.ukuran[1][1], 600, 0.5), info.ukuran[1]);
cek("jumlah halaman tetap 2", info.halaman === 2);
let g = piksel(bytes, 1, 72);
cek("gambar halaman berukuran 320 x 420 piksel (72 dpi)", dekat(g.w, 320, 1) && dekat(g.h, 420, 1), [g.w, g.h]);
const merahBox = kotakWarna(g, (r, gg, b) => r > 170 && gg < 90 && b < 90);
// kotak merah: layar x 50..350 -> terpotong kiri 40 => 10..310; atas 100..500 -> terpotong atas 120 => 0..380
cek("isi bergeser sesuai potongan: merah dari x=10 sampai ~310, atas terpotong (y=0) sampai ~380", merahBox && dekat(merahBox.x0, 10, 2) && dekat(merahBox.x1, 309, 2) && dekat(merahBox.y0, 0, 1) && dekat(merahBox.y1, 379, 2), JSON.stringify(merahBox));
cek("teks di dalam area potong tetap ada", /ISI-TENGAH/.test(teksPdf(bytes)));

// urungkan
dok.urungkan();
({ bytes } = await buatPdf(dok));
cek("Urungkan mengembalikan ukuran asli", dekat(infoPdf(bytes).ukuran[0][0], 400, 0.5));
dok.ulangi();
cek("Ulangi memotong lagi", dekat(infoPdf((await buatPdf(dok)).bytes).ukuran[0][0], 320, 0.5));
potongSemua(dok, null);
cek("potong null menghapus potongan", !dok.halaman[0].potong && dekat(infoPdf((await buatPdf(dok)).bytes).ukuran[0][0], 400, 0.5));

// halaman yang diputar: potongan mengikuti arah TAMPILAN
dok = await dokumenDari(await sumber({ rotasi: 90 }));
({ bytes } = await buatPdf(dok));
const awalRot = infoPdf(bytes).ukuran[0];
potongSemua(dok, { l: 0.25, t: 0, r: 0, b: 0 }); // buang seperempat sisi kiri sebagaimana terlihat
({ bytes } = await buatPdf(dok));
info = infoPdf(bytes);
const lebarTampil = Math.max(...awalRot) , tinggiTampil = Math.min(...awalRot); // 600 x 400 setelah diputar
const ukur = info.ukuran[0], rot = parseInt((/rot:\s*(\d+)/.exec(execFileSync("pdfinfo", ["-f", "1", "-l", "1", tulisTmp(bytes, "lunpia_rot.pdf")], { encoding: "utf8" })) || [0, "0"])[1], 10);
const tampil = rot % 180 ? [ukur[1], ukur[0]] : ukur;
cek("halaman 90°: potong kiri 25% -> lebar tampil 450, tinggi 400", dekat(tampil[0], lebarTampil * 0.75, 1) && dekat(tampil[1], tinggiTampil, 1), JSON.stringify({ ukur, rot, tampil }));
g = piksel(bytes, 1, 72);
cek("gambar halaman 90° berukuran 450 x 400", dekat(g.w, 450, 1) && dekat(g.h, 400, 1), [g.w, g.h]);

// tempelan memakai koordinat halaman penuh: harus jatuh di tempat yang sama pada halaman yang sudah dipotong
async function sumberKosong() { const d = await PDFDocument.create(); d.addPage([400, 600]); return Buffer.from(await d.save()); }
dok = await dokumenDari(await sumberKosong());
dok.halaman[0].tempelan.push({ id: "t1", jenis: "stabilo", u: 0.5, v: 0.5, w: 0.2, h: 0.1, warna: "#ff0000" }); // layar penuh: x 200..280, atas 300..360
potongSemua(dok, { l: 0.1, t: 0.1, r: 0, b: 0 });
({ bytes } = await buatPdf(dok));
g = piksel(bytes, 1, 72);
const stab = kotakWarna(g, (r, gg, b) => r > 200 && gg < 235 && b < 235 && r - gg > 15);
cek("stabilo tetap menutup tempat yang sama di halaman penuh (x 160..240, y 240..300 setelah dipotong 40 kiri dan 60 atas)", stab && dekat(stab.x0, 160, 2) && dekat(stab.x1, 239, 2) && dekat(stab.y0, 240, 2) && dekat(stab.y1, 299, 2), JSON.stringify(stab));

// nomor halaman dan watermark mengikuti halaman yang sudah dipotong (tidak jatuh di luar)
dok = await dokumenDari(await sumber());
dok.aturNomor ? null : null;
dok.nomor = { format: "NOMOR {n}", posisi: "kanan-bawah", ukuran: 12, gaya: "arab", awal: null, target: null };
potongSemua(dok, { l: 0.3, t: 0.3, r: 0.3, b: 0.3 });
({ bytes } = await buatPdf(dok));
const teks1 = execFileSync("pdftotext", ["-f", "1", "-l", "1", tulisTmp(bytes, "lunpia_n.pdf"), "-"], { encoding: "utf8" });
cek("nomor halaman muncul di dalam halaman yang sudah dipotong (bukan di luar)", /NOMOR 1/.test(teks1), teks1);

// gabungan dengan Standarkan ukuran: hasil A4 dan isi terpotong ikut diperbesar
dok = await dokumenDari(await sumber());
potongSemua(dok, { l: 0.1, t: 0.2, r: 0.1, b: 0.1 });
dok.ukuranHalaman = { kertas: "A4", orientasi: "ikuti" };
({ bytes } = await buatPdf(dok));
info = infoPdf(bytes);
cek("potong + A4: halaman 1 berukuran A4", dekat(info.ukuran[0][0], 595.28, 1) && dekat(info.ukuran[0][1], 841.89, 1), info.ukuran[0]);
g = piksel(bytes, 1, 72);
const nonPutih = kotakWarna(g, (r, gg, b) => r < 245 || gg < 245 || b < 245);
// area potong 320 x 420 diperbesar x1.86 (lebar A4 / 320); merah mulai 10 poin dari tepi kiri area dan berakhir di 310
cek("potong + A4: isi diperbesar mengikuti area potong (merah x ~19..576, bukan ukuran asli)", nonPutih && dekat(nonPutih.x0, 18.6, 2) && dekat(nonPutih.x1, 576, 2), JSON.stringify(nonPutih));

// potong halaman yang dipakai dua kali (duplikat)
dok = await dokumenDari(await sumber());
const salin = Object.assign({}, dok.halaman[0], { id: "salinan-1", tempelan: [] });
dok.sisipkanHalaman([salin], 1, true);
potongSemua(dok, { l: 0.2, t: 0, r: 0, b: 0 }, [0]);
({ bytes } = await buatPdf(dok));
info = infoPdf(bytes);
cek("halaman salinan tidak ikut terpotong bila tidak dipilih", dekat(info.ukuran[0][0], 320, 0.5) && dekat(info.ukuran[1][0], 400, 0.5), JSON.stringify(info.ukuran));

// gabungan dengan Sensor Permanen (halaman diubah menjadi gambar): ukuran potongan tetap
async function rasterPoppler(b, daftar, dpi) {
  const f = tulisTmp(b, "lunpia_ras.pdf"), peta = new Map();
  for (const k of daftar) {
    const awalan = path.join(os.tmpdir(), "lunpia_ras_hasil");
    execFileSync("pdftoppm", ["-r", String(dpi), "-f", String(k + 1), "-l", String(k + 1), "-jpeg", "-singlefile", f, awalan], { stdio: "ignore" });
    const m = /size:\s*([\d.]+) x ([\d.]+) pts/.exec(execFileSync("pdfinfo", ["-f", String(k + 1), "-l", String(k + 1), f], { encoding: "utf8" }));
    peta.set(k, { bytes: new Uint8Array(fs.readFileSync(awalan + ".jpg")), ptLebar: parseFloat(m[1]), ptTinggi: parseFloat(m[2]) });
  }
  return peta;
}
dok = await dokumenDari(await sumber());
potongSemua(dok, { l: 0.1, t: 0.2, r: 0.1, b: 0.1 });
dok.halaman[0].tempelan.push({ id: "s1", jenis: "sensor", u: 0.3, v: 0.4, w: 0.3, h: 0.1 });
({ bytes } = await buatPdf(dok, { rasterisasi: rasterPoppler }));
info = infoPdf(bytes);
cek("potong + sensor: halaman hasil 320 x 420 dan teks aslinya hilang (menjadi gambar)", dekat(info.ukuran[0][0], 320, 1.5) && dekat(info.ukuran[0][1], 420, 1.5) && !/ISI-TENGAH/.test(execFileSync("pdftotext", ["-f", "1", "-l", "1", tulisTmp(bytes, "lunpia_s.pdf"), "-"], { encoding: "utf8" })), info.ukuran[0]);

ringkas();
