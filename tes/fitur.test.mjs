// Uji fitur tambahan (paritas dengan LUNPIA 2.x): gaya nomor halaman, riwayat perubahan di dalam PDF, teks ke PDF,
// prediktor gambar untuk kompres. node tes/fitur.test.mjs
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { zlibSync } from "fflate";
import { keRomawi, keHuruf, dariRomawi, dariHuruf, bacaNomorAwal, susunTeksNomor, formatAngka } from "../src/inti/nomor.js";
import { bacaKeywords, tulisKeywords, PENANDA } from "../src/inti/riwayat.js";
import { Dokumen } from "../src/inti/dokumen.js";
import { buatPdf, pdfDariBerkas } from "../src/inti/buatpdf.js";
import { batalPrediktor } from "../src/layanan/kompres.js";

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 400) : "")); };
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const buka = (bytes, password) => pdfjs.getDocument({ data: new Uint8Array(bytes), password, isEvalSupported: false, verbosity: 0 }).promise;

async function dokContoh(n, kataKunci) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) d.addPage([595, 842]).drawText("HAL-" + i, { x: 60, y: 760, size: 14, font: f });
  if (kataKunci !== undefined) d.setKeywords([kataKunci]);
  const bytes = Buffer.from(await d.save());
  const dok = new Dokumen("uji.pdf");
  const { id } = dok.tambahSumber({ bytes, nama: "uji.pdf", sandi: null, info: Array.from({ length: n }, () => ({ box: { x: 0, y: 0, width: 595, height: 842 }, rotasi: 0 })) });
  dok.sisipkanHalaman(dok.halamanDariSumber(id, Array.from({ length: n }, () => ({ box: { x: 0, y: 0, width: 595, height: 842 }, rotasi: 0 }))), 0, true);
  return dok;
}

// ---------- gaya nomor ----------
console.log("[1] Gaya nomor halaman");
cek("Romawi: 1994 = MCMXCIV, 4 = IV, 49 = XLIX", keRomawi(1994) === "MCMXCIV" && keRomawi(4) === "IV" && keRomawi(49) === "XLIX");
cek("Huruf: 1=A, 26=Z, 27=AA, 52=AZ, 53=BA", keHuruf(1) === "A" && keHuruf(26) === "Z" && keHuruf(27) === "AA" && keHuruf(52) === "AZ" && keHuruf(53) === "BA");
cek("Baca balik romawi dan huruf (huruf kecil/besar)", dariRomawi("mcmxciv") === 1994 && dariRomawi("iv") === 4 && dariHuruf("aa") === 27 && dariHuruf("C") === 3 && dariRomawi("abc") === null);
cek("Nomor awal: angka murni selalu sah; huruf/romawi sesuai gaya; salah = null", bacaNomorAwal("5", "arab") === 5 && bacaNomorAwal("v", "romawi-kecil") === 5 && bacaNomorAwal("e", "huruf-kecil") === 5 && bacaNomorAwal("7", "romawi-besar") === 7 && bacaNomorAwal("x", "arab") === null && bacaNomorAwal("", "arab") === 1);
cek("Susun: total ikut gaya ('Halaman iii dari x halaman')", susunTeksNomor("Halaman {n} dari {total} halaman", 3, 10, "romawi-kecil") === "Halaman iii dari x halaman");
cek("formatAngka bawaan arab", formatAngka(12, "arab") === "12");

const dok = await dokContoh(5);
dok.aturNomor({ format: "{n}", gaya: "romawi-kecil", target: dok.halaman.slice(2).map((h) => h.id), awal: null });
cek("Nomor bergaya + sebagian halaman: halaman 1-2 tanpa nomor, halaman 3-5 = iii, iv, v", sama([0, 1, 2, 3, 4].map((i) => dok.teksNomor(i)), [null, null, "iii", "iv", "v"]), [0, 1, 2, 3, 4].map((i) => dok.teksNomor(i)));
dok.aturNomor({ format: "Hal {n}/{total}", gaya: "arab", target: dok.halaman.slice(2).map((h) => h.id), awal: 1 });
cek("Nomor awal sendiri: halaman 3 mulai dari 1", sama([2, 3, 4].map((i) => dok.teksNomor(i)), ["Hal 1/5", "Hal 2/5", "Hal 3/5"]), [2, 3, 4].map((i) => dok.teksNomor(i)));
dok.pindahHalaman(4, 2);
cek("Urutan berubah: nomor mengikuti urutan baru, tetap hanya untuk halaman terpilih", dok.teksNomor(2) === "Hal 1/5" && dok.teksNomor(1) === null, [0, 1, 2, 3, 4].map((i) => dok.teksNomor(i)));

// ---------- riwayat perubahan ----------
console.log("\n[2] Riwayat perubahan di dalam PDF");
const k0 = bacaKeywords("abc " + PENANDA + JSON.stringify([{ timestamp: "2026-03-11 08:00:00", user: "agil", action: "Rotate Page", details: "Target: all, Angle: 90°" }]));
cek("Baca Keywords format LUNPIA 2.x", k0.bersih === "abc " && k0.log.length === 1 && k0.log[0].user === "agil" && k0.log[0].action === "Rotate Page", k0);
cek("Keywords rusak tidak menggagalkan", bacaKeywords(PENANDA + "{rusak").log.length === 0 && bacaKeywords(undefined).bersih === "");
cek("Tulis lalu baca ulang Keywords", sama(bacaKeywords(tulisKeywords("a", k0.log)).log, k0.log));

const d2 = await dokContoh(4, "kata kunci asli " + PENANDA + JSON.stringify([{ timestamp: "2026-03-11 08:00:00", user: "agil", action: "Rotate Page", details: "lama" }]));
const kk = bacaKeywords("kata kunci asli " + PENANDA + JSON.stringify([{ timestamp: "2026-03-11 08:00:00", user: "agil", action: "Rotate Page", details: "lama" }]));
d2.kataKunci = kk.bersih; d2.log = kk.log;
d2.putarHalaman([0, 1], 90);
d2.pindahHalaman(3, 0);
d2.hapusHalaman([1, 2]);
cek("Setiap tindakan tercatat, terbaru di depan, termasuk riwayat lama di belakang", sama(d2.log.map((e) => e.action), ["Hapus Halaman", "Pindah Halaman", "Putar Halaman", "Rotate Page"]) && d2.log[0].details === "Halaman 2-3", d2.log.map((e) => e.action + ":" + e.details));
d2.urungkan();
cek("Urungkan juga menghapus catatan riwayatnya", d2.log.length === 3 && d2.log[0].action === "Pindah Halaman");
d2.ulangi();
const { bytes } = await buatPdf(d2, { petugas: "Budi", catatan: { aksi: "Password Protection", detail: "uji" } });
const pdf = await buka(bytes);
const meta = (await pdf.getMetadata()).info;
const baca = bacaKeywords(meta.Keywords);
cek("PDF hasil: Keywords asli dipertahankan dan riwayat ditanam", baca.bersih === "kata kunci asli " && baca.log.length === 5, baca.log.map((e) => e.action));
cek("PDF hasil: baris tanpa nama diisi nama petugas; baris lama tetap atas nama aslinya", baca.log[0].user === "Budi" && baca.log[0].action === "Password Protection" && baca.log[4].user === "agil", baca.log.map((e) => e.user));
cek("PDF hasil: Producer LUNPIA", /LUNPIA/.test(meta.Producer || ""), meta.Producer);
d2.petugas = "Citra"; d2.catatLog("Tambah Teks", "Halaman 1: \"Diperiksa ✓ é\"");
const { bytes: b3 } = await buatPdf(d2, {});
const l3 = bacaKeywords((await (await buka(b3)).getMetadata()).info.Keywords).log;
cek("Unicode di rincian riwayat selamat; nama petugas dari dokumen dipakai", l3[0].details === "Halaman 1: \"Diperiksa ✓ é\"" && l3[0].user === "Citra", l3[0]);
d2.catatRiwayat = false;
const { bytes: b4 } = await buatPdf(d2, {});
const m4 = (await (await buka(b4)).getMetadata()).info.Keywords || "";
cek("Riwayat dimatikan: tidak ada riwayat di berkas, Keywords asli tetap", m4 === "kata kunci asli " , m4);
d2.catatLog("Tidak dicatat", "x");
cek("Riwayat dimatikan: catatLog tidak menambah", d2.log.every((e) => e.action !== "Tidak dicatat"));

// ---------- teks ke PDF ----------
console.log("\n[3] Teks ke PDF");
const panjang = Array.from({ length: 160 }, (_, i) => `Baris ${i + 1}: Balai Besar POM di Semarang menguji sampel nomor ${i + 1} dengan metode KCKT.`).join("\n");
const tb = await pdfDariBerkas([{ jenis: "txt", teks: panjang + "\nAKHIR TEKS ✓" }]);
const tp = await buka(tb);
let semuaTeks = "";
for (let i = 1; i <= tp.numPages; i++) semuaTeks += (await (await tp.getPage(i)).getTextContent()).items.map((x) => x.str).join(" ") + " ";
cek("Teks panjang bersambung ke beberapa halaman (tidak terpotong seperti LUNPIA 2.x)", tp.numPages >= 3 && /Baris 1:/.test(semuaTeks) && /Baris 160:/.test(semuaTeks) && /AKHIR TEKS \?/.test(semuaTeks), [tp.numPages, semuaTeks.slice(-60)]);
const ts = await buka(await pdfDariBerkas([{ jenis: "txt", teks: "x".repeat(400) + " dan satu_kata_sangat_panjang_" + "y".repeat(300) }]));
cek("Kata yang lebih panjang dari satu baris dipecah, bukan keluar halaman", ts.numPages === 1);
const kosong = await buka(await pdfDariBerkas([{ jenis: "txt", teks: "" }]));
cek("Berkas teks kosong tetap menjadi satu halaman", kosong.numPages === 1);

// ---------- prediktor gambar ----------
console.log("\n[4] Prediktor gambar (dasar kompres)");
function saring(data, lebarBaris, bpp, jenisPerBaris) { // pembuat prediktor PNG untuk uji
  const baris = data.length / lebarBaris, keluar = new Uint8Array(baris * (lebarBaris + 1));
  for (let r = 0; r < baris; r++) {
    const j = jenisPerBaris[r % jenisPerBaris.length];
    keluar[r * (lebarBaris + 1)] = j;
    for (let i = 0; i < lebarBaris; i++) {
      const x = data[r * lebarBaris + i];
      const a = i >= bpp ? data[r * lebarBaris + i - bpp] : 0, b = r > 0 ? data[(r - 1) * lebarBaris + i] : 0, c = r > 0 && i >= bpp ? data[(r - 1) * lebarBaris + i - bpp] : 0;
      let pred = 0;
      if (j === 1) pred = a; else if (j === 2) pred = b; else if (j === 3) pred = (a + b) >> 1;
      else if (j === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      keluar[r * (lebarBaris + 1) + 1 + i] = (x - pred) & 255;
    }
  }
  return keluar;
}
const lebar = 17, tinggi = 9, warna = 3;
const asli = new Uint8Array(lebar * tinggi * warna).map((_, i) => (i * 37 + (i >> 3) * 11) & 255);
const semuaFilter = saring(asli, lebar * warna, warna, [0, 1, 2, 3, 4]);
cek("PNG filter 0-4 (None, Sub, Up, Average, Paeth) dibatalkan dengan benar", sama(Array.from(batalPrediktor(semuaFilter, { prediktor: 15, kolom: lebar, warna, bpc: 8 })), Array.from(asli)));
const tiff = new Uint8Array(asli); // prediktor TIFF: selisih dengan piksel kiri
for (let r = 0; r < tinggi; r++) for (let i = lebar * warna - 1; i >= warna; i--) tiff[r * lebar * warna + i] = (asli[r * lebar * warna + i] - asli[r * lebar * warna + i - warna]) & 255;
cek("Prediktor TIFF 2 dibatalkan dengan benar", sama(Array.from(batalPrediktor(tiff, { prediktor: 2, kolom: lebar, warna, bpc: 8 })), Array.from(asli)));
cek("Tanpa prediktor: data apa adanya", batalPrediktor(asli, { prediktor: 1 }) === asli);

console.log(`\nRINGKAS: ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
