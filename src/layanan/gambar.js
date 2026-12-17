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
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return "bmp";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "gif";
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "webp";
  return null;
}

// Arah putar JPEG dari data EXIF (1 = normal). Foto dari HP sering tersimpan "miring" dengan keterangan arah di EXIF.
export function orientasiExif(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff) return 1;
    const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
    if (m === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) {
      const t = i + 10; // awal TIFF
      const le = b[t] === 0x49;
      const u16 = (o) => (le ? b[t + o] | (b[t + o + 1] << 8) : (b[t + o] << 8) | b[t + o + 1]);
      const u32 = (o) => (le ? (b[t + o] | (b[t + o + 1] << 8) | (b[t + o + 2] << 16) | (b[t + o + 3] << 24)) >>> 0 : ((b[t + o] << 24) | (b[t + o + 1] << 16) | (b[t + o + 2] << 8) | b[t + o + 3]) >>> 0);
      const ifd = u32(4);
      const n = u16(ifd);
      for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (u16(e) === 0x0112) { const v = u16(e + 8); return v >= 1 && v <= 8 ? v : 1; } }
      return 1;
    }
    if (m === 0xda) return 1; // awal data gambar: tidak ada EXIF
    i += 2 + len;
  }
  return 1;
}

// Menyiapkan gambar untuk dimasukkan ke PDF: hanya PNG dan JPEG yang bisa ditanam langsung. WEBP, BMP, GIF, serta JPEG
// yang arahnya diatur lewat EXIF diubah dulu lewat kanvas peramban. Mengembalikan { jenis: "png"|"jpg", bytes }.
export async function siapkanGambarPdf(bytes) {
  const jenis = jenisGambar(bytes);
  if (!jenis) throw new Error("Berkas bukan gambar yang dikenal (JPG, PNG, WEBP, BMP, GIF).");
  if (jenis === "png" || (jenis === "jpg" && orientasiExif(bytes) === 1)) return { jenis, bytes };
  const mime = { jpg: "image/jpeg", bmp: "image/bmp", gif: "image/gif", webp: "image/webp" }[jenis];
  const bmp = await createImageBitmap(new Blob([bytes], { type: mime }), { imageOrientation: "from-image" }); // menerapkan arah EXIF
  const k = document.createElement("canvas");
  k.width = bmp.width; k.height = bmp.height;
  const ctx = k.getContext("2d");
  ctx.drawImage(bmp, 0, 0);
  bmp.close && bmp.close();
  const pakaiJpg = jenis === "jpg";
  const blob = await new Promise((ok) => k.toBlob(ok, pakaiJpg ? "image/jpeg" : "image/png", 0.92));
  return { jenis: pakaiJpg ? "jpg" : "png", bytes: new Uint8Array(await blob.arrayBuffer()) };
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

// Tanda tangan dengan nama dan/atau tanggal di bawahnya, dijadikan SATU gambar: bisa digeser, diubah ukurannya, dan
// disalin ke banyak halaman sebagai satu kesatuan. ttd = { png, url, lebar, tinggi }, baris = daftar tulisan.
export async function gabungTtdTeks(ttd, baris) {
  const teks = (baris || []).map((s) => String(s || "").trim()).filter(Boolean);
  if (!teks.length) return ttd;
  const img = new Image();
  await new Promise((ok, gagal) => { img.onload = ok; img.onerror = () => gagal(new Error("Gambar tanda tangan tidak bisa dibaca.")); img.src = ttd.url; });
  const W = Math.max(800, ttd.lebar);
  const tinggiTtd = Math.round((ttd.tinggi * W) / ttd.lebar);
  const huruf = Math.round(W * 0.085), jarak = Math.round(huruf * 1.3), tepi = Math.round(huruf * 0.2);
  const k = document.createElement("canvas");
  k.width = W; k.height = tinggiTtd + tepi + teks.length * jarak;
  const ctx = k.getContext("2d");
  ctx.drawImage(img, 0, 0, W, tinggiTtd);
  ctx.fillStyle = "#000000"; ctx.textAlign = "center"; ctx.textBaseline = "top";
  teks.forEach((t, i) => {
    let px = huruf; // nama yang panjang dikecilkan supaya muat selebar tanda tangan
    const pakai = () => { ctx.font = `${px}px Helvetica, Arial, sans-serif`; };
    pakai();
    while (px > 8 && ctx.measureText(t).width > W * 0.98) { px -= 2; pakai(); }
    ctx.fillText(t, W / 2, tinggiTtd + tepi + i * jarak);
  });
  const blob = await new Promise((ok) => k.toBlob(ok, "image/png"));
  return { png: new Uint8Array(await blob.arrayBuffer()), url: k.toDataURL("image/png"), lebar: k.width, tinggi: k.height };
}
