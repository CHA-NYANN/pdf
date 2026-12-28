// Pembaca dan penggambar halaman PDF (pdf.js). Versi "legacy" dipakai supaya jalan juga di Chrome/Android yang agak lama.
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
const DASAR = import.meta.env.BASE_URL || "/";

export class SandiDiperlukan extends Error {
  constructor(salah) { super(salah ? "Kata sandi salah." : "Berkas ini memerlukan kata sandi."); this.salah = salah; }
}

// Membuka PDF. bytes TIDAK dipindah ke pekerja (disalin), karena salinan aslinya dipakai lagi saat menyimpan.
export async function bukaPdf(bytes, sandi) {
  const tugas = pdfjsLib.getDocument({
    data: bytes.slice(),
    password: sandi === null || sandi === undefined ? undefined : sandi,
    cMapUrl: DASAR + "pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: DASAR + "pdfjs/standard_fonts/",
    isEvalSupported: false,
  });
  try {
    return await tugas.promise;
  } catch (e) {
    if (e && e.name === "PasswordException") throw new SandiDiperlukan(e.code === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD);
    if (e && e.name === "InvalidPDFException") throw new Error("PDF ini rusak atau terpotong (sering terjadi bila unduhan belum selesai). Unduh atau salin ulang berkasnya, lalu coba lagi.");
    throw e;
  }
}

// Ukuran (CropBox) dan putaran asli setiap halaman
export async function infoHalaman(pdf, kemajuan) {
  const info = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i);
    const [x1, y1, x2, y2] = p.view;
    info.push({ box: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 }, rotasi: p.rotate || 0 });
    if (kemajuan && i % 20 === 0) kemajuan(i / pdf.numPages);
  }
  return info;
}

// Izin pada PDF yang dikunci pemiliknya. null = tanpa pembatasan. Kunci sama dengan LUNPIA 2.x ("editing" = ubah isi).
export const LABEL_IZIN = [
  ["printing", "Mencetak"], ["editing", "Mengubah isi"], ["copying", "Menyalin isi"], ["copying_accessibility", "Menyalin untuk aksesibilitas"],
  ["commenting", "Komentar dan anotasi"], ["filling_forms", "Mengisi formulir"], ["signing", "Menandatangani"],
];
export async function bacaIzin(pdf) {
  const p = await pdf.getPermissions();
  if (!p) return null;
  const F = pdfjsLib.PermissionFlag;
  const ada = (f) => p.includes(f);
  const izin = { printing: ada(F.PRINT), editing: ada(F.MODIFY_CONTENTS), copying: ada(F.COPY), copying_accessibility: ada(F.COPY_FOR_ACCESSIBILITY), commenting: ada(F.MODIFY_ANNOTATIONS), filling_forms: ada(F.FILL_INTERACTIVE_FORMS), signing: ada(F.MODIFY_CONTENTS) };
  return Object.values(izin).every(Boolean) ? null : izin;
}
// Kolom Keywords (tempat riwayat perubahan LUNPIA disimpan)
export async function bacaKataKunci(pdf) {
  try { const m = await pdf.getMetadata(); return (m && m.info && m.info.Keywords) || ""; } catch (e) { return ""; }
}

// Judul, Penulis, dan Subjek berkas (untuk mengisi dialog Metadata). Kosong bila tidak ada.
export async function bacaInfoDokumen(pdf) {
  try {
    const m = await pdf.getMetadata();
    const i = (m && m.info) || {};
    const teks = (x) => (typeof x === "string" ? x : "");
    return { judul: teks(i.Title), penulis: teks(i.Author), subjek: teks(i.Subject) };
  } catch (e) { return { judul: "", penulis: "", subjek: "" }; }
}

// Menggambar satu halaman ke Blob gambar (untuk "Simpan sebagai JPG/PNG"). Sisi terpanjang dibatasi supaya memori aman.
export async function halamanKeBlob(halamanPdf, { skala = 3, format = "png", kualitas = 0.92 } = {}) {
  const dasar = halamanPdf.getViewport({ scale: 1 });
  const s = Math.min(skala, 8000 / Math.max(dasar.width, dasar.height));
  const vp = halamanPdf.getViewport({ scale: s });
  const k = document.createElement("canvas");
  k.width = Math.floor(vp.width); k.height = Math.floor(vp.height);
  const ctx = k.getContext("2d", { alpha: false });
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, k.width, k.height);
  await halamanPdf.render({ canvasContext: ctx, viewport: vp }).promise;
  const blob = await new Promise((ok) => k.toBlob(ok, format === "png" ? "image/png" : "image/jpeg", kualitas));
  k.width = 1; k.height = 1;
  return blob;
}

// Menggambar satu halaman ke kanvas. skala = piksel CSS per poin. Mengembalikan tugas yang bisa dibatalkan.
export function gambarHalaman(halamanPdf, kanvas, skala, sudut) {
  const rasio = Math.min(window.devicePixelRatio || 1, 2.5);
  const vp = halamanPdf.getViewport({ scale: skala * rasio, rotation: sudut });
  kanvas.width = Math.floor(vp.width);
  kanvas.height = Math.floor(vp.height);
  const ctx = kanvas.getContext("2d", { alpha: false });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, kanvas.width, kanvas.height);
  return halamanPdf.render({ canvasContext: ctx, viewport: vp });
}

export { pdfjsLib };
