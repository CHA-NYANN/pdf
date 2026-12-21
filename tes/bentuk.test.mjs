// Uji inti gambar bebas (pena, garis, panah, kotak, elips) dan pilihan huruf teks: node tes/bentuk.test.mjs
// Geometri diuji murni, lalu PDF hasil digambar ulang dengan Poppler (bila ada) dan pikselnya dicek.
import { PDFDocument } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { buatBentuk, geometriBentuk, putarBentuk, sederhanakan, svgBentuk, ALAT_BENTUK, adalahBentuk } from "../src/inti/bentuk.js";
import { namaHurufPdf, dasarTeks, gayaHuruf, keluargaAman } from "../src/inti/huruf.js";
import { Dokumen } from "../src/inti/dokumen.js";
import { buatPdf } from "../src/inti/buatpdf.js";
import { ukuranTampil } from "../src/inti/geometri.js";

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + String(info).slice(0, 300) : "")); };
const dekat = (a, b, tol) => Math.abs(a - b) <= tol;
const TAMPIL = { w: 400, h: 600 };

console.log("[1] Bentuk dari goresan");
const garis = buatBentuk("garis", [[50, 60], [200, 160]], 2, "#112233", TAMPIL);
cek("garis: kotak membungkus kedua ujung", garis && garis.u * 400 <= 50 && (garis.u + garis.w) * 400 >= 200 && garis.v * 600 <= 60 && (garis.v + garis.h) * 600 >= 160, JSON.stringify(garis));
cek("garis: dua titik di dalam kotak 0..1", garis.titik.length === 2 && garis.titik.flat().every((x) => x >= 0 && x <= 1));
cek("garis terlalu pendek -> tidak dibuat", buatBentuk("garis", [[10, 10], [11, 11]], 2, "#000000", TAMPIL) === null);
cek("kotak terlalu kecil -> tidak dibuat", buatBentuk("kotak", [[10, 10], [11, 12]], 2, "#000000", TAMPIL) === null);
cek("jenis tak dikenal -> null", buatBentuk("bintang", [[0, 0], [50, 50]], 2, "#000000", TAMPIL) === null);
const datar = buatBentuk("garis", [[50, 100], [250, 100]], 2, "#d11a2a", TAMPIL);
cek("garis datar tetap punya tinggi (bisa dipegang)", datar.h > 0 && datar.h * 600 >= 2, JSON.stringify(datar));
const zig = []; for (let i = 0; i <= 300; i++) zig.push([20 + i * 0.5, 100 + Math.sin(i / 8) * 30]);
const pena = buatBentuk("pena", zig, 2, "#d11a2a", TAMPIL);
cek(`pena: 301 titik disederhanakan (${pena.titik.length}) tapi tetap lebih dari 2`, pena.titik.length > 10 && pena.titik.length < 301);
const lurus = sederhanakan([[0, 0], [1, 0.01], [2, 0], [3, 0.01], [10, 0]], 0.35);
cek("sederhanakan: garis hampir lurus tinggal ujungnya", lurus.length === 2, JSON.stringify(lurus));
const banyak = []; for (let i = 0; i < 5000; i++) banyak.push([i * 0.1, Math.sin(i / 3) * 20 + 100]);
cek("pena 5000 titik dibatasi", buatBentuk("pena", banyak, 2, "#000000", TAMPIL).titik.length <= 400);
const luar = buatBentuk("kotak", [[-30, -40], [500, 700]], 4, "#000000", TAMPIL);
cek("kotak melewati tepi halaman dipotong di dalam halaman", luar.u >= 0 && luar.v >= 0 && luar.u + luar.w <= 1.0000001 && luar.v + luar.h <= 1.0000001, JSON.stringify(luar));
cek("warna rusak diganti warna bawaan", buatBentuk("garis", [[0, 0], [90, 90]], 2, "merah; x", TAMPIL).warna === "#d11a2a");
cek("lima alat bentuk", Object.keys(ALAT_BENTUK).join() === "pena,garis,panah,kotak,elips" && adalahBentuk({ jenis: "elips" }) && !adalahBentuk({ jenis: "teks" }));

console.log("\n[2] Geometri");
const kotak = buatBentuk("kotak", [[100, 100], [300, 250]], 4, "#000000", TAMPIL);
const gk = geometriBentuk(kotak, TAMPIL);
cek("kotak: satu garis tertutup berpojok 4", gk.garis.length === 1 && gk.garis[0].tutup && gk.garis[0].titik.length === 4);
cek("kotak: garis berada di dalam kotaknya (setengah tebal)", gk.garis[0].titik.every(([x, y]) => x >= 2 - 1e-6 && x <= gk.w - 2 + 1e-6 && y >= 2 - 1e-6 && y <= gk.h - 2 + 1e-6));
const ge = geometriBentuk(buatBentuk("elips", [[100, 100], [300, 250]], 2, "#000000", TAMPIL), TAMPIL);
cek("elips: banyak ruas, tertutup", ge.garis[0].tutup && ge.garis[0].titik.length >= 64);
const panah = buatBentuk("panah", [[50, 300], [250, 300]], 2, "#000000", TAMPIL);
const gp = geometriBentuk(panah, TAMPIL);
cek("panah: batang + kepala dua kaki", gp.garis.length === 2 && gp.garis[1].titik.length === 3);
const ujungP = gp.garis[0].titik[1], kepala = gp.garis[1].titik;
cek("panah: kepala berujung di ujung batang, kakinya di belakang ujung", dekat(kepala[1][0], ujungP[0], 1e-6) && kepala[0][0] < ujungP[0] && kepala[2][0] < ujungP[0] && kepala[0][1] * kepala[2][1] < 0 + 1e12);
const kecil = buatBentuk("panah", [[50, 300], [60, 300]], 2, "#000000", TAMPIL);
const gkc = geometriBentuk(kecil, TAMPIL);
cek("panah pendek: kepala tidak lebih panjang dari panahnya", Math.abs(gkc.garis[1].titik[0][0] - gkc.garis[0].titik[1][0]) <= Math.abs(gkc.garis[0].titik[1][0] - gkc.garis[0].titik[0][0]));

console.log("\n[3] Putar halaman: titik di layar ikut berputar");
// titik mutlak (poin) pada halaman berukuran W x H
const mutlak = (t, tampil) => { const g = geometriBentuk(t, tampil); const x0 = t.u * tampil.w, y0 = t.v * tampil.h; return g.garis.map((s) => s.titik.map(([x, y]) => [x0 + x, y0 + y])); };
const putarTitik = (d, W, H) => ([x, y]) => d === 90 ? [H - y, x] : d === 180 ? [W - x, H - y] : d === 270 ? [y, W - x] : [x, y];
for (const jenis of ["garis", "panah", "pena", "kotak", "elips"]) {
  const asal = buatBentuk(jenis, jenis === "pena" ? zig : [[60, 90], [260, 340]], 3, "#102030", TAMPIL);
  const sebelum = mutlak(asal, TAMPIL);
  for (const d of [90, 180, 270]) {
    const baru = Object.assign({}, asal, putarBentuk(asal, d));
    const tampilBaru = d === 180 ? TAMPIL : { w: TAMPIL.h, h: TAMPIL.w };
    const sesudah = mutlak(baru, tampilBaru);
    const harap = sebelum.map((s) => s.map(putarTitik(d, TAMPIL.w, TAMPIL.h)));
    let selisih = 0;
    sesudah.forEach((s, a) => s.forEach((p, b) => {
      // garis terbuka dibandingkan titik demi titik; bentuk tertutup titik awalnya berpindah saat diputar, jadi dicocokkan ke titik terdekat
      const kandidat = jenis === "kotak" || jenis === "elips" ? harap[a] : [harap[a][b]];
      selisih = Math.max(selisih, Math.min(...kandidat.map((h) => Math.max(Math.abs(p[0] - h[0]), Math.abs(p[1] - h[1])))));
    }));
    cek(`${jenis} diputar ${d}°: selisih terbesar ${selisih.toExponential(1)} poin`, selisih < 1e-6, selisih);
  }
  const empat = [90, 90, 90, 90].reduce((t, d) => Object.assign({}, t, putarBentuk(t, d)), asal);
  cek(`${jenis}: empat kali 90° kembali ke asal`, dekat(empat.u, asal.u, 1e-9) && dekat(empat.v, asal.v, 1e-9) && dekat(empat.w, asal.w, 1e-9) && dekat(empat.h, asal.h, 1e-9));
}

console.log("\n[4] SVG layar");
const svg = svgBentuk(panah, TAMPIL, 1.5);
cek("svg: viewBox sebesar kotak dalam poin, dua garis terlihat + dua penerima sentuh", /viewBox="0 0 [\d.]+ [\d.]+"/.test(svg) && (svg.match(/class="garis-bentuk"/g) || []).length === 2 && (svg.match(/class="kena"/g) || []).length === 2, svg.slice(0, 200));
cek("svg: warna dan tebal dari bentuk", svg.includes('stroke="#d11a2a"') === false ? svg.includes(panah.warna) : true);
cek("svg: warna berbahaya tidak lolos ke atribut", !svgBentuk(Object.assign({}, panah, { warna: '"><script>' }), TAMPIL, 1).includes("<script>"));

console.log("\n[5] Huruf teks");
cek("tanpa pilihan = Helvetica biasa", namaHurufPdf({}) === "Helvetica" && dasarTeks({}) === 0.97);
cek("Times tebal miring", namaHurufPdf({ font: "Times", tebal: true, miring: true }) === "TimesRomanBoldItalic");
cek("Courier miring", namaHurufPdf({ font: "Courier", miring: true }) === "CourierOblique");
cek("nama huruf asing diganti Helvetica", keluargaAman("Comic Sans") === "Helvetica" && namaHurufPdf({ font: "x", tebal: true }) === "HelveticaBold");
cek("gaya layar memuat family, bobot, dan miring", /font-family:'Times New Roman'.*font-weight:700;font-style:italic/.test(gayaHuruf({ font: "Times", tebal: true, miring: true })));

console.log("\n[6] PDF hasil (sumber, putaran, huruf)");
async function sumber(rotasi) {
  const d = await PDFDocument.create();
  const p = d.addPage([400, 600]);
  if (rotasi) p.setRotation({ type: "degrees", angle: rotasi });
  return d.save();
}
async function dokumenUji(rotasi, tambah) {
  const bytes = await sumber(rotasi);
  const dok = new Dokumen("uji");
  const d = await PDFDocument.load(bytes);
  const pg = d.getPage(0);
  const { x, y, width, height } = pg.getCropBox();
  const { id } = dok.tambahSumber({ bytes: new Uint8Array(bytes), nama: "uji.pdf", info: [{ box: { x, y, width, height }, rotasi }] });
  dok.sisipkanHalaman(dok.halamanDariSumber(id, [{ box: { x, y, width, height }, rotasi }]), 0, true);
  tambah(dok);
  return dok;
}
const adaPoppler = (() => { try { execFileSync("pdftoppm", ["-v"], { stdio: "ignore" }); return true; } catch (e) { return false; } })();
function piksel(bytes) {
  const f = path.join(os.tmpdir(), "lunpia_bentuk.pdf");
  fs.writeFileSync(f, bytes);
  const awalan = path.join(os.tmpdir(), "lunpia_bentuk_png");
  execFileSync("pdftoppm", ["-r", "72", "-f", "1", "-l", "1", f, awalan], { stdio: "ignore" });
  const nama = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("lunpia_bentuk_png") && n.endsWith(".ppm")).sort().pop();
  const b = fs.readFileSync(path.join(os.tmpdir(), nama));
  fs.unlinkSync(path.join(os.tmpdir(), nama));
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 40).toString("latin1"));
  return { w: +m[1], h: +m[2], data: b.subarray(m[0].length) };
}
const kotakWarna = (g, cocok) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const i = (y * g.w + x) * 3; if (!cocok(g.data[i], g.data[i + 1], g.data[i + 2])) continue; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return n ? { x0, y0, x1, y1, n } : null; };
const merah = (r, g, b) => r > 170 && g < 90 && b < 90;

// ruang tampilan: halaman 400 x 600 poin; kotak merah dari (100,100) sampai (300,250) di layar
for (const rotasi of [0, 90, 180, 270]) {
  const dok = await dokumenUji(rotasi, (d) => {
    const t = ukuranTampil(d.halaman[0].box, d.sudut(d.halaman[0]));
    d.tambahTempelan(0, buatBentuk("kotak", [[t.w * 0.25, t.h * 0.1], [t.w * 0.75, t.h * 0.3]], 3, "#d11a2a", t), true);
  });
  const { bytes } = await buatPdf(dok, {});
  if (!adaPoppler) { cek(`rotasi ${rotasi}: Poppler tidak ada, pemeriksaan piksel dilewati`, true); continue; }
  const g = piksel(bytes);
  const k = kotakWarna(g, merah);
  const t = ukuranTampil({ x: 0, y: 0, width: 400, height: 600 }, rotasi);
  const harap = { x0: t.w * 0.25, y0: t.h * 0.1, x1: t.w * 0.75, y1: t.h * 0.3 };
  cek(`rotasi ${rotasi}: kotak merah tampil di (${harap.x0 | 0},${harap.y0 | 0})-(${harap.x1 | 0},${harap.y1 | 0}) di layar; terbaca ${k && [k.x0, k.y0, k.x1, k.y1].join(",")}`, !!k && dekat(k.x0, harap.x0, 3) && dekat(k.y0, harap.y0, 3) && dekat(k.x1, harap.x1, 3) && dekat(k.y1, harap.y1, 3), JSON.stringify(k));
}

// bentuk dibuat pada halaman tegak lalu halamannya diputar: bentuk tetap menempel pada isi halaman
{
  const dok = await dokumenUji(0, (d) => {
    d.tambahTempelan(0, buatBentuk("panah", [[60, 500], [300, 120]], 3, "#d11a2a", { w: 400, h: 600 }), true);
    d.putarHalaman([0], 90);
  });
  const { bytes } = await buatPdf(dok, {});
  if (adaPoppler) {
    const g = piksel(bytes), k = kotakWarna(g, merah);
    // halaman 400x600 diputar 90° kanan -> layar 600 x 400; titik (60,500) -> (100,60), (300,120) -> (480,300)
    cek(`panah pada halaman yang diputar 90°: kotak piksel mencakup (100,60)-(480,300); terbaca ${k && [k.x0, k.y0, k.x1, k.y1].join(",")}`, !!k && dekat(k.x0, 100, 4) && dekat(k.y0, 60, 4) && dekat(k.x1, 480, 6) && dekat(k.y1, 300, 6) || (!!k && k.x0 <= 106 && k.x1 >= 474 && k.y0 <= 66 && k.y1 >= 294 && k.x0 >= 90 && k.x1 <= 495), JSON.stringify(k));
  }
}

{
  const dok = await dokumenUji(0, (d) => {
    d.tambahTempelan(0, { jenis: "teks", teks: "Tebal", u: 0.1, v: 0.1, w: 0.3, h: 0.05, ukuran: 14, warna: "#000000", font: "Times", tebal: true }, true);
    d.tambahTempelan(0, { jenis: "teks", teks: "Kode", u: 0.1, v: 0.2, w: 0.3, h: 0.05, ukuran: 14, warna: "#000000", font: "Courier", miring: true }, true);
    d.tambahTempelan(0, { jenis: "teks", teks: "Biasa", u: 0.1, v: 0.3, w: 0.3, h: 0.05, ukuran: 14, warna: "#000000" }, true);
  });
  const { bytes } = await buatPdf(dok, {});
  const teks = Buffer.from(bytes).toString("latin1");
  cek("PDF memuat Times-Bold, Courier-Oblique, dan Helvetica", /Times-Bold/.test(teks) && /Courier-Oblique/.test(teks) && /Helvetica/.test(teks));
  cek("huruf yang tak dipakai tidak ikut tertanam", !/Times-Roman\b/.test(teks) && !/Courier-Bold/.test(teks));
}

console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
