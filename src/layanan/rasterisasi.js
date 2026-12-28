// Penggambar halaman untuk Sensor Permanen: halaman PDF -> gambar JPEG (pdf.js + kanvas). Dipasang ke buatPdf saat aplikasi mulai.
import { bukaPdf, halamanKeBlob } from "./pdfjs.js";
import { pasangRasterisasi } from "../inti/buatpdf.js";

// bytes: PDF sementara; daftar: indeks halaman (0-berbasis) yang digambar; dpi: ketajaman.
// Mengembalikan Map(indeks -> { bytes, ptLebar, ptTinggi }). Halaman digambar satu per satu supaya memori tetap kecil.
export async function rasterkanHalaman(bytes, daftar, dpi) {
  const pdf = await bukaPdf(bytes, null);
  const hasil = new Map();
  try {
    for (const k of daftar) {
      const hal = await pdf.getPage(k + 1);
      const vp = hal.getViewport({ scale: 1 });
      const blob = await halamanKeBlob(hal, { skala: dpi / 72, format: "jpg", kualitas: 0.9 });
      hasil.set(k, { bytes: new Uint8Array(await blob.arrayBuffer()), ptLebar: vp.width, ptTinggi: vp.height });
      await new Promise((r) => setTimeout(r, 0)); // beri kesempatan layar bernapas pada dokumen besar
    }
  } finally { pdf.destroy(); }
  return hasil;
}

pasangRasterisasi(rasterkanHalaman);
