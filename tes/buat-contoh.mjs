// Membuat PDF contoh mirip CP (beberapa halaman, salah satunya mendatar dan satu sudah diputar) untuk pengujian.
import { PDFDocument, StandardFonts, rgb, degrees } from "@cantoo/pdf-lib";
import fs from "fs";
const d = await PDFDocument.create();
const f = await d.embedFont(StandardFonts.Helvetica);
const fb = await d.embedFont(StandardFonts.HelveticaBold);
for (let i = 1; i <= 6; i++) {
  const mendatar = i === 4;
  const p = d.addPage(mendatar ? [842, 595] : [595, 842]);
  const { width: W, height: H } = p.getSize();
  p.drawText("CATATAN PENGUJIAN", { x: 60, y: H - 70, size: 16, font: fb, color: rgb(0.1, 0.1, 0.3) });
  p.drawText("No. Sampel: 26.105.101.01.01.0072   Halaman sumber " + i, { x: 60, y: H - 95, size: 11, font: f });
  for (let b = 0; b < 22; b++) p.drawText("Parameter uji " + (b + 1) + " ........................................ Memenuhi syarat", { x: 60, y: H - 140 - b * 22, size: 10, font: f, color: rgb(0.25, 0.25, 0.25) });
  p.drawText("Penguji,", { x: 60, y: 120, size: 11, font: f });
  p.drawText("Penyelia,", { x: W - 200, y: 120, size: 11, font: f });
  p.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: rgb(0.7, 0.75, 0.85), borderWidth: 1 });
  if (i === 5) p.setRotation(degrees(90)); // halaman yang sudah diputar di berkas asli
}
fs.writeFileSync("tes/contoh.pdf", await d.save());
console.log("tes/contoh.pdf dibuat");
