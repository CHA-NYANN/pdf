// Hubungan antara "tampilan" halaman (seperti terlihat di layar, sudah diputar) dan ruang koordinat PDF.
// Semua tempelan (tanda tangan, teks, gambar, nomor halaman) disimpan dalam koordinat tampilan berupa pecahan 0..1
// dari lebar dan tinggi halaman yang terlihat, titik asal di kiri atas. Saat PDF dibuat, posisinya diubah ke ruang PDF
// sesuai sudut putar halaman. Inilah yang membuat tanda tangan dan nomor halaman tetap tegak dan di tempat yang benar
// pada halaman yang diputar (kesalahan LUNPIA lama: nomor halaman menyamping di tepi kiri).

export function normalSudut(derajat) {
  return ((Math.round(derajat / 90) * 90) % 360 + 360) % 360;
}

// box = { x, y, width, height } (CropBox halaman), sudut = putaran total halaman (0/90/180/270)
export function ukuranTampil(box, sudut) {
  const s = normalSudut(sudut);
  return s % 180 === 0 ? { w: box.width, h: box.height } : { w: box.height, h: box.width };
}

// Titik tampilan (u, v) pecahan, kiri atas = (0, 0) -> titik ruang PDF { x, y } (y ke atas).
export function keRuangPdf(box, sudut, u, v) {
  const { x: x0, y: y0, width: W, height: H } = box;
  switch (normalSudut(sudut)) {
    case 0: return { x: x0 + u * W, y: y0 + (1 - v) * H };
    case 90: return { x: x0 + v * W, y: y0 + u * H };
    case 180: return { x: x0 + (1 - u) * W, y: y0 + v * H };
    default: return { x: x0 + (1 - v) * W, y: y0 + (1 - u) * H }; // 270
  }
}

// Kotak tampilan (pecahan) -> parameter gambar pdf-lib: titik jangkar (pojok kiri bawah gambar sebagaimana terlihat),
// lebar dan tinggi dalam poin, dan sudut rotasi berlawanan jarum jam agar gambar tampak tegak.
export function kotakKeGambar(box, sudut, kotak) {
  const t = ukuranTampil(box, sudut);
  const jangkar = keRuangPdf(box, sudut, kotak.u, kotak.v + kotak.h);
  return { x: jangkar.x, y: jangkar.y, width: kotak.w * t.w, height: kotak.h * t.h, rotate: normalSudut(sudut) };
}
