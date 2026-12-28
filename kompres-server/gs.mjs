// Menyusun argumen Ghostscript untuk kompres mendalam. Murni (tanpa menjalankan apa pun) supaya bisa diuji.
// Tingkat dari lembut ke keras; pencarian ukuran sasaran mencoba berurutan sampai hasilnya <= sasaran.
// resolusi: dpi gambar sasaran; qfaktor: kekuatan kompresi JPEG Ghostscript (makin besar makin kecil dan kasar).
// Resolusi dan kualitas dipaksa eksplisit: dengan pengaturan standar saja Ghostscript membiarkan JPEG yang resolusinya
// masih di bawah 1,5 kali sasaran, sehingga berkas tidak mengecil.
export const TANGGA = [
  { nama: "ringan", pengaturan: "/printer", resolusi: 200, qfaktor: 0.4 },
  { nama: "sedang", pengaturan: "/ebook", resolusi: 150, qfaktor: 0.76 },
  { nama: "padat", pengaturan: "/ebook", resolusi: 110, qfaktor: 1.0 },
  { nama: "maksimal", pengaturan: "/screen", resolusi: 72, qfaktor: 1.3 },
  { nama: "ekstrem", pengaturan: "/screen", resolusi: 60, qfaktor: 2.0 },
];
export const MODE = ["ringan", "sedang", "maksimal"];

export function indeksMode(mode) {
  const i = TANGGA.findIndex((t) => t.nama === mode);
  return i < 0 ? 1 : i;
}

// masuk/keluar: jalur berkas. -dSAFER ditulis tegas walau Ghostscript baru sudah memakainya secara bawaan.
export function argumenGs(langkah, masuk, keluar) {
  const a = ["-dSAFER", "-dBATCH", "-dNOPAUSE", "-dQUIET", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.6", "-dPDFSETTINGS=" + langkah.pengaturan, "-dDetectDuplicateImages=true", "-dCompressFonts=true", "-dSubsetFonts=true"];
  for (const j of ["Color", "Gray", "Mono"]) a.push(`-d${j}ImageResolution=${langkah.resolusi}`, `-dDownsample${j}Images=true`, `-d${j}ImageDownsampleType=/Bicubic`, `-d${j}ImageDownsampleThreshold=1.0`);
  for (const j of ["Color", "Gray"]) a.push(`-dAutoFilter${j}Images=false`, `-d${j}ImageFilter=/DCTEncode`);
  const q = langkah.qfaktor;
  a.push("-sOutputFile=" + keluar, "-c", `<< /ColorACSImageDict << /QFactor ${q} /Blend 1 /ColorTransform 1 /HSamples [2 1 1 2] /VSamples [2 1 1 2] >> /GrayACSImageDict << /QFactor ${q} /Blend 1 /HSamples [1 1 1 1] /VSamples [1 1 1 1] >> >> setdistillerparams`, "-f", masuk);
  return a;
}

// Dari mode dan sasaran, urutan langkah yang dicoba. Tanpa sasaran: satu langkah (sesuai mode).
export function rencana(mode, target) {
  if (!target) return [TANGGA[indeksMode(mode)]];
  return TANGGA.slice(0);
}
