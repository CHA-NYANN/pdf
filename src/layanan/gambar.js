// Mengolah gambar tanda tangan: membaca berkas, menghapus latar putih, dan mengubah ke PNG.

export function muatGambar(bytes, tipe) {
  return new Promise((ok, gagal) => {
    const url = URL.createObjectURL(new Blob([bytes], { type: tipe || "image/png" }));
    const img = new Image();
    img.onload = () => { ok({ img, url }); };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error("Gambar tidak bisa dibaca. Gunakan berkas JPG atau PNG.")); };
    img.src = url;
  });
}

export function jenisGambar(bytes) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  return null;
}

// Menghasilkan PNG dari gambar: dikecilkan bila terlalu besar (maks. sisi 1600 px), opsional latar terang dibuat
// tembus pandang. ketelitian 0..100: makin tinggi makin banyak warna terang yang dihapus.
// Tepi dipangkas ke goresan supaya kotak tanda tangan pas dengan tulisannya.
export async function olahTandaTangan(img, { hapusLatar = true, ketelitian = 50, pangkas = true } = {}) {
  const maks = 1600;
  const skala = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * skala)), h = Math.max(1, Math.round(img.naturalHeight * skala));
  const kanvas = document.createElement("canvas");
  kanvas.width = w; kanvas.height = h;
  const ctx = kanvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
  if (hapusLatar) {
    const data = ctx.getImageData(0, 0, w, h);
    const p = data.data;
    // ambang terang: 50 -> 200, 100 -> 120 (lebih agresif), 0 -> 245 (hanya putih bersih)
    const ambang = 245 - Math.round(Math.max(0, Math.min(100, ketelitian)) * 1.25);
    const lebarTransisi = 25;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let i = 0; i < p.length; i += 4) {
      const terang = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      if (terang >= ambang + lebarTransisi) p[i + 3] = 0;
      else if (terang > ambang) p[i + 3] = Math.round(p[i + 3] * (1 - (terang - ambang) / lebarTransisi));
      if (p[i + 3] > 40) {
        const n = i / 4, x = n % w, y = (n / w) | 0;
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    ctx.putImageData(data, 0, 0);
    if (pangkas && maxX >= 0) { const tepi = Math.round(Math.max(w, h) * 0.02); x0 = Math.max(0, minX - tepi); y0 = Math.max(0, minY - tepi); x1 = Math.min(w - 1, maxX + tepi); y1 = Math.min(h - 1, maxY + tepi); }
  }
  const pw = x1 - x0 + 1, ph = y1 - y0 + 1;
  const akhir = document.createElement("canvas");
  akhir.width = pw; akhir.height = ph;
  akhir.getContext("2d").drawImage(kanvas, x0, y0, pw, ph, 0, 0, pw, ph);
  const blob = await new Promise((ok) => akhir.toBlob(ok, "image/png"));
  const png = new Uint8Array(await blob.arrayBuffer());
  return { png, url: akhir.toDataURL("image/png"), lebar: pw, tinggi: ph };
}
