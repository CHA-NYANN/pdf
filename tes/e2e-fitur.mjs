// Uji ujung-ke-ujung fitur tambahan (paritas LUNPIA 2.x): Berkas ke PDF, nomor bergaya, hapus/pindah/gabung di nomor,
// riwayat perubahan, izin berkas, kompres, simpan sebagai gambar, QR Code, Ekstraksi Data, seret-dan-lepas.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-fitur.mjs [url]
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { unzipSync } from "fflate";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import jsQR from "jsqr";
import { VERSI } from "../src/konfigurasi.js";
import { INFO } from "../src/ui/info.js";
import { bacaSql, tulisSql } from "../src/inti/data.js";
import { bacaKeywords } from "../src/inti/riwayat.js";
import { DIR, hitung, cek, dekat, sama, bukaPdfNode, pdfinfo, tulis, berkasUji, daftarkan, pdfTeks, teksHalaman, bacaHasil, SUNTIK_PC, SUNTIK_HP, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const py = (...a) => execFileSync("python", a, { encoding: "utf8" });

// ---------- berkas uji ----------
py("tes/data/buat-gambar.py", DIR);
const baca = (n) => fs.readFileSync(path.join(DIR, n));
for (const [n, t] of [["exif6.jpg", "image/jpeg"], ["hijau.webp", "image/webp"], ["oranye.bmp", "image/bmp"], ["abu.gif", "image/gif"], ["foto-besar.jpg", "image/jpeg"], ["alfa.png", "image/png"]]) daftarkan(n, baca(n), t);
daftarkan("Contoh.pdf", fs.readFileSync("tes/contoh.pdf"), "application/pdf");
daftarkan("Kedua.pdf", await pdfTeks("KEDUA", 2), "application/pdf");
daftarkan("Pendek.pdf", await pdfTeks("PENDEK", 1), "application/pdf");
daftarkan("Lama.pdf", await pdfTeks("LAMA", 3, { kataKunci: "kata kunci lama LUNPIA_LOG_JSON:" + JSON.stringify([{ timestamp: "2026-03-11 09:15:02", user: "agil", action: "Manual Signature", details: "Page 1" }, { timestamp: "2026-03-11 09:10:44", user: "agil", action: "Rotate Page", details: "Target: all, Angle: 90°" }]) }), "application/pdf");
const teksPanjang = Array.from({ length: 140 }, (_, i) => `Baris ${i + 1}: Balai Besar POM di Semarang — pengujian sampel é ñ ✓ nomor ${i + 1}.`).join("\n");
daftarkan("catatan.txt", Buffer.from(teksPanjang, "utf8"), "text/plain");
daftarkan("latin1.txt", Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x20, 0x6c, 0x61, 0x74, 0x69, 0x6e, 0x31]), "text/plain"); // "café latin1" dalam Windows-1252
daftarkan("ttd.png", await sharp({ create: { width: 300, height: 120, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).png().toBuffer(), "image/png");

// PDF berisi foto besar dan PNG ber-alfa (untuk uji kompres)
async function pdfBesar(enkripsi) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const foto = await d.embedJpg(baca("foto-besar.jpg"));
  const alfa = await d.embedPng(baca("alfa.png"));
  const h1 = d.addPage([595, 842]);
  h1.drawText("TEKS-DAPAT-DICARI halaman satu", { x: 40, y: 800, size: 14, font: f });
  h1.drawImage(foto, { x: 40, y: 380, width: 515, height: 343 });
  const h2 = d.addPage([595, 842]);
  h2.drawText("HALAMAN-DUA", { x: 40, y: 800, size: 14, font: f });
  h2.drawImage(alfa, { x: 40, y: 500, width: 450, height: 300 });
  if (enkripsi) d.encrypt(enkripsi);
  return Buffer.from(await d.save());
}
daftarkan("Besar.pdf", await pdfBesar(), "application/pdf");
daftarkan("BesarSandi.pdf", await pdfBesar({ userPassword: "rahasia", ownerPassword: "pemilik-uji", permissions: { printing: "highResolution", modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } }), "application/pdf");

// SQL dan Excel
const sql1 = `create database lab_uji;\nuse lab_uji;\nCREATE TABLE sampel (\n  id int NOT NULL,\n  nama varchar(50) DEFAULT NULL,\n  catatan text,\n  PRIMARY KEY (id)\n);\nALTER TABLE sampel MODIFY id int NOT NULL AUTO_INCREMENT;\n` +
  Array.from({ length: 3 }, (_, b) => `INSERT INTO sampel VALUES ${Array.from({ length: b === 2 ? 50 : 100 }, (_, i) => { const n = b * 100 + i + 1; return `(${n},'Nama ${n}; uji',${n % 10 === 0 ? "NULL" : `'Catatan \\'${n}\\''`})`; }).join(",\n")};\n`).join("") +
  `CREATE TABLE metode (kode varchar(10), uraian text);\nINSERT INTO metode VALUES ('KCKT','Kromatografi cair'),('GC','Kromatografi gas');\nCREATE TABLE kosong (a int);\n`;
daftarkan("data.sql", Buffer.from(sql1, "utf8"), "application/sql");
daftarkan("data2.sql", Buffer.from(`CREATE TABLE metode (kode varchar(10), uraian text);\nINSERT INTO metode VALUES ('AAS','Spektrometri serapan atom');\nCREATE TABLE baru (x int, y int);\nINSERT INTO baru VALUES (1,2),(3,4);\nCREATE TABLE sampel (id int, lain int);\nINSERT INTO sampel VALUES (1,2);\n`, "utf8"), "application/sql");
daftarkan("uji.xlsx", fs.readFileSync("tes/data/uji-openpyxl.xlsx"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
daftarkan("lama.xls", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), "application/vnd.ms-excel");

const hasilBagian = [];
async function bagian(nama, c, fn) {
  console.log("\n[" + nama + "]");
  try { await fn(); } catch (e) {
    cek(nama + ": langkah uji berjalan sampai selesai", false, String(e.stack).split("\n").slice(0, 3).join(" / "));
    try { await c.foto(`tes/foto/e2e-fitur-gagal-${hasilBagian.length}.png`); } catch (x) { /* abaikan */ }
    try { await c.ev(`document.querySelectorAll('dialog[open] .dialog-x').forEach(x=>x.click()); window.__lunpia.tampil('beranda')`); } catch (x) { /* abaikan */ }
  }
  hasilBagian.push(nama);
}

const antreBuf = (c, nama, buf, tipe) => c.ev(`window.__antrian.push([{nama:${JSON.stringify(nama)},tipe:${JSON.stringify(tipe || "application/octet-stream")},b64:${JSON.stringify(Buffer.from(buf).toString("base64"))}}])`);
const jatuhkan = (c, sel, nama) => c.ev(`(function(){var b=${JSON.stringify(berkasUji[nama][0].toString("base64"))}; var u=Uint8Array.from(atob(b),function(x){return x.charCodeAt(0);}); var dt=new DataTransfer(); dt.items.add(new File([u], ${JSON.stringify(nama)}, {type:${JSON.stringify(berkasUji[nama][1])}})); var t=${sel === "window" ? "document.body" : `document.querySelector(${JSON.stringify(sel)})`}; t.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true})); return true;})()`);
const dekodeQr = async (png) => { const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const r = jsQR(new Uint8ClampedArray(data), info.width, info.height); return r ? r.data : null; };
const rasterBeda = (pdfA, pdfB) => { // selisih rata-rata piksel halaman 1 (0..255) lewat Poppler dan PIL
  for (const x of fs.readdirSync(DIR)) if (x.startsWith("raster_")) fs.unlinkSync(path.join(DIR, x));
  for (const [f, k] of [[pdfA, "a"], [pdfB, "b"]]) execFileSync("pdftoppm", ["-r", "40", "-png", "-f", "1", "-l", "1", ...(f.sandi ? ["-upw", f.sandi] : []), f.jalur, path.join(DIR, "raster_" + k)]);
  const berkas = (k) => fs.readdirSync(DIR).find((x) => x.startsWith("raster_" + k) && x.endsWith(".png"));
  return parseFloat(py("-c", `from PIL import Image, ImageChops; import sys; a=Image.open(r"${path.join(DIR, berkas("a"))}").convert("RGB"); b=Image.open(r"${path.join(DIR, berkas("b"))}").convert("RGB").resize(a.size); d=ImageChops.difference(a,b).convert("L"); print(sum(d.getdata())/(a.size[0]*a.size[1]))`));
};

// =====================================================================================
async function ujiPC() {
  console.log("== PC (1366x860, File System Access) ==");
  const c = await bukaChrome({ lebar: 1366, tinggi: 860, port: 9401 });
  const p = pembantu(c);
  const kunciInfo = new Set();
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: `window.__kunciInfo = new Set(); new MutationObserver(() => document.querySelectorAll('[data-info]').forEach((e) => window.__kunciInfo.add(e.dataset.info))).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-info'] });` });
    await c.buka(URL_APP, 2500);

    await bagian("Beranda", c, async () => {
      cek("Beranda: 5 kategori, 22 kartu, chip kategori untuk lompat", (await c.ev(`document.querySelectorAll('.kategori').length`)) === 5 && (await c.ev(`document.querySelectorAll('.kartu-aksi').length`)) === 22 && (await c.ev(`document.querySelectorAll('.kategori-nav .chip').length`)) === 5);
      await c.ev(`document.getElementById('beranda').scrollTop = 0`);
      await c.klik('.kategori-nav [data-ke="kat-data"]');
      await tidur(700);
      cek("Chip kategori menggulir ke bagian Ekstraksi Data hingga terlihat di layar", (await c.ev(`document.getElementById('beranda').scrollTop`)) > 100 && (await c.ev(`(function(){var t=document.getElementById('kat-data').getBoundingClientRect().top; return t>=0 && t<innerHeight-120;})()`)) === true);
      await c.ev(`document.getElementById('beranda').scrollTop = 0`);
      await c.foto("tes/foto/e2e-fitur-beranda.png");
      cek("Hanya satu bilah gulir di Beranda (halaman tidak ikut menggulir)", (await c.ev(`document.documentElement.scrollHeight <= document.documentElement.clientHeight`)) === true, await c.ev(`document.documentElement.scrollHeight+'/'+document.documentElement.clientHeight`));
    });

    await bagian("Berkas ke PDF (gambar + teks)", c, async () => {
      await p.antre("exif6.jpg", "hijau.webp", "oranye.bmp", "abu.gif", "ttd.png", "catatan.txt", "latin1.txt");
      await c.klik('[data-aksi-cepat="berkaspdf"]');
      await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-gabung li').length===7`, 6000, "7 berkas di daftar");
      await c.foto("tes/foto/e2e-fitur-berkaspdf.png");
      await p.tombolDialog("Buat PDF");
      await p.tunggu(`!document.getElementById('editorWadah').hidden && window.__lunpia.dok && window.__lunpia.dok.jumlah>=8 && document.querySelectorAll('.lembar.siap').length>=1`, 15000, "PDF jadi");
      const n0 = await p.jumlahSimpan();
      await c.klik('[data-aksi="simpan"]');
      await p.tombolDialog("Simpan");
      const [s] = await p.ambilSimpan(n0);
      const bytes = Buffer.from(s.b64, "base64");
      const hal = await bacaHasil(bytes);
      const tegak = (h) => dekat(h.lebar, 595, 1), datar = (h) => dekat(h.lebar, 842, 1);
      const rasio = (h) => (h.gambar[0].w * h.lebar) / (h.gambar[0].h * h.tinggi);
      cek("EXIF: JPEG berarah 6 ditegakkan (halaman tegak, gambar 600x800)", tegak(hal[0]) && dekat(rasio(hal[0]), 0.75, 0.02), [hal[0].lebar, rasio(hal[0])]);
      cek("WEBP 400x300 menjadi halaman mendatar", datar(hal[1]) && dekat(rasio(hal[1]), 4 / 3, 0.02), [hal[1].lebar, hal[1].gambar]);
      cek("BMP 300x400 menjadi halaman tegak", tegak(hal[2]) && dekat(rasio(hal[2]), 0.75, 0.02));
      cek("GIF 320x240 menjadi halaman mendatar", datar(hal[3]) && dekat(rasio(hal[3]), 4 / 3, 0.02));
      cek("PNG 300x120 menjadi halaman mendatar tanpa diregangkan", datar(hal[4]) && dekat(rasio(hal[4]), 2.5, 0.02));
      const teks = hal.slice(5).map((h) => h.teks.map((t) => t.s).join(" ")).join(" ");
      cek("Teks 140 baris bersambung beberapa halaman (tidak terpotong); ✓ diganti ? karena huruf PDF standar", hal.length >= 8 && /Baris 1:/.test(teks) && /Baris 140:/.test(teks) && /nomor 140/.test(teks) && /\?/.test(teks), [hal.length, teks.slice(-80)]);
      cek("Berkas teks Windows-1252 terbaca benar ('café')", /café latin1/.test(teks), teks.slice(-40));
      cek("Poppler membaca hasilnya", /Pages:\s+\d+/.test(pdfinfo(tulis("berkaspdf.pdf", bytes))));
      await p.tutupToast();
    });

    await bagian("Nomor halaman bergaya", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.klik('[data-aksi="nomor"]');
      await c.klik('.chip[data-format="{n}"]');
      await p.pilihOpsi("#f-no-gaya", "romawi-kecil");
      await p.pilihOpsi("#f-no-posisi", "tengah-bawah");
      await p.isi("#f-no-halaman", "3-6");
      await c.foto("tes/foto/e2e-fitur-nomor.png");
      await p.tombolDialog("Tambahkan nomor");
      let nomor = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.hal')].sort((a,b)=>a.dataset.urutan-b.dataset.urutan).map(h=>{var n=h.querySelector('.nomor-halaman'); return n?n.textContent:null;}))`));
      cek("Halaman 3-6 bernomor romawi iii, iv, v, vi; halaman 1-2 tanpa nomor", sama(nomor, [null, null, "iii", "iv", "v", "vi"]), nomor);
      await p.tutupToast();
      await c.klik('[data-aksi="nomor"]');
      await p.isi("#f-no-awal", "i");
      await p.tombolDialog("Perbarui");
      nomor = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.nomor-halaman')].map(n=>n.textContent))`));
      cek("Nomor awal 'i': halaman 3 bernomor i, lalu ii, iii, iv", sama(nomor, ["i", "ii", "iii", "iv"]), nomor);
      await p.tutupToast();
      await c.klik('[data-aksi="nomor"]');
      await p.pilihOpsi("#f-no-gaya", "huruf-besar");
      await p.pilihOpsi("#f-no-posisi", "kanan-atas");
      await p.isi("#f-no-awal", "9z");
      await p.tombolDialog("Perbarui");
      cek("Nomor awal tidak sesuai gaya ditolak dengan pesan", /tidak sesuai gaya/.test(await c.ev(`(document.querySelector('dialog[open] .galat')||{}).textContent||''`)));
      await p.isi("#f-no-awal", "C");
      await p.pilihOpsi("#f-no-format", "Lampiran {n} dari {total}");
      await p.tombolDialog("Perbarui");
      nomor = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.nomor-halaman')].map(n=>n.textContent))`));
      cek("Gaya huruf besar, awal C, total ikut gaya: 'Lampiran C dari F'", sama(nomor, ["Lampiran C dari F", "Lampiran D dari F", "Lampiran E dari F", "Lampiran F dari F"]), nomor);
      const n0 = await p.jumlahSimpan();
      await c.klik('[data-aksi="simpan"]');
      await p.tombolDialog("Simpan");
      const [s] = await p.ambilSimpan(n0);
      const t = await teksHalaman(Buffer.from(s.b64, "base64"));
      cek("PDF hasil: nomor huruf pada halaman 3-6 saja, sama dengan di layar", !/Lampiran/.test(t[0]) && !/Lampiran/.test(t[1]) && /Lampiran C dari F/.test(t[2]) && /Lampiran F dari F/.test(t[5]), t.map((x) => /Lampiran [A-Z] dari F/.exec(x)));
      await p.tutupToast();
    });

    await bagian("Hapus, pindah, dan gabung di nomor halaman", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.klik('[data-aksi="hapus"]');
      await c.klik("dialog[open] input[name=mode][value=rentang]");
      await p.isi("#f-hapus-rentang", "2, 4-5");
      await p.tombolDialog("Hapus");
      cek("Hapus rentang '2, 4-5': sisa 3 halaman (sumber 1, 3, 6)", sama(JSON.parse(await p.dok(`JSON.stringify(d.halaman.map(h=>h.indeks+1))`)), [1, 3, 6]));
      cek("Riwayat mencatat 'Hapus Halaman' dengan rincian", (await p.dok(`d.log[0].action + ': ' + d.log[0].details`)) === "Hapus Halaman: Halaman 2, 4-5", await p.dok("d.log[0].details"));
      await c.klik('[data-aksi="urung"]');
      cek("Urungkan memulihkan 6 halaman dan menghapus catatan riwayatnya", (await p.dok("d.jumlah")) === 6 && (await p.dok("d.log.length")) === 0);
      await p.tutupToast();
      await c.klik('[data-aksi="hapus"]');
      await c.klik("dialog[open] input[name=mode][value=rentang]");
      await p.isi("#f-hapus-rentang", "1-6");
      await p.tombolDialog("Hapus");
      cek("Menghapus semua halaman ditolak", /minimal satu/.test(await c.ev(`(document.querySelector('dialog[open] .galat')||{}).textContent||''`)));
      await p.tombolDialog("Batal");
      await c.klik('.hal[data-urutan="0"] [data-hal="pindah"]');
      await p.isi("#f-pindah", "4");
      await p.tombolDialog("Pindahkan");
      cek("Pindah halaman 1 ke posisi 4", sama(JSON.parse(await p.dok(`JSON.stringify(d.halaman.map(h=>h.indeks+1))`)), [2, 3, 4, 1, 5, 6]));
      cek("Riwayat: 'Pindah Halaman'", (await p.dok("d.log[0].action")) === "Pindah Halaman");
      await p.tutupToast();
      await p.antre("Kedua.pdf");
      await c.klik('[data-aksi="gabung"]');
      await p.tunggu(`!!document.querySelector('dialog[open] #f-gabung-nomor')`, 5000, "dialog gabung");
      await p.isi("#f-gabung-nomor", "2");
      await p.tombolDialog("Gabungkan");
      await p.tunggu(`window.__lunpia.dok.jumlah===8`, 8000, "gabung selesai");
      const urut = await p.dok(`d.halaman.map(h=>d.sumber.get(h.sumber).nama.slice(0,3)+(h.indeks+1)).join(',')`);
      cek("Gabung di halaman nomor 2: Kedua masuk sebagai halaman 2-3, halaman lama bergeser", urut === "uji2,Ked1,Ked2,uji3,uji4,uji1,uji5,uji6" || /^[^,]+,Ked1,Ked2,/.test(urut), urut);
      await p.tutupToast();
    });

    await bagian("Riwayat perubahan di dalam PDF", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.ev(`localStorage.removeItem('lunpia.petugas')`);
      await p.dok("(d.putarHalaman([0,1],90), 1)");
      await c.klik('.hal[data-urutan="0"] .hal-label');
      await c.klik('[data-aksi="teks"]');
      await tidur(200);
      await c.ketik("Diperiksa Penguji");
      await c.klik('.hal[data-urutan="0"] .hal-label');
      await c.klik('[data-aksi="riwayat"]');
      await p.tunggu(`!document.querySelector('.panel-riwayat').hidden`, 3000, "panel riwayat");
      const aksi = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.riwayat-aksi')].map(x=>x.textContent))`));
      cek("Panel Riwayat menampilkan tindakan terbaru di atas", sama(aksi, ["Tambah Teks", "Putar Halaman"]), aksi);
      cek("Nama petugas belum diisi ditandai", /nama diisi saat menyimpan/.test(await c.ev(`document.querySelector('.riwayat-user').innerHTML`)));
      await c.foto("tes/foto/e2e-fitur-riwayat.png");
      await p.isi("[data-petugas]", "Sari Wulandari");
      await c.klik('[data-aksi="simpan"]');
      cek("Kolom nama petugas di dialog Simpan terisi dari panel", (await c.ev(`document.querySelector('#f-simpan-petugas').value`)) === "Sari Wulandari");
      const n0 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s] = await p.ambilSimpan(n0);
      const bytes = Buffer.from(s.b64, "base64");
      const d = await bukaPdfNode(bytes);
      const kk = bacaKeywords((await d.getMetadata()).info.Keywords);
      cek("Riwayat ikut tersimpan di PDF (Keywords, format LUNPIA 2.x) atas nama petugas", sama(kk.log.map((l) => l.action + "/" + l.user), ["Tambah Teks/Sari Wulandari", "Putar Halaman/Sari Wulandari"]), kk.log);
      cek("Rincian riwayat benar", kk.log[1].details === "Halaman 1-2, +90°" && kk.log[0].details === "Halaman 1", kk.log.map((l) => l.details));
      await p.tutupToast();
      // buka lagi berkas hasil: riwayat terbaca kembali
      await antreBuf(c, "Hasil.pdf", bytes, "application/pdf");
      await c.klik('[data-aksi="buka"]');
      await p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.nama==='Hasil.pdf' && document.querySelectorAll('.lembar.siap').length>=1`, 10000, "buka lagi");
      cek("Dibuka lagi: riwayat lama terbaca (2 baris)", (await p.dok("d.log.length")) === 2);
      await p.dok("(d.pindahHalaman(2,0), 1)");
      await c.klik('[data-aksi="riwayat"]');
      const lagi = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.riwayat-aksi')].map(x=>x.textContent))`));
      cek("Riwayat lama + tindakan baru tampil bersama", sama(lagi, ["Pindah Halaman", "Tambah Teks", "Putar Halaman"]), lagi);
      await c.klik('[data-riwayat="tutup"]');
      await p.tutupToast();
      // berkas buatan LUNPIA 2.x
      await p.bukaDokumen("Lama.pdf");
      const lama = await p.dok(`JSON.stringify(d.log.map(l=>l.action+'/'+l.user)) + '|' + d.kataKunci`);
      cek("Berkas buatan LUNPIA 2.x: riwayatnya terbaca dan Keywords asli dipertahankan", lama === '["Manual Signature/agil","Rotate Page/agil"]|kata kunci lama ', lama);
      // simpan tanpa riwayat
      await c.klik('[data-aksi="simpan"]');
      await c.klik("#f-simpan-riwayat");
      const n1 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s2] = await p.ambilSimpan(n1);
      const k2 = (await (await bukaPdfNode(Buffer.from(s2.b64, "base64"))).getMetadata()).info.Keywords || "";
      cek("Simpan dengan 'catat riwayat' dimatikan: riwayat tidak ikut, Keywords asli tetap", k2.trim() === "kata kunci lama", k2);
      await p.tutupToast();
    });

    await bagian("Izin berkas (kunci pemilik)", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.klik('[data-aksi="kunci"]');
      await c.klik("#f-kunci-salin");
      await p.tombolDialog("Lanjut simpan");
      const n0 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s] = await p.ambilSimpan(n0);
      const bytes = Buffer.from(s.b64, "base64");
      daftarkan("Terkunci.pdf", bytes, "application/pdf");
      cek("Riwayat memuat 'Lock Document (Read-Only)' di berkas terkunci", /Lock Document/.test(await (async () => { const m = (await (await bukaPdfNode(bytes)).getMetadata()).info.Keywords || ""; return m; })()));
      await p.tutupToast();
      await p.bukaDokumen("Terkunci.pdf");
      cek("Banner izin terbatas tampil", (await c.ev(`!document.querySelector('.banner-izin').hidden`)) === true);
      const mati = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.bilah-alat .alat')].filter(b=>b.disabled).map(b=>b.dataset.aksi))`));
      cek("Tombol pengubah dinonaktifkan (putar, pisah, gabung, hapus, nomor, tanda tangan, teks, gambar, password, kunci)", ["putar", "pisah", "gabung", "hapus", "nomor", "ttd", "ttdotomatis", "teks", "gambar", "sandi", "kunci"].every((a) => mati.includes(a)) && !mati.includes("simpan") && !mati.includes("riwayat"), mati);
      cek("Tombol per halaman (pindah/putar/hapus) nonaktif", (await c.ev(`[...document.querySelectorAll('.hal-tombol [data-hal]')].every(b=>b.disabled)`)) === true);
      await c.foto("tes/foto/e2e-fitur-izin.png");
      await c.klik('[data-izin="lihat"]');
      await p.tunggu(`!!document.querySelector('dialog[open] .daftar-izin')`, 3000, "dialog izin");
      const izin = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.izin-baris')].map(l=>l.querySelector('span').textContent+':'+(l.classList.contains('ya')?'ya':'tidak')))`));
      cek("Daftar izin: cetak boleh, salin dan ubah isi tidak", izin.includes("Mencetak:ya") && izin.includes("Menyalin isi:tidak") && izin.includes("Mengubah isi:tidak"), izin);
      await p.tombolDialog("Tutup");
      await p.antre("Kedua.pdf", "Terkunci.pdf");
      await c.ev(`window.__lunpia.tampil('beranda')`);
      await c.klik('[data-aksi-cepat="gabung"]');
      await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-gabung li').length===2`, 5000, "daftar gabung");
      await p.tombolDialog("Gabungkan");
      await p.tunggu(`/dikunci pemiliknya/.test([...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' '))`, 6000, "penolakan gabung");
      cek("Menggabung berkas terkunci ditolak dengan penjelasan", true);
      await p.tutupToast();
      // kompres berkas terkunci
      await p.antre("Terkunci.pdf");
      await c.klik('[data-aksi-cepat="kompres"]');
      await c.klik(".kompres-zona");
      await p.tunggu(`!!document.querySelector('dialog[open] .galat:not([hidden])')`, 5000, "penolakan kompres");
      cek("Kompres berkas terkunci ditolak", /dikunci pemiliknya/.test(await c.ev(`document.querySelector('dialog[open] .galat').textContent`)));
      await p.tombolDialog("Tutup");
    });

    await bagian("Password: hanya mengatur pembukaan (izin penuh)", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.klik('[data-aksi="sandi"]');
      await p.isi("#f-pw-1", "uji1234");
      await p.isi("#f-pw-2", "uji1234");
      await p.tombolDialog("Lanjut simpan");
      const n0 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s] = await p.ambilSimpan(n0);
      const bytes = Buffer.from(s.b64, "base64");
      const f = tulis("Sandi.pdf", bytes);
      cek("PDF berpassword: boleh dicetak, disalin, dan diubah setelah dibuka dengan sandinya (bukan terkunci total)", /print:yes copy:yes change:yes/.test(pdfinfo(f, ["-upw", "uji1234"])), pdfinfo(f, ["-upw", "uji1234"]).split("\n").find((x) => /Encrypted/.test(x)));
      await p.tutupToast();
      await antreBuf(c, "Sandi.pdf", bytes, "application/pdf");
      await c.klik('[data-aksi="buka"]');
      await p.tunggu(`!!document.querySelector('#f-buka-pw')`, 6000, "minta sandi");
      await p.isi("#f-buka-pw", "uji1234");
      await p.tombolDialog("Buka");
      await p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.nama==='Sandi.pdf' && document.querySelectorAll('.lembar.siap').length>=1`, 8000, "dibuka dengan sandi");
      cek("Dibuka lagi dengan sandi: tanpa banner izin dan semua alat aktif", (await c.ev(`document.querySelector('.banner-izin').hidden`)) === true && (await c.ev(`[...document.querySelectorAll('.bilah-alat .alat')].filter(b=>b.disabled && !['urung','ulang'].includes(b.dataset.aksi)).length`)) === 0);
      await p.tutupToast();
    });

    await bagian("Kompres PDF", c, async () => {
      const asli = tulis("Besar.pdf", berkasUji["Besar.pdf"][0]);
      await c.ev(`window.__lunpia.tampil('beranda')`);
      await p.antre("Besar.pdf");
      await c.klik('[data-aksi-cepat="kompres"]');
      await c.klik(".kompres-zona");
      await p.tunggu(`document.querySelector('.kompres-nama').textContent==='Besar.pdf'`, 8000, "berkas dipilih");
      await p.tunggu(`!!document.querySelector('.kompres-gambar')`, 5000, "pratinjau");
      await c.klik('input[name=tingkat][value=extreme]');
      await c.foto("tes/foto/e2e-fitur-kompres.png");
      const n0 = await p.jumlahSimpan();
      await p.tombolDialog("Kompres dan simpan");
      const [s] = await p.ambilSimpan(n0);
      await p.tombolDialog("Selesai"); // dialog tetap terbuka menampilkan panel hasil
      const bytes = Buffer.from(s.b64, "base64");
      const hasil = tulis("Besar_kecil.pdf", bytes);
      const lama = berkasUji["Besar.pdf"][0].length;
      cek(`Kompres maksimal: ${(lama / 1e6).toFixed(1)} MB → ${(bytes.length / 1e6).toFixed(2)} MB (kurang dari 20% ukuran asli)`, bytes.length < lama * 0.2, [lama, bytes.length]);
      cek("Nama hasil berakhiran _LUNPIA_Compressed.pdf", s.nama === "Besar_LUNPIA_Compressed.pdf", s.nama);
      const t = await teksHalaman(bytes);
      cek("Teks tetap bisa dicari setelah dikompres", /TEKS-DAPAT-DICARI/.test(t[0]) && /HALAMAN-DUA/.test(t[1]), t);
      cek("Poppler membaca hasilnya (2 halaman)", /Pages:\s+2/.test(pdfinfo(hasil)), pdfinfo(hasil).slice(0, 200));
      const beda = rasterBeda({ jalur: asli }, { jalur: hasil });
      cek(`Tampilan halaman 1 tetap mirip aslinya (selisih piksel ${beda.toFixed(1)}/255)`, beda < 12, beda);
      await p.tunggu(`/berkurang \\d+%/.test([...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' '))`, 6000, "pesan hasil");
      cek("Pesan hasil menyebut persentase pengurangan", true);
      await p.tutupToast();
      // kompres ringan: file lebih besar dari mode maksimal
      await p.antre("Besar.pdf");
      await c.klik('[data-aksi-cepat="kompres"]');
      await c.klik(".kompres-zona");
      await p.tunggu(`document.querySelector('.kompres-nama').textContent==='Besar.pdf'`, 8000, "berkas dipilih lagi");
      await c.klik('input[name=tingkat][value=less]');
      const n1 = await p.jumlahSimpan();
      await p.tombolDialog("Kompres dan simpan");
      const [s2] = await p.ambilSimpan(n1);
      await p.tombolDialog("Selesai"); // dialog tetap terbuka menampilkan panel hasil
      const ringan = Buffer.from(s2.b64, "base64");
      cek("Kompres ringan lebih besar dari maksimal tetapi tetap lebih kecil dari asli", ringan.length > bytes.length && ringan.length < lama, [bytes.length, ringan.length, lama]);
      await p.tutupToast();
      // PDF bersandi: minta sandi, hasil tetap bersandi
      await p.antre("BesarSandi.pdf");
      await c.klik('[data-aksi-cepat="kompres"]');
      await c.klik(".kompres-zona");
      await p.tunggu(`!!document.querySelector('#f-buka-pw')`, 6000, "minta sandi");
      await p.isi("#f-buka-pw", "rahasia");
      await p.tombolDialog("Buka");
      await p.tunggu(`document.querySelector('.kompres-nama').textContent==='BesarSandi.pdf'`, 8000, "berkas bersandi dipilih");
      await c.klik('input[name=tingkat][value=recommended]');
      const n2 = await p.jumlahSimpan();
      await p.tombolDialog("Kompres dan simpan");
      const [s3] = await p.ambilSimpan(n2);
      await p.tombolDialog("Selesai"); // dialog tetap terbuka menampilkan panel hasil
      const sandi = tulis("BesarSandi_kecil.pdf", Buffer.from(s3.b64, "base64"));
      cek("PDF bersandi: hasil tetap meminta sandi, terbuka dengan sandi aslinya, dan lebih kecil", /Incorrect password|Command Line Error|GALAT/i.test(pdfinfo(sandi)) && /Pages:\s+2/.test(pdfinfo(sandi, ["-upw", "rahasia"])) && /print:yes copy:yes change:yes/.test(pdfinfo(sandi, ["-upw", "rahasia"])) && Buffer.from(s3.b64, "base64").length < berkasUji["BesarSandi.pdf"][0].length * 0.5, pdfinfo(sandi).slice(0, 120));
      await p.tutupToast();
      // kompres lewat dialog Simpan dari penyunting
      await p.bukaDokumen("Besar.pdf");
      await c.klik('[data-aksi="simpan"]');
      await p.pilihOpsi("#f-simpan-kompres", "extreme");
      const n3 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s4] = await p.ambilSimpan(n3);
      cek("Opsi kompres di dialog Simpan: hasil jauh lebih kecil", Buffer.from(s4.b64, "base64").length < lama * 0.35, Buffer.from(s4.b64, "base64").length);
      await p.tutupToast();
    });

    await bagian("Simpan sebagai gambar", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.klik('[data-aksi="simpan"]');
      await c.klik("dialog[open] input[name=fmt][value=png]");
      cek("Memilih PNG mengubah ekstensi nama dan menyembunyikan opsi PDF", (await c.ev(`document.querySelector('#f-simpan-nama').value`)).endsWith(".png") && (await c.ev(`document.querySelector('.pdf-saja').hidden`)) === true);
      const n0 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s] = await p.ambilSimpan(n0);
      cek("Dokumen 6 halaman menjadi satu berkas ZIP", s.nama.endsWith(".zip"), s.nama);
      const isi = unzipSync(new Uint8Array(Buffer.from(s.b64, "base64")));
      const nama = Object.keys(isi).sort();
      cek("ZIP berisi 6 PNG bernomor urut", nama.length === 6 && nama.every((n) => /^Halaman_\d\.png$/.test(n)) && isi[nama[0]][0] === 0x89, nama);
      const g = await sharp(Buffer.from(isi[nama[0]])).metadata();
      cek("Resolusi 3x (halaman A4 → 1785 x 2526)", g.width === 1785 && g.height === 2526, [g.width, g.height]);
      await p.tutupToast();
      await p.bukaDokumen("Pendek.pdf");
      await c.klik('[data-aksi="simpan"]');
      await c.klik("dialog[open] input[name=fmt][value=jpg]");
      const n1 = await p.jumlahSimpan();
      await p.tombolDialog("Simpan");
      const [s2] = await p.ambilSimpan(n1);
      const jb = Buffer.from(s2.b64, "base64");
      cek("Dokumen satu halaman menjadi satu berkas JPG (bukan ZIP)", s2.nama.endsWith(".jpg") && jb[0] === 0xff && jb[1] === 0xd8, s2.nama);
      await p.tutupToast();
    });

    await bagian("QR Code: membuat dan memindai", c, async () => {
      const isiQr = "https://pom.go.id/uji?nama=Café ✓&x=1";
      await c.ev(`window.__lunpia.tampil('beranda')`);
      const hasil = {};
      for (const jenis of ["logo", "polos"]) {
        await c.klik('[data-aksi-cepat="qrbuat"]');
        await p.isi("#f-qr-isi", isiQr);
        if (jenis === "polos") await c.klik("input[name=qr-jenis][value=polos]");
        await p.tunggu(`!!document.querySelector('.qr-hasil img')`, 5000, "pratinjau QR");
        if (jenis === "logo") await c.foto("tes/foto/e2e-fitur-qr.png");
        const n0 = await p.jumlahSimpan();
        await p.tombolDialog("Simpan PNG");
        const [s] = await p.ambilSimpan(n0);
        const png = Buffer.from(s.b64, "base64");
        hasil[jenis] = png;
        const dim = await sharp(png).metadata();
        cek(`QR ${jenis}: PNG kotak, terbaca kembali oleh pemindai independen (jsQR) dengan isi yang sama`, dim.width === dim.height && (await dekodeQr(png)) === isiQr, [dim.width, await dekodeQr(png)]);
        cek(`QR ${jenis}: nama berkas QR_..._LUNPIA.png`, /^QR_https___pom_go_id_uj_LUNPIA\.png$/.test(s.nama), s.nama);
        await p.tutupToast();
      }
      cek("QR dengan logo berbeda dari yang polos (logo tergambar)", Buffer.compare(hasil.logo, hasil.polos) !== 0);
      daftarkan("qr-logo.png", hasil.logo, "image/png");
      daftarkan("qr-polos.png", hasil.polos, "image/png");
      daftarkan("bukan-qr.png", await sharp({ create: { width: 300, height: 300, channels: 3, background: { r: 120, g: 160, b: 200 } } }).png().toBuffer(), "image/png");
      // terlalu panjang
      await c.klik('[data-aksi-cepat="qrbuat"]');
      await p.isi("#f-qr-isi", "x".repeat(4000));
      await p.tunggu(`!document.querySelector('dialog[open] .galat').hidden`, 5000, "pesan terlalu panjang");
      cek("Tulisan terlalu panjang diberi pesan jelas", /terlalu panjang/.test(await c.ev(`document.querySelector('dialog[open] .galat').textContent`)));
      await p.tombolDialog("Tutup");
      // memindai: pilih berkas, tempel, seret
      await c.klik('[data-aksi-cepat="qrpindai"]');
      await p.antre("qr-logo.png");
      await c.klik(".dropzone");
      await p.tunggu(`document.querySelector('#f-qr-hasil').value.length>0 && !/Memindai/.test(document.querySelector('#f-qr-hasil').value)`, 8000, "hasil pindai");
      cek("Pindai dari berkas: isi terbaca persis, tombol Buka tautan aktif", (await c.ev(`document.querySelector('#f-qr-hasil').value`)) === isiQr && (await c.ev(`document.querySelector('[data-buka]').disabled`)) === false);
      await c.ev(`(function(){var b=${JSON.stringify(berkasUji["bukan-qr.png"][0].toString("base64"))}; var u=Uint8Array.from(atob(b),function(x){return x.charCodeAt(0);}); var dt=new DataTransfer(); dt.items.add(new File([u],'x.png',{type:'image/png'})); document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));})()`);
      await p.tunggu(`/Tidak ada QR Code/.test(document.querySelector('#f-qr-hasil').value)`.replace("document.querySelector('#f-qr-hasil').value", "document.querySelector('#f-qr-hasil').value"), 6000, "hasil gambar tanpa QR");
      cek("Tempel (Ctrl+V) gambar tanpa QR: pesan 'Tidak ada QR Code', tombol Buka tautan mati", (await c.ev(`document.querySelector('[data-buka]').disabled`)) === true);
      await c.ev(`(function(){var b=${JSON.stringify(berkasUji["qr-polos.png"][0].toString("base64"))}; var u=Uint8Array.from(atob(b),function(x){return x.charCodeAt(0);}); var dt=new DataTransfer(); dt.items.add(new File([u],'q.png',{type:'image/png'})); document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));})()`);
      await p.tunggu(`document.querySelector('#f-qr-hasil').value===${JSON.stringify(isiQr)}`, 6000, "tempel QR polos");
      cek("Tempel (Ctrl+V) gambar QR polos terbaca", true);
      await jatuhkan(c, ".dropzone", "qr-logo.png");
      await tidur(1200);
      cek("Seret-lepas gambar ke kotak pindai terbaca", (await c.ev(`document.querySelector('#f-qr-hasil').value`)) === isiQr);
      await p.tombolDialog("Tutup");
    });

    await bagian("Ekstraksi Data", c, async () => {
      await c.ev(`window.__lunpia.tampil('beranda')`);
      await p.antre("data.sql");
      await c.klik('[data-aksi-cepat="data"]');
      await p.tunggu(`document.querySelectorAll('.data-tab-btn').length===3`, 8000, "3 tabel");
      const tab = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.data-tab-btn')].map(b=>b.querySelector('.data-tab-nama').textContent+':'+b.querySelector('small').textContent))`));
      cek("Tiga tabel terbaca, urut abjad, dengan jumlah baris", sama(tab, ["kosong:0", "metode:2", "sampel:250"]), tab);
      await c.klik('.data-tab-btn:nth-child(3)');
      cek("Tabel 250 baris: dipaginasi 100 baris per halaman", (await c.ev(`document.querySelectorAll('.data-tabel tbody tr').length`)) === 100 && /1–100 dari 250/.test(await c.ev(`document.querySelector('.data-info-halaman').textContent`)));
      await c.klik('[data-aksi-data="berikutnya"]');
      cek("Halaman berikutnya: baris 101–200", /101–200 dari 250/.test(await c.ev(`document.querySelector('.data-info-halaman').textContent`)) && (await c.ev(`document.querySelector('.data-tabel tbody tr td').textContent`)) === "101");
      cek("Titik koma di dalam teks tidak memotong data ('Nama 101; uji')", (await c.ev(`document.querySelector('.data-tabel tbody tr:first-child td:nth-child(2)').textContent`)) === "Nama 101; uji");
      cek("Nilai NULL ditandai", (await c.ev(`document.querySelectorAll('.data-tabel .null-val').length`)) > 0);
      await p.isi("[data-cari]", "Nama 77");
      cek("Pencarian menyaring baris ('Nama 77' → 1 baris, kembali ke halaman 1)", (await c.ev(`document.querySelectorAll('.data-tabel tbody tr').length`)) === 1 && /1 dari 250 baris/.test(await c.ev(`document.querySelector('.badge-baris').textContent`)), await c.ev(`document.querySelector('.badge-baris').textContent`));
      await c.foto("tes/foto/e2e-fitur-data.png");
      await c.ev(`(function(){var i=document.querySelector('[data-cari]'); i.value=''; i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      // ekspor satu tabel ke SQL
      let n0 = await p.jumlahSimpan();
      await c.klik('details.menu:nth-of-type(1) summary');
      await c.klik('[data-aksi-data="ekspor-sql"]');
      let [s] = await p.ambilSimpan(n0);
      cek("Ekspor tabel ke SQL: nama sampel_Export.sql", s.nama === "sampel_Export.sql", s.nama);
      const kembali = bacaSql(Buffer.from(s.b64, "base64").toString("utf8"));
      const asal = bacaSql(sql1).tabel.find((t) => t.nama === "sampel");
      cek("Isi ekspor SQL dibaca ulang = tabel asal (250 baris, NULL, tanda kutip, titik koma)", kembali.namaDb === "lab_uji" && kembali.tabel.length === 1 && sama(kembali.tabel[0].baris, asal.baris), [kembali.namaDb, kembali.tabel[0] && kembali.tabel[0].baris.length]);
      // ekspor semua ke Excel, diperiksa openpyxl
      n0 = await p.jumlahSimpan();
      await c.klik('details.menu:nth-of-type(2) summary');
      await c.klik('[data-aksi-data="semua-xlsx"]');
      [s] = await p.ambilSimpan(n0);
      const fx = tulis("semua.xlsx", Buffer.from(s.b64, "base64"));
      const py2 = JSON.parse(py("tes/data/buat-xlsx.py", "baca", fx));
      cek("Ekspor semua ke Excel: 3 lembar; lembar sampel 251 baris (judul + 250) dibaca openpyxl", sama(Object.keys(py2), ["kosong", "metode", "sampel"]) && py2.sampel.length === 251 && py2.sampel[0].join("|") === "id|nama|catatan" && py2.metode[1][1] === "Kromatografi cair", [Object.keys(py2), py2.sampel && py2.sampel.length]);
      // import
      await p.antre("data2.sql");
      await c.klik('[data-aksi-data="impor"]');
      await p.tunggu(`!!document.querySelector('dialog[open]')`, 6000, "dialog hasil import");
      cek("Import: kolom 'sampel' berbeda ditolak (dijelaskan di dialog)", /sampel/.test(await c.ev(`document.querySelector('dialog[open] .dialog-isi').textContent`)));
      await p.tombolDialog("Mengerti");
      const tab2 = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.data-tab-btn')].map(b=>b.querySelector('.data-tab-nama').textContent+':'+b.querySelector('small').textContent+(b.querySelector('.pil-baru')?':NEW':'')))`));
      cek("Import: 'metode' ditambah 1 baris, tabel 'baru' ditambahkan dengan tanda NEW, 'sampel' tetap 250", sama(tab2, ["baru:2:NEW", "kosong:0", "metode:3", "sampel:250"]), tab2);
      // kosongkan
      await c.klik('.data-tab-btn:nth-child(4)');
      await c.klik('[data-aksi-data="kosongkan"]');
      await p.tombolDialog("Kosongkan");
      cek("Kosongkan tabel: 0 baris, struktur tetap", (await c.ev(`document.querySelector('.badge-baris').textContent`)) === "0 baris" && (await c.ev(`document.querySelectorAll('.data-tabel th').length`)) === 3);
      // Excel
      await p.antre("uji.xlsx");
      await c.klik('[data-data="buka"]');
      await p.tunggu(`document.querySelectorAll('.data-tab-btn').length===3`, 8000, "excel terbaca");
      const xl = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.data-tab-btn .data-tab-nama')].map(x=>x.textContent))`));
      cek("Excel (.xlsx dari openpyxl) terbaca: 3 lembar", sama(xl, ["Kolom Lebih", "Sampel Uji", "Tersembunyi"]), xl);
      await c.klik('.data-tab-btn:nth-child(2)');
      cek("Tanggal Excel tampil sebagai teks tanggal (2026-03-11)", /2026-03-11/.test(await c.ev(`document.querySelector('.data-tabel tbody').textContent`)));
      await p.antre("lama.xls");
      await c.klik('[data-data="buka"]');
      await p.tunggu(`!!document.querySelector('dialog[open]')`, 6000, "dialog .xls");
      cek("Berkas .xls lama: pesan jelas agar disimpan sebagai .xlsx", /\.xlsx/.test(await c.ev(`document.querySelector('dialog[open] .dialog-isi').textContent`)));
      await p.tombolDialog("Mengerti");
      await c.klik('[data-data="beranda"]');
      cek("Kembali ke Beranda dari Ekstraksi Data", (await c.ev(`!document.getElementById('beranda').hidden`)) === true);
    });

    await bagian("Seret dan lepas berkas ke jendela", c, async () => {
      await c.ev(`window.__lunpia.tampil('beranda')`);
      await jatuhkan(c, "window", "uji.xlsx");
      await p.tunggu(`!document.getElementById('dataWadah').hidden && document.querySelectorAll('.data-tab-btn').length===3`, 8000, "Excel dijatuhkan");
      cek("Menyeret .xlsx membuka Ekstraksi Data", true);
      await c.ev(`window.__lunpia.tampil('beranda')`);
      await jatuhkan(c, "window", "hijau.webp");
      await p.tunggu(`!!document.querySelector('dialog[open] .daftar-gabung')`, 6000, "dialog berkas ke PDF");
      cek("Menyeret gambar membuka dialog Berkas ke PDF dengan berkas itu", (await c.ev(`document.querySelectorAll('dialog[open] .daftar-gabung li').length`)) === 1);
      await p.tombolDialog("Batal");
      await jatuhkan(c, "window", "Kedua.pdf");
      await p.tunggu(`!document.getElementById('editorWadah').hidden && window.__lunpia.dok && window.__lunpia.dok.nama==='Kedua.pdf'`, 8000, "PDF dijatuhkan");
      cek("Menyeret PDF membuka penyunting", true);
      await p.tutupToast();
    });

    await bagian("Alat geser (tangan) dan zoom 1:1", c, async () => {
      await p.bukaDokumen("Contoh.pdf");
      await c.klik('[data-zoom="besar"]');
      await c.klik('[data-zoom="besar"]');
      await c.klik('[data-zoom="seratus"]');
      cek("Tombol 1:1 mengembalikan zoom 100%", (await c.ev(`document.querySelector('.zoom-angka').textContent`)) === "100%");
      await c.klik('[data-zoom="geser"]');
      cek("Alat geser menyala (aria-pressed)", (await c.ev(`document.querySelector('[data-zoom="geser"]').getAttribute('aria-pressed')`)) === "true" && (await c.ev(`document.querySelector('.ruang').classList.contains('geser')`)) === true);
      const t0 = await c.ev(`document.querySelector('.ruang').scrollTop`);
      await c.seret(600, 500, 600, 250);
      const t1 = await c.ev(`document.querySelector('.ruang').scrollTop`);
      cek("Menyeret dengan mouse menggeser halaman ke bawah", t1 > t0 + 150, [t0, t1]);
      await c.klik('[data-zoom="geser"]');
      cek("Alat geser bisa dimatikan", (await c.ev(`document.querySelector('[data-zoom="geser"]').getAttribute('aria-pressed')`)) === "false");
    });

    await bagian("Berkas yang dipilih ternyata bukan PDF", c, async () => {
      await c.ev(`window.__lunpia.tampil('beranda')`);
      const kasus = [
        ["foto.pdf", baca("exif6.jpg"), /gambar JPG/],
        ["kosong.pdf", Buffer.alloc(0), /kosong/],
        ["laporan.pdf", Buffer.from("<!DOCTYPE html><html><body>Masuk dulu</body></html>"), /halaman web/],
        ["dokumen.pdf", Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0, 0]), /Office|ZIP/],
        ["terpotong.pdf", berkasUji["Contoh.pdf"][0].subarray(0, 300), /rusak|terpotong/],
      ];
      for (const [nama, isi, pola] of kasus) {
        await antreBuf(c, nama, isi, "application/pdf");
        await c.klik('[data-aksi-cepat="buka"]');
        await p.tunggu(`!!document.querySelector('dialog[open] .dialog-isi')`, 6000, "pesan untuk " + nama);
        const teks = await c.ev(`document.querySelector('dialog[open] .dialog-isi').textContent`);
        cek(`Berkas ${nama}: pesan menjelaskan jenis sebenarnya`, pola.test(teks) && (nama.startsWith("terpotong") || teks.includes(nama.startsWith("kosong") ? "0 B" : nama)), teks.slice(0, 160));
        await p.tombolDialog("Mengerti");
      }
      cek("Setelah semua pesan itu, aplikasi tetap berjalan di Beranda", (await c.ev(`!document.getElementById('beranda').hidden`)) === true);
    });

    await bagian("Pengaturan (roda gigi)", c, async () => {
      await c.ev(`window.__lunpia.tampil('beranda'); localStorage.removeItem('lunpia.tema'); localStorage.removeItem('lunpia.tombolI')`);
      await c.buka(URL_APP, 2000);
      cek("Pojok kanan atas hanya berisi ikon pengaturan (tema dan tombol pasang tidak lagi di luar)", (await c.ev(`document.querySelectorAll('.kepala-aplikasi [data-pengaturan]').length`)) === 1 && (await c.ev(`document.querySelectorAll('.kepala-aplikasi .pilih-tema').length`)) === 0 && (await c.ev(`document.querySelectorAll('[data-pasang]').length`)) === 0);
      cek("Footer memuat identitas Balai Besar POM di Semarang dan versi (permintaan mentor 2026-12-14)", (await c.ev(`document.querySelector('.kaki-instansi').textContent.trim() + '|' + document.querySelector('.kaki-versi').textContent.trim()`)) === "Balai Besar POM di Semarang|LUNPIA v" + VERSI, await c.ev(`document.querySelector('.kaki-aplikasi').textContent.trim()`));
      await c.klik("[data-pengaturan]");
      await p.tunggu(`!!document.querySelector('dialog[open] .pengaturan-bagian')`, 4000, "dialog pengaturan");
      await c.foto("tes/foto/e2e-fitur-pengaturan.png");
      cek("Pengaturan memuat tombol pasang: Chrome/Edge, Windows, Android", (await c.ev(`[...document.querySelectorAll('dialog[open] [data-pasang]')].map(b=>b.dataset.pasang).join()`)) === "peramban,windows,android,iphone");
      await c.klik('dialog[open] [data-pasang="iphone"]');
      await p.tunggu(`!!document.querySelector('.qr-iphone img')`, 6000, "petunjuk iPhone");
      cek("Unduh untuk iPhone = petunjuk Tambah ke Layar Utama + QR alamat situs (dari PC)", /Layar Utama/.test(await c.ev(`[...document.querySelectorAll('dialog[open]')].pop().textContent`)));
      await p.tombolDialog("Mengerti");
      await c.klik('dialog[open] [data-tema-pilih="gelap"]');
      cek("Tema Gelap dipasang dari pengaturan", (await c.ev(`document.documentElement.dataset.tema`)) === "gelap");
      const tampilI = () => c.ev(`[...document.querySelectorAll('.info-btn')].filter(b=>b.getClientRects().length>0).length`);
      cek("Tombol i tampil secara bawaan", (await tampilI()) > 5, await tampilI());
      await c.klik("dialog[open] [data-saklar-i]");
      cek("Mematikan saklar tombol penjelasan menyembunyikan semua tombol i", (await tampilI()) === 0, await tampilI());
      await p.tombolDialog("Selesai");
      await c.buka(URL_APP, 2500);
      cek("Pilihan tema dan tombol i bertahan setelah halaman dimuat ulang", (await c.ev(`document.documentElement.dataset.tema`)) === "gelap" && (await tampilI()) === 0);
      await c.klik("[data-pengaturan]");
      await p.tunggu(`!!document.querySelector('dialog[open] [data-saklar-i]')`, 4000, "pengaturan lagi");
      cek("Saklar tombol i di pengaturan mencerminkan pilihan tersimpan (mati)", (await c.ev(`document.querySelector('dialog[open] [data-saklar-i]').checked`)) === false);
      await c.klik("dialog[open] [data-saklar-i]");
      await c.klik('dialog[open] [data-tema-pilih="terang"]');
      cek("Menyalakan lagi: tombol i muncul dan tema kembali Terang", (await tampilI()) > 5 && (await c.ev(`document.documentElement.dataset.tema`)) === "terang");
      await p.tombolDialog("Selesai");
      await p.bukaDokumen("Pendek.pdf");
      cek("Bilah status penyunting tanpa tulisan 'Balai Besar POM di Semarang'", !/Balai Besar/.test(await c.ev(`document.querySelector('.bilah-status').textContent`)));
      await c.ev(`window.__lunpia.tampil('beranda')`);
    });

    await bagian("Tombol i", c, async () => {
      await c.ev(`window.__lunpia.tampil('beranda')`);
      cek("Tombol Panduan sudah dihapus (penjelasan ada di tombol i)", (await c.ev(`!document.querySelector('[data-panduan]')`)) === true);
      cek("Tombol Pilih berkas dan tombol pasang di footer tanpa tombol i", (await c.ev(`!document.querySelector('.sambutan .info-btn') && !document.querySelector('.kaki-aplikasi .info-btn')`)) === true);
      const dilihat = JSON.parse(await c.ev(`JSON.stringify([...window.__kunciInfo])`));
      const hilang = dilihat.filter((k) => !INFO[k]);
      cek(`Semua ${dilihat.length} kunci tombol i yang tampil selama uji punya penjelasan`, hilang.length === 0, hilang);
    });

    cek("Tidak ada galat JavaScript (PC)", c.galat.length === 0, c.galat);
    const konsolAneh = c.konsol.filter((x) => !/Berkas Excel lama|PDF ini rusak atau terpotong/.test(x)); // satu-satunya galat yang memang disengaja diuji (.xls)
    cek("Tidak ada pesan galat/peringatan di konsol selain yang disengaja (PC)", konsolAneh.length === 0, konsolAneh);
  } finally { c.tutup(); }
}

// =====================================================================================
async function ujiKamera() {
  console.log("\n== Kamera (kamera palsu Chrome memutar QR Code) ==");
  const qr = path.join(DIR, "qr-polos.png");
  const mj = path.join(DIR, "qr.mjpeg");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", qr, "-t", "3", "-r", "10", "-vf", "scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:white,format=yuvj420p", "-f", "mjpeg", mj]);
  const c = await bukaChrome({ lebar: 1366, tinggi: 860, port: 9402, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-video-capture=" + mj.replace(/\\/g, "/")] });
  const p = pembantu(c);
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
    await c.buka(URL_APP, 2500);
    await bagian("Pindai QR dengan kamera", c, async () => {
      await c.klik('[data-aksi-cepat="qrpindai"]');
      await c.klik("[data-kamera]");
      await p.tunggu(`document.querySelector('#f-qr-hasil').value.startsWith('https://pom.go.id')`, 15000, "hasil kamera");
      cek("Kamera memindai QR Code otomatis dan hasilnya benar", (await c.ev(`document.querySelector('#f-qr-hasil').value`)) === "https://pom.go.id/uji?nama=Café ✓&x=1");
      cek("Pratinjau kamera ditutup setelah QR terbaca", (await c.ev(`document.querySelector('.kamera-kotak').hidden`)) === true);
      await p.tombolDialog("Tutup");
    });
    cek("Tidak ada galat JavaScript (kamera)", c.galat.length === 0, c.galat);
  } finally { c.tutup(); }
}

// =====================================================================================
async function ujiHP() {
  console.log("\n== HP (390x844, sentuh) ==");
  const c = await bukaChrome({ lebar: 390, tinggi: 844, hp: true, port: 9403 });
  const p = pembantu(c);
  const ketuk = async (sel) => {
    const r = await c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:'center', inline:'center'}); var b=e.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2];})()`);
    if (!r) throw new Error("elemen tidak ada: " + sel);
    await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r[0], y: r[1] }] });
    await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await tidur(300);
  };
  const lebar = () => c.ev(`document.documentElement.scrollWidth`);
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC }); // pemilih berkas dipalsukan agar berkas uji bisa dipilih
    await c.buka(URL_APP, 2500);
    await bagian("Tampilan HP", c, async () => {
      cek("Beranda HP tidak melebar ke samping", (await lebar()) <= 390);
      cek("HP: chip kategori yang bisa digeser disembunyikan, diganti navigasi bawah berisi ikon saja", (await c.ev(`getComputedStyle(document.querySelector('.kategori-nav')).display`)) === "none" && (await c.ev(`getComputedStyle(document.querySelector('.nav-bawah')).display`)) === "flex" && (await c.ev(`[...document.querySelectorAll('.nav-bawah button')].every(b=>b.textContent.trim()==='' && b.querySelector('svg') && b.getAttribute('aria-label'))`)) === true && (await c.ev(`document.querySelectorAll('.nav-bawah button').length`)) === 5);
      const dasar = await c.ev(`(function(){var b=document.querySelector('.nav-bawah').getBoundingClientRect(); return [b.bottom, innerHeight];})()`);
      cek("HP: navigasi bawah menempel di dasar layar", Math.abs(dasar[0] - dasar[1]) <= 1, dasar);
      await ketuk('.nav-bawah [data-ke="kat-qr"]');
      await tidur(900);
      cek("HP: mengetuk ikon QR menggulir ke bagian QR Code (terlihat) dan hanya ikon itu yang menyala", (await c.ev(`(function(){var t=document.getElementById('kat-qr').getBoundingClientRect().top; return t>=0 && t<innerHeight-120;})()`)) === true && (await c.ev(`[...document.querySelectorAll('.nav-bawah button.aktif')].map(b=>b.dataset.ke).join()`)) === "kat-qr", await c.ev(`JSON.stringify({top: document.getElementById('kat-qr').getBoundingClientRect().top, aktif: [...document.querySelectorAll('.nav-bawah button.aktif')].map(b=>b.dataset.ke), st: document.getElementById('beranda').scrollTop})`));
      await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 300 }] });
      await c.kirim("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200, y: 200 }] });
      await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await tidur(500);
      await c.ev(`document.getElementById('beranda').scrollTop = 0`);
      await tidur(300);
      cek("HP: setelah pengguna menggulir sendiri, ikon kembali mengikuti posisi (paling atas = Konversi)", (await c.ev(`[...document.querySelectorAll('.nav-bawah button.aktif')].map(b=>b.dataset.ke).join()`)) === "kat-konversi");
      await c.foto("tes/foto/e2e-fitur-hp-navbawah.png");
      await c.ev(`document.getElementById('beranda').scrollTop = 0`);
      await c.foto("tes/foto/e2e-fitur-hp-beranda.png");
      await p.antre("data.sql");
      await ketuk('[data-aksi-cepat="data"]');
      await p.tunggu(`document.querySelectorAll('.data-tab-btn').length===3`, 8000, "data HP");
      await ketuk('.data-tab-btn:nth-child(3)');
      cek("Ekstraksi Data di HP: tidak melebar ke samping, tabel bisa digulir mendatar di dalam kotaknya", (await lebar()) <= 390 && (await c.ev(`document.querySelector('.data-tabel-wadah').scrollWidth >= document.querySelector('.data-tabel-wadah').clientWidth`)) === true);
      await c.foto("tes/foto/e2e-fitur-hp-data.png");
      await ketuk('[data-data="beranda"]');
      await ketuk('[data-aksi-cepat="qrbuat"]');
      await p.isi("#f-qr-isi", "https://pom.go.id");
      await p.tunggu(`!!document.querySelector('.qr-hasil img')`, 5000, "QR HP");
      const kotak = JSON.parse(await c.ev(`JSON.stringify((function(){var b=document.querySelector('dialog[open]').getBoundingClientRect(); return [b.left,b.right,b.top,b.bottom];})())`));
      cek("Dialog QR di HP muat di layar", kotak[0] >= 0 && kotak[1] <= 390 && kotak[3] <= 844, kotak);
      await c.foto("tes/foto/e2e-fitur-hp-qr.png");
      await p.tombolDialog("Tutup");
      await p.antre("Besar.pdf");
      await ketuk('[data-aksi-cepat="kompres"]');
      await ketuk(".kompres-zona");
      await p.tunggu(`document.querySelector('.kompres-nama').textContent==='Besar.pdf'`, 10000, "kompres HP");
      const kd = JSON.parse(await c.ev(`JSON.stringify((function(){var b=document.querySelector('dialog[open]').getBoundingClientRect(); return [b.left,b.right,b.bottom];})())`));
      cek("Dialog Kompres di HP muat di layar dan hanya satu kolom", kd[0] >= 0 && kd[1] <= 390 && kd[2] <= 844, kd);
      await c.foto("tes/foto/e2e-fitur-hp-kompres.png");
      await p.tombolDialog("Tutup");
      await p.bukaDokumen("Contoh.pdf");
      await ketuk('[data-aksi="riwayat"]');
      await p.tunggu(`!document.querySelector('.panel-riwayat').hidden`, 3000, "riwayat HP");
      const pr = JSON.parse(await c.ev(`JSON.stringify((function(){var b=document.querySelector('.panel-riwayat').getBoundingClientRect(); return [b.left,b.right];})())`));
      cek("Panel Riwayat di HP selebar layar", pr[0] >= 0 && pr[1] <= 390, pr);
      await c.foto("tes/foto/e2e-fitur-hp-riwayat.png");
      cek("Penyunting di HP tidak melebar ke samping", (await lebar()) <= 390);
    });
    cek("Tidak ada galat JavaScript (HP)", c.galat.length === 0, c.galat);
    cek("Tidak ada pesan galat/peringatan di konsol (HP)", c.konsol.length === 0, c.konsol);
  } finally { c.tutup(); }
}

const cuma = process.argv[3];
if (!cuma || cuma === "pc") await ujiPC();
if (!cuma || cuma === "kamera") await ujiKamera();
if (!cuma || cuma === "hp") await ujiHP();
console.log(`\n${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
