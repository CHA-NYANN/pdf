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
    if (e && e.name === "InvalidPDFException") throw new Error("Berkas ini bukan PDF yang sah atau sudah rusak.");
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
