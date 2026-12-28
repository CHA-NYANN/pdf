// Watermark (teks atau gambar) pada halaman: pilihan bawaan, pembersihan isian, dan letak pemasangan.
// Semua letak dihitung dalam koordinat TAMPILAN (pecahan 0..1, kiri atas = 0,0) seperti tempelan lain, supaya pratinjau
// di layar dan PDF hasil memakai angka yang sama. Fungsi murni, diuji di tes/watermark.test.mjs.

export const WATERMARK_BAWAAN = Object.freeze({
  jenis: "teks",      // "teks" | "gambar"
  teks: "SALINAN",
  ukuran: 72,         // poin (teks)
  warna: "#808080",
  kepekatan: 0.25,    // 0.05 .. 1 (1 = pekat)
  sudut: 45,          // derajat berlawanan jarum jam, -180 .. 180
  pola: "tengah",     // "tengah" | "ubin" (diulang memenuhi halaman)
  gambar: null,       // id gambar di dok.gambar (jenis "gambar")
  skala: 0.5,         // lebar gambar sebagai pecahan lebar halaman
  target: null,       // null = semua halaman, atau daftar id halaman
});

export const BATAS = Object.freeze({ ukuranMin: 8, ukuranMaks: 400, kepekatanMin: 0.05, kepekatanMaks: 1, skalaMin: 0.05, skalaMaks: 1, teksMaks: 80 });

const batasi = (x, a, b, awal) => { const n = Number(x); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : awal; };

// Menyaring isian dialog menjadi pilihan yang aman. Tidak melempar galat; nilai aneh diganti nilai bawaan.
export function bersihkanWatermark(o) {
  const b = Object.assign({}, WATERMARK_BAWAAN, o || {});
  b.jenis = b.jenis === "gambar" ? "gambar" : "teks";
  b.teks = String(b.teks == null ? "" : b.teks).replace(/[\r\n]+/g, " ").slice(0, BATAS.teksMaks);
  b.ukuran = batasi(b.ukuran, BATAS.ukuranMin, BATAS.ukuranMaks, WATERMARK_BAWAAN.ukuran);
  b.warna = /^#[0-9a-f]{6}$/i.test(String(b.warna)) ? String(b.warna).toLowerCase() : WATERMARK_BAWAAN.warna;
  b.kepekatan = batasi(b.kepekatan, BATAS.kepekatanMin, BATAS.kepekatanMaks, WATERMARK_BAWAAN.kepekatan);
  const sdt = Number(b.sudut);
  b.sudut = Number.isFinite(sdt) ? ((sdt + 180) % 360 + 360) % 360 - 180 : WATERMARK_BAWAAN.sudut; // diputar balik ke -180 .. 180
  b.pola = b.pola === "ubin" ? "ubin" : "tengah";
  b.skala = batasi(b.skala, BATAS.skalaMin, BATAS.skalaMaks, WATERMARK_BAWAAN.skala);
  b.target = Array.isArray(b.target) && b.target.length ? b.target.slice() : null;
  return b;
}

// true bila watermark ini berlaku untuk halaman h (objek halaman dokumen)
export function berlakuUntuk(w, h) {
  if (!w || !h) return false;
  return !w.target || w.target.includes(h.id);
}

const radian = (d) => (d * Math.PI) / 180;

// Titik jangkar (u, v) pecahan tampilan dan sudut untuk tiap salinan watermark.
// t = { w, h } ukuran tampilan halaman (poin). Objek berukuran lebar x tinggi (poin); pusat = [px, py] jarak dari titik
// jangkar objek (pojok kiri bawah gambar, atau awal garis dasar teks) ke pusat tampak objek, dalam ruang objek (y ke atas).
// Hasil: [{ u, v, pu, pv, sudut }], sudut berlawanan jarum jam.
export function letakWatermark(w, t, lebar, tinggi, pusat) {
  const th = radian(w.sudut), c = Math.cos(th), s = Math.sin(th);
  const [px, py] = pusat;
  const dariPusat = (cx, cy) => { // pusat tampak (y ke atas) -> jangkar -> pecahan tampilan (y ke bawah)
    const ax = cx - (c * px - s * py), ay = cy - (s * px + c * py);
    return { u: ax / t.w, v: (t.h - ay) / t.h, pu: cx / t.w, pv: (t.h - cy) / t.h, sudut: w.sudut }; // pu/pv = pusat tampak (untuk pratinjau layar)
  };
  if (w.pola !== "ubin") return [dariPusat(t.w / 2, t.h / 2)];
  const bw = Math.abs(c) * lebar + Math.abs(s) * tinggi, bh = Math.abs(s) * lebar + Math.abs(c) * tinggi;
  const celahX = Math.max(tinggi, 12), celahY = Math.max(tinggi, 12);
  const dx = bw + celahX, dy = bh + celahY;
  const hasil = [];
  // pusat salinan di kisi berjarak dx x dy (y ke bawah dari tepi atas), baris ganjil digeser setengah kolom
  for (let j = 0; hasil.length < 400; j++) {
    const cy = dy / 2 + j * dy;
    if (cy - bh / 2 > t.h) break;
    const geser = j % 2 ? dx / 2 : 0;
    for (let i = -1; hasil.length < 400; i++) {
      const cx = dx / 2 + i * dx + geser;
      if (cx - bw / 2 > t.w) break;
      if (cx + bw / 2 < 0) continue; // seluruhnya di kiri halaman
      hasil.push(dariPusat(cx, t.h - cy));
    }
  }
  return hasil;
}

export function ringkasWatermark(w) {
  if (!w) return "";
  const isi = w.jenis === "gambar" ? "gambar" : `"${w.teks}"`;
  return `${isi}, ${w.pola === "ubin" ? "diulang" : "di tengah"}, ${Math.round(w.kepekatan * 100)}%, ${w.sudut}°`;
}
