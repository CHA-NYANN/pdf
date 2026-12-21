// Uji gambar bebas (pena, garis, panah, kotak, elips) dan pilihan huruf teks di Chrome sungguhan, mode PC dan HP.
// Hasil PDF digambar ulang dengan Poppler lalu pikselnya dicek terhadap letak di layar.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-bentuk.mjs [url]
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import path from "path";
import { DIR, hitung, cek, dekat, daftarkan, pdfTeks, bacaHasil, tulis, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");

daftarkan("Bentuk.pdf", await pdfTeks("GAMBAR BEBAS 99,9 persen", 3), "application/pdf"); // halaman 595 x 842 poin

async function halamanPiksel(bytes, n) {
  const pdf = tulis("periksa-bentuk.pdf", bytes), awalan = path.join(DIR, "periksa-bentuk-gambar");
  execFileSync("pdftoppm", ["-r", "72", "-f", String(n), "-l", String(n), "-png", "-singlefile", pdf, awalan], { stdio: "ignore" });
  const { data, info } = await sharp(awalan + ".png").removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
function kotakWarna(g, cocok) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = (y * g.w + x) * 3;
    if (!cocok(g.data[i], g.data[i + 1], g.data[i + 2])) continue;
    n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return n ? { x0, y0, x1, y1, n } : null;
}
const merah = (r, g, b) => r > 150 && g < 110 && b < 120;
const biru = (r, g, b) => b > 150 && r < 90 && g < 120;
const hitam = (r, g, b) => r < 90 && g < 90 && b < 90;

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const lembarKe = (c, n) => c.ev(`(function(){var l=document.querySelectorAll('.ruang .lembar')[${n}]; var r=l.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
// gulirkan sampai titik y (poin) halaman n berada di tengah layar, supaya digambar dan terjangkau mouse
async function tampilkan(c, n, y = 0) {
  await c.ev(`(function(){var u=document.querySelector('.ruang'), l=u.querySelectorAll('.lembar')[${n}].getBoundingClientRect(); u.scrollTop += l.top + (${y}/842)*l.height - (u.getBoundingClientRect().top + u.clientHeight*0.5);})()`);
  await tidur(400);
}
// titik halaman (poin, halaman 595 x 842) -> piksel layar
async function keLayar(c, n, x, y) { const r = await lembarKe(c, n); return [r.x + (x / 595) * r.w, r.y + (y / 842) * r.h]; }
// goresan mouse melewati banyak titik (poin halaman)
async function jalur(c, n, pts) {
  await tampilkan(c, n, (pts[0][1] + pts.at(-1)[1]) / 2);
  const l = [];
  for (const [x, y] of pts) l.push(await keLayar(c, n, x, y));
  await c.kirim("Input.dispatchMouseEvent", { type: "mousePressed", x: l[0][0], y: l[0][1], button: "left", clickCount: 1 });
  for (const [x, y] of l.slice(1)) await c.kirim("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "left" });
  await c.kirim("Input.dispatchMouseEvent", { type: "mouseReleased", x: l.at(-1)[0], y: l.at(-1)[1], button: "left", clickCount: 1 });
  await tidur(250);
}
const dua = (a, b) => [a, b];
const tempel = (p, i = 0) => p.dok(`d.halaman[${i}].tempelan`);
const simpanPdf = async (c, p) => {
  const n = await p.jumlahSimpan();
  await c.klik('[data-aksi="simpan"]');
  await tidur(300);
  await p.tombolDialog("Simpan");
  const [s] = await p.ambilSimpan(n);
  await p.tutupToast();
  return Buffer.from(s.b64, "base64");
};

// ====================== PC ======================
console.log("\n[PC 1366x860]");
{
  const { c, p } = await siapkan({ port: 9381, lebar: 1366, tinggi: 860 });
  await p.bukaDokumen("Bentuk.pdf");
  const bilahAlat = await c.ev(`(function(){var b=document.querySelector('.bilah-alat'); return {isi:b.scrollWidth, lebar:b.clientWidth};})()`);
  cek("bilah alat muat tanpa digulir di 1366 px (tombol Gambar Bebas ikut)", bilahAlat.isi <= bilahAlat.lebar + 1, bilahAlat);

  await c.klik('[data-aksi="bentuk"]');
  cek("mode gambar bebas: bilah muncul, pena terpilih, bilah koreksi tersembunyi", await c.ev(`!document.querySelector('[data-bilah="bentuk"]').hidden && document.querySelector('[data-bilah="tanda"]').hidden && document.querySelector('[data-bentuk="pena"]').getAttribute('aria-pressed')==='true'`));
  cek("tombol Gambar Bebas menyala", await c.ev(`document.querySelector('[data-aksi="bentuk"]').getAttribute('aria-pressed')==='true'`));
  await p.pilihOpsi("[data-bentuk-tebal]", "4");

  // pena: gelombang
  const gel = []; for (let i = 0; i <= 40; i++) gel.push(dua(60 + i * 6, 200 + Math.sin(i / 4) * 25));
  await jalur(c, 0, gel);
  let t = await tempel(p);
  cek("pena: satu goresan dibuat dengan banyak titik", t.length === 1 && t[0].jenis === "pena" && t[0].titik.length > 8, t[0] && [t[0].jenis, t[0].titik && t[0].titik.length]);
  cek("pena: tebal dan warna dari bilah", t[0] && t[0].tebalGaris === 4 && t[0].warna === "#d11a2a", t[0]);
  cek("pena: kotaknya membungkus goresan (60..300 x 175..225)", t[0] && t[0].u * 595 <= 62 && (t[0].u + t[0].w) * 595 >= 298 && t[0].v * 842 <= 180 && (t[0].v + t[0].h) * 842 >= 220, t[0] && [t[0].u * 595, t[0].v * 842, (t[0].u + t[0].w) * 595, (t[0].v + t[0].h) * 842]);

  // kotak, elips, garis, panah
  await c.klik('[data-bentuk="kotak"]');
  await jalur(c, 0, [dua(100, 300), dua(300, 420)]);
  await c.klik('[data-bentuk="elips"]');
  await jalur(c, 0, [dua(320, 300), dua(520, 420)]);
  await c.klik('[data-bentuk="garis"]');
  await jalur(c, 0, [dua(60, 480), dua(260, 540)]);
  await c.klik('[data-bentuk="panah"]');
  await jalur(c, 0, [dua(300, 600), dua(520, 520)]);
  t = await tempel(p);
  cek("lima gambar: pena, kotak, elips, garis, panah", t.map((x) => x.jenis).join() === "pena,kotak,elips,garis,panah", t.map((x) => x.jenis));
  cek("riwayat mencatat tiap gambar", await p.dok(`['Gambar Pena','Gambar Kotak','Gambar Elips','Gambar Garis','Gambar Panah'].every(a=>d.log.some(l=>l.action===a))`));
  const kotakT = t[1];
  cek("kotak: tepat sebesar seretan (100..300 x 300..420, ditambah setengah tebal)", dekat(kotakT.u * 595, 100 - 2, 1.5) && dekat((kotakT.u + kotakT.w) * 595, 300 + 2, 1.5) && dekat(kotakT.v * 842, 300 - 2, 1.5) && dekat((kotakT.v + kotakT.h) * 842, 420 + 2, 1.5), [kotakT.u * 595, kotakT.v * 842, (kotakT.u + kotakT.w) * 595, (kotakT.v + kotakT.h) * 842]);

  // sentuhan hanya mengenai garisnya, bukan bagian dalam kotak
  await tampilkan(c, 0, 360);
  const dalam = await keLayar(c, 0, 200, 360), tepi = await keLayar(c, 0, 200, 300);
  const hit = await c.ev(`(function(){var a=document.elementFromPoint(${dalam[0]},${dalam[1]}), b=document.elementFromPoint(${tepi[0]},${tepi[1]}); return {dalam: a && (a.closest('.tempel')? a.closest('.tempel').className : a.className), tepi: b && (b.closest('.tempel')? b.closest('.tempel').className : b.className)};})()`);
  cek("bagian dalam kotak tidak menutupi halaman; garisnya bisa dikenai", !/bentuk/.test(hit.dalam || "") && /bentuk/.test(hit.tepi || ""), hit);
  await c.foto("tes/foto/bentuk-pc.png");

  // ketuk garis kotak: terpilih, mode berhenti, bilah ubah warna + tebal
  await jalur(c, 0, [dua(200, 300), dua(200.5, 300)]);
  cek("ketuk garis kotak (saat mode aktif) memilihnya dan keluar dari mode", await c.ev(`!!document.querySelector('.tempel.bentuk.kotak.terpilih') && document.querySelector('[data-bilah="bentuk"]').hidden`));
  cek("bilah gambar: warna dan tebal, tanpa tombol salin", await c.ev(`!!document.querySelector('.alat-tempel [data-ubah="warna"]') && !!document.querySelector('.alat-tempel [data-ubah="tebalGaris"]') && !document.querySelector('.alat-tempel [data-tempel-aksi="salin"]')`));
  await p.pilihOpsi('.alat-tempel [data-ubah="tebalGaris"]', "7");
  await p.pilihOpsi('.alat-tempel [data-ubah="warna"]', "#1f4fd8");
  t = await tempel(p);
  cek("tebal dan warna kotak berubah", t[1].tebalGaris === 7 && t[1].warna === "#1f4fd8", [t[1].tebalGaris, t[1].warna]);

  // pindahkan kotak dengan menyeret garisnya, ubah ukuran dengan pegangan
  const awal = { u: t[1].u, v: t[1].v, w: t[1].w, h: t[1].h };
  await tampilkan(c, 0, 330);
  const dari = await keLayar(c, 0, 200, 300);
  await c.seret(dari[0], dari[1], dari[0] + 40, dari[1] + 30);
  t = await tempel(p);
  cek("kotak bergeser sejauh seretan (40 x 30 piksel layar)", t[1].u > awal.u + 0.01 && t[1].v > awal.v + 0.005 && dekat(t[1].w, awal.w, 1e-9), [awal, t[1]]);
  await c.ev(`document.querySelector('.tempel.bentuk.kotak .pegangan').scrollIntoView({block:'center'})`);
  await tidur(300);
  const peg = await c.ev(`(function(){var e=document.querySelector('.tempel.bentuk.kotak .pegangan').getBoundingClientRect(); return [e.left+e.width/2, e.top+e.height/2];})()`);
  await c.seret(peg[0], peg[1], peg[0] + 50, peg[1] + 40);
  const t2 = await tempel(p);
  cek("kotak membesar lewat pegangan", t2[1].w > t[1].w + 0.02 && t2[1].h > t[1].h + 0.01, [t[1].w, t2[1].w, t[1].h, t2[1].h]);
  await c.tekan("z", "KeyZ", 90, 2); await c.tekan("z", "KeyZ", 90, 2);
  await c.tekan("z", "KeyZ", 90, 2); await c.tekan("z", "KeyZ", 90, 2); // geser, ubah ukuran, warna, tebal
  t = await tempel(p);
  cek("Ctrl+Z berulang mengembalikan kotak ke awal", dekat(t[1].u, awal.u, 1e-9) && dekat(t[1].w, awal.w, 1e-9) && t[1].tebalGaris === 4, t[1]);

  // hapus panah lewat bilah, urungkan
  await c.klik('[data-aksi="bentuk"]');
  await c.klik('[data-bentuk="panah"]');
  await jalur(c, 0, [dua(300, 700), dua(520, 740)]);
  cek("panah tambahan dibuat", (await tempel(p)).length === 6);
  await c.tekan("z", "KeyZ", 90, 2);
  cek("Ctrl+Z membatalkan gambar terakhir", (await tempel(p)).length === 5);
  await c.tekan("Escape", "Escape", 27);
  cek("Escape keluar dari mode gambar bebas", await c.ev(`document.querySelector('[data-bilah="bentuk"]').hidden`));

  // ---------- hasil PDF ----------
  // semua gambar sudah bertebal 4 dan merah (kecuali kotak yang dikembalikan ke merah lewat urung)
  let hasil = await simpanPdf(c, p);
  let g = await halamanPiksel(hasil, 1);
  const m = kotakWarna(g, merah);
  cek("PDF: gambar merah muncul pada halaman", !!m && m.n > 500, m);
  // piksel di tengah sisi atas kotak (200, 300) harus merah, bagian dalam kotak (200, 360) tidak
  const pix = (x, y) => { const i = (Math.round(y) * g.w + Math.round(x)) * 3; return [g.data[i], g.data[i + 1], g.data[i + 2]]; };
  cek("PDF: sisi atas kotak di (200,300) merah, bagian dalamnya (200,360) kosong", merah(...pix(200, 300)) && !merah(...pix(200, 360)), [pix(200, 300), pix(200, 360)]);
  const kiriElips = [-3, -2, -1, 0, 1, 2, 3].some((d) => merah(...pix(320 + d, 360)));
  const atasElips = [-3, -2, -1, 0, 1, 2, 3].some((d) => merah(...pix(420, 300 + d)));
  cek("PDF: elips menyentuh tengah sisi kiri dan atas, pojok kotaknya kosong", kiriElips && atasElips && !merah(...pix(322, 302)), { kiriElips, atasElips, pojok: pix(322, 302) });
  const ujungPanah = [-3, -2, -1, 0, 1, 2, 3].some((d) => [-3, -2, -1, 0, 1, 2, 3].some((e) => merah(...pix(520 + d, 520 + e))));
  cek("PDF: ujung panah di (520,520)", ujungPanah);

  // ---------- putar halaman: gambar tetap menempel di isi halaman ----------
  await p.dok(`(d.putarHalaman([0], 90), 1)`);
  await tidur(500);
  hasil = await simpanPdf(c, p);
  g = await halamanPiksel(hasil, 1);
  // halaman 595 x 842 diputar 90° kanan: titik (x, y) -> (842 - y, x); tepi atas kotak (200, 300) -> (542, 200)
  cek("diputar 90°: sisi atas kotak pindah ke (542,200) dan tetap merah", [-2, -1, 0, 1, 2].some((d) => merah(...pix(542 + d, 200))) && g.w === 842 && g.h === 595, [g.w, g.h, pix(542, 200)]);
  await p.dok(`(d.putarHalaman([0], 90), d.putarHalaman([0], 90), d.putarHalaman([0], 90), 1)`); // tegak lagi
  await tidur(300);
  t = await tempel(p);
  cek("diputar penuh 360°: gambar kembali persis", dekat(t[1].u, awal.u, 1e-9) && dekat(t[1].w, awal.w, 1e-9), t[1]);

  // ---------- huruf teks ----------
  await c.klik('[data-aksi="teks"]');
  await tidur(300);
  await c.ketik("HEIL");
  await c.ev(`document.activeElement.blur()`);
  await tidur(250);
  await p.pilihOpsi('.alat-tempel [data-ubah="ukuran"]', "30");
  const tk = (await tempel(p)).find((x) => x.jenis === "teks");
  cek("teks baru: Helvetica biasa, ukuran 30", tk && tk.ukuran === 30 && !tk.font && !tk.tebal && !tk.miring, tk);
  const adaPilihanHuruf = await c.ev(`[...document.querySelectorAll('.alat-tempel [data-ubah="font"] option')].map(o=>o.value).join()`);
  cek("pilihan huruf: Helvetica, Times, Courier", adaPilihanHuruf === "Helvetica,Times,Courier", adaPilihanHuruf);
  await p.pilihOpsi('.alat-tempel [data-ubah="font"]', "Times");
  await c.ev(`(function(){var e=document.querySelector('.alat-tempel [data-ubah="tebal"]'); e.click();})()`);
  await tidur(200);
  await c.ev(`(function(){var e=document.querySelector('.alat-tempel [data-ubah="miring"]'); e.click();})()`);
  await tidur(250);
  const tk2 = (await tempel(p)).find((x) => x.jenis === "teks");
  cek("teks diubah: Times, tebal, miring", tk2.font === "Times" && tk2.tebal === true && tk2.miring === true, tk2);
  const gaya = await c.ev(`(function(){var e=document.querySelector('.ruang .tempel.teks'); var s=getComputedStyle(e); return {f:s.fontFamily, w:s.fontWeight, i:s.fontStyle};})()`);
  cek("layar memakai Times tebal miring", /Times/.test(gaya.f) && Number(gaya.w) >= 700 && gaya.i === "italic", gaya);
  cek("tombol B dan I tampak menyala", await c.ev(`document.querySelector('.alat-tempel .gaya-huruf.tebal input').checked && document.querySelector('.alat-tempel .gaya-huruf.miring input').checked`));

  // garis dasar di layar sama dengan di PDF untuk tiap keluarga huruf (selisih paling banyak 0,06 x ukuran)
  const dasar = {};
  for (const f of ["Helvetica", "Times", "Courier"]) {
    await p.pilihOpsi('.alat-tempel [data-ubah="font"]', f);
    await tidur(200);
    dasar[f] = await c.ev(`(function(){var e=document.querySelector('.ruang .tempel.teks'), a=e.querySelector('.teks-isi'); var s=document.createElement('span'); s.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline'; a.appendChild(s); var px=parseFloat(getComputedStyle(e).fontSize); var d=(s.getBoundingClientRect().top-e.getBoundingClientRect().top)/px; s.remove(); return d;})()`);
  }
  cek(`garis dasar di layar sesuai tabel PDF (Helvetica ${dasar.Helvetica.toFixed(3)}, Times ${dasar.Times.toFixed(3)}, Courier ${dasar.Courier.toFixed(3)})`, dekat(dasar.Helvetica, 0.97, 0.06) && dekat(dasar.Times, 0.96, 0.06) && dekat(dasar.Courier, 0.89, 0.06), dasar);
  await p.pilihOpsi('.alat-tempel [data-ubah="font"]', "Times");
  await tidur(200);
  await c.foto("tes/foto/bentuk-teks-huruf.png");
  hasil = await simpanPdf(c, p);
  cek("PDF memuat huruf Times-BoldItalic", Buffer.from(hasil).toString("latin1").includes("Times-BoldItalic"));
  // teks HEIL (huruf kapital tanpa ekor): bagian bawah piksel hitam = garis dasar = v*842 + 0.96*30
  g = await halamanPiksel(hasil, 1);
  const hh = (() => { // hanya daerah teks baru (di luar tulisan halaman: y < 10 diabaikan), kotak hitam yang paling bawah di sekitar teks
    const tt = (tk2.v * 842), x0 = Math.floor(tk2.u * 595) - 2, x1 = x0 + 120;
    let y1 = -1;
    for (let y = Math.floor(tt) - 2; y < tt + 60; y++) for (let x = x0; x < x1; x++) { const i = (y * g.w + x) * 3; if (hitam(g.data[i], g.data[i + 1], g.data[i + 2])) y1 = Math.max(y1, y); }
    return y1;
  })();
  cek(`PDF: dasar huruf kapital teks Times di y≈${(tk2.v * 842 + 0.96 * 30).toFixed(1)} (terbaca ${hh})`, hh > 0 && dekat(hh, tk2.v * 842 + 0.96 * 30, 2.2), hh);
  cek("tanpa galat JavaScript (PC)", c.galat.length === 0, c.galat);
  c.tutup();
}

// ====================== HP ======================
console.log("\n[HP 390x844]");
{
  const { c, p } = await siapkan({ port: 9382, lebar: 390, tinggi: 844, hp: true });
  await p.bukaDokumen("Bentuk.pdf");
  await c.klik('[data-aksi="bentuk"]');
  const muat = await c.ev(`(function(){var b=document.querySelector('[data-bilah="bentuk"]'), s=b.querySelector('[data-bentuk="selesai"]').getBoundingClientRect(); var br=b.getBoundingClientRect(); return {gulir:b.scrollWidth-b.clientWidth, kanan:s.right, kiri:s.left, atas:br.top, bawah:br.bottom};})()`);
  cek("di HP: bilah gambar bebas muat, Selesai terlihat penuh", muat.gulir <= 1 && muat.kanan <= 390 && muat.kiri >= 0, muat);
  let r = await lembarKe(c, 0);
  const sentuh = async (pts) => {
    await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: pts[0][0], y: pts[0][1] }] });
    for (const [x, y] of pts.slice(1)) { await c.kirim("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] }); await tidur(20); }
    await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await tidur(450);
  };
  // goresan tegak dengan jari: pada alat koreksi menggulir, pada gambar bebas harus menggambar
  const x = r.x + r.w * 0.4, ys = []; for (let i = 0; i <= 8; i++) ys.push([x + (i % 2 ? 12 : -12), r.y + r.h * (0.2 + i * 0.05)]);
  const gulirSebelum = await c.ev(`document.querySelector('.ruang').scrollTop`);
  await sentuh(ys);
  const t = await tempel(p);
  cek("di HP: goresan jari tegak menggambar pena, tidak menggulir", t.length === 1 && t[0].jenis === "pena" && Math.abs((await c.ev(`document.querySelector('.ruang').scrollTop`)) - gulirSebelum) < 4, { n: t.length, jenis: t[0] && t[0].jenis, gulir: [gulirSebelum, await c.ev(`document.querySelector('.ruang').scrollTop`)] });
  await c.foto("tes/foto/bentuk-hp.png");
  await c.klik('[data-bentuk="selesai"]');
  cek("Selesai menutup bilah; halaman bisa digulir lagi (touch-action kembali)", await c.ev(`document.querySelector('[data-bilah="bentuk"]').hidden && !document.querySelector('.ruang').classList.contains('gambar-bebas')`));
  cek("tanpa galat JavaScript (HP)", c.galat.length === 0, c.galat);
  c.tutup();
}

console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
