// Uji alat koreksi (coret, garis bawah, stabilo), tanda tangan dengan nama dan tanggal, salin teks, dan bandingkan dua
// halaman di Chrome sungguhan, mode PC dan HP. Hasil PDF digambar ulang dengan Poppler lalu dicek pikselnya.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-koreksi.mjs [url]
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { DIR, hitung, cek, dekat, daftarkan, pdfTeks, teksHalaman, bacaHasil, tulis, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");

daftarkan("Koreksi.pdf", await pdfTeks("HASIL UJI 99,9 persen", 4), "application/pdf"); // teks "…-n" di x=60, garis dasar 82 pt dari atas
const goresan = await sharp({ create: { width: 220, height: 50, channels: 4, background: { r: 20, g: 20, b: 20, alpha: 1 } } }).png().toBuffer();
daftarkan("ttd.png", await sharp({ create: { width: 300, height: 120, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).composite([{ input: goresan, left: 40, top: 35 }]).png().toBuffer(), "image/png");

// gambar halaman ke-n dari PDF hasil (72 dpi: 1 piksel = 1 poin), lalu cari kotak piksel menurut warna
async function halamanPiksel(bytes, n) {
  const pdf = tulis("periksa.pdf", bytes), awalan = path.join(DIR, "periksa-gambar");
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
const hitam = (r, g, b) => r < 90 && g < 90 && b < 90;
const kuning = (r, g, b) => r > 220 && g > 200 && b < 200;

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100); // situs hidup lebih lambat dari pratinjau lokal
  const p = pembantu(c), buka = p.bukaDokumen;
  // muat pertama di situs hidup (pekerja pdf.js diunduh) bisa lebih dari 10 detik
  p.bukaDokumen = (nama) => buka(nama).catch(() => p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.nama===${JSON.stringify(nama)} && document.querySelectorAll('.lembar.siap').length>=1`, 90000, "dokumen terbuka " + nama).then(p.tutupToast));
  return { c, p };
}
const lembarKe = (c, n, pemilik = ".ruang") => c.ev(`(function(){var l=document.querySelectorAll('${pemilik} .lembar')[${n}]; var r=l.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
// seret menurut koordinat halaman dalam poin (halaman uji 595 x 842)
async function goresPoin(c, n, x1, y1, x2, y2) {
  await c.ev(`(function(){var u=document.querySelector('.ruang'), l=u.querySelectorAll('.lembar')[${n}].getBoundingClientRect(); u.scrollTop += l.top + (${y1}/842)*l.height - (u.getBoundingClientRect().top + u.clientHeight*0.45);})()`);
  await tidur(350); // halaman yang baru terlihat digambar dulu
  const r = await lembarKe(c, n);
  await c.seret(r.x + (x1 / 595) * r.w, r.y + (y1 / 842) * r.h, r.x + (x2 / 595) * r.w, r.y + (y2 / 842) * r.h);
  await tidur(250);
}
const tanda = (p, i = 0) => p.dok(`d.halaman[${i}].tempelan`);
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
  const { c, p } = await siapkan({ port: 9371, lebar: 1366, tinggi: 860 });
  await p.bukaDokumen("Koreksi.pdf");
  const bilah = await c.ev(`(function(){var b=document.querySelector('.bilah-alat'); return {isi:b.scrollWidth, lebar:b.clientWidth};})()`);
  cek("bilah alat muat tanpa digulir di 1366 px", bilah.isi <= bilah.lebar + 1, bilah);

  // ---------- coret ----------
  await c.klik('[data-aksi="koreksi"]');
  cek("mode koreksi: bilah muncul, coret terpilih", await c.ev(`!document.querySelector('.bilah-koreksi').hidden && document.querySelector('[data-tanda="coret"]').getAttribute('aria-pressed')==='true'`));
  await goresPoin(c, 0, 60, 76, 200, 79);
  let t = await tanda(p);
  cek("coret: satu tanda dibuat", t.length === 1 && t[0].jenis === "coret", t);
  cek("coret: menempel di tengah baris teks (bukan di letak seretan)", t[0] && dekat((t[0].v + t[0].h / 2) * 842, 82 - 16 * 0.3, 1.2), t[0] && (t[0].v + t[0].h / 2) * 842);
  cek("coret: panjang sesuai seretan", t[0] && dekat(t[0].w * 595, 140, 4), t[0] && t[0].w * 595);
  await goresPoin(c, 0, 80, 400, 300, 402);
  t = await tanda(p);
  cek("di daerah tanpa teks, garis mengikuti letak seretan", t.length === 2 && dekat((t[1].v + t[1].h / 2) * 842, 400, 1.5), t[1] && (t[1].v + t[1].h / 2) * 842);
  await c.tekan("z", "KeyZ", 90, 2);
  cek("Ctrl+Z membatalkan tanda terakhir", (await tanda(p)).length === 1);

  // ---------- ketuk untuk memilih, ganti warna, hapus ----------
  await goresPoin(c, 0, 120, 77, 121, 77);
  cek("ketukan pada tanda memilihnya dan keluar dari mode", await c.ev(`!!document.querySelector('.tempel.tanda.terpilih') && document.querySelector('.bilah-koreksi').hidden && !!document.querySelector('.alat-tempel [data-ubah="warna"]')`));
  cek("tanda tidak punya tombol salin", await c.ev(`!document.querySelector('.alat-tempel [data-tempel-aksi="salin"]')`));
  await c.klik('.alat-tempel [data-tempel-aksi="hapus"]');
  cek("tanda bisa dihapus", (await tanda(p)).length === 0);
  await c.tekan("z", "KeyZ", 90, 2);
  await p.tutupToast();

  // ---------- garis bawah dan stabilo ----------
  await c.klik('[data-aksi="koreksi"]');
  await c.klik('[data-tanda="garisbawah"]');
  await goresPoin(c, 1, 60, 80, 200, 80);
  await c.klik('[data-tanda="stabilo"]');
  await goresPoin(c, 2, 60, 78, 200, 78);
  const g = (await tanda(p, 1))[0], s = (await tanda(p, 2))[0];
  cek("garis bawah: tepat di bawah garis dasar", g && g.jenis === "garisbawah" && dekat((g.v + g.h) * 842, 82 + 16 * 0.14, 1.2), g && (g.v + g.h) * 842);
  cek("stabilo: menutupi tinggi huruf", s && s.jenis === "stabilo" && s.v * 842 < 82 - 11 && (s.v + s.h) * 842 > 83, s && [s.v * 842, (s.v + s.h) * 842]);
  await c.tekan("Escape", "Escape", 27);
  cek("Escape keluar dari mode koreksi", await c.ev(`document.querySelector('.bilah-koreksi').hidden`));
  cek("riwayat mencatat tanda koreksi", await p.dok(`d.log.some(l=>l.action==='Coret Teks') && d.log.some(l=>l.action==='Garis Bawah') && d.log.some(l=>l.action==='Stabilo')`));
  await c.foto("tes/foto/koreksi-tanda.png");

  // ---------- hasil PDF ----------
  let hasil = await simpanPdf(c, p);
  let gb = await halamanPiksel(hasil, 1);
  let m = kotakWarna(gb, merah), h = kotakWarna(gb, hitam);
  cek("PDF: garis coret merah melintang di tengah tulisan", m && h && m.y0 > h.y0 + 2 && m.y1 < h.y1 - 2 && m.y1 - m.y0 <= 2 && dekat(m.x1 - m.x0, 140, 5), { m, h });
  gb = await halamanPiksel(hasil, 2); m = kotakWarna(gb, merah); h = kotakWarna(gb, hitam);
  cek("PDF: garis bawah di bawah tulisan", m && h && m.y0 >= h.y1 - 4 && m.y1 <= h.y1 + 4, { m, h });
  gb = await halamanPiksel(hasil, 3); const k = kotakWarna(gb, kuning); h = kotakWarna(gb, hitam);
  cek("PDF: stabilo kuning di belakang tulisan, tulisan tetap hitam", k && h && h.n > 100 && k.y0 <= h.y0 + 1 && k.y1 >= h.y1 - 4, { k, h });

  // ---------- putar setelah dicoret: tanda ikut tulisannya ----------
  for (const [derajat, nama] of [[90, "90"], [90, "180"], [90, "270"]]) {
    await p.dok(`(d.putarHalaman([0], ${derajat}), 1)`);
    await tidur(400);
    hasil = await simpanPdf(c, p);
    gb = await halamanPiksel(hasil, 1); m = kotakWarna(gb, merah); h = kotakWarna(gb, hitam);
    const tegak = nama !== "180";
    const di = m && h && (tegak ? m.x0 > h.x0 + 2 && m.x1 < h.x1 - 2 && m.y0 >= h.y0 - 6 && m.y1 <= h.y1 + 6 : m.y0 > h.y0 + 2 && m.y1 < h.y1 - 2 && m.x0 >= h.x0 - 6 && m.x1 <= h.x1 + 6);
    cek(`setelah diputar ${nama}°: coret tetap melintang di tulisan yang sama (PDF)`, di, { m, h });
    const layar = await c.ev(`(function(){var e=document.querySelector('.ruang .tempel.coret'); var a=getComputedStyle(e,'::after'); return {w:parseFloat(a.width), h:parseFloat(a.height)};})()`);
    cek(`setelah diputar ${nama}°: di layar garisnya ${tegak ? "tegak" : "mendatar"}`, tegak ? layar.h > layar.w * 5 : layar.w > layar.h * 5, layar);
  }
  await p.dok(`(d.putarHalaman([0], 90), 1)`); // kembali tegak
  t = await tanda(p);
  cek("diputar penuh 360°: kotak tanda kembali persis", dekat(t[0].w * 595, 140, 4) && t[0].arah === 0, t[0]);

  // ---------- tanda tangan dengan nama dan tanggal ----------
  await c.ev(`document.querySelector('.ruang').scrollTop=0`); // alat menempel di halaman yang sedang tampak
  await tidur(400);
  await c.klik('[data-aksi="ttd"]');
  await p.tunggu(`!!document.querySelector('dialog[open] [data-unggah]')`);
  await p.antre("ttd.png");
  await c.klik("dialog[open] [data-unggah]");
  await p.tunggu(`!!document.querySelector('dialog[open] .pratinjau-ttd img')`);
  await p.isi("#f-ttd-nama", "Shinta Dewi");
  await c.klik("#f-ttd-pakai-tgl");
  await p.pilihOpsi("#f-ttd-tgl", "2026-12-17");
  const pratinjau = await c.ev(`[...document.querySelectorAll('dialog[open] .ttd-ket')].map(x=>x.textContent)`);
  cek("pratinjau menampilkan nama lalu tanggal", JSON.stringify(pratinjau) === JSON.stringify(["Shinta Dewi", "17 Desember 2026"]), pratinjau);
  await c.foto("tes/foto/koreksi-ttd-dialog.png");
  await p.tombolDialog("Tempel");
  await tidur(400);
  await p.tunggu(`window.__lunpia.dok.halaman[0].tempelan.some(x=>x.jenis==='gambar')`, 8000, "tanda tangan tertempel");
  let ttd = (await tanda(p, 0)).find((x) => x.jenis === "gambar");
  const rasio = await p.dok(`(function(){var t=d.halaman[0].tempelan.find(x=>x.jenis==='gambar'); var g=d.gambar.get(t.gambar); return g.tinggi/g.lebar;})()`);
  cek("tanda tangan, nama, dan tanggal menjadi satu tempelan yang lebih tinggi", ttd && rasio > 0.4, rasio);
  cek("lebarnya tetap 4 cm", ttd && dekat(ttd.w * 595, (4 * 72) / 2.54, 1), ttd && ttd.w * 595);
  await c.foto("tes/foto/koreksi-ttd.png");
  await c.klik('.alat-tempel [data-tempel-aksi="salin"]');
  await p.tunggu(`!!document.querySelector('#f-salin-hal')`);
  await p.tombolDialog("Salin");
  cek("disalin ke semua halaman sekali jalan", await p.dok(`d.halaman.every(h=>h.tempelan.some(x=>x.jenis==='gambar'))`));
  await p.tutupToast();

  // ---------- teks disalin ke halaman lain ----------
  await c.ev(`document.querySelector('.ruang').scrollTop=0`);
  await tidur(400);
  await c.klik('[data-aksi="teks"]');
  await tidur(300);
  await c.ketik("Koreksi: 99,8");
  await c.ev(`document.activeElement.blur()`);
  await tidur(200);
  await c.ev(`(function(){var e=document.querySelector('.ruang .tempel.teks'); e.scrollIntoView({block:'center'});})()`);
  await c.klik(".ruang .tempel.teks");
  await c.klik('.alat-tempel [data-tempel-aksi="salin"]');
  await p.tunggu(`!!document.querySelector('#f-salin-hal')`);
  await p.isi("#f-salin-hal", "2-3");
  await p.tombolDialog("Salin");
  hasil = await simpanPdf(c, p);
  const teks = await teksHalaman(hasil);
  cek("PDF: teks ada di halaman 1-3, tidak di 4", [0, 1, 2].every((i) => teks[i].includes("Koreksi: 99,8")) && !teks[3].includes("Koreksi"), teks);
  const isi = await bacaHasil(hasil);
  cek("PDF: tanda tangan ada di keempat halaman pada posisi yang sama", isi.every((x) => x.gambar.length === 1) && isi.every((x) => dekat(x.gambar[0].u, isi[0].gambar[0].u, 0.01) && dekat(x.gambar[0].v, isi[0].gambar[0].v, 0.01)), isi.map((x) => x.gambar));

  // ---------- bandingkan dua halaman ----------
  const lebarSebelum = await c.ev(`document.querySelector('.ruang').clientWidth`);
  await c.klik('[data-aksi="banding"]');
  await p.tunggu(`!!document.querySelector('.panel-banding .lembar.siap')`, 8000, "panel pembanding tergambar");
  await tidur(400);
  const b = await c.ev(`(function(){var a=document.querySelector('.ruang').getBoundingClientRect(), k=document.querySelector('.panel-banding').getBoundingClientRect(); return {kiri:a.width, kanan:k.width, sejajar:Math.abs(a.top-k.top)<2 && k.left>=a.right-1, hal:document.querySelector('[data-banding-halaman]').value, label:document.querySelector('.banding-jumlah').textContent};})()`);
  cek("dua panel kiri-kanan sama lebar", b.sejajar && dekat(b.kiri, b.kanan, 6) && b.kiri < lebarSebelum * 0.6, b);
  cek("panel kanan mulai di halaman berikutnya (2 dari 4)", b.hal === "2" && b.label === "dari 4", b);
  const muat = await c.ev(`(function(){var a=document.querySelector('.ruang .lembar').getBoundingClientRect(), r=document.querySelector('.ruang').getBoundingClientRect(); return a.width<=r.width;})()`);
  cek("halaman kiri disesuaikan agar muat", muat);
  await p.isi("[data-banding-halaman]", "4");
  await c.tekan("Enter", "Enter", 13);
  await tidur(500);
  const atas = await c.ev(`(function(){var r=document.querySelector('.banding-ruang'); var h=r.querySelectorAll('.banding-hal')[3]; return {tampak: h.offsetTop < r.scrollTop + r.clientHeight*0.5 && h.offsetTop + h.offsetHeight > r.scrollTop, kiri: document.querySelector('.ruang').scrollTop};})()`);
  cek("nomor halaman diketik: panel kanan pindah ke halaman 4", atas.tampak, atas);
  const kiriTetap = await c.ev(`document.querySelector('.ruang').scrollTop`);
  cek("panel kiri tidak ikut bergeser", kiriTetap === atas.kiri);
  await c.klik('[data-banding="sebelum"]');
  cek("tombol sebelumnya", (await c.ev(`document.querySelector('[data-banding-halaman]').value`)) === "3");
  cek("panel kanan tidak membuat elemen data-tempel ganda", await c.ev(`!document.querySelector('.panel-banding [data-tempel]') && document.querySelectorAll('.panel-banding .tempel').length>0`));
  const sebelumnya = await c.ev(`document.querySelectorAll('.panel-banding .tempel.tanda').length`);
  await c.ev(`document.querySelector('.ruang').scrollTop=0`);
  await tidur(300);
  await c.klik('[data-aksi="koreksi"]');
  await goresPoin(c, 0, 60, 500, 250, 500);
  cek("tanda baru di kiri langsung tampak di kanan", (await c.ev(`document.querySelectorAll('.panel-banding .tempel.tanda').length`)) === sebelumnya + 1);
  await c.foto("tes/foto/koreksi-banding-pc.png");
  await c.klik('[data-aksi="teks"]');
  await tidur(300);
  cek("memilih Teks keluar dari mode koreksi", await c.ev(`document.querySelector('.bilah-koreksi').hidden && !window.__lunpia.editor.mode`));
  await c.ev(`document.activeElement.blur()`);
  await c.klik('[data-aksi="koreksi"]');
  await c.klik('[data-tanda="selesai"]');
  await c.klik('[data-banding="tutup"]');
  await tidur(300);
  cek("ditutup: panel kiri kembali penuh", await c.ev(`document.querySelector('.panel-banding').hidden && document.querySelector('.ruang').clientWidth > ${lebarSebelum} - 30`));
  await c.klik('[data-aksi="banding"]');
  await tidur(300);
  await p.bukaDokumen("Koreksi.pdf");
  cek("membuka dokumen lain menutup pembanding", await c.ev(`document.querySelector('.panel-banding').hidden && !document.querySelector('.ruang-wadah').classList.contains('terbelah') && !document.querySelector('.panel-banding .banding-hal')`));

  cek("tanpa galat JavaScript", c.galat.length === 0, c.galat);
  cek("semua tombol baru punya penjelasan", !c.konsol.some((x) => x.includes("belum ada")), c.konsol);
  c.tutup();
}

// ====================== HP ======================
console.log("\n[HP 390x844]");
{
  const { c, p } = await siapkan({ port: 9372, lebar: 390, tinggi: 844, hp: true });
  await p.bukaDokumen("Koreksi.pdf");
  await c.klik('[data-aksi="koreksi"]');
  const sentuh = async (x1, y1, x2, y2) => {
    await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
    for (let i = 1; i <= 8; i++) { await c.kirim("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 + ((x2 - x1) * i) / 8, y: y1 + ((y2 - y1) * i) / 8 }] }); await tidur(20); }
    await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await tidur(500);
  };
  let r = await lembarKe(c, 0);
  const muatBilah = await c.ev(`(function(){var b=document.querySelector('.bilah-koreksi'), s=b.querySelector('[data-tanda="selesai"]').getBoundingClientRect(); return {gulir:b.scrollWidth-b.clientWidth, kanan:s.right, kiri:s.left};})()`);
  cek("di HP: tombol Selesai dan semua alat koreksi terlihat", muatBilah.gulir <= 1 && muatBilah.kanan <= 390 && muatBilah.kiri >= 0, muatBilah);
  await sentuh(r.x + r.w * 0.1, r.y + (r.h * 77) / 842, r.x + r.w * 0.34, r.y + (r.h * 78) / 842);
  cek("sentuhan mendatar membuat coretan", (await tanda(p)).length === 1, await tanda(p));
  const gulirSebelum = await c.ev(`document.querySelector('.ruang').scrollTop`);
  r = await lembarKe(c, 0);
  await sentuh(r.x + r.w * 0.5, r.y + r.h * 0.8, r.x + r.w * 0.5, r.y + r.h * 0.2);
  cek("sentuhan tegak tetap menggulir, tidak mencoret", (await tanda(p)).length === 1 && (await c.ev(`document.querySelector('.ruang').scrollTop`)) > gulirSebelum + 50, { sebelum: gulirSebelum, sesudah: await c.ev(`document.querySelector('.ruang').scrollTop`), n: (await tanda(p)).length });
  await c.foto("tes/foto/koreksi-hp-tanda.png");
  await c.klik('[data-tanda="selesai"]');
  await c.ev(`document.querySelector('.ruang').scrollTop=0`);
  await c.klik('[data-aksi="banding"]');
  await p.tunggu(`!!document.querySelector('.panel-banding .lembar.siap')`, 8000, "panel pembanding tergambar");
  await tidur(500);
  const b = await c.ev(`(function(){var a=document.querySelector('.ruang').getBoundingClientRect(), k=document.querySelector('.panel-banding').getBoundingClientRect(); var h=document.querySelector('.panel-banding header'); var l=document.querySelector('.panel-banding .lembar').getBoundingClientRect(); return {bawah:k.top>=a.bottom-1, tinggiA:a.height, tinggiB:k.height, kepala:h.scrollWidth<=h.clientWidth+1, muat:l.width<=k.width, halaman:document.documentElement.scrollWidth<=390};})()`);
  cek("di HP: panel tersusun atas-bawah sama tinggi", b.bawah && dekat(b.tinggiA, b.tinggiB, 6), b);
  cek("di HP: tombol panel muat, halaman muat, layar tidak melebar", b.kepala && b.muat && b.halaman, b);
  await c.foto("tes/foto/koreksi-hp-banding.png");
  cek("tanpa galat JavaScript (HP)", c.galat.length === 0, c.galat);
  c.tutup();
}

console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
