// Uji penerima masukan (masukan/Code.js).   node tes/masukan.test.mjs
import { muatPenerima } from "./tiruan-masukan.mjs";

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { if (ok) { lulus++; console.log("  ok    " + nama); } else { gagal++; console.log("  GAGAL " + nama + (info ? "  -> " + info : "")); } };
const contoh = { jenis: "bug", bagian: "Gabung PDF", isi: "Gabung dua berkas, halaman kedua terbalik.", nama: "Uji", unit: "Teranapza", versi: "3.4.0", perangkat: "Peramban, Windows" };

let p = muatPenerima();
const j = p.kirim(contoh);
cek("masukan sah diterima", j.ok === true, JSON.stringify(j));
cek("judul kolom dibuat sekali lalu baris masukan", p.baris.length === 2 && p.baris[0][0] === "Waktu" && p.baris[1].length === p.baris[0].length, JSON.stringify(p.baris));
cek("isi baris sesuai, status Baru", p.baris[1][1] === "Laporan bug" && p.baris[1][3] === contoh.isi && p.baris[1][5] === "Teranapza" && p.baris[1][8] === "Baru");

p = muatPenerima();
p.kirim({ ...contoh, isi: '=IMPORTXML("http://contoh","//a") jahat', nama: "+62 812", unit: "@lab", bagian: "-x" });
const b = p.baris[1];
cek("teks yang diawali = + - @ tidak menjadi rumus", [b[2], b[3], b[4], b[5]].every((s) => s.startsWith("'")), JSON.stringify(b));

p = muatPenerima();
p.kirim({ ...contoh, nama: "0812345", unit: "OBASKK" });
cek("versi dan angka tetap teks (tidak menjadi tanggal), tulisan biasa apa adanya", p.baris[1][6] === "'3.4.0" && p.baris[1][4] === "'0812345" && p.baris[1][5] === "OBASKK" && p.baris[1][7] === "Peramban, Windows", JSON.stringify(p.baris[1]));

p = muatPenerima();
cek("jenis tidak dikenal ditolak", p.kirim({ ...contoh, jenis: "toString" }).ok === false && p.baris.length === 0);
cek("isi terlalu pendek ditolak", p.kirim({ ...contoh, isi: "  abc   " }).ok === false && p.baris.length === 0);
cek("bukan JSON ditolak tanpa galat", p.kirimMentah("halo").ok === false && p.baris.length === 0);
cek("kiriman raksasa ditolak", p.kirimMentah("x".repeat(9000)).ok === false && p.baris.length === 0);
p.kirim({ ...contoh, isi: "a".repeat(5000), nama: "n".repeat(500) });
cek("isi dan nama dipotong sesuai batas", p.baris[1][3].length === 3000 && p.baris[1][4].length === 80);

p = muatPenerima();
let diterima = 0;
for (let i = 0; i < 40; i++) if (p.kirim(contoh).ok) diterima++;
cek("banjir kiriman dibatasi 30 per 10 menit", diterima === 30 && p.baris.length === 31, "diterima " + diterima);
p.cache.clear();
cek("setelah jeda bisa mengirim lagi", p.kirim(contoh).ok === true);

console.log(`\nRINGKAS: ${lulus}/${lulus + gagal} lulus`);
process.exit(gagal ? 1 : 0);
