// Uji pencarian target ukuran kompres (logika murni): node tes/targetkompres.test.mjs
import { cariTingkatTarget, TANGGA, TINGKAT } from "../src/layanan/kompres.js";
import { cek, ringkas } from "./bantu.mjs";

// ukuran tiruan yang menurun mengikuti tangga
const ukuranTiruan = (daftar) => { const jejak = []; const f = async (i) => { jejak.push(i); return daftar[i]; }; f.jejak = jejak; return f; };
const MB = 1e6;
const daftar = [9 * MB, 7 * MB, 5 * MB, 3.5 * MB, 2.4 * MB, 1.6 * MB, 1.0 * MB, 0.6 * MB];

console.log("[1] Pencarian biner");
let f = ukuranTiruan(daftar), r = await cariTingkatTarget(8, f, 2.5 * MB);
cek("target 2,5 MB -> tingkat 4 (2,4 MB), tingkat terlembut yang cukup", r.indeks === 4 && r.tercapai && r.ukuran === 2.4 * MB, r);
cek("jumlah percobaan <= 4 dari 8 tingkat", f.jejak.length <= 4, f.jejak);
cek("percobaan pertama selalu tingkat terkuat", f.jejak[0] === 7);
f = ukuranTiruan(daftar); r = await cariTingkatTarget(8, f, 10 * MB);
cek("target sangat longgar -> tingkat paling lembut (0)", r.indeks === 0 && r.tercapai, r);
f = ukuranTiruan(daftar); r = await cariTingkatTarget(8, f, 0.6 * MB);
cek("target tepat sama dengan hasil terkuat -> tercapai di tingkat terkuat", r.indeks === 7 && r.tercapai);
f = ukuranTiruan(daftar); r = await cariTingkatTarget(8, f, 0.3 * MB);
cek("target tak tercapai -> tingkat terkuat, tercapai=false, hanya satu percobaan", r.indeks === 7 && !r.tercapai && r.ukuran === 0.6 * MB && f.jejak.length === 1, r);
f = ukuranTiruan(daftar); r = await cariTingkatTarget(8, f, 8.9 * MB);
cek("target 8,9 MB -> tingkat 1 (7 MB) bukan 0 (9 MB)", r.indeks === 1 && r.ukuran === 7 * MB, r);
for (const [target, harapan] of [[9 * MB, 0], [7.5 * MB, 1], [5 * MB, 2], [3.5 * MB, 3], [1.7 * MB, 5], [1.0 * MB, 6]]) {
  f = ukuranTiruan(daftar); r = await cariTingkatTarget(8, f, target);
  cek(`target ${(target / MB).toFixed(1)} MB -> tingkat ${harapan}`, r.indeks === harapan && r.tercapai, r);
}
f = ukuranTiruan([100]); r = await cariTingkatTarget(1, f, 200);
cek("satu tingkat saja yang cukup", r.indeks === 0 && r.tercapai);
// ukuran tidak menurun mulus (ada yang naik sedikit): hasilnya tetap memenuhi target
const bergelombang = [9 * MB, 6 * MB, 6.2 * MB, 3 * MB, 3.1 * MB, 1.6 * MB, 1.7 * MB, 0.6 * MB];
for (let t = 0.7 * MB; t < 9 * MB; t += 0.37 * MB) {
  f = ukuranTiruan(bergelombang); r = await cariTingkatTarget(8, f, t);
  if (!r.tercapai || r.ukuran > t) { cek(`bergelombang: hasil memenuhi target ${(t / MB).toFixed(2)} MB`, false, r); }
}
cek("ukuran bergelombang: hasil selalu memenuhi target dan tidak pernah melebihinya", true);

console.log("\n[2] Tangga dan tingkat");
cek("tangga: 8 langkah, ukuran maks dan mutu menurun ketat", TANGGA.length === 8 && TANGGA.every((x, i) => i === 0 || (x.maks < TANGGA[i - 1].maks && x.mutu < TANGGA[i - 1].mutu)));
cek("langkah terlembut setara kompresi ringan, terkuat lebih kuat dari maksimal", TANGGA[0].maks >= TINGKAT.less.maks && TANGGA[7].maks < TINGKAT.extreme.maks && TANGGA[7].mutu < TINGKAT.extreme.mutu);
cek("mode selektif: hanya gambar berat (minByte 120 KB), mutu tinggi", TINGKAT.selektif.minByte === 120000 && TINGKAT.selektif.mutu >= 0.7);
cek("tingkat lain tanpa minByte (bawaan 6000)", TINGKAT.recommended.minByte === undefined);
cek("tangga beku (tidak bisa diubah)", Object.isFrozen(TANGGA) && Object.isFrozen(TANGGA[0]));
ringkas();
