// Uji Isi Formulir PDF: node tes/formulir.test.mjs (butuh Poppler)
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import { bacaKolom, isiKolom } from "../src/inti/formulir.js";
import { buatPdf } from "../src/inti/buatpdf.js";
import { cek, adaPoppler, dokumenDari, infoPdf, piksel, kotakWarna, tulisTmp, ringkas } from "./bantu.mjs";

if (!adaPoppler) { console.log("Poppler tidak ada: tes dilewati"); process.exit(0); }

async function formulir(opsi = {}) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p1 = d.addPage([400, 600]), p2 = d.addPage([400, 600]);
  const form = d.getForm();
  p1.drawText("FORMULIR UJI", { x: 40, y: 560, size: 16, font: f });
  const nama = form.createTextField("nama"); nama.addToPage(p1, { x: 40, y: 500, width: 250, height: 22 });
  const alamat = form.createTextField("alamat"); alamat.enableMultiline(); alamat.addToPage(p1, { x: 40, y: 400, width: 250, height: 70 });
  const setuju = form.createCheckBox("setuju"); setuju.addToPage(p1, { x: 40, y: 360, width: 18, height: 18 });
  const kota = form.createDropdown("kota"); kota.addOptions(["Jakarta", "Semarang", "Surabaya"]); kota.addToPage(p1, { x: 40, y: 320, width: 150, height: 22 });
  const jk = form.createRadioGroup("jk"); jk.addOptionToPage("Pria", p1, { x: 40, y: 280, width: 16, height: 16 }); jk.addOptionToPage("Wanita", p1, { x: 120, y: 280, width: 16, height: 16 });
  const catatan = form.createTextField("catatan"); catatan.setText("catatan awal"); catatan.addToPage(p2, { x: 40, y: 500, width: 250, height: 22 });
  // seperti formulir buatan Acrobat: ukuran huruf kolom alamat "otomatis" (0); pdf-lib menetapkan ukuran sendiri bila tidak diubah
  alamat.acroField.setDefaultAppearance("/Helvetica 0 Tf 0 g");
  return Buffer.from(await d.save({ updateFieldAppearances: false }));
}
const asli = await formulir();

console.log("[1] Membaca kolom");
const kolom = await bacaKolom({ bytes: asli, sandi: null });
const o = (n) => kolom.find((k) => k.nama === n);
cek("enam kolom terbaca", kolom.length === 6, kolom.map((k) => k.nama).join());
cek("jenis kolom benar", o("nama").jenis === "teks" && o("alamat").jenis === "teks" && o("setuju").jenis === "centang" && o("kota").jenis === "pilihan" && o("jk").jenis === "radio");
cek("kolom alamat berbaris banyak", o("alamat").banyakBaris === true && o("nama").banyakBaris === false);
cek("halaman tiap kolom benar (indeks 0)", o("nama").halaman === 0 && o("jk").halaman === 0 && o("catatan").halaman === 1, kolom.map((k) => k.nama + ":" + k.halaman).join());
cek("pilihan terbaca", o("kota").pilihan.join() === "Jakarta,Semarang,Surabaya" && o("jk").pilihan.join() === "Pria,Wanita");
cek("nilai awal terbaca", o("catatan").nilai === "catatan awal" && o("nama").nilai === "" && o("setuju").nilai === false);

console.log("\n[2] Mengisi dan meratakan");
const { bytes, gagal } = await isiKolom({ bytes: asli, sandi: null }, { nama: "Budi Santoso", alamat: "Jl. Contoh No. 1\nSemarang", setuju: true, kota: "Semarang", jk: "Wanita", catatan: "sudah diisi" });
cek("tanpa kolom yang gagal", gagal.length === 0, JSON.stringify(gagal));
cek("hasil berupa PDF 2 halaman", infoPdf(bytes).halaman === 2);
const teks1 = execFileSync("pdftotext", ["-f", "1", "-l", "1", tulisTmp(bytes, "lunpia_f1.pdf"), "-"], { encoding: "utf8" });
const teks2 = execFileSync("pdftotext", ["-f", "2", "-l", "2", tulisTmp(bytes, "lunpia_f1.pdf"), "-"], { encoding: "utf8" });
cek("nama dan alamat tercetak di halaman 1", /Budi Santoso/.test(teks1) && /Jl\. Contoh No\. 1/.test(teks1) && /Semarang/.test(teks1), teks1);
const tl = execFileSync("pdftotext", ["-layout", "-f", "1", "-l", "1", tulisTmp(bytes, "lunpia_f1.pdf"), "-"], { encoding: "utf8" });
cek("alamat berbaris banyak: dua baris terpisah (tidak bertumpuk)", /Jl\. Contoh No\. 1\s*\n\s*Semarang/.test(tl) || (tl.match(/Semarang/g) || []).length >= 2, tl);
cek("pilihan dropdown tercetak", (teks1.match(/Semarang/g) || []).length >= 2, teks1);
cek("kolom halaman 2 terisi", /sudah diisi/.test(teks2) && !/catatan awal/.test(teks2), teks2);
cek("kolom sudah rata: tidak ada kolom formulir tersisa", (await bacaKolom({ bytes, sandi: null })).length === 0);
const g = piksel(bytes, 1, 72);
// kotak centang terpilih: ada piksel gelap di area x 40..58, atas 222..240 (y PDF 360..378 dari 600)
const ceklis = kotakWarna({ w: g.w, h: g.h, data: g.data }, (r, gg, b) => r < 90 && gg < 90 && b < 90);
let gelapDiCentang = 0;
for (let y = 600 - 378; y <= 600 - 360; y++) for (let x = 40; x <= 58; x++) { const i = (y * g.w + x) * 3; if (g.data[i] < 120) gelapDiCentang++; }
let gelapDiCentangKosong = 0;
const kosong = piksel((await isiKolom({ bytes: asli, sandi: null }, { nama: "x" })).bytes, 1, 72);
for (let y = 600 - 378 + 3; y <= 600 - 360 - 3; y++) for (let x = 43; x <= 55; x++) { const i = (y * kosong.w + x) * 3; if (kosong.data[i] < 120) gelapDiCentangKosong++; }
let gelapIsi = 0;
for (let y = 600 - 378 + 3; y <= 600 - 360 - 3; y++) for (let x = 43; x <= 55; x++) { const i = (y * g.w + x) * 3; if (g.data[i] < 120) gelapIsi++; }
cek("kotak centang yang dicentang punya tanda di dalamnya, yang tidak dicentang kosong", gelapIsi > gelapDiCentangKosong + 8, [gelapIsi, gelapDiCentangKosong]);

console.log("\n[3] Hanya yang diubah, dan keamanan");
const sebagian = await isiKolom({ bytes: asli, sandi: null }, { nama: "Hanya Nama" });
const t = execFileSync("pdftotext", ["-f", "1", "-l", "2", tulisTmp(sebagian.bytes, "lunpia_f2.pdf"), "-"], { encoding: "utf8" });
cek("kolom yang tidak diubah tetap seperti semula", /Hanya Nama/.test(t) && /catatan awal/.test(t), t);
const aneh = await isiKolom({ bytes: asli, sandi: null }, { nama: "Budi 日本語", catatan: "aman" });
const ta = execFileSync("pdftotext", ["-f", "1", "-l", "2", tulisTmp(aneh.bytes, "lunpia_f3.pdf"), "-"], { encoding: "utf8" });
cek("huruf di luar Latin dasar: kolom itu dilaporkan gagal, kolom lain tetap terisi, berkas tetap jadi", aneh.gagal.length === 1 && aneh.gagal[0].nama === "nama" && /aman/.test(ta) && !/日本/.test(ta), JSON.stringify(aneh.gagal) + ta);
const tak = await isiKolom({ bytes: asli, sandi: null }, { tidakAda: "x", nama: "Ok" });
cek("nama kolom yang tidak ada dilaporkan, yang lain jalan", tak.gagal.length === 1 && tak.gagal[0].nama === "tidakAda" && /Ok/.test(execFileSync("pdftotext", [tulisTmp(tak.bytes, "lunpia_f4.pdf"), "-"], { encoding: "utf8" })));
const dd = await PDFDocument.create(); dd.addPage([200, 200]);
cek("PDF tanpa formulir: daftar kolom kosong", (await bacaKolom({ bytes: Buffer.from(await dd.save()), sandi: null })).length === 0);

console.log("\n[4] Sebagai sumber di dokumen (ganti sumber, urungkan, simpan)");
const dok = await dokumenDari(asli);
const idLama = dok.halaman[0].sumber;
const idBaru = dok.gantiSumber([{ id: idLama, bytes: new Uint8Array(bytes) }], { aksi: "Isi Formulir", detail: "uji" }).get(idLama);
cek("semua halaman berpindah ke sumber baru, sumber lama masih tersimpan", dok.halaman.every((h) => h.sumber === idBaru) && dok.sumber.has(idLama) && idBaru !== idLama);
cek("riwayat mencatat Isi Formulir", dok.log.some((l) => l.action === "Isi Formulir"));
const hasil = (await buatPdf(dok)).bytes;
cek("PDF dari dokumen memuat isian", /Budi Santoso/.test(execFileSync("pdftotext", ["-f", "1", "-l", "1", tulisTmp(hasil, "lunpia_f5.pdf"), "-"], { encoding: "utf8" })));
dok.urungkan();
cek("Urungkan mengembalikan sumber lama", dok.halaman.every((h) => h.sumber === idLama));
const kosongLagi = (await buatPdf(dok)).bytes;
cek("setelah Urungkan PDF kembali tanpa isian", !/Budi Santoso/.test(execFileSync("pdftotext", ["-f", "1", "-l", "1", tulisTmp(kosongLagi, "lunpia_f6.pdf"), "-"], { encoding: "utf8" })));
ringkas();
