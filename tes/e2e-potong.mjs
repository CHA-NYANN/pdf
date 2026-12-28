// Uji Potong Halaman di Chrome sungguhan (PC dan HP): dialog, pratinjau, bayangan di editor, otomatis, simpan, Poppler.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-potong.mjs [url]
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, dekat, daftarkan, tulis, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
{
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const a = d.addPage([400, 600]);
  a.drawRectangle({ x: 100, y: 150, width: 200, height: 300, color: rgb(0.1, 0.1, 0.1) }); // isi: layar x 100..300, atas 150..450
  a.drawText("HALAMAN SATU", { x: 120, y: 420, size: 16, font: f, color: rgb(1, 1, 1) });
  const b = d.addPage([400, 600]);
  b.drawRectangle({ x: 40, y: 100, width: 320, height: 400, color: rgb(0.1, 0.1, 0.1) });
  daftarkan("Scan.pdf", Buffer.from(await d.save()), "application/pdf");
}
const ukuranHal = (bytes) => { const f = tulis("potong-hasil.pdf", bytes); const k = execFileSync("pdfinfo", ["-f", "1", "-l", "9", f], { encoding: "utf8" }); return [...k.matchAll(/^Page\s+\d+ size:\s*([\d.]+) x ([\d.]+) pts/gm)].map((m) => [parseFloat(m[1]), parseFloat(m[2])]); };

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const simpanPdf = async (c, p) => { const n = await p.jumlahSimpan(); await c.klik('[data-aksi="simpan"]'); await tidur(300); await p.tombolDialog("Simpan"); const [s] = await p.ambilSimpan(n); await p.tutupToast(); return Buffer.from(s.b64, "base64"); };
const isiAngka = async (c, id, v) => c.ev(`(function(){var e=document.querySelector('${id}'); e.value='${v}'; e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
const potongDok = (p, i) => p.dok(`d.halaman[${i}].potong || null`);

for (const [judul, opsi] of [["PC 1366x860", { port: 9471, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9472, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);
  await c.ev(`window.__lunpia.tampil('beranda')`);
  cek("Beranda punya kartu Potong Halaman", await c.ev(`!!document.querySelector('[data-aksi-cepat="potong"]')`));
  await p.bukaDokumen("Scan.pdf");
  cek("tombol Potong ada di bilah alat dan aktif", await c.ev(`!!document.querySelector('[data-aksi="potong"]') && !document.querySelector('[data-aksi="potong"]').disabled`));

  // ---- manual ----
  await c.klik('[data-aksi="potong"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-pt-kiri')`, 8000, "dialog Potong");
  cek("dialog Potong muat di layar", await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); return d.left>=-1 && d.right<=innerWidth+1;})()`));
  await p.tunggu(`!!document.querySelector('.pratinjau-potong canvas')`, 8000, "pratinjau");
  await isiAngka(c, "#f-pt-kiri", 10); await isiAngka(c, "#f-pt-atas", 20); await isiAngka(c, "#f-pt-kanan", 10); await isiAngka(c, "#f-pt-bawah", 10);
  const tepi = await c.ev(`(function(){var t=document.querySelector('.pratinjau-potong .potong-tepi'), w=document.querySelector('.pratinjau-potong'); if(!t) return null; var a=t.getBoundingClientRect(), b=w.getBoundingClientRect(); return {l:(a.left-b.left)/b.width, t:(a.top-b.top)/b.height, r:(b.right-a.right)/b.width, b:(b.bottom-a.bottom)/b.height};})()`);
  cek("pratinjau menampilkan area potong sesuai isian (10/20/10/10%)", !!tepi && dekat(tepi.l, 0.1, 0.02) && dekat(tepi.t, 0.2, 0.02) && dekat(tepi.r, 0.1, 0.02) && dekat(tepi.b, 0.1, 0.02), JSON.stringify(tepi));
  await c.foto(`tes/foto/potong-dialog-${opsi.hp ? "hp" : "pc"}.png`);
  await p.tombolDialog("Potong");
  await tidur(500);
  const pt0 = await potongDok(p, 0), pt1 = await potongDok(p, 1);
  cek("semua halaman mendapat potongan 10/20/10/10", pt0 && pt1 && dekat(pt0.l, 0.1, 1e-6) && dekat(pt0.t, 0.2, 1e-6) && dekat(pt1.b, 0.1, 1e-6), JSON.stringify([pt0, pt1]));
  cek("editor menampilkan bayangan area potong di tiap halaman", (await c.ev(`document.querySelectorAll('.ruang .lembar .potong-lapisan').length`)) === 2);
  cek("riwayat mencatat Crop", await p.dok(`d.log.some(l=>l.action==='Crop')`));
  let hasil = await simpanPdf(c, p);
  let u = ukuranHal(hasil);
  cek("PDF: kedua halaman 320 x 420", u.length === 2 && u.every(([w, h]) => dekat(w, 320, 1) && dekat(h, 420, 1)), JSON.stringify(u));

  // ---- urungkan ----
  await c.klik('[data-aksi="urung"]');
  cek("Urungkan menghapus potongan dan bayangannya", !(await potongDok(p, 0)) && (await c.ev(`document.querySelectorAll('.ruang .lembar .potong-lapisan').length`)) === 0);

  // ---- halaman tertentu saja ----
  await c.klik('[data-aksi="potong"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-pt-kiri')`, 8000, "dialog Potong");
  await isiAngka(c, "#f-pt-kiri", 25);
  await isiAngka(c, "#f-pt-hal", "2");
  await p.tombolDialog("Potong");
  await tidur(400);
  cek("rentang '2': hanya halaman 2 yang dipotong", !(await potongDok(p, 0)) && !!(await potongDok(p, 1)));
  await c.klik('[data-aksi="urung"]');

  // ---- salah isi ----
  await c.klik('[data-aksi="potong"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-pt-kiri')`, 8000, "dialog Potong");
  await p.tombolDialog("Potong");
  cek("semua sisi 0: ditolak dengan pesan, dialog tetap terbuka", await c.ev(`!document.querySelector('dialog[open] .galat').hidden && /minimal satu sisi/.test(document.querySelector('dialog[open] .galat').textContent)`));
  await isiAngka(c, "#f-pt-kiri", 10);
  await isiAngka(c, "#f-pt-hal", "9");
  await p.tombolDialog("Potong");
  cek("halaman di luar jangkauan ditolak", await c.ev(`!document.querySelector('dialog[open] .galat').hidden`));
  await p.tutupDialog();

  // ---- otomatis ----
  await c.klik('[data-aksi="potong"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-pt-kiri')`, 8000, "dialog Potong");
  await c.klik('input[name=ptmode][value=otomatis]');
  cek("mode otomatis menampilkan kolom ruang sekeliling dan menyembunyikan sisi manual", await c.ev(`!document.querySelector('.pt-otomatis').hidden && document.querySelector('.pt-manual').hidden`));
  await p.tunggu(`!!document.querySelector('.pratinjau-potong .potong-tepi')`, 8000, "pratinjau otomatis");
  await p.tombolDialog("Potong");
  await tidur(800);
  const a0 = await potongDok(p, 0), a1 = await potongDok(p, 1);
  // halaman 1: isi x 100..300 (25%..75%), atas 150..450 (25%..75%), bantalan 1.5% -> sisi ~23.5%
  cek("otomatis halaman 1: sisi ~23,5% (isi 25%..75% dikurangi bantalan)", a0 && dekat(a0.l, 0.235, 0.012) && dekat(a0.r, 0.235, 0.012) && dekat(a0.t, 0.235, 0.012) && dekat(a0.b, 0.235, 0.012), JSON.stringify(a0));
  cek("otomatis halaman 2: isi 40..360 -> sisi kiri/kanan ~8,5%", a1 && dekat(a1.l, 0.085, 0.012) && dekat(a1.r, 0.085, 0.012), JSON.stringify(a1));
  hasil = await simpanPdf(c, p);
  u = ukuranHal(hasil);
  cek("PDF otomatis: halaman 1 ~212 x 318 (isi 200 x 300 + bantalan), halaman 2 ~332 x 418", u.length === 2 && dekat(u[0][0], 212, 8) && dekat(u[0][1], 318, 8) && dekat(u[1][0], 332, 8) && dekat(u[1][1], 418, 8), JSON.stringify(u));
  // isi hitam harus memenuhi hampir seluruh halaman hasil
  const f = tulis("potong-otomatis.pdf", hasil);
  cek("teks halaman 1 tetap ada setelah dipotong", /HALAMAN SATU/.test(execFileSync("pdftotext", ["-f", "1", "-l", "1", f, "-"], { encoding: "utf8" })));

  // ---- hapus potongan ----
  await c.klik('[data-aksi="potong"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-pt-kiri')`, 8000, "dialog Potong");
  await p.tombolDialog("Hapus potongan");
  await tidur(400);
  cek("Hapus potongan membersihkan semua halaman dan bayangan", !(await potongDok(p, 0)) && !(await potongDok(p, 1)) && (await c.ev(`document.querySelectorAll('.ruang .lembar .potong-lapisan').length`)) === 0);
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
