// Menyalin data huruf dan peta karakter pdf.js ke public/pdfjs supaya PDF dengan huruf tidak tertanam tampil benar, juga tanpa internet.
import fs from "fs";
import path from "path";
const asal = path.resolve("node_modules/pdfjs-dist");
const tujuan = path.resolve("public/pdfjs");
for (const d of ["cmaps", "standard_fonts"]) {
  fs.rmSync(path.join(tujuan, d), { recursive: true, force: true });
  fs.cpSync(path.join(asal, d), path.join(tujuan, d), { recursive: true });
}
console.log("aset pdf.js disalin ke public/pdfjs");
