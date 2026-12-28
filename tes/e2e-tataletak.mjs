// Uji Watermark, Standarkan Ukuran, dan Metadata di Chrome sungguhan (PC dan HP): dialog, pratinjau di layar, PDF hasil
// (Poppler: ukuran halaman, teks, piksel, metadata).
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-tataletak.mjs [url]
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import path from "path";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { DIR, hitung, cek, dekat, daftarkan, tulis, teksHalaman, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");

{ // tiga halaman berbeda ukuran: tegak kecil, mendatar, A4
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  [[400, 600, "SATU"], [842, 595, "DUA"], [595, 842, "TIGA"]].forEach(([w, h, t]) => d.addPage([w, h]).drawText("Halaman " + t, { x: 40, y: h - 60, size: 18, font: f }));
  daftarkan("Tata.pdf", Buffer.from(await d.save()), "application/pdf");
}
daftarkan("logo.png", await sharp({ create: { width: 200, height: 100, channels: 3, background: { r: 220, g: 20, b: 30 } } }).png().toBuffer(), "image/png");

function info(bytes) {
  const f = tulis("periksa-tata.pdf", bytes);
  const k = execFileSync("pdfinfo", ["-f", "1", "-l", "99", f], { encoding: "utf8" });
  const ambil = (n) => { const m = new RegExp("^" + n + ":\\s*(.*)$", "m").exec(k); return m ? m[1].trim() : ""; };
  return { ukuran: [...k.matchAll(/^Page\s+\d+ size:\s*([\d.]+) x ([\d.]+) pts/gm)].map((m) => [parseFloat(m[1]), parseFloat(m[2])]), penulis: ambil("Author"), judul: ambil("Title"), subjek: ambil("Subject"), pembuat: ambil("Creator") };
}
const teks = (bytes) => execFileSync("pdftotext", ["-layout", tulis("periksa-tata-t.pdf", bytes), "-"], { encoding: "utf8" });
function piksel(bytes, n) {
  const pdf = tulis("periksa-tata-p.pdf", bytes), awalan = path.join(DIR, "periksa-tata-gambar");
  execFileSync("pdftoppm", ["-r", "72", "-f", String(n), "-l", String(n), "-png", "-singlefile", pdf, awalan], { stdio: "ignore" });
  return sharp(awalan + ".png").removeAlpha().raw().toBuffer({ resolveWithObject: true }).then(({ data, info: i }) => ({ data, w: i.width, h: i.height }));
}
const kotak = (g, cocok) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const i = (y * g.w + x) * 3; if (cocok(g.data[i], g.data[i + 1], g.data[i + 2])) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return n ? { x0, y0, x1, y1, n } : null; };
const bukanPutih = (r, g, b) => r < 235 || g < 235 || b < 235;
const merah = (r, g, b) => r > 190 && g < 80 && b < 90;

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const simpanPdf = async (c, p) => {
  const n = await p.jumlahSimpan();
  await c.klik('[data-aksi="simpan"]');
  await tidur(300);
  await p.tombolDialog("Simpan");
  const [s] = await p.ambilSimpan(n);
  await p.tutupToast();
  return Buffer.from(s.b64, "base64");
};
const dialogMuat = (c) => c.ev(`(function(){var d=document.querySelector('dialog[open]'); if(!d) return null; var r=d.getBoundingClientRect(); return {muat: r.left>=-1 && r.right<=window.innerWidth+1 && r.top>=-1 && r.bottom<=window.innerHeight+1, gulirX: d.scrollWidth<=d.clientWidth+1};})()`);

for (const [judul, opsi, hp] of [["PC 1366x860", { port: 9401, lebar: 1366, tinggi: 860 }, false], ["HP 390x844", { port: 9402, lebar: 390, tinggi: 844, hp: true }, true]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);
  await p.bukaDokumen("Tata.pdf");
  cek("tombol Watermark, Ukuran, dan Metadata ada di bilah alat", await c.ev(`['watermark','ukuran','metadata'].every(a=>!!document.querySelector('[data-aksi="'+a+'"]') && !document.querySelector('[data-aksi="'+a+'"]').disabled)`));

  // ---- Standarkan ukuran ----
  await c.klik('[data-aksi="ukuran"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-uk-kertas')`, 5000, "dialog ukuran");
  cek("dialog Ukuran muat di layar", (await dialogMuat(c)).muat, await dialogMuat(c));
  cek("A4 bawaan: hanya 1 dari 3 halaman perlu disesuaikan (dua lainnya sudah A4)", /1 dari 3/.test(await c.ev(`document.querySelector('dialog[open] .pratinjau').textContent`)), await c.ev(`document.querySelector('dialog[open] .pratinjau').textContent`));
  await p.pilihOpsi("#f-uk-kertas", "F4");
  cek("F4: 3 dari 3 halaman", /3 dari 3/.test(await c.ev(`document.querySelector('dialog[open] .pratinjau').textContent`)));
  await p.tombolDialog("Terapkan");
  cek("pengaturan ukuran tersimpan di dokumen", (await p.dok(`d.ukuranHalaman && d.ukuranHalaman.kertas`)) === "F4");
  cek("riwayat mencatat Standarkan Ukuran", await p.dok(`d.log.some(l=>l.action==='Standarkan Ukuran')`));
  await p.tutupToast();

  // ---- Watermark tulisan ----
  await c.klik('[data-aksi="watermark"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-wm-teks')`, 5000, "dialog watermark");
  cek("dialog Watermark muat di layar", (await dialogMuat(c)).muat, await dialogMuat(c));
  cek("kolom gambar tersembunyi, kolom tulisan tampil", await c.ev(`document.querySelector('dialog[open] .wm-gambar').hidden && !document.querySelector('dialog[open] .wm-teks').hidden`));
  await p.isi("#f-wm-teks", "RAHASIA BPOM");
  await p.pilihOpsi("#f-wm-ukuran", "60");
  await p.pilihOpsi("#f-wm-kep", "100");
  await p.pilihOpsi("#f-wm-warna", "#000000");
  await c.klik('dialog[open] [data-sudut="45"]');
  cek("pratinjau di dialog menampilkan tulisan", await c.ev(`!!document.querySelector('dialog[open] .pratinjau-watermark .watermark-halaman') && /RAHASIA BPOM/.test(document.querySelector('dialog[open] .pratinjau-watermark').textContent)`));
  await c.foto(`tes/foto/watermark-dialog-${hp ? "hp" : "pc"}.png`);
  // tulisan kosong ditolak
  await p.isi("#f-wm-teks", "");
  await p.tombolDialog("Pasang watermark");
  cek("tulisan kosong ditolak dengan pesan", await c.ev(`!document.querySelector('dialog[open] .galat').hidden`));
  await p.isi("#f-wm-teks", "RAHASIA BPOM");
  await p.tombolDialog("Pasang watermark");
  await tidur(500);
  cek("watermark tersimpan di dokumen", await p.dok(`!!d.watermark && d.watermark.teks==='RAHASIA BPOM' && d.watermark.sudut===45 && d.watermark.kepekatan===1`));
  const wm = await c.ev(`(function(){var l=document.querySelector('.ruang .lembar'); var w=l.querySelector('.watermark-halaman'); if(!w) return null; var a=l.getBoundingClientRect(), b=w.getBoundingClientRect(); return {n:l.querySelectorAll('.watermark-halaman').length, tx:w.textContent, cx:(b.left+b.width/2-a.left)/a.width, cy:(b.top+b.height/2-a.top)/a.height, tf:getComputedStyle(w).transform};})()`);
  cek("pratinjau di halaman 1: satu watermark, terpusat", wm && wm.n === 1 && wm.tx === "RAHASIA BPOM" && dekat(wm.cx, 0.5, 0.02) && dekat(wm.cy, 0.5, 0.02), wm);
  cek("pratinjau miring (matriks transformasi bukan identitas)", wm && wm.tf !== "none" && wm.tf !== "matrix(1, 0, 0, 1, 0, 0)", wm && wm.tf);
  cek("tidak bisa disentuh (tidak menghalangi tempelan di bawahnya)", await c.ev(`getComputedStyle(document.querySelector('.watermark-halaman')).pointerEvents==='none'`));
  await p.tutupToast();

  // ---- Metadata ----
  await c.klik('[data-aksi="metadata"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-md-judul')`, 5000, "dialog metadata");
  cek("dialog Metadata muat di layar", (await dialogMuat(c)).muat);
  cek("judul bawaan = nama berkas tanpa .pdf", (await c.ev(`document.querySelector('#f-md-judul').value`)) === "Tata");
  await p.isi("#f-md-penulis", "Penguji Uji");
  await p.isi("#f-md-subjek", "Uji kadar");
  await p.tombolDialog("Terapkan");
  cek("metadata tersimpan", await p.dok(`!!d.meta && d.meta.penulis==='Penguji Uji' && d.meta.subjek==='Uji kadar' && d.meta.judul==='Tata'`));
  await p.tutupToast();

  // ---- Simpan dan periksa PDF hasil ----
  cek("ringkasan Simpan menyebut watermark dan ukuran", await (async () => { await c.klik('[data-aksi="simpan"]'); await tidur(300); const t = await c.ev(`document.querySelector('dialog[open]').textContent`); await p.tutupDialog(); return /dengan watermark/.test(t) && /ukuran F4/.test(t); })());
  let hasil = await simpanPdf(c, p);
  let i = info(hasil);
  cek("PDF: tiga halaman berukuran F4 (tegak, mendatar, tegak)", i.ukuran.length === 3 && dekat(i.ukuran[0][0], 609.45, 0.2) && dekat(i.ukuran[0][1], 935.43, 0.2) && dekat(i.ukuran[1][0], 935.43, 0.2) && dekat(i.ukuran[1][1], 609.45, 0.2) && dekat(i.ukuran[2][0], 609.45, 0.2), i.ukuran);
  cek("PDF: metadata penulis, subjek, judul, pembuat LUNPIA", i.penulis === "Penguji Uji" && i.subjek === "Uji kadar" && i.judul === "Tata" && /LUNPIA/.test(i.pembuat), i);
  // teks diagonal dibaca pdf.js (pdftotext memecah teks miring menjadi potongan-potongan)
  const per = await teksHalaman(hasil);
  cek("PDF: teks asli dan teks watermark ada di semua halaman", per.length === 3 && /Halaman SATU/.test(per[0]) && /Halaman DUA/.test(per[1]) && /Halaman TIGA/.test(per[2]) && per.every((x) => /RAHASIA BPOM/.test(x)), per);
  let g = await piksel(hasil, 1), k = kotak({ data: g.data, w: g.w, h: g.h }, (r, gg, b) => r < 80 && gg < 80 && b < 80);
  // buang pita atas (tulisan "Halaman SATU" ikut gelap): ukur hanya bagian bawahnya
  const bawah = { data: g.data.subarray(160 * g.w * 3), w: g.w, h: g.h - 160 };
  k = kotak(bawah, (r, gg, b) => r < 80 && gg < 80 && b < 80);
  if (k) { k.y0 += 160; k.y1 += 160; }
  cek("PDF halaman 1: watermark hitam pekat; bagian di bawah pita judul berpusat di sekitar tengah halaman F4", k && dekat((k.x0 + k.x1) / 2, 609.45 / 2, 60) && (k.y1 - k.y0) > 250, k);

  // ---- Watermark gambar ----
  await c.klik('[data-aksi="watermark"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-wm-teks')`, 5000, "dialog watermark lagi");
  cek("dialog membuka pengaturan yang tersimpan (tulisan, 45°)", (await c.ev(`document.querySelector('#f-wm-teks').value`)) === "RAHASIA BPOM" && (await c.ev(`document.querySelector('#f-wm-sudut').value`)) === "45");
  await c.ev(`(function(){var r=document.querySelector('input[name=wmjenis][value=gambar]'); r.checked=true; r.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  cek("pilih Gambar: kolom gambar tampil, kolom tulisan tersembunyi", await c.ev(`!document.querySelector('dialog[open] .wm-gambar').hidden && document.querySelector('dialog[open] .wm-teks').hidden`));
  await p.tombolDialog("Perbarui");
  cek("gambar belum dipilih: ditolak", await c.ev(`!document.querySelector('dialog[open] .galat').hidden`));
  await p.antre("logo.png");
  await c.klik('dialog[open] [data-pilih-gambar]');
  await p.tunggu(`/logo\\.png/.test(document.querySelector('dialog[open] [data-nama-gambar]').textContent)`, 6000, "nama gambar");
  await p.pilihOpsi("#f-wm-sudut", "0");
  await p.pilihOpsi("#f-wm-skala", "50");
  cek("pratinjau di dialog menampilkan gambar", await c.ev(`!!document.querySelector('dialog[open] .pratinjau-watermark img.watermark-halaman')`));
  await p.tombolDialog("Perbarui");
  await tidur(500);
  cek("watermark berganti ke gambar di dokumen", await p.dok(`d.watermark.jenis==='gambar' && !!d.gambar.get(d.watermark.gambar) && d.watermark.skala===0.5`));
  cek("pratinjau halaman: gambar, bukan tulisan", await c.ev(`!!document.querySelector('.ruang .lembar img.watermark-halaman') && !document.querySelector('.ruang .lembar div.watermark-halaman')`));
  await p.tutupToast();
  hasil = await simpanPdf(c, p);
  g = await piksel(hasil, 1);
  k = kotak(g, merah);
  cek("PDF halaman 1: logo merah di tengah, lebar ~ setengah halaman F4", k && dekat((k.x0 + k.x1) / 2, 609.45 / 2, 8) && dekat((k.y0 + k.y1) / 2, 935.43 / 2, 8) && dekat(k.x1 - k.x0 + 1, 609.45 * 0.5, 8), k);
  cek("PDF: teks watermark tidak lagi ada (diganti gambar)", !/RAHASIA BPOM/.test(teks(hasil)));

  // ---- Urungkan dan Hapus ----
  await c.klik('[data-aksi="urung"]');
  cek("Urungkan: watermark kembali ke tulisan", await p.dok(`d.watermark && d.watermark.jenis==='teks'`));
  await c.klik('[data-aksi="watermark"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-wm-teks')`, 5000, "dialog watermark untuk hapus");
  await p.tombolDialog("Hapus watermark");
  cek("Hapus watermark: pengaturan kosong dan pratinjau bersih", await p.dok(`d.watermark===null`) && (await c.ev(`document.querySelectorAll('.watermark-halaman').length`)) === 0);
  await c.klik('[data-aksi="ukuran"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-uk-kertas')`, 5000, "dialog ukuran lagi");
  await p.tombolDialog("Hapus pengaturan");
  hasil = await simpanPdf(c, p);
  i = info(hasil);
  cek("setelah semuanya dihapus: ukuran halaman kembali asli (400x600, 842x595, 595x842)", i.ukuran.length === 3 && dekat(i.ukuran[0][0], 400, 0.2) && dekat(i.ukuran[1][0], 842, 0.2) && dekat(i.ukuran[2][1], 842, 0.2), i.ukuran);
  // Kosongkan metadata
  await c.klik('[data-aksi="metadata"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-md-judul')`, 5000, "dialog metadata lagi");
  cek("dialog metadata memuat isian yang tersimpan", (await c.ev(`document.querySelector('#f-md-penulis').value`)) === "Penguji Uji");
  await c.klik('dialog[open] [data-kosongkan]');
  await p.tombolDialog("Terapkan");
  hasil = await simpanPdf(c, p);
  i = info(hasil);
  cek("metadata dikosongkan: tanpa judul, penulis, subjek, dan pembuat", i.judul === "" && i.penulis === "" && i.subjek === "" && i.pembuat === "", i);
  await c.foto(`tes/foto/tataletak-${hp ? "hp" : "pc"}.png`);
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
