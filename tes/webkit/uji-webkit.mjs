// Uji di WebKit 26 (mesin yang sama dengan Safari) dengan emulasi iPhone 13: semua fitur utama lewat pemilih berkas dan
// unduhan biasa, persis jalur yang dipakai Safari di iPhone (Safari tidak punya File System Access API).
// CATATAN: ini WebKit sungguhan tetapi bukan perangkat iPhone; kamera, berbagi, dan batas memori iOS tidak teruji di sini.
//   (di folder tes/webkit)  npm install && npx playwright install webkit
//   npm run build && npx vite preview --port 4173   lalu:   node uji-webkit.mjs [url]
import { webkit, devices } from "playwright";
import { execFileSync } from "child_process";
import { unzipSync } from "fflate";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import jsQR from "jsqr";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const aku = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.resolve(aku, "..", "tmp-fitur");
const URL_APP = process.argv[2] || "http://localhost:4173/";
const f = (n) => path.join(FIX, n);
for (const n of ["Besar.pdf", "data.sql", "uji.xlsx", "exif6.jpg", "hijau.webp", "oranye.bmp", "abu.gif", "catatan.txt", "Terkunci.pdf", "ttd.png"]) if (!fs.existsSync(f(n))) { console.error("Berkas uji belum ada: " + n + ". Jalankan dulu: node tes/e2e-fitur.mjs"); process.exit(2); }
const contoh = path.resolve(aku, "..", "contoh.pdf");

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + String(typeof info === "string" ? info : JSON.stringify(info)).slice(0, 400) : "")); };
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const buka = (b) => pdfjs.getDocument({ data: new Uint8Array(b), isEvalSupported: false, verbosity: 0 }).promise;
const info = (berkas, args = []) => { try { return execFileSync("pdfinfo", [...args, berkas], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "GALAT"; } };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

const peramban = await webkit.launch();
const konteks = await peramban.newContext({ ...devices["iPhone 13"], acceptDownloads: true, locale: "id-ID" });
const halaman = await konteks.newPage();
const galat = [], konsol = [];
halaman.on("pageerror", (e) => galat.push(String(e.message || e)));
halaman.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") konsol.push(m.type() + ": " + m.text().slice(0, 200)); });
const p = halaman;

const tunggu = async (fn, arg, ms = 10000) => { await p.waitForFunction(fn, arg, { timeout: ms }); };
const pilihBerkas = async (sel, ...berkas) => { const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.tap(sel)]); await fc.setFiles(berkas); };
const tombolDialog = async (teks) => { await p.waitForSelector("dialog[open]", { timeout: 8000 }); await p.locator("dialog[open] .dialog-kaki button", { hasText: new RegExp("^" + teks + "$") }).last().tap(); };
const unduh = async (aksi) => { const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 40000 }), aksi()]); return { nama: dl.suggestedFilename(), bytes: fs.readFileSync(await dl.path()) }; };
const dok = (expr) => p.evaluate(`(function(){var d=window.__lunpia.dok; return ${expr};})()`);
const bersihkan = () => p.evaluate(`document.querySelectorAll('.toast').forEach(t=>t.remove())`);
const bagian = async (nama, fn) => { console.log("\n[" + nama + "]"); try { await fn(); } catch (e) { cek(nama + ": langkah uji berjalan sampai selesai", false, String(e.message).split("\n")[0]); await p.screenshot({ path: path.join(FIX, "webkit-gagal-" + nama.replace(/\W+/g, "_") + ".png") }).catch(() => {}); await p.evaluate(`document.querySelectorAll('dialog[open] .dialog-x').forEach(x=>x.click()); window.__lunpia && window.__lunpia.tampil('beranda')`).catch(() => {}); } };
async function bukaDokumen(berkas) { await p.evaluate(`window.__lunpia.tampil('beranda')`); await pilihBerkas('[data-aksi-cepat="buka"]', berkas); await tunggu(() => !document.getElementById("editorWadah").hidden && document.querySelectorAll(".lembar.siap").length >= 1, null, 15000); await bersihkan(); }

try {
  await p.goto(URL_APP, { waitUntil: "load" });
  await tidur(2000);

  await bagian("Memuat aplikasi di WebKit", async () => {
    cek("Aplikasi termuat (judul dan kartu aksi)", /LUNPIA/.test(await p.title()) && (await p.locator(".kartu-aksi").count()) === 22);
    cek("Tidak ada File System Access API (jalur pemilih berkas biasa, seperti Safari)", (await p.evaluate(`'showOpenFilePicker' in window`)) === false);
    cek("Navigasi bawah (ikon) tampil di iPhone", (await p.locator(".nav-bawah").isVisible()) && (await p.locator(".kategori-nav").isHidden()));
    cek("Halaman tidak melebar ke samping", (await p.evaluate(`document.documentElement.scrollWidth`)) <= 390);
    await p.screenshot({ path: path.join(FIX, "webkit-beranda.png") });
  });

  await bagian("Pengaturan dan petunjuk iPhone", async () => {
    await p.tap("[data-pengaturan]");
    await p.waitForSelector("dialog[open] .pengaturan-bagian");
    await p.tap('dialog[open] [data-tema-pilih="gelap"]');
    cek("Tema gelap dipasang", (await p.evaluate(`document.documentElement.dataset.tema`)) === "gelap");
    await p.tap('dialog[open] [data-pasang="iphone"]');
    await p.waitForSelector("dialog[open] .langkah-pasang");
    const teks = await p.evaluate(`[...document.querySelectorAll('dialog[open]')].pop().textContent`);
    cek("Petunjuk iPhone: Tambah ke Layar Utama (tanpa QR karena sudah di iPhone)", /Layar Utama/.test(teks) && (await p.locator(".qr-iphone").count()) === 0);
    await p.screenshot({ path: path.join(FIX, "webkit-petunjuk-iphone.png") });
    await tombolDialog("Mengerti");
    await p.tap('dialog[open] [data-tema-pilih="terang"]');
    await tombolDialog("Selesai");
  });

  await bagian("Buka, putar, nomor, tanda tangan, simpan", async () => {
    await bukaDokumen(contoh);
    cek("PDF 6 halaman terbuka dan tergambar", (await dok("d.jumlah")) === 6 && (await p.locator(".lembar.siap").count()) >= 1);
    await p.tap('[data-aksi="putar"]');
    await p.fill("#f-putar-hal", "2");
    await tombolDialog("Putar");
    cek("Putar halaman 2", (await dok("d.halaman[1].putar")) === 90);
    await p.tap('[data-aksi="nomor"]');
    await p.tap('.chip[data-format="{n} / {total}"]');
    await tombolDialog("Tambahkan nomor");
    cek("Nomor halaman tampil", (await p.locator(".nomor-halaman").count()) >= 1);
    await bersihkan();
    await p.tap('[data-aksi="ttd"]');
    await pilihBerkas("[data-unggah]", f("ttd.png"));
    await p.waitForSelector(".pratinjau-ttd img");
    await tombolDialog("Tempel");
    cek("Tanda tangan tertempel", (await dok("d.halaman[0].tempelan.length")) === 1);
    await bersihkan();
    await p.tap('[data-aksi="simpan"]');
    await p.waitForSelector("#f-simpan-nama");
    const { nama, bytes } = await unduh(() => tombolDialog("Simpan"));
    const pdf = await buka(bytes);
    cek("Simpan mengunduh PDF (6 halaman) bernama _sign.pdf", pdf.numPages === 6 && /_sign\.pdf$/.test(nama), [nama, pdf.numPages]);
    const berkas = path.join(FIX, "webkit-hasil.pdf"); fs.writeFileSync(berkas, bytes);
    cek("Poppler membaca hasilnya", /Pages:\s+6/.test(info(berkas)));
    await bersihkan();
  });

  await bagian("Berkas ke PDF (EXIF, WEBP, BMP, GIF, teks)", async () => {
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false`);
    await p.evaluate(`window.__lunpia.tampil('beranda')`);
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.tap('[data-aksi-cepat="berkaspdf"]')]);
    await fc.setFiles([f("exif6.jpg"), f("hijau.webp"), f("oranye.bmp"), f("abu.gif"), f("catatan.txt")]);
    await p.waitForSelector("dialog[open] .daftar-gabung li");
    cek("5 berkas masuk daftar", (await p.locator("dialog[open] .daftar-gabung li").count()) === 5);
    await tombolDialog("Buat PDF");
    await tunggu(() => window.__lunpia.dok && window.__lunpia.dok.jumlah >= 5, null, 20000);
    await bersihkan();
    await p.tap('[data-aksi="simpan"]');
    await p.waitForSelector("#f-simpan-nama");
    const { bytes } = await unduh(() => tombolDialog("Simpan"));
    const pdf = await buka(bytes);
    const h1 = await pdf.getPage(1), h2 = await pdf.getPage(2);
    const v1 = h1.getViewport({ scale: 1 }), v2 = h2.getViewport({ scale: 1 });
    cek("Foto ber-EXIF ditegakkan: halaman 1 tegak, WEBP mendatar", Math.round(v1.width) === 595 && Math.round(v2.width) === 842, [v1.width, v2.width]);
    const t = (await (await pdf.getPage(pdf.numPages)).getTextContent()).items.map((x) => x.str).join(" ");
    cek("Teks panjang ikut menjadi halaman", pdf.numPages >= 5 && /Baris/.test(t), pdf.numPages);
    await bersihkan();
  });

  await bagian("Kompres PDF", async () => {
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false; window.__lunpia.tampil('beranda')`);
    await p.tap('[data-aksi-cepat="kompres"]');
    await pilihBerkas(".kompres-zona", f("Besar.pdf"));
    await p.waitForFunction(() => document.querySelector(".kompres-nama").textContent === "Besar.pdf", null, { timeout: 15000 });
    await p.tap("input[name=tingkat][value=extreme]");
    const { bytes } = await unduh(() => tombolDialog("Kompres dan simpan"));
    const awal = fs.statSync(f("Besar.pdf")).size;
    const pdf = await buka(bytes);
    const t = (await (await pdf.getPage(1)).getTextContent()).items.map((x) => x.str).join(" ");
    cek(`Kompres di WebKit: ${(awal / 1e6).toFixed(1)} MB → ${(bytes.length / 1e6).toFixed(2)} MB, teks masih bisa dicari`, bytes.length < awal * 0.3 && /TEKS-DAPAT-DICARI/.test(t), [awal, bytes.length]);
    cek("Panel hasil kompres tampil dengan 9 alat lanjutan", (await p.locator("dialog[open] .hasil-kompres [data-lanjut]").count()) === 9);
    await p.tap("dialog[open] [data-lanjut=watermark]");
    await p.waitForSelector("dialog[open] #f-wm-teks", { timeout: 15000 });
    cek("Memilih Watermark membuka hasil di penyunting dan dialog Watermark (WebKit)", !(await p.evaluate(`document.getElementById("editorWadah").hidden`)));
    await tombolDialog("Batal");
    await p.evaluate(`window.__lunpia.dok.adaPerubahan=false`);
    await bersihkan();
  });

  await bagian("QR Code", async () => {
    const isiQr = "https://pom.go.id/uji?nama=Café ✓&x=1";
    await p.evaluate(`window.__lunpia.tampil('beranda')`);
    await p.tap('[data-aksi-cepat="qrbuat"]');
    await p.fill("#f-qr-isi", isiQr);
    await p.waitForSelector(".qr-hasil img");
    const { bytes } = await unduh(() => tombolDialog("Simpan PNG"));
    const png = path.join(FIX, "webkit-qr.png"); fs.writeFileSync(png, bytes);
    const piksel = JSON.parse(execFileSync("python", ["-c", `from PIL import Image; import json; im=Image.open(r"${png}").convert("RGBA"); print(json.dumps([im.size[0], im.size[1], list(im.tobytes())]))`], { encoding: "utf8", maxBuffer: 1 << 28 }));
    const r = jsQR(new Uint8ClampedArray(piksel[2]), piksel[0], piksel[1]);
    cek("QR berlogo dibuat di WebKit dan terbaca pemindai independen", r && r.data === isiQr, r && r.data);
    await bersihkan();
    await p.tap('[data-aksi-cepat="qrpindai"]');
    await pilihBerkas("dialog[open] .dropzone", png);
    await p.waitForFunction(() => document.querySelector("#f-qr-hasil").value.startsWith("https://pom.go.id"), null, { timeout: 10000 });
    cek("Pindai QR dari gambar di WebKit", (await p.inputValue("#f-qr-hasil")) === isiQr);
    await tombolDialog("Tutup");
  });

  await bagian("Ekstraksi Data", async () => {
    await p.evaluate(`window.__lunpia.tampil('beranda')`);
    const [fc] = await Promise.all([p.waitForEvent("filechooser"), p.tap('[data-aksi-cepat="data"]')]);
    await fc.setFiles([f("data.sql")]);
    await p.waitForFunction(() => document.querySelectorAll(".data-tab-btn").length === 3, null, { timeout: 10000 });
    await p.tap(".data-tab-btn:nth-child(3)");
    cek("Tabel SQL 250 baris terbaca dan dipaginasi", (await p.locator(".data-tabel tbody tr").count()) === 100);
    await p.tap("details.menu:nth-of-type(2) summary");
    const { bytes, nama } = await unduh(() => p.tap('[data-aksi-data="semua-xlsx"]'));
    const x = path.join(FIX, "webkit-semua.xlsx"); fs.writeFileSync(x, bytes);
    const o = JSON.parse(execFileSync("python", [path.resolve(aku, "..", "data", "buat-xlsx.py"), "baca", x], { encoding: "utf8" }));
    cek("Ekspor semua ke Excel dari WebKit: 3 lembar, dibaca openpyxl", sama(Object.keys(o), ["kosong", "metode", "sampel"]) && o.sampel.length === 251, Object.keys(o));
    await p.tap('[data-data="beranda"]');
  });

  await bagian("Simpan sebagai gambar dan izin berkas", async () => {
    await bukaDokumen(contoh);
    await p.tap('[data-aksi="simpan"]');
    await p.tap("dialog[open] input[name=fmt][value=png]");
    const { bytes, nama } = await unduh(() => tombolDialog("Simpan"));
    const zip = unzipSync(new Uint8Array(bytes));
    cek("6 halaman menjadi ZIP berisi 6 PNG (render 3x di WebKit)", nama.endsWith(".zip") && Object.keys(zip).length === 6, [nama, Object.keys(zip).length]);
    await bersihkan();
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false`);
    await bukaDokumen(f("Terkunci.pdf"));
    cek("PDF terkunci: banner izin tampil dan tombol pengubah dinonaktifkan", (await p.locator(".banner-izin").isVisible()) && (await p.locator('[data-aksi="putar"]').isDisabled()));
    await p.screenshot({ path: path.join(FIX, "webkit-izin.png") });
  });

  await bagian("Riwayat, penyimpanan lokal, muat ulang", async () => {
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false`);
    await p.reload({ waitUntil: "load" });
    await tidur(1500);
    cek("Tema gelap/terang dan pilihan tersimpan melewati muat ulang (localStorage di WebKit)", (await p.evaluate(`document.documentElement.dataset.tema`)) === "terang");
    await p.evaluate(`window.__lunpia.tampil('beranda')`);
    const terbaru = await p.locator(".tabel-terbaru [data-terbaru]").count();
    cek("Berkas Terbaru (IndexedDB) tersimpan dan terbaca di WebKit", terbaru >= 1, terbaru);
  });

  await bagian("Tanda tangan tersimpan di perangkat", async () => {
    await bukaDokumen(contoh);
    await p.tap('[data-aksi="ttd"]');
    await pilihBerkas("[data-unggah]", f("ttd.png"));
    await p.waitForSelector(".pratinjau-ttd img");
    await p.tap("#f-ttd-simpan");
    await tombolDialog("Tempel");
    // tempelan muncul setelah penyimpanan selesai ditunggu aplikasi
    await tunggu(() => window.__lunpia.dok.halaman[0].tempelan.length === 1);
    const isiDb = await p.evaluate(`new Promise((r)=>{var q=indexedDB.open('lunpia'); q.onsuccess=()=>{var g=q.result.transaction('ttd').objectStore('ttd').getAll(); g.onsuccess=()=>r(g.result.map((x)=>[x.png && x.png.constructor.name, x.png && x.png.length, x.lebar, x.tinggi]));};})`);
    cek("Penyimpanan tanda tangan berhasil di WebKit", isiDb.length === 1 && isiDb[0][1] > 0, isiDb);
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false`);
    await p.reload({ waitUntil: "load" });
    await tidur(1500);
    await bukaDokumen(contoh);
    await p.tap('[data-aksi="ttd"]');
    await p.waitForSelector("dialog[open] [data-simpanan]", { timeout: 5000 });
    cek("Tanda tangan tersimpan terbaca lagi setelah muat ulang (IndexedDB di WebKit) dan terpilih", (await p.locator("dialog[open] [data-simpanan].dipilih").count()) === 1 && (await p.locator(".pratinjau-ttd img").count()) === 1);
    cek("Dialog tanda tangan tidak melebar ke samping di layar iPhone", (await p.evaluate(`(function(){var d=document.querySelector('dialog[open]'); var b=d.getBoundingClientRect(); return b.left>=0 && b.right<=390 && d.scrollWidth<=Math.ceil(b.width)+1;})()`)) === true);
    await p.screenshot({ path: path.join(FIX, "webkit-ttd.png") });
    await tombolDialog("Tempel");
    await tunggu(() => window.__lunpia.dok.halaman[0].tempelan.length === 1, null, 5000);
    cek("Ditempel dengan satu ketukan", (await dok("d.halaman[0].tempelan.length")) === 1);
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false`);
  });

  await bagian("Gambar bebas dan huruf teks", async () => {
    await bukaDokumen(contoh);
    await p.tap('[data-aksi="bentuk"]');
    await tunggu(() => !document.querySelector('[data-bilah="bentuk"]').hidden);
    const muat = await p.evaluate(`(function(){var b=document.querySelector('[data-bilah="bentuk"]'), r=b.getBoundingClientRect(); return b.scrollWidth-b.clientWidth<=1 && r.left>=0 && r.right<=390;})()`);
    cek("Bilah gambar bebas muat di layar iPhone", muat);
    const kotak = await p.evaluate(`(function(){var r=document.querySelector('.ruang .lembar').getBoundingClientRect(); return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
    await p.tap('[data-bentuk="kotak"]');
    const x0 = kotak.x + kotak.w * 0.2, y0 = kotak.y + kotak.h * 0.3, x1 = kotak.x + kotak.w * 0.7, y1 = kotak.y + kotak.h * 0.5;
    await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 }); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up();
    await tidur(400);
    cek("Kotak tergambar (WebKit)", (await dok("d.halaman[0].tempelan.length")) === 1 && (await dok("d.halaman[0].tempelan[0].jenis")) === "kotak");
    const garis = await p.evaluate(`(function(){var s=document.querySelector('.tempel.bentuk .garis-bentuk'); var c=window.getComputedStyle(s); var r=document.querySelector('.tempel.bentuk').getBoundingClientRect(); return {stroke:c.stroke, lebar:parseFloat(c.strokeWidth), kotak:[r.width,r.height]};})()`);
    cek("SVG kotak digambar dengan warna dan tebal garis (WebKit)", /rgb\(209, 26, 42\)|#d11a2a/i.test(garis.stroke) && garis.lebar > 0 && garis.kotak[0] > 20, garis);
    const hit = await p.evaluate(`(function(){var r=document.querySelector('.tempel.bentuk').getBoundingClientRect(); var dalam=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); var tepi=document.elementFromPoint(r.left+r.width/2, r.top+2); return {dalam: !!dalam.closest('.tempel.bentuk'), tepi: !!(tepi && tepi.closest('.tempel.bentuk'))};})()`);
    cek("Hanya garis kotak yang menerima sentuhan, bagian dalam tembus (WebKit)", hit.dalam === false && hit.tepi === true, hit);
    await p.tap('[data-bentuk="selesai"]');
    await p.tap('[data-aksi="teks"]');
    await tidur(400);
    await p.evaluate(`document.activeElement && document.activeElement.blur()`);
    await p.selectOption('.alat-tempel [data-ubah="font"]', "Courier");
    await tidur(250);
    const huruf = await p.evaluate(`(function(){var e=document.querySelector('.ruang .tempel.teks'); return getComputedStyle(e).fontFamily;})()`);
    cek("Pilihan huruf Courier dipakai di layar (WebKit)", /Courier/i.test(huruf), huruf);
    await p.evaluate(`window.__lunpia.dok.adaPerubahan = false`);
  });

  cek("Tidak ada galat JavaScript di WebKit", galat.length === 0, galat);
  cek("Tidak ada pesan galat/peringatan konsol di WebKit (selain yang disengaja)", konsol.filter((x) => !/Berkas Excel lama|rusak atau terpotong/.test(x)).length === 0, konsol);
} finally { await peramban.close(); }
console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
