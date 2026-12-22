// Uji urutan berkas sebelum digabung: node tes/urutan.test.mjs
import { urutkanBerkas, pindahButir, CARA_URUT } from "../src/inti/urutan.js";
let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + JSON.stringify(info).slice(0, 300) : "")); };
const nama = (d) => d.map((x) => x.nama).join(",");
const b = (n, w) => ({ nama: n, waktu: w });

const d = [b("hal10.pdf", 5), b("Hal2.pdf", 9), b("hal1.pdf", 1), b("lampiran.pdf", 3)];
cek("nama A–Z: angka dibaca sebagai angka, huruf besar/kecil sama", nama(urutkanBerkas(d, "nama")) === "hal1.pdf,Hal2.pdf,hal10.pdf,lampiran.pdf", nama(urutkanBerkas(d, "nama")));
cek("nama Z–A: kebalikannya", nama(urutkanBerkas(d, "nama-balik")) === "lampiran.pdf,hal10.pdf,Hal2.pdf,hal1.pdf");
cek("tanggal: yang paling lama dulu", nama(urutkanBerkas(d, "tanggal")) === "hal1.pdf,lampiran.pdf,hal10.pdf,Hal2.pdf");
cek("balik urutan", nama(urutkanBerkas(d, "balik")) === "lampiran.pdf,hal1.pdf,Hal2.pdf,hal10.pdf");
cek("daftar asli tidak berubah", nama(d) === "hal10.pdf,Hal2.pdf,hal1.pdf,lampiran.pdf");
cek("tanggal tidak diketahui dianggap paling lama, sama waktu diurut nama", nama(urutkanBerkas([b("b.pdf", 5), b("z.pdf"), b("a.pdf", 5), b("c.pdf")], "tanggal")) === "c.pdf,z.pdf,a.pdf,b.pdf", nama(urutkanBerkas([b("b.pdf", 5), b("z.pdf"), b("a.pdf", 5), b("c.pdf")], "tanggal")));
cek("cara tak dikenal: urutan tetap", nama(urutkanBerkas(d, "acak")) === nama(d));
cek("daftar kosong dan satu butir aman", urutkanBerkas([], "nama").length === 0 && urutkanBerkas([b("x")], "balik").length === 1);
cek("nama kosong tidak membuat galat", urutkanBerkas([{ waktu: 1 }, b("a")], "nama").length === 2);
cek("empat cara urut ada namanya", Object.keys(CARA_URUT).join() === "nama,nama-balik,tanggal,balik");

const l = ["a", "b", "c", "d"];
cek("pindahButir: a ke akhir", pindahButir(l, 0, 3).join("") === "bcda");
cek("pindahButir: d ke awal", pindahButir(l, 3, 0).join("") === "dabc");
cek("pindahButir: b ke posisi 2", pindahButir(l, 1, 2).join("") === "acbd");
cek("pindahButir: indeks tak sah atau sama = tidak berubah", pindahButir(l, 1, 1).join("") === "abcd" && pindahButir(l, -1, 2).join("") === "abcd" && pindahButir(l, 0, 9).join("") === "abcd");
cek("pindahButir tidak mengubah daftar asli", l.join("") === "abcd");
console.log(`\nRINGKAS: ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
