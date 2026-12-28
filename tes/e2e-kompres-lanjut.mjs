// Uji Kompres PDF: ukuran sasaran, mode Selektif, dan panel "Lanjutkan ke alat lain" di Chrome sungguhan (PC dan HP).
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-kompres-lanjut.mjs [url]
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import crypto from "crypto";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, daftarkan, tulis, teksHalaman, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");

// dua halaman, masing-masing berisi foto "derau" 1600 x 1200 (sulit dikompres, sengaja berat) + satu logo kecil
async function pdfBerat() {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const derau = async (seed) => { const b = Buffer.alloc(1600 * 1200 * 3); const h = crypto.createHash("sha256").update(String(seed)).digest(); for (let i = 0; i < b.length; i++) b[i] = (h[i % 32] ^ ((i * 2654435761) >>> 24) ^ (i >> 7)) & 255; return sharp(b, { raw: { width: 1600, height: 1200, channels: 3 } }).blur(1.2).jpeg({ quality: 92 }).toBuffer(); };
  for (const [n, seed] of [["SATU", 1], ["DUA", 2]]) {
    const img = await d.embedJpg(await derau(seed));
    const h = d.addPage([595, 842]);
    h.drawText("TEKS-" + n + "-DAPAT-DICARI", { x: 40, y: 800, size: 14, font: f });
    h.drawImage(img, { x: 40, y: 300, width: 515, height: 386 });
  }
  return Buffer.from(await d.save());
}
// berkas teks acak tanpa gambar: tidak ada yang bisa diperkecil oleh kompresor gambar, jadi sasaran kecil mustahil dicapai
async function pdfTeks() {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (let n = 0; n < 40; n++) {
    const h = d.addPage([595, 842]);
    for (let b = 0; b < 40; b++) { const r = crypto.createHash("sha256").update(n + ":" + b).digest("hex") + crypto.createHash("md5").update(b + ":" + n).digest("hex"); h.drawText(r, { x: 20, y: 820 - b * 19, size: 9, font: f }); }
  }
  return Buffer.from(await d.save());
}
const asli = await pdfBerat();
const teksPdf = await pdfTeks();
daftarkan("Teks.pdf", teksPdf, "application/pdf");
daftarkan("Berat.pdf", asli, "application/pdf");
console.log(`berkas uji: ${(asli.length / 1e6).toFixed(2)} MB`);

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
  await p.tunggu(`document.querySelector('.kompres-nama').textContent==='${nama}'`, 8000, "berkas dipilih");
}
async function kompresDanSimpan(c, p) {
  const n = await p.jumlahSimpan();
  await p.tombolDialog("Kompres dan simpan");
  const [s] = await p.ambilSimpan(n);
  return Buffer.from(s.b64, "base64");
}
const toastSemua = (c) => c.ev(`[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ')`);

for (const [judul, opsi] of [["PC 1366x860", { port: 9421, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9422, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);

  // ---- tampilan pilihan ----
  await bukaKompres(c, p);
  cek("ada empat tingkat (Selektif, Ringan, Sedang, Maksimal) dan Sedang terpilih", await c.ev(`[...document.querySelectorAll('input[name=tingkat]')].map(r=>r.value).join()==='selektif,less,recommended,extreme' && document.querySelector('input[name=tingkat]:checked').value==='recommended'`));
  cek("build biasa (tanpa alamat server kompres): pilihan online TIDAK muncul sama sekali", await c.ev(`!document.querySelector('#f-kt-online') && !document.querySelector('.kompres-online')`));
  cek("pilihan ukuran sasaran ada, bawaan 'tidak dibatasi'", await c.ev(`document.querySelector('#f-kt-pilih').value===''`));
  await p.pilihOpsi("#f-kt-pilih", "1000000");
  cek("memilih ukuran sasaran menonaktifkan tingkat dan menampilkan catatan", await c.ev(`[...document.querySelectorAll('input[name=tingkat]')].every(r=>r.disabled) && !document.querySelector('.kt-catatan').hidden && document.querySelector('.kt-kustom').hidden`));
  await p.pilihOpsi("#f-kt-pilih", "kustom");
  cek("'Ukuran lain' menampilkan kolom MB", await c.ev(`!document.querySelector('.kt-kustom').hidden`));
  await p.pilihOpsi("#f-kt-pilih", "");
  cek("kembali ke 'tidak dibatasi' mengaktifkan lagi tingkat", await c.ev(`[...document.querySelectorAll('input[name=tingkat]')].every(r=>!r.disabled)`));
  const dlg = await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); return d.left>=-1 && d.right<=window.innerWidth+1 && d.bottom<=window.innerHeight+1;})()`);
  cek("dialog Kompres muat di layar", dlg);
  await c.foto(`tes/foto/kompres-target-${opsi.hp ? "hp" : "pc"}.png`);

  // ---- mode Selektif ----
  await c.klik('input[name=tingkat][value=selektif]');
  const selektif = await kompresDanSimpan(c, p);
  await p.tombolDialog("Selesai"); await p.tutupToast();
  cek(`Selektif: ${(asli.length / 1e6).toFixed(2)} MB -> ${(selektif.length / 1e6).toFixed(2)} MB (lebih kecil dari asli, tetap terbaca)`, selektif.length < asli.length * 0.9 && /Pages:\s+2/.test(execFileSync("pdfinfo", [tulis("selektif.pdf", selektif)], { encoding: "utf8" })), selektif.length);

  // ---- ukuran sasaran tercapai ----
  await bukaKompres(c, p);
  await p.pilihOpsi("#f-kt-pilih", "1000000");
  const kecil = await kompresDanSimpan(c, p);
  cek(`sasaran 1 MB: hasil ${(kecil.length / 1e6).toFixed(2)} MB <= 1 MB dan jauh lebih kecil dari asli`, kecil.length <= 1000000 && kecil.length < asli.length * 0.5, kecil.length);
  const t = await teksHalaman(kecil);
  cek("teks tetap bisa dicari setelah dikompres", /TEKS-SATU-DAPAT-DICARI/.test(t[0]) && /TEKS-DUA-DAPAT-DICARI/.test(t[1]), t);
  cek("Poppler membaca hasilnya (2 halaman)", /Pages:\s+2/.test(execFileSync("pdfinfo", [tulis("target.pdf", kecil)], { encoding: "utf8" })));
  await tidur(300);
  cek("pesan menyebut ukuran sasaran tercapai", /Ukuran sasaran .* tercapai/.test(await toastSemua(c)), await toastSemua(c));

  // ---- panel hasil dan Lanjutkan ke alat lain ----
  const panel = await c.ev(`(function(){var h=document.querySelector('dialog[open] .hasil-kompres'); if(!h) return null; var k=[...document.querySelectorAll('dialog[open] .dialog-kaki button')]; return {chip:[...h.querySelectorAll('[data-lanjut]')].map(b=>b.dataset.lanjut).join(), teks:h.textContent.replace(/\\s+/g,' '), kaki:k.map(b=>b.textContent+(b.hidden?'(tersembunyi)':'')).join('|'), form: !!document.querySelector('dialog[open] .kompres-zona')};})()`);
  cek("panel hasil tampil menggantikan formulir, dengan ukuran sebelum dan sesudah", panel && !panel.form && /Hasil siap/.test(panel.teks) && /→/.test(panel.teks) && /berkurang \d+%/.test(panel.teks), panel);
  cek("sembilan alat lanjutan ada", panel && panel.chip === "editor,watermark,nomor,ukuran,metadata,sensor,putar,pisah,pdfgambar", panel && panel.chip);
  cek("tombol kaki: Selesai terlihat, tombol Kompres tersembunyi", panel && /Selesai/.test(panel.kaki) && /Kompres dan simpan\(tersembunyi\)/.test(panel.kaki), panel && panel.kaki);
  await c.foto(`tes/foto/kompres-hasil-${opsi.hp ? "hp" : "pc"}.png`);
  const lanjutMuat = await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); var g=[...document.querySelectorAll('dialog[open] [data-lanjut]')].every(b=>{var r=b.getBoundingClientRect(); return r.left>=d.left-1 && r.right<=d.right+1;}); return g && d.right<=window.innerWidth+1;})()`);
  cek("semua tombol lanjutan berada di dalam dialog", lanjutMuat);
  await p.tutupToast();
  await c.klik('dialog[open] [data-lanjut="watermark"]');
  await p.tunggu(`!!document.querySelector('dialog[open] #f-wm-teks')`, 8000, "dialog Watermark terbuka otomatis");
  cek("memilih Watermark membuka hasil di penyunting lalu dialog Watermark", await c.ev(`!document.getElementById('editorWadah').hidden`) && (await p.dok(`d.nama`)) === "Berat_LUNPIA_Compressed.pdf" && (await p.dok(`d.jumlah`)) === 2, await p.dok(`d.nama`));
  cek("dokumen yang dibuka sama persis dengan hasil kompres", await p.dok(`d.sumber.size===1 && [...d.sumber.values()][0].bytes.length`) === kecil.length);
  await p.tombolDialog("Batal");
  await c.ev(`window.__lunpia.dok.adaPerubahan=false`);

  // ---- sasaran yang mustahil (berkas hanya teks) ----
  await bukaKompres(c, p, "Teks.pdf");
  await p.pilihOpsi("#f-kt-pilih", "kustom");
  await p.pilihOpsi("#f-kt-nilai", "0.02");
  const minim = await kompresDanSimpan(c, p);
  await tidur(300);
  const pesan = await toastSemua(c);
  cek(`sasaran mustahil: berkas disimpan juga (${(teksPdf.length / 1e3).toFixed(0)} KB -> ${(minim.length / 1e3).toFixed(0)} KB, tetap > 20 KB)`, minim.length > 20000 && minim.length <= teksPdf.length, minim.length);
  cek("pesan jujur: sasaran belum tercapai dan menyebut berkas tanpa gambar", /belum tercapai/.test(pesan) && /terkecil/.test(pesan) && /tidak berisi gambar/.test(pesan), pesan);
  await p.tombolDialog("Selesai"); await p.tutupToast();

  // ---- sasaran kosong atau terlalu kecil ditolak ----
  await bukaKompres(c, p);
  await p.pilihOpsi("#f-kt-pilih", "kustom");
  await p.pilihOpsi("#f-kt-nilai", "0");
  await p.tombolDialog("Kompres dan simpan").catch(() => {});
  cek("ukuran sasaran 0 ditolak dengan pesan", await c.ev(`!document.querySelector('dialog[open] .galat').hidden && /minimal/.test(document.querySelector('dialog[open] .galat').textContent)`));
  await p.tutupDialog();

  // ---- sasaran sudah terpenuhi ----
  await c.ev(`window.__lunpia.tampil('beranda')`);
  await p.antre("Berat.pdf");
  await c.klik('[data-aksi-cepat="kompres"]');
  await c.klik(".kompres-zona");
  await p.tunggu(`document.querySelector('.kompres-nama').textContent==='Berat.pdf'`, 8000, "berkas dipilih");
  await p.pilihOpsi("#f-kt-pilih", "kustom");
  await p.pilihOpsi("#f-kt-nilai", "50");
  const sama = await kompresDanSimpan(c, p);
  await tidur(300);
  cek("sasaran 50 MB (sudah terpenuhi): berkas disalin apa adanya", sama.length === asli.length && /di bawah ukuran sasaran/.test(await toastSemua(c)), [sama.length, await toastSemua(c)]);
  await p.tombolDialog("Selesai"); await p.tutupToast();
  // ---- kartu "PDF ke Gambar" di Beranda: dialog Simpan langsung berformat gambar, dua halaman menjadi ZIP ----
  await c.ev(`window.__lunpia.tampil('beranda')`);
  await c.ev(`window.__lunpia.dok && (window.__lunpia.dok.adaPerubahan=false)`);
  await p.antre("Berat.pdf");
  await c.klik('[data-aksi-cepat="pdfgambar"]');
  await p.tunggu(`!!document.querySelector('dialog[open] input[name=fmt]')`, 15000, "dialog PDF ke Gambar");
  cek("PDF ke Gambar: dialog berformat JPG, nama _gambar, opsi khusus PDF disembunyikan", await c.ev(`document.querySelector('dialog[open] h2').textContent.startsWith('PDF ke gambar') && document.querySelector('input[name=fmt]:checked').value==='jpg' && /_gambar\\.jpg$/.test(document.querySelector('#f-simpan-nama').value) && [...document.querySelectorAll('dialog[open] .pdf-saja')].every(x=>x.hidden)`));
  const nGbr = await p.jumlahSimpan();
  await p.tombolDialog("Simpan");
  const [zipGbr] = await p.ambilSimpan(nGbr);
  cek("PDF ke Gambar: dua halaman menjadi satu berkas ZIP", /\.zip$/.test(zipGbr.nama) && Buffer.from(zipGbr.b64, "base64").slice(0, 2).toString("latin1") === "PK", zipGbr.nama);
  await p.tutupToast();
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
