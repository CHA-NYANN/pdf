// Uji standarkan ukuran halaman, watermark, dan metadata: node tes/tataletak.test.mjs
// Logika murni diuji langsung, lalu PDF hasil diperiksa dengan Poppler (pdfinfo, pdftoppm, pdftotext).
import { KERTAS, ukuranSasaran, sudahSesuai, penempatan, namaUkuran } from "../src/inti/ukuran.js";
import { WATERMARK_BAWAAN, bersihkanWatermark, berlakuUntuk, letakWatermark } from "../src/inti/watermark.js";
import { buatPdf } from "../src/inti/buatpdf.js";
import { ukuranTampil } from "../src/inti/geometri.js";
import { cek, dekat, adaPoppler, pdfSumber, dokumenDari, infoPdf, piksel, kotakWarna, merah, bukanPutih, ringkas } from "./bantu.mjs";

console.log("[1] Ukuran kertas");
cek("A4 = 595.28 x 841.89", dekat(KERTAS.A4[0], 595.28, 0.01) && dekat(KERTAS.A4[1], 841.89, 0.01));
cek("F4 = 215 x 330 mm (609.45 x 935.43)", dekat(KERTAS.F4[0], 609.45, 0.01) && dekat(KERTAS.F4[1], 935.43, 0.01));
cek("Letter 612 x 792, Legal 612 x 1008", KERTAS.Letter[0] === 612 && KERTAS.Letter[1] === 792 && KERTAS.Legal[1] === 1008);
let s = ukuranSasaran("A4", "ikuti", 800, 500);
cek("ikuti: halaman mendatar -> A4 mendatar", dekat(s.W, 841.89, 0.01) && dekat(s.H, 595.28, 0.01));
s = ukuranSasaran("A4", "ikuti", 500, 800);
cek("ikuti: halaman tegak -> A4 tegak", s.W < s.H);
s = ukuranSasaran("F4", "tegak", 800, 500);
cek("tegak memaksa tegak walau halaman mendatar", s.W < s.H);
s = ukuranSasaran("F4", "mendatar", 500, 800);
cek("mendatar memaksa mendatar", s.W > s.H);
let galat = null; try { ukuranSasaran("B7", "ikuti", 1, 1); } catch (e) { galat = e; }
cek("kertas tak dikenal -> galat", !!galat);
cek("sudahSesuai dengan toleransi 2 poin", sudahSesuai(595.5, 842.5, 595.28, 841.89) && !sudahSesuai(600, 842, 595.28, 841.89));
cek("namaUkuran", namaUkuran({ kertas: "F4", orientasi: "ikuti" }) === "F4" && /mendatar/.test(namaUkuran({ kertas: "A4", orientasi: "mendatar" })) && namaUkuran(null) === "");

console.log("\n[2] Penempatan isi (tanpa putaran dan dengan putaran)");
const kotakAsli = { x: 0, y: 0, width: 400, height: 600 };
let p = penempatan(kotakAsli, 0, 595.28, 841.89);
cek("tegak 400x600 -> A4: diperbesar ke tinggi penuh? skala = min(1.488, 1.403) = 1.403", dekat(p.skala, 841.89 / 600, 1e-6));
cek("terpusat: tepi kiri dan kanan sama", dekat(p.x, (595.28 - 400 * p.skala) / 2, 1e-6) && dekat(p.y, 0, 1e-6));
cek("tanpa putaran: rotate 0", p.rotate === 0);
p = penempatan({ x: 0, y: 0, width: 1000, height: 500 }, 0, 595.28, 841.89);
cek("lebar 1000 -> A4 tegak: skala dari lebar, pusat vertikal", dekat(p.skala, 595.28 / 1000, 1e-9) && dekat(p.y, (841.89 - 500 * p.skala) / 2, 1e-6));
// titik sudut isi setelah putaran harus berada di dalam halaman sasaran
const sudutIsi = (box, rot, W, H) => {
  const q = penempatan(box, rot, W, H), th = (q.rotate * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
  return [[0, 0], [box.width, 0], [0, box.height], [box.width, box.height]].map(([x, y]) => [q.x + q.skala * (c * x - sn * y), q.y + q.skala * (sn * x + c * y)]);
};
for (const rot of [0, 90, 180, 270]) {
  const pts = sudutIsi({ x: 0, y: 0, width: 400, height: 600 }, rot, 595.28, 841.89);
  const dalam = pts.every(([x, y]) => x >= -1e-6 && x <= 595.28 + 1e-6 && y >= -1e-6 && y <= 841.89 + 1e-6);
  const xs = pts.map((a) => a[0]), ys = pts.map((a) => a[1]);
  const lebar = Math.max(...xs) - Math.min(...xs), tinggi = Math.max(...ys) - Math.min(...ys);
  const t = ukuranTampil({ width: 400, height: 600 }, rot);
  cek(`putaran ${rot}: seluruh sudut di dalam halaman, tampak ${t.w}x${t.h} dengan perbandingan sama`, dalam && dekat(lebar / tinggi, t.w / t.h, 1e-6), JSON.stringify(pts));
}

console.log("\n[3] Pilihan watermark");
let w = bersihkanWatermark(null);
cek("tanpa isian = bawaan", w.jenis === "teks" && w.teks === "SALINAN" && w.pola === "tengah" && w.target === null);
w = bersihkanWatermark({ teks: "A\nB\r\nC", ukuran: 5000, kepekatan: 9, sudut: 725, warna: "merah", pola: "x", jenis: "?", skala: -3, target: [] });
cek("baris baru jadi spasi", w.teks === "A B C", w.teks);
cek("ukuran dibatasi 8..400", w.ukuran === 400 && bersihkanWatermark({ ukuran: 1 }).ukuran === 8);
cek("kepekatan dibatasi 0.05..1", w.kepekatan === 1 && bersihkanWatermark({ kepekatan: 0 }).kepekatan === 0.05);
cek("sudut dinormalkan -180..180 (725 -> 5)", w.sudut === 5, w.sudut);
cek("warna rusak -> bawaan, pola/jenis rusak -> bawaan, skala dibatasi, target kosong -> semua", w.warna === WATERMARK_BAWAAN.warna && w.pola === "tengah" && w.jenis === "teks" && w.skala === 0.05 && w.target === null);
cek("teks dipotong 80 karakter", bersihkanWatermark({ teks: "x".repeat(200) }).teks.length === 80);
cek("sudut NaN -> bawaan 45", bersihkanWatermark({ sudut: "abc" }).sudut === 45);
cek("berlakuUntuk: semua / terpilih", berlakuUntuk(bersihkanWatermark({}), { id: "h1" }) && berlakuUntuk(bersihkanWatermark({ target: ["h1"] }), { id: "h1" }) && !berlakuUntuk(bersihkanWatermark({ target: ["h1"] }), { id: "h2" }) && !berlakuUntuk(null, { id: "h1" }));

console.log("\n[4] Letak watermark");
const T = { w: 600, h: 800 };
let l = letakWatermark(bersihkanWatermark({ sudut: 0 }), T, 200, 50, [100, 18]);
cek("tengah: satu salinan", l.length === 1);
cek("sudut 0: jangkar di (tengah - lebar/2, tengah + 18 di bawah garis)", dekat(l[0].u * T.w, 200, 1e-6) && dekat((1 - l[0].v) * T.h, 400 - 18, 1e-6), JSON.stringify(l[0]));
l = letakWatermark(bersihkanWatermark({ sudut: 90 }), T, 200, 50, [100, 18]);
// teks tegak lurus ke atas: jangkar di bawah pusat sejauh lebar/2, bergeser ke kanan 18
cek("sudut 90: pusat objek tetap di tengah halaman", (() => { const th = Math.PI / 2; const ax = l[0].u * T.w, ay = T.h - l[0].v * T.h; const cx = ax + (Math.cos(th) * 100 - Math.sin(th) * 18), cy = ay + (Math.sin(th) * 100 + Math.cos(th) * 18); return dekat(cx, 300, 1e-6) && dekat(cy, 400, 1e-6); })(), JSON.stringify(l[0]));
l = letakWatermark(bersihkanWatermark({ pola: "ubin", sudut: 45 }), T, 200, 50, [100, 18]);
cek(`ubin: banyak salinan (${l.length}) tapi terbatas`, l.length >= 6 && l.length <= 400);
cek("ubin: tiap salinan punya sudut yang diminta", l.every((x) => x.sudut === 45));
l = letakWatermark(bersihkanWatermark({ pola: "ubin", sudut: 0 }), { w: 600, h: 800 }, 200, 50, [100, 18]);
const pusatU = l.map((x) => x.u * 600 + 100), pusatV = l.map((x) => 800 - (1 - x.v) * 800 + 0);
cek("ubin: pusat tersebar di seluruh halaman (kiri dan kanan, atas dan bawah)", Math.min(...pusatU) < 150 && Math.max(...pusatU) > 450 && l.length >= 10);
const duaUbin = letakWatermark(bersihkanWatermark({ pola: "ubin", sudut: 0 }), T, 200, 50, [100, 18]).map((x) => `${x.u.toFixed(4)},${x.v.toFixed(4)}`);
cek("ubin: tidak ada dua salinan di titik yang sama", new Set(duaUbin).size === duaUbin.length);
l = letakWatermark(bersihkanWatermark({ pola: "ubin", sudut: 0, ukuran: 8 }), { w: 3000, h: 4000 }, 20, 8, [10, 3]);
cek("halaman raksasa dengan huruf kecil: dibatasi 400 salinan", l.length <= 400);

if (!adaPoppler) { console.log("\n(Poppler tidak ada: pemeriksaan PDF dilewati)"); ringkas(); }

console.log("\n[5] PDF: standarkan ukuran");
{
  const bytes = await pdfSumber([[400, 600], [800, 500], [595.28, 841.89], [612, 792]], { kotakMerah: [[0, 0, 100, 100], [0, 0, 200, 100], null, null] });
  const dok = await dokumenDari(bytes);
  dok.aturUkuran({ kertas: "A4", orientasi: "ikuti" });
  const { bytes: hasil } = await buatPdf(dok, {});
  const i = infoPdf(hasil);
  cek("4 halaman tetap 4", i.halaman === 4, i.halaman);
  cek("halaman tegak 400x600 -> A4 tegak", dekat(i.ukuran[0][0], 595.28, 0.1) && dekat(i.ukuran[0][1], 841.89, 0.1), JSON.stringify(i.ukuran[0]));
  cek("halaman mendatar 800x500 -> A4 mendatar", dekat(i.ukuran[1][0], 841.89, 0.1) && dekat(i.ukuran[1][1], 595.28, 0.1), JSON.stringify(i.ukuran[1]));
  cek("halaman yang sudah A4 tidak diubah", dekat(i.ukuran[2][0], 595.28, 0.1) && dekat(i.ukuran[2][1], 841.89, 0.1));
  cek("Letter -> A4 tegak", dekat(i.ukuran[3][0], 595.28, 0.1) && dekat(i.ukuran[3][1], 841.89, 0.1));
  // kotak merah ada di pojok kiri bawah isi; setelah dibesarkan harus tetap di pojok kiri bawah isi (terpusat horizontal)
  const g = piksel(hasil, 1, 72);
  const k = kotakWarna(g, merah);
  const skala = 841.89 / 600, geser = (595.28 - 400 * skala) / 2;
  cek("kotak merah halaman 1: lebar dan tinggi dibesarkan sesuai skala (100 -> ~140)", k && dekat(k.x1 - k.x0 + 1, 100 * skala, 3) && dekat(k.y1 - k.y0 + 1, 100 * skala, 3), JSON.stringify(k));
  cek("kotak merah halaman 1: tepi kiri = geseran pemusatan, tepi bawah = dasar halaman", k && dekat(k.x0, geser, 2.5) && dekat(g.h - 1 - k.y1, 0, 2.5), JSON.stringify({ k, geser }));
  const g2 = piksel(hasil, 2, 72), k2 = kotakWarna(g2, merah);
  const sk2 = 841.89 / 800, oy2 = (595.28 - 500 * sk2) / 2;
  cek("halaman 2 (mendatar): kotak di kiri bawah isi, dibesarkan", k2 && dekat(k2.x0, 0, 2.5) && dekat(k2.x1 - k2.x0 + 1, 200 * sk2, 3) && dekat(g2.h - 1 - k2.y1, oy2, 3), JSON.stringify(k2));
}
{
  // halaman diputar 90: isi tampak diputar, ukuran sasaran mengikuti tampilan
  const bytes = await pdfSumber([[400, 600]], { rotasi: [90], kotakMerah: [[0, 0, 100, 100]] });
  const dok = await dokumenDari(bytes);
  const awal = piksel((await buatPdf(dok, {})).bytes, 1, 72);
  const kAwal = kotakWarna(awal, merah);
  dok.aturUkuran({ kertas: "A4", orientasi: "ikuti" });
  const { bytes: hasil } = await buatPdf(dok, {});
  const i = infoPdf(hasil), g = piksel(hasil, 1, 72), k = kotakWarna(g, merah);
  cek("diputar 90: tampak mendatar -> A4 mendatar", i.ukuran[0][0] > i.ukuran[0][1], JSON.stringify(i.ukuran[0]));
  // pojok kiri bawah halaman mentah berpindah ke pojok kiri ATAS tampilan setelah putar 90 searah jarum jam
  const sk = Math.min(841.89 / 600, 595.28 / 400);
  cek("diputar 90: kotak merah di pojok kiri atas isi seperti sebelum diubah ukurannya", kAwal.x0 <= 1 && kAwal.y0 <= 1 && k && dekat(k.x0, (841.89 - 600 * sk) / 2, 3) && dekat(k.y0, (595.28 - 400 * sk) / 2, 3), JSON.stringify({ kAwal, k }));
}
for (const rot of [180, 270]) {
  const bytes = await pdfSumber([[400, 600]], { rotasi: [rot], kotakMerah: [[0, 0, 100, 100]] });
  const dok = await dokumenDari(bytes);
  const kAwal = kotakWarna(piksel((await buatPdf(dok, {})).bytes, 1, 72), merah);
  const awal = piksel((await buatPdf(dok, {})).bytes, 1, 72);
  dok.aturUkuran({ kertas: "A4", orientasi: "tegak" });
  const { bytes: hasil } = await buatPdf(dok, {});
  const g = piksel(hasil, 1, 72), k = kotakWarna(g, merah);
  const t = ukuranTampil({ width: 400, height: 600 }, rot);
  const sk = Math.min(595.28 / t.w, 841.89 / t.h), ox = (595.28 - t.w * sk) / 2, oy = (841.89 - t.h * sk) / 2;
  // posisi kotak relatif ke tepi isi, sebelum dan sesudah, harus sama
  const rel = (kk, gg) => [(kk.x0 - 0) / gg.w, kk.y0 / gg.h];
  const aw = [kAwal.x0 / awal.w, kAwal.y0 / awal.h], ak = [(k.x0 - ox) / (t.w * sk), (k.y0 - oy) / (t.h * sk)];
  cek(`diputar ${rot}: letak relatif kotak merah di dalam isi tidak berubah`, dekat(aw[0], ak[0], 0.02) && dekat(aw[1], ak[1], 0.02), JSON.stringify({ aw, ak }));
}

console.log("\n[6] PDF: tanda tangan/teks ikut berubah ukuran bersama isinya");
{
  const bytes = await pdfSumber([[400, 600]], { teks: ["HALAMAN SATU"] });
  const dok = await dokumenDari(bytes);
  dok.aturUkuran({ kertas: "F4", orientasi: "ikuti" });
  const { bytes: hasil } = await buatPdf(dok, {});
  const i = infoPdf(hasil);
  cek("F4 tegak", dekat(i.ukuran[0][0], 609.45, 0.1) && dekat(i.ukuran[0][1], 935.43, 0.1), JSON.stringify(i.ukuran[0]));
  const { teksPdf } = await import("./bantu.mjs");
  cek("teks asli tetap bisa dicari/disalin setelah ukuran diubah", /HALAMAN SATU/.test(teksPdf(hasil)), teksPdf(hasil));
}
{
  // urungkan mengembalikan ukuran asli
  const dok = await dokumenDari(await pdfSumber([[400, 600]]));
  dok.aturUkuran({ kertas: "A4", orientasi: "ikuti" });
  cek("aturUkuran dicatat", dok.ukuranHalaman && dok.ukuranHalaman.kertas === "A4" && dok.bisaUrung);
  dok.urungkan();
  cek("urungkan menghapus pengaturan ukuran", dok.ukuranHalaman === null);
  dok.ulangi();
  cek("ulangi memasangnya lagi", dok.ukuranHalaman && dok.ukuranHalaman.kertas === "A4");
  dok.aturUkuran(null);
  const i = infoPdf((await buatPdf(dok, {})).bytes);
  cek("dihapus: ukuran halaman kembali asli", dekat(i.ukuran[0][0], 400, 0.1) && dekat(i.ukuran[0][1], 600, 0.1));
}

console.log("\n[7] PDF: watermark teks");
{
  const bytes = await pdfSumber([[400, 600], [400, 600]]);
  const dok = await dokumenDari(bytes);
  const awal = piksel((await buatPdf(dok, {})).bytes, 1, 72);
  cek("halaman polos: tidak ada piksel non-putih", kotakWarna(awal, bukanPutih) === null);
  dok.aturWatermark(bersihkanWatermark({ teks: "RAHASIA", ukuran: 60, sudut: 0, kepekatan: 1, warna: "#000000" }));
  const { bytes: hasil } = await buatPdf(dok, {});
  const g = piksel(hasil, 1, 72), k = kotakWarna(g, bukanPutih);
  cek("watermark tergambar di halaman 1", !!k && k.n > 200, JSON.stringify(k));
  cek("terpusat: pusat kotak watermark = pusat halaman (+-6 poin)", k && dekat((k.x0 + k.x1) / 2, 200, 6) && dekat((k.y0 + k.y1) / 2, 300, 6), JSON.stringify(k));
  cek("lebar sesuai teks (60 pt, 'RAHASIA' bold ~ 245 pt)", k && k.x1 - k.x0 > 200 && k.x1 - k.x0 < 290, JSON.stringify(k));
  const g2 = piksel(hasil, 2, 72);
  cek("halaman 2 juga bertanda", kotakWarna(g2, bukanPutih) !== null);
  const { teksPdf } = await import("./bantu.mjs");
  cek("teks watermark ikut tercetak sebagai teks yang bisa dicari", /RAHASIA/.test(teksPdf(hasil)));
}
{
  // transparansi: piksel di tengah huruf lebih terang bila kepekatan rendah
  const bytes = await pdfSumber([[400, 600]]);
  const gelap = async (kep) => {
    const dok = await dokumenDari(bytes);
    dok.aturWatermark(bersihkanWatermark({ teks: "MMMM", ukuran: 150, sudut: 0, kepekatan: kep, warna: "#000000" }));
    const g = piksel((await buatPdf(dok, {})).bytes, 1, 72);
    let minimum = 255; for (let i = 0; i < g.data.length; i += 3) minimum = Math.min(minimum, g.data[i]);
    return minimum;
  };
  const pekat = await gelap(1), samar = await gelap(0.2);
  cek(`kepekatan 100% hitam pekat (${pekat}), 20% abu-abu terang (${samar})`, pekat < 30 && samar > 150 && samar < 230);
}
{
  // sudut 90: teks tegak lurus (tinggi > lebar)
  const dok = await dokumenDari(await pdfSumber([[400, 600]]));
  dok.aturWatermark(bersihkanWatermark({ teks: "VERTIKAL", ukuran: 50, sudut: 90, kepekatan: 1, warna: "#000000" }));
  const k = kotakWarna(piksel((await buatPdf(dok, {})).bytes, 1, 72), bukanPutih);
  cek("sudut 90: kotak watermark lebih tinggi daripada lebar, tetap di tengah", k && (k.y1 - k.y0) > (k.x1 - k.x0) * 3 && dekat((k.x0 + k.x1) / 2, 200, 6) && dekat((k.y0 + k.y1) / 2, 300, 6), JSON.stringify(k));
}
{
  // sudut 45: kotak pembatas kira-kira bujur sangkar
  const dok = await dokumenDari(await pdfSumber([[400, 600]]));
  dok.aturWatermark(bersihkanWatermark({ teks: "DIAGONAL", ukuran: 50, sudut: 45, kepekatan: 1, warna: "#000000" }));
  const k = kotakWarna(piksel((await buatPdf(dok, {})).bytes, 1, 72), bukanPutih);
  const lb = k.x1 - k.x0, tg = k.y1 - k.y0;
  cek("sudut 45: kotak pembatas hampir bujur sangkar dan terpusat", dekat(lb / tg, 1, 0.2) && dekat((k.x0 + k.x1) / 2, 200, 8) && dekat((k.y0 + k.y1) / 2, 300, 8), JSON.stringify(k));
}
{
  // hanya halaman terpilih
  const dok = await dokumenDari(await pdfSumber([[400, 600], [400, 600], [400, 600]]));
  dok.aturWatermark(bersihkanWatermark({ teks: "X", ukuran: 80, sudut: 0, kepekatan: 1, warna: "#000000", target: [dok.halaman[1].id] }));
  const { bytes } = await buatPdf(dok, {});
  cek("hanya halaman 2 yang bertanda", kotakWarna(piksel(bytes, 1), bukanPutih) === null && kotakWarna(piksel(bytes, 2), bukanPutih) !== null && kotakWarna(piksel(bytes, 3), bukanPutih) === null);
}
{
  // halaman diputar: watermark tetap tegak dan di tengah tampilan
  const dok = await dokumenDari(await pdfSumber([[400, 600]], { rotasi: [90] }));
  dok.aturWatermark(bersihkanWatermark({ teks: "TEGAK", ukuran: 60, sudut: 0, kepekatan: 1, warna: "#000000" }));
  const g = piksel((await buatPdf(dok, {})).bytes, 1, 72), k = kotakWarna(g, bukanPutih);
  cek("halaman diputar 90: tampilan 600x400, watermark mendatar dan terpusat", g.w === 600 && g.h === 400 && k && (k.x1 - k.x0) > (k.y1 - k.y0) * 2 && dekat((k.x0 + k.x1) / 2, 300, 6) && dekat((k.y0 + k.y1) / 2, 200, 6), JSON.stringify(k));
}
{
  // ubin: menutup seluruh halaman
  const dok = await dokumenDari(await pdfSumber([[400, 600]]));
  dok.aturWatermark(bersihkanWatermark({ teks: "COPY", ukuran: 30, sudut: 30, pola: "ubin", kepekatan: 1, warna: "#000000" }));
  const g = piksel((await buatPdf(dok, {})).bytes, 1, 72);
  const bagian = (x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (bukanPutih(g.data[(y * g.w + x) * 3], 0, 0)) n++; return n; };
  cek("ubin: keempat kuadran halaman terisi", [bagian(0, 0, 200, 300), bagian(200, 0, 400, 300), bagian(0, 300, 200, 600), bagian(200, 300, 400, 600)].every((n) => n > 100));
}

console.log("\n[8] Watermark dengan ukuran diubah bersama");
{
  const dok = await dokumenDari(await pdfSumber([[400, 600]]));
  dok.aturUkuran({ kertas: "A4", orientasi: "ikuti" });
  dok.aturWatermark(bersihkanWatermark({ teks: "AKHIR", ukuran: 60, sudut: 0, kepekatan: 1, warna: "#000000" }));
  const g = piksel((await buatPdf(dok, {})).bytes, 1, 72), k = kotakWarna(g, bukanPutih);
  cek("watermark ditaruh di tengah halaman A4 akhir (ukuran hurufnya tidak ikut membesar)", dekat(g.w, 595.28, 1) && k && dekat((k.x0 + k.x1) / 2, 297.6, 6) && dekat((k.y0 + k.y1) / 2, 421, 6) && (k.x1 - k.x0) < 230, JSON.stringify({ g: [g.w, g.h], k }));
}

console.log("\n[9] Metadata");
{
  const bytes = await pdfSumber([[400, 600]]);
  let dok = await dokumenDari(bytes, "Laporan Uji.pdf");
  let i = infoPdf((await buatPdf(dok, { judul: "Laporan Uji" })).bytes);
  cek("tanpa pengaturan: judul dari nama berkas, pembuat LUNPIA, tanpa penulis", i.judul === "Laporan Uji" && /LUNPIA/.test(i.pembuat) && i.penulis === "", JSON.stringify(i));
  dok.aturMeta({ judul: "Judul Baru", penulis: "Ani Wijaya", subjek: "Uji kadar", kataKunci: "kadar, obat", tanpaPembuat: false });
  i = infoPdf((await buatPdf(dok, { judul: "Laporan Uji" })).bytes);
  cek("isian metadata dipakai", i.judul === "Judul Baru" && i.penulis === "Ani Wijaya" && i.subjek === "Uji kadar" && /kadar, obat/.test(i.kataKunci), JSON.stringify(i));
  dok.aturMeta({ judul: "", penulis: "", subjek: "", kataKunci: "", tanpaPembuat: true });
  const k = (await buatPdf(dok, { judul: "Laporan Uji" })).bytes;
  i = infoPdf(k);
  cek("dikosongkan: judul, penulis, subjek kosong; tanpa pembuat/produsen", i.judul === "" && i.penulis === "" && i.subjek === "" && i.pembuat === "" && i.produsen === "", JSON.stringify(i));
  dok.urungkan();
  i = infoPdf((await buatPdf(dok, { judul: "Laporan Uji" })).bytes);
  cek("urungkan: kembali ke isian sebelumnya", i.judul === "Judul Baru" && i.penulis === "Ani Wijaya");
  dok.aturMeta(null);
  i = infoPdf((await buatPdf(dok, { judul: "Laporan Uji" })).bytes);
  cek("dihapus: kembali ke bawaan", i.judul === "Laporan Uji" && i.penulis === "");
  // Keywords: riwayat tetap ditanam di samping kata kunci pengguna
  dok.aturMeta({ judul: "J", penulis: "", subjek: "", kataKunci: "alfa", tanpaPembuat: false });
  dok.catatLog("Uji", "baris riwayat");
  i = infoPdf((await buatPdf(dok, { petugas: "Budi" })).bytes);
  cek("kata kunci pengguna + riwayat sama-sama ada", /alfa/.test(i.kataKunci) && /baris riwayat/.test(i.kataKunci), i.kataKunci);
}

ringkas();
