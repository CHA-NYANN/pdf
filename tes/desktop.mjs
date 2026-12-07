// Uji aplikasi Windows (Electron) sungguhan: node tes/desktop.mjs
// Menjalankan desktop/ dengan PDF sebagai argumen (seperti "Buka dengan LUNPIA"), lalu memeriksa halaman lewat CDP.
// Jendela LUNPIA akan muncul sebentar di layar.
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { execFileSync, spawn } from "child_process";
import { PDFDocument } from "@cantoo/pdf-lib";
import fs from "fs";
import path from "path";

const DESKTOP = path.resolve("desktop");
const EXE = path.join(DESKTOP, "node_modules", "electron", "dist", "electron.exe");
const DIR = path.resolve("tes/tmp-desktop");
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(DIR, "unduhan"), { recursive: true });
execFileSync("node", [path.join(DESKTOP, "siapkan.cjs")], { stdio: "inherit" });
const pdfA = path.join(DIR, "Contoh Desktop.pdf");
fs.copyFileSync("tes/contoh.pdf", pdfA);
const dB = await PDFDocument.create(); dB.addPage([595, 842]); dB.addPage([595, 842]); dB.addPage([595, 842]);
const pdfB = path.join(DIR, "Kedua Desktop.pdf");
fs.writeFileSync(pdfB, await dB.save());

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + JSON.stringify(info).slice(0, 300) : "")); };

// LUNPIA_EXE=rilis/win-unpacked/LUNPIA.exe untuk menguji hasil kemasan; tanpa itu menguji folder desktop/ langsung
const TERKEMAS = process.env.LUNPIA_EXE ? path.resolve(process.env.LUNPIA_EXE) : null;
// folder data sementara, supaya uji tidak menyentuh data LUNPIA milik pengguna PC ini
const PROFIL = "--user-data-dir=" + path.join(DIR, "profil");
const jalankan = (pdf) => (TERKEMAS ? { exe: TERKEMAS, args: [PROFIL, pdf], cwd: path.dirname(TERKEMAS) } : { exe: EXE, args: [DESKTOP, PROFIL, pdf], cwd: DESKTOP });
let c = await bukaChrome({ port: 9381, tanpaEmulasi: true, program: jalankan(pdfA) });
const tunggu = async (expr, ms = 10000) => { const t0 = Date.now(); for (;;) { if (await c.ev(expr).catch(() => false)) return true; if (Date.now() - t0 > ms) return false; await tidur(150); } };
try {
  cek("Aplikasi dimuat dari dalam paket (lunpia://)", await tunggu(`location.href.startsWith('lunpia://app/') && !!window.__lunpia`));
  cek("PDF dari argumen (Buka dengan LUNPIA) langsung terbuka", await tunggu(`!!window.__lunpia.dok && window.__lunpia.dok.nama==='Contoh Desktop.pdf' && window.__lunpia.dok.jumlah===6`));
  cek("Halaman tergambar (pdf.js worker jalan di lunpia://)", await tunggu(`document.querySelectorAll('.lembar.siap').length>=1`));
  c.ev(`document.querySelector('[data-pengaturan]').click()`);
  await tunggu(`!!document.querySelector('dialog[open] .pengaturan-bagian')`);
  cek("Pengaturan di aplikasi Windows: tidak ada tombol pasang/unduh (sudah terpasang)", (await c.ev(`!document.querySelector('dialog[open] [data-pasang]')`)) === true);
  await c.ev(`document.querySelector('dialog[open] .dialog-x').click()`);
  cek("Tanpa service worker", (await c.ev(`!(navigator.serviceWorker && navigator.serviceWorker.controller)`)) === true);

  // simpan lewat jalur unduhan (pemilih simpan Windows tidak bisa diklik otomatis)
  await c.kirim("Page.setDownloadBehavior", { behavior: "allow", downloadPath: path.join(DIR, "unduhan") });
  await c.ev(`delete window.showSaveFilePicker; window.showSaveFilePicker = () => Promise.reject(new Error('uji: pakai unduhan'))`);
  await c.ev(`window.__lunpia.dok.putarHalaman([0], 90)`);
  await c.klik('[data-aksi="simpan"]');
  await tunggu(`!!document.querySelector('dialog[open]')`);
  await c.ev(`[...document.querySelectorAll('dialog[open] .dialog-kaki button')].find(b=>b.textContent==='Simpan').setAttribute('data-uji','s')`);
  await c.klik('[data-uji="s"]');
  let f = null;
  for (let i = 0; i < 60 && !f; i++) { f = fs.readdirSync(path.join(DIR, "unduhan")).find((x) => x.endsWith(".pdf")); if (!f) await tidur(200); }
  if (f) { await tidur(300); const d = await PDFDocument.load(fs.readFileSync(path.join(DIR, "unduhan", f))); cek("Simpan di aplikasi Windows menghasilkan PDF 6 halaman, halaman 1 diputar", d.getPageCount() === 6 && d.getPage(0).getRotation().angle === 90, [f]); }
  else cek("Simpan di aplikasi Windows menghasilkan PDF", false, "tidak ada unduhan");

  // jalankan lagi dengan PDF lain: harus masuk ke jendela yang sudah ada (satu jendela saja)
  const j2 = jalankan(pdfB);
  const kedua = spawn(j2.exe, j2.args, { stdio: "ignore", cwd: j2.cwd });
  cek("Membuka PDF kedua masuk ke jendela yang sama", await tunggu(`window.__lunpia.dok && window.__lunpia.dok.nama==='Kedua Desktop.pdf' && window.__lunpia.dok.jumlah===3`, 15000));
  kedua.kill();
  // fitur baru di dalam aplikasi Windows: nama petugas dari Windows, QR Code dengan logo (aset dimuat dari lunpia://)
  cek("Nama petugas bawaan = nama pengguna Windows", (await c.ev(`window.__lunpia.petugas()`)) === process.env.USERNAME, await c.ev(`window.__lunpia.petugas()`));
  c.ev(`window.__lunpia.alat.qrBuat()`);
  await tunggu(`!!document.querySelector('#f-qr-isi')`);
  await c.ev(`(function(){var i=document.querySelector('#f-qr-isi'); i.value='https://pom.go.id'; i.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  cek("QR Code berlogo dibuat di aplikasi Windows (logo BBPOM termuat)", await tunggu(`(function(){var m=document.querySelector('.qr-hasil img'); return !!m && m.naturalWidth>100;})()`, 8000));
  await c.ev(`document.querySelector('dialog[open] .dialog-x').click()`);
  // tanda tangan tersimpan harus masih ada setelah aplikasi ditutup lalu dibuka lagi
  const bukaTtd = async () => { await c.klik('[data-aksi="ttd"]'); await tunggu(`!!document.querySelector('dialog[open] .pratinjau-ttd')`); await tidur(300); };
  await c.ev(`(async function(){var k=document.createElement('canvas'); k.width=200; k.height=80; var g=k.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,200,80); g.fillStyle='#123'; g.fillRect(30,36,140,8); var b=await new Promise(r=>k.toBlob(r,'image/png')); window.showOpenFilePicker=async()=>[{kind:'file',name:'paraf.png',getFile:async()=>new File([b],'paraf.png',{type:'image/png'})}];})()`);
  await bukaTtd();
  await c.klik("[data-unggah]");
  await tunggu(`!!document.querySelector('.pratinjau-ttd img')`);
  await c.klik("#f-ttd-simpan");
  await c.ev(`[...document.querySelectorAll('dialog[open] .dialog-kaki button')].find(b=>b.textContent==='Tempel').setAttribute('data-uji','t')`);
  await c.klik('[data-uji="t"]');
  await tidur(500);
  c.ev(`window.__lunpia.dok.adaPerubahan=false; setTimeout(()=>window.close(), 50)`).catch(() => {});
  await tidur(2500);
  const galatAwal = c.galat.slice(), konsolAwal = c.konsol.slice();
  c.tutup();
  c = await bukaChrome({ port: 9382, tanpaEmulasi: true, program: jalankan(pdfA) });
  await tunggu(`!!window.__lunpia && !!window.__lunpia.dok && document.querySelectorAll('.lembar.siap').length>=1`);
  await bukaTtd();
  cek("Tanda tangan tersimpan masih ada setelah aplikasi Windows ditutup dan dibuka lagi", (await tunggu(`document.querySelectorAll('dialog[open] [data-simpanan]').length===1`, 5000)) === true);
  await c.ev(`document.querySelector('dialog[open] .dialog-x').click()`);
  c.galat.push(...galatAwal); c.konsol.push(...konsolAwal);
  cek("Tidak ada galat JavaScript", c.galat.length === 0, c.galat);
  cek("Tidak ada pesan galat/peringatan di konsol", c.konsol.length === 0, c.konsol);
} catch (e) { cek("uji berjalan sampai selesai", false, e.message); }
finally { const pid = c.proses.pid; c.tutup(); try { execFileSync("taskkill", ["/F", "/T", "/PID", String(pid)], { stdio: "ignore" }); } catch (e) { /* sudah tertutup */ } }
console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
