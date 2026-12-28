// Uji Sensor Permanen: node tes/sensor.test.mjs (butuh Poppler)
// Yang diuji bukan hanya "kotak hitam tampak", tetapi bahwa teks asli TIDAK tersisa di dalam berkas hasil (aliran terkompresi,
// objek yang tidak terpakai, dan teks mentah), dan bahwa penyimpanan gagal bila halaman tidak bisa digambar.
import { PDFDocument, PDFRawStream } from "@cantoo/pdf-lib";
import { unzlibSync } from "fflate";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { buatPdf } from "../src/inti/buatpdf.js";
import { bersihkanWatermark } from "../src/inti/watermark.js";
import { cek, dekat, adaPoppler, dokumenDari, infoPdf, piksel, kotakWarna, teksPdf, tulisTmp, pdfSumber, ringkas } from "./bantu.mjs";
import { StandardFonts, rgb } from "@cantoo/pdf-lib";

if (!adaPoppler) { console.log("Poppler tidak ada: tes sensor dilewati"); process.exit(0); }

// penggambar halaman tiruan berbasis Poppler (di aplikasi: pdf.js + kanvas)
let jumlahPanggilan = 0;
async function rasterPoppler(bytes, daftar, dpi) {
  jumlahPanggilan++;
  const f = tulisTmp(bytes, "lunpia_ras.pdf");
  const peta = new Map();
  for (const k of daftar) {
    const awalan = path.join(os.tmpdir(), "lunpia_ras_hasil");
    for (const n of fs.readdirSync(os.tmpdir())) if (n.startsWith("lunpia_ras_hasil")) fs.unlinkSync(path.join(os.tmpdir(), n));
    execFileSync("pdftoppm", ["-r", String(dpi), "-f", String(k + 1), "-l", String(k + 1), "-jpeg", "-singlefile", f, awalan], { stdio: "ignore" });
    const jpg = fs.readFileSync(awalan + ".jpg");
    // ukuran halaman sebagaimana tampak (sudah diputar), tepat dalam poin: pdfinfo melaporkan ukuran sebelum diputar + sudut putar
    const info = execFileSync("pdfinfo", ["-f", String(k + 1), "-l", String(k + 1), f], { encoding: "utf8" });
    const m = /size:\s*([\d.]+) x ([\d.]+) pts/.exec(info), rot = parseInt((/rot:\s*(\d+)/.exec(info) || [0, "0"])[1], 10);
    const tukar = rot === 90 || rot === 270;
    peta.set(k, { bytes: new Uint8Array(jpg), ptLebar: parseFloat(tukar ? m[2] : m[1]), ptTinggi: parseFloat(tukar ? m[1] : m[2]) });
  }
  return peta;
}
const RAHASIA = "3201234567890001";

async function sumber(rotasi = []) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p1 = d.addPage([400, 600]);
  p1.drawText("JUDUL LAPORAN", { x: 40, y: 540, size: 20, font: f });
  p1.drawText("NIK " + RAHASIA + " atas nama Budi", { x: 40, y: 300, size: 14, font: f });
  const p2 = d.addPage([400, 600]);
  p2.drawText("AMAN halaman dua", { x: 40, y: 540, size: 20, font: f });
  p2.drawRectangle({ x: 300, y: 50, width: 60, height: 60, color: rgb(0.85, 0.1, 0.15) });
  if (rotasi[0]) p1.setRotation({ type: "degrees", angle: rotasi[0] });
  d.setTitle("Judul Asli");
  return d.save();
}
// Semua cara teks bisa tersisa: byte mentah berkas dan isi tiap aliran (setelah dibuka kompresinya). pdf-lib menulis teks sebagai
// string heksadesimal (<414D414E...> Tj), jadi tiap kata dicari dalam dua bentuk: biasa dan heksadesimal (huruf besar/kecil).
const heks = (t) => Buffer.from(t, "latin1").toString("hex");
function mengandung(isi, teks) { const l = isi.toLowerCase(); return l.includes(teks.toLowerCase()) || l.includes(heks(teks)); }
async function adaDiBerkas(bytes, teks) {
  if (mengandung(Buffer.from(bytes).toString("latin1"), teks)) return "teks mentah";
  const urai = (u) => { try { return Buffer.from(unzlibSync(u)).toString("latin1"); } catch (e) { return ""; } };
  const d = await PDFDocument.load(bytes, { updateMetadata: false });
  let diperiksa = 0;
  for (const [, o] of d.context.enumerateIndirectObjects()) {
    if (!(o instanceof PDFRawStream)) continue;
    diperiksa++;
    if (mengandung(Buffer.from(o.contents).toString("latin1"), teks) || mengandung(urai(o.contents), teks)) return "aliran";
  }
  if (!diperiksa) throw new Error("pemindai tidak memeriksa satu aliran pun");
  return null;
}
const kotakSensor = { jenis: "sensor", u: 0.05, v: 0.45, w: 0.9, h: 0.12 }; // menutupi baris NIK (y 300 dari bawah = v 0.5)

console.log("[1] Teks yang disensor hilang sungguhan");
{
  const dok = await dokumenDari(await sumber());
  const sebelum = await buatPdf(dok, { rasterisasi: rasterPoppler });
  cek("tanpa sensor: teks ada dan tidak ada panggilan penggambar", /3201234567890001/.test(teksPdf(sebelum.bytes)) && jumlahPanggilan === 0);
  dok.tambahTempelan(0, kotakSensor);
  const { bytes, halamanSensor } = await buatPdf(dok, { rasterisasi: rasterPoppler });
  cek("halaman 1 ditandai disensor", halamanSensor.length === 1 && halamanSensor[0] === 0, halamanSensor);
  const info = infoPdf(bytes);
  cek("dua halaman tetap, ukuran halaman tetap 400x600", info.halaman === 2 && dekat(info.ukuran[0][0], 400, 0.2) && dekat(info.ukuran[0][1], 600, 0.2), info);
  const t = teksPdf(bytes);
  cek("pdftotext: NIK tidak ada", !/3201234567890001|NIK|Budi/.test(t), t);
  cek("pdftotext: teks halaman 1 yang tidak disensor juga tidak bisa dipilih lagi (halamannya gambar)", !/JUDUL LAPORAN/.test(t));
  cek("pdftotext: halaman 2 tidak tersentuh dan tetap berteks", /AMAN halaman dua/.test(t));
  cek("angka NIK tidak ada di teks mentah atau aliran mana pun", (await adaDiBerkas(bytes, RAHASIA)) === null, await adaDiBerkas(bytes, RAHASIA));
  cek("kata 'Budi' tidak ada di teks mentah atau aliran mana pun", (await adaDiBerkas(bytes, "Budi")) === null);
  cek("pembanding: teks halaman 2 memang ditemukan oleh pemindai yang sama (pemindai bekerja)", (await adaDiBerkas(bytes, "AMAN halaman dua")) !== null);
  const g = piksel(bytes, 1, 72);
  const bawahJudul = { data: g.data.subarray(100 * g.w * 3), w: g.w, h: g.h - 100 }; // buang baris judul yang juga gelap
  const hitam = kotakWarna(bawahJudul, (r, gg, b) => r < 40 && gg < 40 && b < 40);
  if (hitam) { hitam.y0 += 100; hitam.y1 += 100; }
  cek("kotak hitam tampak di baris NIK (x 20..380, y ~ 270..342 dari atas)", hitam && hitam.x0 <= 22 && hitam.x1 >= 378 && hitam.y0 >= 255 && hitam.y1 <= 345 && hitam.n > 15000, JSON.stringify(hitam));
  const judul = kotakWarna({ data: g.data.subarray(0), w: g.w, h: 90 }, (r, gg, b) => r < 100 && gg < 100 && b < 100);
  cek("judul yang tidak disensor tetap terlihat di gambar", !!judul && judul.n > 100, judul);
  const g2 = piksel(bytes, 2, 72);
  cek("halaman 2 tetap vektor: kotak merah tajam di pojok kanan bawah", !!kotakWarna(g2, (r, gg, b) => r > 190 && gg < 80 && b < 90));
}

console.log("\n[2] Kegagalan yang aman");
{
  const dok = await dokumenDari(await sumber());
  dok.tambahTempelan(0, kotakSensor);
  let galat = null; try { await buatPdf(dok, {}); } catch (e) { galat = e; }
  cek("tanpa penggambar: penyimpanan gagal (bukan berkas dengan teks tersisa)", galat && /penggambar/.test(galat.message), galat && galat.message);
  galat = null; try { await buatPdf(dok, { rasterisasi: async () => new Map() }); } catch (e) { galat = e; }
  cek("penggambar tidak mengembalikan halaman: gagal dengan nama halaman", galat && /Halaman 1/.test(galat.message), galat && galat.message);
  galat = null; try { await buatPdf(dok, { rasterisasi: async () => { throw new Error("kanvas habis memori"); } }); } catch (e) { galat = e; }
  cek("penggambar melempar galat: galatnya diteruskan", galat && /kanvas habis memori/.test(galat.message));
  galat = null; try { await buatPdf(dok, { rasterisasi: async (b, d) => new Map(d.map((k) => [k, { bytes: new Uint8Array(0), ptLebar: 400, ptTinggi: 600 }])) }); } catch (e) { galat = e; }
  cek("gambar kosong: gagal", !!galat);
}

console.log("\n[3] Pilih sebagian halaman (Pisah) dan tanpa sensor");
{
  const dok = await dokumenDari(await sumber());
  dok.tambahTempelan(0, kotakSensor);
  const n0 = jumlahPanggilan;
  const { bytes: hanya2, halamanSensor } = await buatPdf(dok, { pilih: [1], rasterisasi: rasterPoppler });
  cek("hanya halaman 2 diambil: tanpa panggilan penggambar, teks utuh", jumlahPanggilan === n0 && halamanSensor.length === 0 && /AMAN halaman dua/.test(teksPdf(hanya2)));
  const { bytes: hanya1, halamanSensor: hs } = await buatPdf(dok, { pilih: [0], rasterisasi: rasterPoppler });
  cek("hanya halaman 1 diambil: disensor, tanpa NIK", hs.length === 1 && !/NIK|3201234567890001/.test(teksPdf(hanya1)) && (await adaDiBerkas(hanya1, RAHASIA)) === null);
  const { bytes: terbalik } = await buatPdf(dok, { pilih: [1, 0], rasterisasi: rasterPoppler });
  cek("urutan dibalik [2, 1]: halaman 1 asli (disensor) ada di posisi 2", teksPdf(terbalik).includes("AMAN halaman dua") && !/NIK/.test(teksPdf(terbalik)) && (await adaDiBerkas(terbalik, RAHASIA)) === null);
}

console.log("\n[4] Halaman diputar");
for (const rot of [90, 180, 270]) {
  const dok = await dokumenDari(await sumber([rot]));
  // di tampilan, baris NIK ada di tempat yang berbeda; tutup seluruh halaman 1 supaya pasti kena
  dok.tambahTempelan(0, { jenis: "sensor", u: 0, v: 0, w: 1, h: 1 });
  const { bytes } = await buatPdf(dok, { rasterisasi: rasterPoppler });
  const info = infoPdf(bytes);
  const mendatar = rot === 90 || rot === 270;
  cek(`diputar ${rot}: ukuran halaman hasil mengikuti tampilan (${mendatar ? "600x400" : "400x600"})`, dekat(info.ukuran[0][0], mendatar ? 600 : 400, 0.3) && dekat(info.ukuran[0][1], mendatar ? 400 : 600, 0.3), info.ukuran[0]);
  const g = piksel(bytes, 1, 72);
  const hitam = kotakWarna(g, (r, gg, b) => r < 40 && gg < 40 && b < 40);
  cek(`diputar ${rot}: seluruh halaman hitam dan teks hilang`, hitam && hitam.n > g.w * g.h * 0.97 && (await adaDiBerkas(bytes, RAHASIA)) === null && (await adaDiBerkas(bytes, "JUDUL")) === null);
}
{
  // kotak sebagian pada halaman diputar 90: harus menutup bagian yang benar sesuai tampilan
  const dok = await dokumenDari(await pdfSumber([[400, 600]], { rotasi: [90] })); // halaman kosong: hanya kotak yang gelap
  dok.tambahTempelan(0, { jenis: "sensor", u: 0.1, v: 0.2, w: 0.3, h: 0.4 }); // tampilan 600x400
  const g = piksel((await buatPdf(dok, { rasterisasi: rasterPoppler })).bytes, 1, 72);
  const k = kotakWarna(g, (r, gg, b) => r < 40 && gg < 40 && b < 40);
  cek("kotak sebagian pada halaman diputar 90: tepat di u 0.1..0.4, v 0.2..0.6 tampilan", k && dekat(k.x0, 60, 3) && dekat(k.x1, 240, 3) && dekat(k.y0, 80, 3) && dekat(k.y1, 240, 3), JSON.stringify(k));
}

console.log("\n[5] Bersama fitur lain");
{
  const dok = await dokumenDari(await sumber());
  dok.aturUkuran({ kertas: "A4", orientasi: "ikuti" });
  dok.aturWatermark(bersihkanWatermark({ teks: "COPY", ukuran: 60, sudut: 0, kepekatan: 1, warna: "#000000" }));
  dok.aturMeta({ judul: "Dokumen Disensor", penulis: "Petugas Uji", subjek: "", kataKunci: "", tanpaPembuat: false });
  dok.tambahTempelan(0, kotakSensor);
  const { bytes } = await buatPdf(dok, { rasterisasi: rasterPoppler });
  const info = infoPdf(bytes);
  cek("ukuran A4 diterapkan pada halaman yang disensor dan yang tidak", dekat(info.ukuran[0][0], 595.28, 0.3) && dekat(info.ukuran[1][0], 595.28, 0.3), info.ukuran);
  cek("metadata terbawa ke dokumen akhir", info.judul === "Dokumen Disensor" && info.penulis === "Petugas Uji" && /LUNPIA/.test(info.pembuat), info);
  cek("teks asli di halaman disensor tetap hilang dari berkas", (await adaDiBerkas(bytes, RAHASIA)) === null);
  const g = piksel(bytes, 1, 72);
  cek("watermark ikut tergambar di halaman yang disensor", !!kotakWarna({ data: g.data, w: g.w, h: g.h }, (r, gg, b) => r < 60 && gg < 60 && b < 60));
  const sandi = (await buatPdf(dok, { rasterisasi: rasterPoppler, enkripsi: { userPassword: "rahasia", ownerPassword: "pemilik", permissions: { printing: "highResolution", copying: true, modifying: true } } })).bytes;
  const f = tulisTmp(sandi, "lunpia_sandi.pdf");
  let ok = false; try { ok = /Pages:\s+2/.test(execFileSync("pdfinfo", ["-upw", "rahasia", f], { encoding: "utf8" })); } catch (e) { ok = false; }
  cek("dengan password: berkas terkunci dan terbuka dengan sandinya", ok);
}
{
  // urungkan
  const dok = await dokumenDari(await sumber());
  const t = dok.tambahTempelan(0, kotakSensor);
  cek("sensor tercatat sebagai tempelan", dok.halaman[0].tempelan.some((x) => x.jenis === "sensor"));
  dok.urungkan();
  cek("urungkan menghapus kotak sensor", !dok.halaman[0].tempelan.some((x) => x.jenis === "sensor"));
  const { bytes } = await buatPdf(dok, { rasterisasi: rasterPoppler });
  cek("tanpa kotak, teks asli kembali utuh", /3201234567890001/.test(teksPdf(bytes)));
  dok.ulangi();
  const b2 = await buatPdf(dok, { rasterisasi: rasterPoppler });
  cek("ulangi memasang sensor lagi", b2.halamanSensor.length === 1 && !/NIK/.test(teksPdf(b2.bytes)));
  // tiga kotak di satu halaman: satu halaman gambar saja
  dok.tambahTempelan(0, { jenis: "sensor", u: 0.1, v: 0.1, w: 0.1, h: 0.05 });
  dok.tambahTempelan(0, { jenis: "sensor", u: 0.5, v: 0.8, w: 0.1, h: 0.05 });
  const b3 = await buatPdf(dok, { rasterisasi: rasterPoppler });
  cek("beberapa kotak di satu halaman: halaman itu digambar sekali", b3.halamanSensor.length === 1 && infoPdf(b3.bytes).halaman === 2);
}
ringkas();
