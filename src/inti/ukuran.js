// Standarkan ukuran halaman (A4, F4, ...): ukuran kertas, pemilihan arah, dan penempatan isi halaman lama di halaman baru.
// Fungsi murni, diuji tanpa peramban (tes/ukuran.test.mjs).
import { ukuranTampil, normalSudut } from "./geometri.js";

const MM = 72 / 25.4; // poin per milimeter

// [lebar, tinggi] tegak, dalam poin. F4 (Folio) di Indonesia 215 x 330 mm.
export const KERTAS = Object.freeze({
  A3: [297 * MM, 420 * MM],
  A4: [210 * MM, 297 * MM],
  A5: [148 * MM, 210 * MM],
  F4: [215 * MM, 330 * MM],
  Letter: [612, 792],
  Legal: [612, 1008],
});
export const NAMA_KERTAS = Object.freeze({ A3: "A3 (297 x 420 mm)", A4: "A4 (210 x 297 mm)", A5: "A5 (148 x 210 mm)", F4: "F4 / Folio (215 x 330 mm)", Letter: "Letter (8,5 x 11 inci)", Legal: "Legal (8,5 x 14 inci)" });
export const ORIENTASI = Object.freeze([["ikuti", "Ikuti tiap halaman"], ["tegak", "Semua tegak"], ["mendatar", "Semua mendatar"]]);

export const TOLERANSI = 2; // poin; selisih sekecil ini dianggap sudah sesuai

// Ukuran halaman sasaran { W, H } untuk halaman yang tampil berukuran tampilW x tampilH.
export function ukuranSasaran(kertas, orientasi, tampilW, tampilH) {
  const k = KERTAS[kertas];
  if (!k) throw new Error("Ukuran kertas tidak dikenal: " + kertas);
  const mendatar = orientasi === "mendatar" || (orientasi !== "tegak" && tampilW > tampilH);
  return mendatar ? { W: k[1], H: k[0] } : { W: k[0], H: k[1] };
}

export function sudahSesuai(tampilW, tampilH, W, H, toleransi = TOLERANSI) {
  return Math.abs(tampilW - W) <= toleransi && Math.abs(tampilH - H) <= toleransi;
}

// Penempatan halaman lama (box = CropBox, sudut = putaran total) di tengah halaman W x H, diperkecil/diperbesar seperlunya
// tanpa memotong dan tanpa meregang. Hasilnya dipakai untuk drawPage pdf-lib: jangkar (x, y), skala, dan rotate
// (derajat berlawanan jarum jam; putaran halaman dipanggang ke dalam isi supaya halaman baru berputar 0).
export function penempatan(box, sudut, W, H, margin = 0) {
  const s90 = normalSudut(sudut);
  const t = ukuranTampil(box, s90);
  const skala = Math.min((W - 2 * margin) / t.w, (H - 2 * margin) / t.h);
  const ox = (W - t.w * skala) / 2, oy = (H - t.h * skala) / 2;
  const bw = box.width * skala, bh = box.height * skala;
  const geser = s90 === 0 ? [0, 0] : s90 === 90 ? [0, bw] : s90 === 180 ? [bw, bh] : [bh, 0];
  return { skala, x: ox + geser[0], y: oy + geser[1], rotate: -s90, lebarIsi: t.w * skala, tinggiIsi: t.h * skala };
}

export function namaUkuran(opsi) {
  if (!opsi) return "";
  const o = ORIENTASI.find(([k]) => k === opsi.orientasi);
  return `${opsi.kertas}${o && opsi.orientasi !== "ikuti" ? ", " + o[1].toLowerCase() : ""}`;
}
