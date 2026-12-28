// Uji "Kompres mendalam (online)" di Chrome sungguhan: kompres-server/ (Ghostscript sungguhan) dijalankan di port 9560.
// Bangun dulu dengan alamat server, lalu bangun ulang tanpa itu setelah selesai:
//   VITE_KOMPRES_URL=http://localhost:9560 npx vite build && npx vite preview --port 4173   lalu:   node tes/e2e-kompres-online.mjs
//   GS_BIN=<jalur gswin64c.exe / gs> bila Ghostscript tidak di lokasi bawaan.   (npx vite build tanpa variabel itu setelahnya)
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import crypto from "crypto";
import fs from "fs";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, daftarkan, tulis, teksHalaman, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";
import { buatServer } from "../kompres-server/server.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const GS = process.env.GS_BIN || "D:/Projek Web Cleo/_scratch/gs/bin/gswin64c.exe";
if (!fs.existsSync(GS)) { console.log("Ghostscript tidak ditemukan: atur GS_BIN"); process.exit(1); }
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");

const derau = async (seed) => { const b = Buffer.alloc(1600 * 1200 * 3); const h = crypto.createHash("sha256").update(String(seed)).digest(); for (let i = 0; i < b.length; i++) b[i] = (h[i % 32] ^ ((i * 2654435761) >>> 24) ^ (i >> 7)) & 255; return sharp(b, { raw: { width: 1600, height: 1200, channels: 3 } }).blur(1.2).jpeg({ quality: 92 }).toBuffer(); };
async function pdfBerat(enkripsi) {
  const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.Helvetica);
  for (const [n, seed] of [["SATU", 1], ["DUA", 2]]) { const h = d.addPage([595, 842]); h.drawText("TEKS-" + n + "-DAPAT-DICARI", { x: 40, y: 800, size: 14, font: f }); h.drawImage(await d.embedJpg(await derau(seed)), { x: 40, y: 300, width: 515, height: 386 }); }
  if (enkripsi) d.encrypt(enkripsi);
  return Buffer.from(await d.save());
}
const asli = await pdfBerat();
daftarkan("Berat.pdf", asli, "application/pdf");
daftarkan("Rahasia.pdf", await pdfBerat({ userPassword: "rahasia", ownerPassword: "pemilik", permissions: { printing: "highResolution", modifying: true, copying: true } }), "application/pdf");

let server = buatServer({ GS_BIN: GS, ALLOWED_ORIGINS: "http://localhost:4173", BATAS_IP: "1000" });
const hidupkan = () => new Promise((r) => { server = buatServer({ GS_BIN: GS, ALLOWED_ORIGINS: "http://localhost:4173", BATAS_IP: "1000" }); server.listen(9560, r); });
await new Promise((r) => server.listen(9560, r));

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
async function bukaKompres(c, p, nama = "Berat.pdf") {
  await c.ev(`window.__lunpia.tampil('beranda')`);
  await p.antre(nama);
  await c.klik('[data-aksi-cepat="kompres"]');
  await c.klik(".kompres-zona");
  if (nama === "Rahasia.pdf") {
    await p.tunggu(`(function(){var d=document.querySelector('dialog[open]:last-of-type h2'); return [...document.querySelectorAll('dialog[open] h2')].some(h=>h.textContent==='Masukkan kata sandi');})()`, 8000, "minta sandi");
    await p.isi("#f-buka-pw", "rahasia");
    await p.tombolDialog("Buka");
  }
  await p.tunggu(`document.querySelector('.kompres-nama').textContent==='${nama}'`, 15000, "berkas dipilih");
}
const toastSemua = (c) => c.ev(`[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ')`);

for (const [judul, opsi] of [["PC 1366x860", { port: 9461, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9462, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  if (!server.listening) await hidupkan();
  const { c, p } = await siapkan(opsi);
  await bukaKompres(c, p);
  cek("pilihan online ada, TIDAK tercentang secara bawaan, dengan peringatan jelas", await c.ev(`(function(){var k=document.querySelector('#f-kt-online'); var f=document.querySelector('.kompres-online'); return !!k && !k.checked && !k.disabled && /dikirim lewat internet/.test(f.textContent) && /rahasia/.test(f.textContent);})()`));
  await c.foto(`tes/foto/kompres-online-${opsi.hp ? "hp" : "pc"}.png`);
  cek("dialog Kompres tetap muat di layar dengan pilihan online", await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); return d.left>=-1 && d.right<=innerWidth+1;})()`));

  // ---- kompres lewat server ----
  await c.klik("#f-kt-online");
  const n = await p.jumlahSimpan();
  await p.tombolDialog("Kompres dan simpan");
  const [s] = await p.ambilSimpan(n);
  const hasil = Buffer.from(s.b64, "base64");
  cek(`online (sedang): ${(asli.length / 1e6).toFixed(2)} MB -> ${(hasil.length / 1e3).toFixed(0)} KB, jauh lebih kecil`, hasil.length < asli.length * 0.4 && hasil.subarray(0, 5).toString() === "%PDF-", hasil.length);
  const info = execFileSync("pdfinfo", [tulis("online.pdf", hasil)], { encoding: "utf8" });
  cek("hasil terbaca Poppler: 2 halaman", /Pages:\s+2/.test(info));
  const t = await teksHalaman(hasil);
  cek("teks tetap bisa dicari", /TEKS-SATU-DAPAT-DICARI/.test(t[0]) && /TEKS-DUA-DAPAT-DICARI/.test(t[1]), t);
  await tidur(300);
  cek("pesan menyebut hasil diproses di server", /diproses di server kompres/.test(await toastSemua(c)), await toastSemua(c));
  cek("panel hasil dengan alat lanjutan tampil", await c.ev(`!!document.querySelector('dialog[open] .hasil-kompres [data-lanjut]')`));
  await p.tombolDialog("Selesai"); await p.tutupToast();

  // ---- ukuran sasaran lewat server ----
  await bukaKompres(c, p);
  await c.klik("#f-kt-online");
  await p.pilihOpsi("#f-kt-pilih", "200000");
  const n2 = await p.jumlahSimpan();
  await p.tombolDialog("Kompres dan simpan");
  const [s2] = await p.ambilSimpan(n2);
  const h2 = Buffer.from(s2.b64, "base64");
  await tidur(300);
  cek(`online + sasaran 200 KB: hasil ${(h2.length / 1e3).toFixed(0)} KB <= 200 KB dan pesan "tercapai"`, h2.length <= 200000 && /tercapai/.test(await toastSemua(c)), [h2.length, await toastSemua(c)]);
  await p.tombolDialog("Selesai"); await p.tutupToast();

  // ---- tanpa centang: tidak ada permintaan ke server ----
  let jumlahServer = 0; server.on("request", () => jumlahServer++);
  await bukaKompres(c, p);
  const n3 = await p.jumlahSimpan();
  await p.tombolDialog("Kompres dan simpan");
  await p.ambilSimpan(n3);
  cek("tanpa mencentang pilihan online, TIDAK ADA permintaan ke server (kompres tetap di perangkat)", jumlahServer === 0, jumlahServer);
  await p.tombolDialog("Selesai"); await p.tutupToast();

  // ---- berkas bersandi: pilihan dimatikan ----
  await bukaKompres(c, p, "Rahasia.pdf");
  cek("berkas bersandi: pilihan online dimatikan dengan penjelasan", await c.ev(`document.querySelector('#f-kt-online').disabled && !document.querySelector('.kt-online-nonaktif').hidden`));
  await p.tutupDialog();

  // ---- server mati: pesan jelas, dialog tetap terbuka, tidak ada berkas tersimpan ----
  await new Promise((r) => server.close(r));
  await bukaKompres(c, p);
  await c.klik("#f-kt-online");
  const n4 = await p.jumlahSimpan();
  await p.tombolDialog("Kompres dan simpan");
  await p.tunggu(`!document.querySelector('dialog[open] .galat').hidden`, 20000, "pesan galat server");
  const g = await c.ev(`document.querySelector('dialog[open] .galat').textContent`);
  cek("server mati: pesan jelas yang menyarankan mematikan pilihan online", /Tidak bisa menghubungi server kompres/.test(g) && /matikan pilihan online/.test(g), g);
  cek("server mati: dialog tetap terbuka, tombol aktif lagi, tidak ada berkas tersimpan", await c.ev(`[...document.querySelectorAll('dialog[open] button')].every(b=>!b.disabled)`) && (await p.jumlahSimpan()) === n4);
  // coba lagi tanpa online di perangkat yang sama (jalur cadangan)
  await c.klik("#f-kt-online");
  await p.tombolDialog("Kompres dan simpan");
  const [s5] = await p.ambilSimpan(n4);
  cek("lalu mematikan pilihan online: kompres di perangkat berhasil", Buffer.from(s5.b64, "base64").length < asli.length);
  await p.tombolDialog("Selesai");
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
if (server.listening) server.close();
process.exit(hitung.gagal ? 1 : 0);
