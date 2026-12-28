// Uji pengolahan foto dokumen (Scan ke PDF): node tes/scan.test.mjs
import { MODE_SCAN, kecerahan, latarKertas, ambangOtsu, olahPiksel } from "../src/inti/scan.js";
import { cek, ringkas } from "./bantu.mjs";

// halaman 300 x 200: kertas dengan cahaya miring (kiri 250 -> kanan 130), "tulisan" garis gelap tebal (nilai relatif 25% dari kertas)
function foto(w = 300, h = 200) {
  const b = new Uint8ClampedArray(w * h * 4), tulisan = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cahaya = 250 - (120 * x) / (w - 1);
    const garis = (y % 40 >= 17 && y % 40 < 22 && x > 20 && x < w - 20) || (x % 60 >= 30 && x % 60 < 34 && y > 20 && y < h - 20);
    tulisan[y * w + x] = garis ? 1 : 0;
    const v = Math.round(garis ? cahaya * 0.25 : cahaya);
    const i = (y * w + x) * 4; b[i] = v; b[i + 1] = v; b[i + 2] = Math.round(v * 0.95); b[i + 3] = 255;
  }
  return { b, tulisan, w, h };
}
const hitung = (b, tulisan, w, h, cocok) => { let n = 0, tot = 0; for (let j = 0; j < w * h; j++) if (tulisan === null || tulisan[j]) { tot++; if (cocok(b[j * 4])) n++; } return n / tot; };

console.log("[1] Dasar");
cek("empat mode tersedia", MODE_SCAN.map((m) => m[0]).join() === "warna,abu,dokumen,hitamputih");
let f = foto();
const asli = f.b.slice();
olahPiksel(f.b, f.w, f.h, "warna");
cek("mode warna tidak mengubah piksel", Buffer.compare(Buffer.from(f.b), Buffer.from(asli)) === 0);
f = foto();
olahPiksel(f.b, f.w, f.h, "abu");
cek("mode abu: R = G = B di semua piksel", (() => { for (let i = 0; i < f.b.length; i += 4) if (f.b[i] !== f.b[i + 1] || f.b[i] !== f.b[i + 2]) return false; return true; })());
cek("mode abu: alpha tetap 255", f.b[3] === 255 && f.b[f.b.length - 1] === 255);

console.log("\n[2] Meratakan cahaya");
f = foto();
const luma = kecerahan(f.b, f.w * f.h);
const latar = latarKertas(luma, f.w, f.h);
cek("latar kertas mengikuti cahaya miring (kiri terang, kanan gelap)", latar[100 * f.w + 10] > 235 && latar[100 * f.w + f.w - 10] < 145, [latar[100 * f.w + 10], latar[100 * f.w + f.w - 10]]);
f = foto();
olahPiksel(f.b, f.w, f.h, "dokumen");
const putihKiri = hitung(f.b, f.tulisan.map((v) => 1 - v), f.w, f.h, (v) => v >= 245);
cek("dokumen: kertas (bukan tulisan) hampir seluruhnya putih walau cahaya miring", putihKiri > 0.97, putihKiri);
cek("dokumen: tulisan tetap gelap di kiri dan kanan halaman", (() => { let gelapKiri = 0, nK = 0, gelapKanan = 0, nR = 0; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { if (!f.tulisan[y * f.w + x]) continue; const v = f.b[(y * f.w + x) * 4]; if (x < f.w / 3) { nK++; if (v < 110) gelapKiri++; } if (x > (2 * f.w) / 3) { nR++; if (v < 110) gelapKanan++; } } return gelapKiri / nK > 0.95 && gelapKanan / nR > 0.95; })());

console.log("\n[3] Hitam putih");
f = foto();
const t = ambangOtsu(kecerahan(f.b, f.w * f.h));
cek("Otsu memberi ambang di antara 0 dan 255", t > 0 && t < 255, t);
olahPiksel(f.b, f.w, f.h, "hitamputih");
cek("hitam putih: hanya nilai 0 dan 255", (() => { for (let i = 0; i < f.b.length; i += 4) if (f.b[i] !== 0 && f.b[i] !== 255) return false; return true; })());
const kertasPutih = hitung(f.b, f.tulisan.map((v) => 1 - v), f.w, f.h, (v) => v === 255);
const tulisanHitam = hitung(f.b, f.tulisan, f.w, f.h, (v) => v === 0);
cek("hitam putih: kertas putih (>97%) dan tulisan hitam (>95%) di seluruh halaman", kertasPutih > 0.97 && tulisanHitam > 0.95, [kertasPutih, tulisanHitam]);

console.log("\n[4] Kasus tepi");
const polos = new Uint8ClampedArray(50 * 50 * 4).fill(200);
olahPiksel(polos, 50, 50, "hitamputih");
cek("gambar polos (tanpa tulisan) tidak error dan seragam", new Set(Array.from(polos).filter((_, i) => i % 4 === 0)).size === 1);
const kecil = new Uint8ClampedArray(3 * 2 * 4).fill(180);
olahPiksel(kecil, 3, 2, "dokumen");
cek("gambar sangat kecil (3 x 2) tidak error", kecil.every((v) => v >= 0 && v <= 255));
const hitamSemua = new Uint8ClampedArray(40 * 40 * 4); for (let i = 3; i < hitamSemua.length; i += 4) hitamSemua[i] = 255;
olahPiksel(hitamSemua, 40, 40, "dokumen");
cek("gambar sangat gelap tidak meledak menjadi putih penuh karena pembagi nol", hitamSemua[0] <= 40, hitamSemua[0]);
ringkas();
