// Uji Sensor Permanen di Chrome sungguhan (PC dan HP): menggambar kotak, memilih/menggeser/mengubah ukuran/menghapus, lalu
// memeriksa PDF hasil: teks yang disensor tidak tersisa di mana pun dalam berkas, halaman lain tetap vektor.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-sensor.mjs [url]
import { PDFDocument, PDFRawStream, StandardFonts } from "@cantoo/pdf-lib";
import { unzlibSync } from "fflate";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import path from "path";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { DIR, hitung, cek, dekat, daftarkan, tulis, teksHalaman, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const RAHASIA = "3201234567890001";

{ // halaman 595 x 842: baris NIK di y=500 dari bawah (342 dari atas)
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const a = d.addPage([595, 842]);
  a.drawText("JUDUL LAPORAN PENGUJIAN", { x: 60, y: 780, size: 18, font: f });
  a.drawText("NIK " + RAHASIA + " atas nama Budi", { x: 60, y: 500, size: 16, font: f });
  d.addPage([595, 842]).drawText("HALAMAN DUA AMAN", { x: 60, y: 780, size: 18, font: f });
  daftarkan("Rahasia.pdf", Buffer.from(await d.save()), "application/pdf");
}
const heks = (t) => Buffer.from(t, "latin1").toString("hex");
const mengandung = (isi, t) => { const l = isi.toLowerCase(); return l.includes(t.toLowerCase()) || l.includes(heks(t)); };
async function adaDiBerkas(bytes, teks) {
  if (mengandung(Buffer.from(bytes).toString("latin1"), teks)) return "mentah";
  const d = await PDFDocument.load(bytes, { updateMetadata: false });
  let n = 0;
  for (const [, o] of d.context.enumerateIndirectObjects()) {
    if (!(o instanceof PDFRawStream)) continue;
    n++;
    let isi = Buffer.from(o.contents).toString("latin1"); try { isi += Buffer.from(unzlibSync(o.contents)).toString("latin1"); } catch (e) { /* bukan flate */ }
    if (mengandung(isi, teks)) return "aliran";
  }
  if (!n) throw new Error("pemindai tidak memeriksa aliran apa pun");
  return null;
}
function piksel(bytes, n) {
  const pdf = tulis("periksa-sensor.pdf", bytes), awalan = path.join(DIR, "periksa-sensor-gambar");
  execFileSync("pdftoppm", ["-r", "72", "-f", String(n), "-l", String(n), "-png", "-singlefile", pdf, awalan], { stdio: "ignore" });
  return sharp(awalan + ".png").removeAlpha().raw().toBuffer({ resolveWithObject: true }).then(({ data, info }) => ({ data, w: info.width, h: info.height }));
}
const kotak = (g, cocok, y0min = 0) => { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0; for (let y = y0min; y < g.h; y++) for (let x = 0; x < g.w; x++) { const i = (y * g.w + x) * 3; if (cocok(g.data[i], g.data[i + 1], g.data[i + 2])) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return n ? { x0, y0, x1, y1, n } : null; };
const gelap = (r, g, b) => r < 40 && g < 40 && b < 40;

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const lembarKe = (c, n) => c.ev(`(function(){var l=document.querySelectorAll('.ruang .lembar')[${n}]; var r=l.getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
async function tampilkan(c, n, y = 0) {
  await c.ev(`(function(){var u=document.querySelector('.ruang'), l=u.querySelectorAll('.lembar')[${n}].getBoundingClientRect(); u.scrollTop += l.top + (${y}/842)*l.height - (u.getBoundingClientRect().top + u.getBoundingClientRect().height/2);})()`);
  await tidur(400);
}
async function keLayar(c, n, x, y) { const r = await lembarKe(c, n); return [r.x + (x / 595) * r.w, r.y + (y / 842) * r.h]; }
async function seretMouse(c, a, b) {
  await c.kirim("Input.dispatchMouseEvent", { type: "mousePressed", x: a[0], y: a[1], button: "left", clickCount: 1 });
  for (let i = 1; i <= 8; i++) await c.kirim("Input.dispatchMouseEvent", { type: "mouseMoved", x: a[0] + ((b[0] - a[0]) * i) / 8, y: a[1] + ((b[1] - a[1]) * i) / 8, button: "left" });
  await c.kirim("Input.dispatchMouseEvent", { type: "mouseReleased", x: b[0], y: b[1], button: "left", clickCount: 1 });
  await tidur(250);
}
async function seretSentuh(c, a, b) {
  await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a[0], y: a[1] }] });
  for (let i = 1; i <= 8; i++) { await c.kirim("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a[0] + ((b[0] - a[0]) * i) / 8, y: a[1] + ((b[1] - a[1]) * i) / 8 }] }); await tidur(20); }
  await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await tidur(300);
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
const sensor = (p, i = 0) => p.dok(`d.halaman[${i}].tempelan.filter(t=>t.jenis==='sensor')`);

for (const [judul, opsi, hp] of [["PC 1366x860", { port: 9411, lebar: 1366, tinggi: 860 }, false], ["HP 390x844", { port: 9412, lebar: 390, tinggi: 844, hp: true }, true]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);
  const seret = hp ? seretSentuh : seretMouse;
  await c.ev(`window.__lunpia.tampil('beranda')`);
  cek("Beranda punya kartu Sensor Permanen, Watermark, Standarkan Ukuran, dan Metadata", await c.ev(`['sensor','watermark','ukuran','metadata'].every(a=>!!document.querySelector('[data-aksi-cepat="'+a+'"]'))`));
  await p.bukaDokumen("Rahasia.pdf");
  cek("tombol Sensor ada di bilah alat dan aktif", await c.ev(`!!document.querySelector('[data-aksi="sensor"]') && !document.querySelector('[data-aksi="sensor"]').disabled`));
  await c.klik('[data-aksi="sensor"]');
  cek("mode sensor menyala: bilah muncul, tombol tertekan", await c.ev(`!document.querySelector('[data-bilah="sensor"]').hidden && document.querySelector('[data-aksi="sensor"]').getAttribute('aria-pressed')==='true' && document.querySelector('.ruang').classList.contains('sensor-aktif')`));
  await tampilkan(c, 0, 342);
  // seret melingkupi baris NIK (di halaman: x 50..440, y 322..362)
  await seret(c, await keLayar(c, 0, 50, 322), await keLayar(c, 0, 440, 362));
  let t = await sensor(p);
  cek("satu kotak sensor dibuat sesuai seretan", t.length === 1 && dekat(t[0].u * 595, 50, 3) && dekat((t[0].u + t[0].w) * 595, 440, 3) && dekat(t[0].v * 842, 322, 3) && dekat((t[0].v + t[0].h) * 842, 362, 3), JSON.stringify(t));
  cek("kotak tampak hitam pekat di layar", await c.ev(`(function(){var e=document.querySelector('.ruang .lembar .tempel.sensor'); if(!e) return false; var s=getComputedStyle(e); return s.backgroundColor==='rgb(0, 0, 0)' && s.opacity==='1';})()`));
  cek("riwayat mencatat Sensor Permanen", await p.dok(`d.log.some(l=>l.action==='Sensor Permanen')`));
  // goresan kecil (ketukan) tidak membuat kotak
  await seret(c, await keLayar(c, 0, 300, 700), await keLayar(c, 0, 301, 701));
  cek("ketukan kecil tidak membuat kotak baru", (await sensor(p)).length === 1);
  // ketuk kotak yang ada: terpilih, mode berhenti, bilah hanya berisi Hapus
  await seret(c, await keLayar(c, 0, 240, 342), await keLayar(c, 0, 241, 342));
  cek("ketuk kotak: terpilih dan mode sensor berhenti", await c.ev(`!!document.querySelector('.tempel.sensor.terpilih') && document.querySelector('[data-bilah="sensor"]').hidden`));
  cek("bilah kotak terpilih hanya punya Hapus (tanpa Salin, Warna, Tebal)", await c.ev(`(function(){var b=document.querySelector('.alat-tempel'); return !!b && !!b.querySelector('[data-tempel-aksi="hapus"]') && !b.querySelector('[data-tempel-aksi="salin"]') && !b.querySelector('[data-ubah]');})()`));
  // ubah ukuran bebas lewat pegangan (lebar dan tinggi tidak harus sebanding)
  const awal = (await sensor(p))[0];
  await c.ev(`document.querySelector('.tempel.sensor.terpilih .pegangan').scrollIntoView({block:'center'})`);
  await tidur(300);
  const peg = await c.ev(`(function(){var e=document.querySelector('.tempel.sensor.terpilih .pegangan').getBoundingClientRect(); return [e.left+e.width/2, e.top+e.height/2];})()`);
  await seret(c, peg, [peg[0] + 20, peg[1] + 30]);
  const besar = (await sensor(p))[0];
  cek("pegangan mengubah lebar dan tinggi secara bebas", besar.w > awal.w + 0.005 && besar.h > awal.h + 0.008 && dekat(besar.h / besar.w, awal.h / awal.w, 1e-6) === false, JSON.stringify({ awal, besar }));
  // hapus lalu urungkan
  await c.klik('.alat-tempel [data-tempel-aksi="hapus"]');
  cek("Hapus menghilangkan kotak", (await sensor(p)).length === 0 && (await c.ev(`document.querySelectorAll('.tempel.sensor').length`)) === 0);
  await c.klik('[data-aksi="urung"]');
  cek("Urungkan mengembalikan kotak", (await sensor(p)).length === 1);
  // tutup halaman 1 juga di bagian kecil lain, supaya ada dua kotak
  await c.klik('[data-aksi="sensor"]');
  await tampilkan(c, 0, 600);
  await seret(c, await keLayar(c, 0, 400, 600), await keLayar(c, 0, 500, 650));
  cek("kotak kedua di halaman yang sama", (await sensor(p)).length === 2);
  await c.klik('[data-bilah="sensor"] [data-sensor="selesai"]');
  cek("Selesai mematikan mode sensor", await c.ev(`document.querySelector('[data-bilah="sensor"]').hidden && !document.querySelector('.ruang').classList.contains('sensor-aktif')`));
  await c.foto(`tes/foto/sensor-${hp ? "hp" : "pc"}.png`);

  // ---- simpan dan periksa ----
  await c.klik('[data-aksi="simpan"]'); await tidur(300);
  cek("ringkasan Simpan tidak berubah (halaman dan tempelan)", /2 halaman/.test(await c.ev(`document.querySelector('dialog[open]').textContent`)));
  await p.tutupDialog();
  const hasil = await simpanPdf(c, p);
  const per = await teksHalaman(hasil);
  cek("PDF: halaman 1 tanpa teks sama sekali (menjadi gambar)", per.length === 2 && per[0].trim() === "", per[0]);
  cek("PDF: halaman 2 tetap berteks", /HALAMAN DUA AMAN/.test(per[1]), per[1]);
  cek("PDF: angka NIK tidak ada di mana pun dalam berkas", (await adaDiBerkas(hasil, RAHASIA)) === null, await adaDiBerkas(hasil, RAHASIA));
  cek("PDF: kata 'Budi' tidak ada di mana pun dalam berkas", (await adaDiBerkas(hasil, "Budi")) === null);
  cek("pembanding: pemindai menemukan teks halaman 2 (pemindai bekerja)", (await adaDiBerkas(hasil, "HALAMAN DUA AMAN")) !== null);
  const g = await piksel(hasil, 1);
  const hitam = kotak(g, gelap, 250);
  cek("PDF: sudut kiri atas kotak sensor tepat di (50, 322)", hitam && dekat(hitam.x0, 50, 3) && dekat(hitam.y0, 322, 3), JSON.stringify(hitam));
  const penuh = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * g.w + x) * 3; if (!gelap(g.data[i], g.data[i + 1], g.data[i + 2])) return false; } return true; };
  cek("PDF: seluruh baris NIK (x 60..430, y 330..355) tertutup hitam", penuh(60, 330, 430, 355));
  cek("PDF: kotak kedua (x 405..495, y 605..645) juga hitam", penuh(405, 605, 495, 645));
  const judulTampak = kotak(g, (r, gg, b) => r < 110 && gg < 110 && b < 110, 0);
  cek("PDF: judul halaman 1 tetap terlihat sebagai gambar", judulTampak && judulTampak.y0 < 80, JSON.stringify(judulTampak));
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
