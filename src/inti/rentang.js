// Membaca isian halaman seperti "1, 3-5, 8" (nomor halaman mulai dari 1).
// Kosong atau "semua" = semua halaman. Mengembalikan { halaman: [nomor urut naik, tanpa ganda], galat: teks | null }.
export function bacaRentang(teks, total) {
  const isi = String(teks === undefined || teks === null ? "" : teks).trim().toLowerCase();
  if (total < 1) return { halaman: [], galat: "Dokumen tidak punya halaman." };
  if (isi === "" || isi === "semua" || isi === "all") return { halaman: semua(total), galat: null };
  const hasil = new Set();
  for (const bagianMentah of isi.split(/[,;]/)) {
    const bagian = bagianMentah.trim().replace(/[–—]/g, "-");
    if (bagian === "") continue;
    const m = bagian.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!m) return { halaman: [], galat: `"${bagianMentah.trim()}" bukan nomor halaman. Contoh yang benar: 1, 3-5` };
    let a = parseInt(m[1], 10), b = m[2] === undefined ? a : parseInt(m[2], 10);
    if (a > b) [a, b] = [b, a];
    if (a < 1) return { halaman: [], galat: "Nomor halaman dimulai dari 1." };
    if (b > total) return { halaman: [], galat: `Halaman ${b} tidak ada. Dokumen ini hanya ${total} halaman.` };
    for (let i = a; i <= b; i++) hasil.add(i);
  }
  if (hasil.size === 0) return { halaman: [], galat: "Isi nomor halaman, misalnya 1, 3-5." };
  return { halaman: [...hasil].sort((x, y) => x - y), galat: null };
}

// Membaca beberapa kelompok untuk dipecah menjadi berkas terpisah: "1-3; 4-6; 7" -> [[1,2,3],[4,5,6],[7]].
// Pemisah antar-berkas adalah titik koma; koma tetap berarti "dalam berkas yang sama".
export function bacaKelompok(teks, total) {
  const bagian = String(teks || "").split(";").map((s) => s.trim()).filter(Boolean);
  if (bagian.length === 0) return { kelompok: [], galat: "Isi kelompok halaman, misalnya 1-3; 4-6." };
  const kelompok = [];
  for (const b of bagian) {
    const r = bacaRentang(b, total);
    if (r.galat) return { kelompok: [], galat: r.galat };
    kelompok.push(r.halaman);
  }
  return { kelompok, galat: null };
}

export function semua(total) {
  return Array.from({ length: total }, (_, i) => i + 1);
}

// Ringkas daftar nomor menjadi teks: [1,2,3,5] -> "1-3, 5"
export function ringkasRentang(daftar) {
  const urut = [...new Set(daftar)].sort((a, b) => a - b);
  const keluar = [];
  for (let i = 0; i < urut.length; i++) {
    let j = i;
    while (j + 1 < urut.length && urut[j + 1] === urut[j] + 1) j++;
    keluar.push(i === j ? String(urut[i]) : urut[i] + "-" + urut[j]);
    i = j;
  }
  return keluar.join(", ");
}
