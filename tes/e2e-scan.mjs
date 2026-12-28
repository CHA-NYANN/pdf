// Uji Scan ke PDF di Chrome sungguhan (PC dan HP) dengan kamera palsu: ambil foto, galeri, mode tampilan, putar, geser, buang, buat PDF, simpan.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-scan.mjs [url]
import { execFileSync } from "child_process";
import { createRequire } from "module";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, daftarkan, tulis, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");

const URL_APP = process.argv[2] || "http://localhost:4173/";
// foto "kertas" 1200x800 dengan bayangan gelap di kiri dan dua balok teks hitam
{
  const lebar = 1200, tinggi = 800, buf = Buffer.alloc(lebar * tinggi * 3);
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) {
    const o = (y * lebar + x) * 3, v = Math.round(130 + 100 * (x / lebar)); // 130 (bayangan) sampai 230
    buf[o] = v; buf[o + 1] = v; buf[o + 2] = v - 8;
  }
  for (const [x0, y0, w, h] of [[300, 200, 600, 40], [300, 300, 600, 40]]) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const o = (y * lebar + x) * 3; buf[o] = buf[o + 1] = buf[o + 2] = 25; }
  daftarkan("Foto-Kertas.jpg", await sharp(buf, { raw: { width: lebar, height: tinggi, channels: 3 } }).jpeg({ quality: 90 }).toBuffer(), "image/jpeg");
}

async function siapkan(opsi) {
  const c = await bukaChrome({ ...opsi, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const jumlahMini = (c) => c.ev(`document.querySelectorAll('dialog[open] .scan-mini').length`);
// rata-rata kecerahan piksel latar (pojok kiri atas, 10x10) pada gambar mini ke-i
const latar = (c, i) => c.ev(`(function(){var k=document.querySelectorAll('dialog[open] .scan-mini canvas')[${i}]; var d=k.getContext('2d').getImageData(2,2,10,10).data,s=0; for(var j=0;j<d.length;j+=4) s+=(d[j]+d[j+1]+d[j+2])/3; return Math.round(s/(d.length/4));})()`);
const ukuranMini = (c, i) => c.ev(`(function(){var k=document.querySelectorAll('dialog[open] .scan-mini canvas')[${i}]; return [k.width,k.height];})()`);

for (const [judul, opsi] of [["PC 1366x860", { port: 9491, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9492, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);
  await c.ev(`window.__lunpia.tampil('beranda')`);
  cek("Beranda punya kartu Scan ke PDF", await c.ev(`!!document.querySelector('[data-aksi-cepat="scan"]')`));
  await c.klik('[data-aksi-cepat="scan"]');
  await p.tunggu(`!!document.querySelector('dialog[open] .scan-kamera video') && document.querySelector('dialog[open] video').videoWidth>0`, 10000, "kamera palsu menyala");
  cek("kamera palsu menyala dan tombol Ambil foto aktif", await c.ev(`!document.querySelector('dialog[open] [data-ambil]').disabled`));
  cek("dialog muat di layar", await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); return d.left>=-1 && d.right<=innerWidth+1 && d.bottom<=innerHeight+1;})()`));
  // Buat PDF tanpa foto: ditolak
  await p.tombolDialog("Buat PDF");
  cek("tanpa foto: ditolak dengan pesan", await c.ev(`!document.querySelector('dialog[open] .galat').hidden && /minimal satu foto/.test(document.querySelector('dialog[open] .galat').textContent)`));
  // dua foto dari kamera + satu dari galeri
  await c.klik('dialog[open] [data-ambil]'); await tidur(500);
  await c.klik('dialog[open] [data-ambil]'); await tidur(500);
  await p.antre("Foto-Kertas.jpg");
  await c.klik('dialog[open] [data-galeri]');
  await p.tunggu(`document.querySelectorAll('dialog[open] .scan-mini').length===3`, 8000, "tiga gambar mini");
  cek("tiga gambar mini, pesan kosong hilang", (await jumlahMini(c)) === 3 && (await c.ev(`document.querySelector('dialog[open] .scan-kosong').hidden`)));
  // mode Dokumen (bawaan): latar foto kertas (bayangan 130..230) menjadi terang
  const dok = await latar(c, 2);
  cek(`mode Dokumen meratakan latar kertas yang berbayang (kecerahan pojok: ${dok})`, dok >= 235, dok);
  await c.klik('dialog[open] input[name=scanmode][value=warna]'); await tidur(200);
  const warna = await latar(c, 2);
  cek(`mode Warna asli membiarkan bayangan (kecerahan pojok: ${warna})`, warna < 190, warna);
  await c.klik('dialog[open] input[name=scanmode][value=hitamputih]'); await tidur(200);
  const hp = await c.ev(`(function(){var k=document.querySelectorAll('dialog[open] .scan-mini canvas')[2]; var d=k.getContext('2d').getImageData(0,0,k.width,k.height).data, n=0, o=0; for(var j=0;j<d.length;j+=4){ var v=d[j]; if(v<8||v>247) n++; else o++; } return n/(n+o);})()`);
  cek(`mode Hitam putih: hampir semua piksel murni hitam atau putih (${(hp * 100).toFixed(1)}%)`, hp > 0.97, hp);
  await c.klik('dialog[open] input[name=scanmode][value=dokumen]'); await tidur(200);
  // putar gambar mini ke-3: 1200x800 -> berbalik tegak
  const sebelum = await ukuranMini(c, 2);
  await c.klik('dialog[open] [data-putar="2"]'); await tidur(200);
  const sesudah = await ukuranMini(c, 2);
  cek(`putar 90 derajat menukar lebar dan tinggi (${sebelum} -> ${sesudah})`, sebelum[0] > sebelum[1] && sesudah[0] < sesudah[1]);
  // geser foto ke-3 ke depan, lalu urutan: galeri (tegak) di posisi 2
  await c.klik('dialog[open] [data-kiri="2"]'); await tidur(200);
  const u = await ukuranMini(c, 1);
  cek("geser ke depan: foto yang diputar kini nomor 2", u[0] < u[1], u);
  // buang foto ke-1
  await c.klik('dialog[open] [data-buang="0"]'); await tidur(200);
  cek("buang: sisa dua gambar mini bernomor 1 dan 2", (await jumlahMini(c)) === 2 && (await c.ev(`[...document.querySelectorAll('dialog[open] .scan-mini figcaption')].map(x=>x.textContent).join()`)) === "1,2");
  await c.foto(`tes/foto/scan-dialog-${opsi.hp ? "hp" : "pc"}.png`);
  await p.tombolDialog("Buat PDF");
  await p.tunggu(`!document.getElementById('editorWadah').hidden && window.__lunpia.dok && /^Scan_/.test(window.__lunpia.dok.nama) && document.querySelectorAll('.lembar.siap').length>=1`, 15000, "editor terbuka dengan scan");
  cek("kamera dimatikan setelah dialog ditutup", await c.ev(`!document.querySelector('video')`) );
  cek("dokumen punya 2 halaman", (await p.dok(`d.halaman.length`)) === 2);
  await p.tutupToast();
  await c.klik('[data-aksi="simpan"]'); await tidur(300);
  const n = await p.jumlahSimpan();
  await p.tombolDialog("Simpan");
  const [s] = await p.ambilSimpan(n);
  const f = tulis("scan-hasil.pdf", Buffer.from(s.b64, "base64"));
  const info = execFileSync("pdfinfo", [f], { encoding: "utf8" });
  cek("PDF hasil: 2 halaman", /Pages:\s+2/.test(info), info);
  const gambar = execFileSync("pdfimages", ["-list", f], { encoding: "utf8" }).trim().split("\n").slice(2);
  cek("PDF hasil: tiap halaman satu gambar", gambar.length === 2, gambar.join("|"));
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}

// kamera tidak ada: tombol Ambil foto mati, galeri tetap bisa dipakai
{
  console.log("\n[tanpa kamera]");
  const c = await bukaChrome({ port: 9493, lebar: 1366, tinggi: 860 }); // tanpa flag kamera palsu: tidak ada perangkat
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  const p = pembantu(c);
  await c.ev(`window.__lunpia.tampil('beranda')`);
  await c.klik('[data-aksi-cepat="scan"]');
  await p.tunggu(`!!document.querySelector('dialog[open] .scan-pesan') && !document.querySelector('dialog[open] .scan-pesan').hidden`, 8000, "pesan kamera");
  cek("tanpa kamera: pesan jelas dan Ambil foto nonaktif", await c.ev(`document.querySelector('dialog[open] [data-ambil]').disabled && /Dari galeri|izin|Izin|Kamera/.test(document.querySelector('dialog[open] .scan-pesan').textContent)`));
  await p.antre("Foto-Kertas.jpg");
  await c.klik('dialog[open] [data-galeri]');
  await p.tunggu(`document.querySelectorAll('dialog[open] .scan-mini').length===1`, 8000, "galeri tetap jalan");
  cek("galeri tetap berfungsi tanpa kamera", true);
  await p.tutupDialog();
  cek("tanpa galat skrip", c.galat.filter((g) => !/NotFound|Requested device|Permission/.test(g)).length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
