// Pilihan huruf untuk kotak teks. PDF hanya memakai huruf bawaan (tanpa menanam huruf), jadi pilihannya tiga keluarga
// standar dengan varian tebal dan miring. Di layar dipakai huruf yang ukurannya sama persis dengan huruf bawaan PDF itu
// (Arial = Helvetica, Times New Roman = Times, Courier New = Courier), supaya letak dan lebar teks tidak bergeser.

// dasar: jarak garis dasar dari atas kotak teks, kelipatan ukuran huruf, pada line-height 1.25 di layar
export const KELUARGA_HURUF = Object.freeze({
  Helvetica: { nama: "Helvetica", css: "Helvetica, Arial, sans-serif", dasar: 0.97, pdf: ["Helvetica", "HelveticaBold", "HelveticaOblique", "HelveticaBoldOblique"] },
  Times: { nama: "Times", css: "'Times New Roman', Times, serif", dasar: 0.96, pdf: ["TimesRoman", "TimesRomanBold", "TimesRomanItalic", "TimesRomanBoldItalic"] },
  Courier: { nama: "Courier", css: "'Courier New', Courier, monospace", dasar: 0.89, pdf: ["Courier", "CourierBold", "CourierOblique", "CourierBoldOblique"] },
});

export const keluargaAman = (k) => (Object.prototype.hasOwnProperty.call(KELUARGA_HURUF, k) ? k : "Helvetica");
// nama huruf di pdf-lib (kunci StandardFonts)
export const namaHurufPdf = (t) => KELUARGA_HURUF[keluargaAman(t.font)].pdf[(t.tebal ? 1 : 0) + (t.miring ? 2 : 0)];
export const dasarTeks = (t) => KELUARGA_HURUF[keluargaAman(t.font)].dasar;
export const gayaHuruf = (t) => `font-family:${KELUARGA_HURUF[keluargaAman(t.font)].css};font-weight:${t.tebal ? 700 : 400};font-style:${t.miring ? "italic" : "normal"};`;
