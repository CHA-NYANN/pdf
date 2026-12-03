// Gaya penomoran halaman: angka biasa, romawi (i, I), dan huruf (a, A). Dipakai sama persis oleh tampilan layar dan
// PDF hasil, serta untuk membaca nomor awal yang diketik pengguna ("5", "iv", "C").

export const GAYA_NOMOR = [
  ["arab", "1, 2, 3, …"],
  ["romawi-kecil", "i, ii, iii, …"],
  ["romawi-besar", "I, II, III, …"],
  ["huruf-kecil", "a, b, c, …"],
  ["huruf-besar", "A, B, C, …"],
];
export const CONTOH_AWAL = { arab: "1", "romawi-kecil": "i", "romawi-besar": "I", "huruf-kecil": "a", "huruf-besar": "A" };

const RM = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];

export function keRomawi(n) {
  if (!(n > 0)) return String(n);
  let sisa = Math.floor(n), hasil = "";
  for (const [nilai, lambang] of RM) while (sisa >= nilai) { hasil += lambang; sisa -= nilai; }
  return hasil;
}
export function keHuruf(n) { // 1=A ... 26=Z, 27=AA
  if (!(n > 0)) return String(n);
  let sisa = Math.floor(n), hasil = "";
  while (sisa > 0) { sisa--; hasil = String.fromCharCode(65 + (sisa % 26)) + hasil; sisa = Math.floor(sisa / 26); }
  return hasil;
}
export function dariRomawi(s) {
  const peta = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0, sebelum = 0;
  for (const c of String(s).toUpperCase().trim().split("").reverse()) {
    if (!(c in peta)) return null;
    const v = peta[c];
    total += v < sebelum ? -v : v;
    sebelum = v;
  }
  return total >= 1 ? total : null;
}
export function dariHuruf(s) {
  let total = 0;
  for (const c of String(s).toUpperCase().trim()) {
    if (c < "A" || c > "Z") return null;
    total = total * 26 + (c.charCodeAt(0) - 64);
  }
  return total >= 1 ? total : null;
}

export function formatAngka(n, gaya) {
  switch (gaya) {
    case "romawi-kecil": return keRomawi(n).toLowerCase();
    case "romawi-besar": return keRomawi(n);
    case "huruf-kecil": return keHuruf(n).toLowerCase();
    case "huruf-besar": return keHuruf(n);
    default: return String(n);
  }
}

// Nomor awal yang diketik pengguna. Angka biasa selalu diterima; huruf/romawi sesuai gaya. Mengembalikan null bila tidak sah.
export function bacaNomorAwal(teks, gaya) {
  const s = String(teks === undefined || teks === null ? "" : teks).trim();
  if (!s) return 1;
  if (/^\d+$/.test(s)) return Math.max(1, parseInt(s, 10));
  if (gaya === "romawi-kecil" || gaya === "romawi-besar") return dariRomawi(s);
  if (gaya === "huruf-kecil" || gaya === "huruf-besar") return dariHuruf(s);
  return null;
}

// Susunan tulisan nomor: format memakai {n} dan {total}; total ikut gaya yang sama.
export function susunTeksNomor(format, n, total, gaya) {
  return String(format).replace(/\{n\}/g, formatAngka(n, gaya)).replace(/\{total\}/g, formatAngka(total, gaya));
}
