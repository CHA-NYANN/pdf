// Pembantu bersama untuk tes inti yang membuat PDF sungguhan dan memeriksanya dengan Poppler.
import { PDFDocument, StandardFonts, rgb } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { Dokumen } from "../src/inti/dokumen.js";

export const hitung = { lulus: 0, gagal: 0 };
export const cek = (nama, ok, info) => { ok ? hitung.lulus++ : hitung.gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + String(info).slice(0, 300) : "")); };
export const dekat = (a, b, tol) => Math.abs(a - b) <= tol;
export const adaPoppler = (() => { try { execFileSync("pdftoppm", ["-v"], { stdio: "ignore" }); return true; } catch (e) { return false; } })();

// PDF sumber: tiap elemen ukuran = [lebar, tinggi]; opsi.rotasi per halaman, opsi.teks per halaman (ditulis di (50, tinggi-80))
export async function pdfSumber(ukuran, { rotasi = [], teks = [], kotakMerah = [] } = {}) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  ukuran.forEach(([w, h], i) => {
    const p = d.addPage([w, h]);
    if (rotasi[i]) p.setRotation({ type: "degrees", angle: rotasi[i] });
    if (teks[i]) p.drawText(teks[i], { x: 50, y: h - 80, size: 20, font: f });
    if (kotakMerah[i]) { const [x, y, kw, kh] = kotakMerah[i]; p.drawRectangle({ x, y, width: kw, height: kh, color: rgb(0.85, 0.1, 0.15) }); }
  });
  return d.save();
}

export async function dokumenDari(bytes, nama = "uji.pdf") {
  const dok = new Dokumen(nama);
  const d = await PDFDocument.load(bytes);
  const info = d.getPages().map((pg) => { const { x, y, width, height } = pg.getCropBox(); return { box: { x, y, width, height }, rotasi: pg.getRotation().angle || 0 }; });
  const { id } = dok.tambahSumber({ bytes: new Uint8Array(bytes), nama, info });
  dok.sisipkanHalaman(dok.halamanDariSumber(id, info), 0, true);
  return dok;
}

const tmp = (n) => path.join(os.tmpdir(), n);
export function tulisTmp(bytes, nama) { const f = tmp(nama); fs.writeFileSync(f, bytes); return f; }

// { halaman, ukuran: [[w,h],...], judul, penulis, subjek, kataKunci, pembuat, produsen }
export function infoPdf(bytes) {
  const f = tulisTmp(bytes, "lunpia_info.pdf");
  const k = execFileSync("pdfinfo", ["-f", "1", "-l", "9999", f], { encoding: "utf8" });
  const ambil = (kunci) => { const m = new RegExp("^" + kunci + ":\\s*(.*)$", "m").exec(k); return m ? m[1].trim() : ""; };
  const ukuran = [...k.matchAll(/^Page\s+\d+ size:\s*([\d.]+) x ([\d.]+) pts/gm)].map((m) => [parseFloat(m[1]), parseFloat(m[2])]);
  return { halaman: parseInt(ambil("Pages"), 10), ukuran, judul: ambil("Title"), penulis: ambil("Author"), subjek: ambil("Subject"), kataKunci: ambil("Keywords"), pembuat: ambil("Creator"), produsen: ambil("Producer") };
}

export function teksPdf(bytes) {
  const f = tulisTmp(bytes, "lunpia_teks.pdf");
  return execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" });
}

// Menggambar halaman ke piksel RGB: { w, h, data }
export function piksel(bytes, halaman = 1, dpi = 72) {
  const f = tulisTmp(bytes, "lunpia_px.pdf");
  const awalan = tmp("lunpia_px_hasil");
  for (const n of fs.readdirSync(os.tmpdir())) if (n.startsWith("lunpia_px_hasil")) fs.unlinkSync(tmp(n));
  execFileSync("pdftoppm", ["-r", String(dpi), "-f", String(halaman), "-l", String(halaman), f, awalan], { stdio: "ignore" });
  const nama = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("lunpia_px_hasil") && n.endsWith(".ppm")).sort().pop();
  const b = fs.readFileSync(tmp(nama));
  fs.unlinkSync(tmp(nama));
  const m = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(b.subarray(0, 40).toString("latin1"));
  return { w: +m[1], h: +m[2], data: b.subarray(m[0].length) };
}

// kotak pembatas piksel yang cocok dengan syarat: { x0, y0, x1, y1, n } atau null
export function kotakWarna(g, cocok) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = (y * g.w + x) * 3;
    if (cocok(g.data[i], g.data[i + 1], g.data[i + 2])) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return n ? { x0, y0, x1, y1, n } : null;
}
export const merah = (r, g, b) => r > 170 && g < 90 && b < 90;
export const bukanPutih = (r, g, b) => r < 245 || g < 245 || b < 245;
export const ringkas = () => { console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`); process.exit(hitung.gagal ? 1 : 0); };
