// Tanda koreksi: coret, garis bawah, dan stabilo. Disimpan sebagai kotak { u, v, w, h } dalam pecahan tampilan halaman,
// sama seperti tempelan lain, ditambah "arah": sudut bacanya terhadap tampilan (0/90/180/270). Arah berubah bila halaman
// diputar, supaya tanda tetap menempel pada tulisan yang ditandai (coretan yang pindah baris bisa salah mengoreksi angka).

export const TEBAL_GARIS = 1.2; // poin
export const KEPEKATAN_STABILO = 0.45;

export const ALAT_TANDA = Object.freeze({
  coret: { nama: "Coret", riwayat: "Coret Teks", warna: "#d11a2a" },
  garisbawah: { nama: "Garis Bawah", riwayat: "Garis Bawah", warna: "#d11a2a" },
  stabilo: { nama: "Stabilo", riwayat: "Stabilo", warna: "#ffe14d" },
});

export const adalahTanda = (t) => Object.prototype.hasOwnProperty.call(ALAT_TANDA, t.jenis);

// Kotak setelah halaman diputar searah jarum jam sebesar derajat
export function putarTanda(t, derajat) {
  const d = ((derajat % 360) + 360) % 360;
  const k = d === 90 ? { u: 1 - t.v - t.h, v: t.u, w: t.h, h: t.w }
    : d === 180 ? { u: 1 - t.u - t.w, v: 1 - t.v - t.h, w: t.w, h: t.h }
    : d === 270 ? { u: t.v, v: 1 - t.u - t.w, w: t.h, h: t.w }
    : { u: t.u, v: t.v, w: t.w, h: t.h };
  return Object.assign(k, { arah: ((t.arah || 0) + d) % 360 });
}

// Ujung-ujung garis [u1, v1, u2, v2] untuk coret (di tengah) dan garis bawah (di sisi "bawah" menurut arah bacanya)
export function garisTanda(t) {
  const arah = t.arah || 0;
  const tengah = t.jenis === "coret";
  if (arah % 180 === 0) {
    const v = tengah ? t.v + t.h / 2 : arah === 0 ? t.v + t.h : t.v;
    return [t.u, v, t.u + t.w, v];
  }
  const u = tengah ? t.u + t.w / 2 : arah === 90 ? t.u : t.u + t.w;
  return [u, t.v, u, t.v + t.h];
}
