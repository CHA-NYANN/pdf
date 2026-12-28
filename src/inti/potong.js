// Potong halaman (Crop PDF). Tiap halaman bisa punya h.potong = { l, t, r, b }: sisi yang dibuang, dalam pecahan 0..0,45 dari
// lebar/tinggi tampilan halaman (setelah diputar). Diterapkan saat PDF dibuat dengan mengatur CropBox: bagian yang dipotong
// disembunyikan dari tampilan dan cetak, tetapi BUKAN dihapus dari berkas (untuk menutup data rahasia pakai Sensor Permanen).

export const MAKS_SISI = 0.45;

const batas = (x) => Math.min(MAKS_SISI, Math.max(0, Number(x) || 0));

// Merapikan masukan; null bila tidak ada yang dipotong. Dua sisi berhadapan tidak boleh melebihi 90% (sisakan 10%).
export function bersihkanPotong(p) {
  if (!p) return null;
  let l = batas(p.l), t = batas(p.t), r = batas(p.r), b = batas(p.b);
  if (l + r > 0.9) { const k = 0.9 / (l + r); l *= k; r *= k; }
  if (t + b > 0.9) { const k = 0.9 / (t + b); t *= k; b *= k; }
  if (Math.max(l, t, r, b) < 0.0005) return null;
  return { l, t, r, b };
}

// Dari isian dialog (persen) ke pecahan
export const dariPersen = ({ kiri = 0, atas = 0, kanan = 0, bawah = 0 }) => bersihkanPotong({ l: kiri / 100, t: atas / 100, r: kanan / 100, b: bawah / 100 });

// Mendeteksi tepi isi: piksel RGBA sebuah halaman yang sudah digambar. Baris/kolom dianggap berisi bila punya cukup piksel
// yang tidak putih (supaya debu atau satu titik kecil tidak ikut). bantalan = ruang yang disisakan di sekeliling isi.
// Mengembalikan potong { l, t, r, b } atau null bila halaman kosong atau hampir tidak ada yang bisa dipotong.
export function deteksiTepi(rgba, w, h, { ambang = 240, bantalan = 0.015 } = {}) {
  const baris = new Uint32Array(h), kolom = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (rgba[i + 3] < 16) continue; // transparan = kosong
      const kecerahan = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
      if (kecerahan < ambang) { baris[y]++; kolom[x]++; }
    }
  }
  const minBaris = Math.max(2, Math.round(w * 0.004)), minKolom = Math.max(2, Math.round(h * 0.004));
  let atas = 0, bawah = h - 1, kiri = 0, kanan = w - 1;
  while (atas < h && baris[atas] < minBaris) atas++;
  if (atas >= h) return null; // kosong
  while (bawah > atas && baris[bawah] < minBaris) bawah--;
  while (kiri < w && kolom[kiri] < minKolom) kiri++;
  while (kanan > kiri && kolom[kanan] < minKolom) kanan--;
  if (kiri >= w) return null;
  const hasil = bersihkanPotong({ l: kiri / w - bantalan, t: atas / h - bantalan, r: (w - 1 - kanan) / w - bantalan, b: (h - 1 - bawah) / h - bantalan });
  if (!hasil) return null;
  return Math.max(hasil.l, hasil.t, hasil.r, hasil.b) < 0.01 ? null : hasil; // di bawah 1% tidak berarti
}

// Kotak hasil dalam pecahan tampilan
export const kotakPotong = (p) => ({ u0: p.l, v0: p.t, u1: 1 - p.r, v1: 1 - p.b });

export function ringkasPotong(peta) {
  const n = peta.length;
  return n ? `${n} halaman dipotong` : "tidak ada yang dipotong";
}
