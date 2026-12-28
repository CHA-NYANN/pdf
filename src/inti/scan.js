// Pengolahan foto dokumen untuk Scan ke PDF (murni, tanpa DOM supaya bisa diuji). Foto dokumen dari kamera biasanya
// tidak rata cahayanya (satu sisi lebih gelap); "ratakan cahaya" membagi tiap piksel dengan perkiraan warna kertas di sekitarnya.

export const MODE_SCAN = [
  ["warna", "Warna asli", "Foto apa adanya"],
  ["abu", "Abu-abu", "Tanpa warna, ukuran berkas lebih kecil"],
  ["dokumen", "Dokumen", "Kertas jadi putih rata, tulisan tetap tajam"],
  ["hitamputih", "Hitam putih", "Seperti hasil mesin fotokopi; paling hemat ukuran"],
];

export function kecerahan(rgba, jumlahPiksel) {
  const l = new Uint8Array(jumlahPiksel);
  for (let i = 0, j = 0; j < jumlahPiksel; i += 4, j++) l[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
  return l;
}

// Perkiraan kecerahan kertas per blok (persentil ke-85 dari kecerahan blok), diinterpolasi halus ke seluruh gambar.
export function latarKertas(luma, w, h, blok = 24) {
  const bw = Math.max(1, Math.ceil(w / blok)), bh = Math.max(1, Math.ceil(h / blok));
  const nilai = new Float32Array(bw * bh);
  const hist = new Uint32Array(256);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      hist.fill(0);
      let n = 0;
      const x1 = Math.min(w, (bx + 1) * blok), y1 = Math.min(h, (by + 1) * blok);
      for (let y = by * blok; y < y1; y++) for (let x = bx * blok; x < x1; x++) { hist[luma[y * w + x]]++; n++; }
      let target = n * 0.85, s = 0, v = 255;
      for (let k = 0; k < 256; k++) { s += hist[k]; if (s >= target) { v = k; break; } }
      nilai[by * bw + bx] = v;
    }
  }
  // satu kali perataan 3x3 supaya blok yang seluruhnya berisi tulisan tebal tidak membuat "lubang" di latar
  const halus = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
    let t = 0, c = 0, mx = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = bx + dx, y = by + dy; if (x < 0 || y < 0 || x >= bw || y >= bh) continue; const v = nilai[y * bw + x]; t += v; c++; if (v > mx) mx = v; }
    halus[by * bw + bx] = (t / c + mx) / 2;
  }
  const latar = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(bh - 1, Math.max(0, y / blok - 0.5)), y0 = Math.floor(fy), y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(bw - 1, Math.max(0, x / blok - 0.5)), x0 = Math.floor(fx), x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
      const a = halus[y0 * bw + x0] * (1 - tx) + halus[y0 * bw + x1] * tx, b = halus[y1 * bw + x0] * (1 - tx) + halus[y1 * bw + x1] * tx;
      latar[y * w + x] = a * (1 - ty) + b * ty;
    }
  }
  return latar;
}

export function ambangOtsu(luma) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < luma.length; i++) hist[luma[i]]++;
  const total = luma.length;
  let jumlah = 0;
  for (let k = 0; k < 256; k++) jumlah += k * hist[k];
  let sumB = 0, wB = 0, terbaik = 0, ambang = 127;
  for (let k = 0; k < 256; k++) {
    wB += hist[k];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += k * hist[k];
    const mB = sumB / wB, mF = (jumlah - sumB) / wF;
    const antar = wB * wF * (mB - mF) * (mB - mF);
    if (antar > terbaik) { terbaik = antar; ambang = k; }
  }
  return ambang;
}

// Mengubah piksel RGBA di tempat. mode: "warna" | "abu" | "dokumen" | "hitamputih"
export function olahPiksel(rgba, w, h, mode) {
  if (mode === "warna" || !mode) return rgba;
  const n = w * h;
  const luma = kecerahan(rgba, n);
  if (mode === "abu") {
    for (let i = 0, j = 0; j < n; i += 4, j++) { rgba[i] = rgba[i + 1] = rgba[i + 2] = luma[j]; }
    return rgba;
  }
  const latar = latarKertas(luma, w, h);
  const rata = new Uint8Array(n); // kecerahan setelah cahaya diratakan: kertas ~255
  for (let j = 0; j < n; j++) rata[j] = Math.max(0, Math.min(255, Math.round((luma[j] / Math.max(40, latar[j])) * 255)));
  if (mode === "hitamputih") {
    const t = ambangOtsu(rata);
    for (let i = 0, j = 0; j < n; i += 4, j++) { const v = rata[j] > t ? 255 : 0; rgba[i] = rgba[i + 1] = rgba[i + 2] = v; }
    return rgba;
  }
  // dokumen: kertas dipaksa putih (di atas 235 dianggap kertas), tulisan dan gambar tetap berskala abu
  for (let i = 0, j = 0; j < n; i += 4, j++) {
    const v = Math.min(255, Math.round(rata[j] * (255 / 235)));
    rgba[i] = rgba[i + 1] = rgba[i + 2] = v;
  }
  return rgba;
}
