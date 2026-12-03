// Uji Ekstraksi Data: node tes/data.test.mjs
// SQL (tokenizer, escape, daftar kolom, ALTER), penulisan SQL, Excel dibaca dari berkas buatan openpyxl dan ditulis
// untuk dibaca openpyxl (pembuat/pembaca independen).
import { bacaSql, tulisSql, bacaXlsx, tulisXlsx, gabungTabel, pecahPernyataan } from "../src/inti/data.js";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + (typeof info === "string" ? info : JSON.stringify(info)).slice(0, 400) : "")); };
const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- SQL: pembaca ----------
const dump = `-- dump contoh
/*!40101 SET NAMES utf8 */;
create database lab_uji;
use lab_uji;
CREATE TABLE \`sampel\` (
  \`id\` int(11) NOT NULL,
  \`nama\` varchar(100) DEFAULT NULL, -- komentar; dengan titik koma
  \`catatan\` text DEFAULT 'a;b',
  PRIMARY KEY (\`id\`),
  KEY \`k_nama\` (\`nama\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8;
ALTER TABLE \`sampel\` ADD UNIQUE KEY \`u\` (\`nama\`);
ALTER TABLE sampel MODIFY id int(11) NOT NULL AUTO_INCREMENT;
INSERT INTO \`sampel\` VALUES (1,'Parasetamol; 500 mg','Ada \\'kutip\\' dan "ganda"'),(2,'It''s ok',NULL),
(3,"Baris\\nbaru dan \\\\ garis miring",'x),(y');
INSERT INTO sampel (catatan, id, nama) VALUES ('urut beda', 4, 'Dibalik');
INSERT INTO sampel VALUES (5,'terlalu sedikit');
INSERT INTO lain (a,b) VALUES (1,-2.5),(NOW(),0x1F);
CREATE TABLE kosong (a int, b int);
`;
const r = bacaSql(dump);
const sam = r.tabel.find((t) => t.nama === "sampel");
cek("SQL: nama database terbaca", r.namaDb === "lab_uji", r.namaDb);
cek("SQL: kolom CREATE TABLE tanpa PRIMARY KEY/KEY (komentar dan DEFAULT berisi titik koma tidak mengganggu)", sama(sam.kolom, ["id", "nama", "catatan"]), sam.kolom);
cek("SQL: dua ALTER TABLE (ADD dan MODIFY) tersimpan utuh", sam.ubahAsli.length === 2 && /MODIFY id/.test(sam.ubahAsli[1]), sam.ubahAsli);
cek("SQL: CREATE TABLE asli tersimpan utuh sampai titik koma penutup", sam.buatAsli.startsWith("CREATE TABLE `sampel`") && sam.buatAsli.endsWith("CHARSET=utf8;"));
cek("SQL: titik koma di dalam teks tidak memotong INSERT (baris 1)", sam.baris[0][1] === "Parasetamol; 500 mg", sam.baris[0]);
cek("SQL: escape \\' dan \" didekode", sam.baris[0][2] === `Ada 'kutip' dan "ganda"`, sam.baris[0][2]);
cek("SQL: '' didekode dan NULL menjadi null", sam.baris[1][1] === "It's ok" && sam.baris[1][2] === null, sam.baris[1]);
cek("SQL: \\n dan \\\\ didekode, tanda kurung di dalam teks aman", sam.baris[2][1] === "Baris\nbaru dan \\ garis miring" && sam.baris[2][2] === "x),(y", sam.baris[2]);
cek("SQL: daftar kolom pada INSERT dipetakan ke urutan tabel", sama(sam.baris[3], ["4", "Dibalik", "urut beda"]), sam.baris[3]);
cek("SQL: baris dengan jumlah nilai salah dilewati DAN dilaporkan (tidak diam-diam)", sam.baris.length === 4 && r.dilewati === 1 && r.peringatan.some((x) => /1 nilai|2 nilai/.test(x)), [sam.baris.length, r.dilewati, r.peringatan]);
const lain = r.tabel.find((t) => t.nama === "lain");
cek("SQL: tabel tanpa CREATE dibentuk dari daftar kolom; nilai negatif, fungsi, heksadesimal apa adanya", lain && sama(lain.kolom, ["a", "b"]) && sama(lain.baris, [["1", "-2.5"], ["NOW()", "0x1F"]]), lain);
cek("SQL: tabel kosong tetap muncul", r.tabel.some((t) => t.nama === "kosong" && t.baris.length === 0));
cek("SQL: pecahPernyataan melewati komentar /*! */ dan -- tanpa membuat pernyataan palsu", pecahPernyataan("/*!40 SET x */; -- c;\nSELECT 1;").length === 1);

// ---------- SQL: penulis (format sama dengan LUNPIA 2.x) ----------
const t1 = { nama: "mini", kolom: ["a", "b"], baris: [["1", 'x"y'], [null, "baris\nbaru \\"]], ubahAsli: [] };
const teks = tulisSql([t1], "db1");
cek("SQL tulis: kepala 'create database; use', INSERT dengan tanda kutip ganda, NULL, escape", teks.startsWith("create database db1;\nuse db1;\nCREATE TABLE `mini` (") && teks.includes('INSERT INTO mini VALUES ("1","x\\"y"),\n(NULL,"baris\\nbaru \\\\");'), teks);
const banyak = { nama: "besar", kolom: ["n"], baris: Array.from({ length: 130 }, (_, i) => [String(i)]), ubahAsli: [] };
const tb = tulisSql([banyak]);
cek("SQL tulis: 60 baris per INSERT dipisah satu baris kosong (130 baris = 3 INSERT)", (tb.match(/INSERT INTO/g) || []).length === 3 && tb.includes(";\n\nINSERT INTO besar VALUES"), tb.slice(-80));
const bolak = bacaSql(tulisSql(r.tabel, r.namaDb));
cek("SQL: tulis lalu baca ulang menghasilkan data yang sama (semua tabel, termasuk karakter khusus)", sama(bolak.tabel.map((t) => [t.nama, t.kolom, t.baris]), r.tabel.map((t) => [t.nama, t.kolom, t.baris])), bolak.tabel.map((t) => t.nama));
const lama = `create database x;\nuse x;\nCREATE TABLE t (a text, b text);\n\nINSERT INTO t VALUES ("1","dua \\"kutip\\""),\n(NULL,"tiga");\n`;
const bl = bacaSql(lama);
cek("SQL: keluaran format LUNPIA 2.x terbaca benar", sama(bl.tabel[0].baris, [["1", 'dua "kutip"'], [null, "tiga"]]), bl.tabel[0].baris);

// ---------- Excel ----------
const PY = path.resolve("tes/data/buat-xlsx.py");
const xl = bacaXlsx(fs.readFileSync("tes/data/uji-openpyxl.xlsx"));
const nama = xl.tabel.map((t) => t.nama);
cek("Excel: lembar kosong dilewati, lembar tersembunyi ikut terbaca", sama(nama, ["Sampel Uji", "Tersembunyi", "Kolom Lebih"]), nama);
const s1 = xl.tabel[0];
cek("Excel: judul kolom", sama(s1.kolom, ["No", "Nama Produk", "Tanggal Uji", "Waktu", "Kadar (%)", "Lulus", "Catatan", "Rumus"]), s1.kolom);
cek("Excel: baris kosong dilewati (4 baris data)", s1.baris.length === 4, s1.baris.length);
cek("Excel: tanggal, jam, desimal, boolean, kutip & simbol XML", sama(s1.baris[0].slice(0, 7), ["1", "Parasetamol 500 mg", "2026-03-11", "08:30:15", "99.5", "True", 'Tanda & <kutip> "ganda"']), s1.baris[0]);
cek("Excel: spasi di tepi, tanggal+jam, 0.3 (0.1+0.2), False, baris baru dalam sel", sama(s1.baris[1].slice(0, 7), ["2", "  Spasi di tepi  ", "2026-03-12 14:05:09", null, "0.3", "False", "Baris\nbaru"]), s1.baris[1]);
cek("Excel: Unicode/emoji, angka 13 digit, teks '007' tetap teks, sel kosong = null", sama(s1.baris[2].slice(0, 7), [ "3", "Unicode: é ñ 中文 😀", null, null, "1234567890123", null, "007"]), s1.baris[2]);
cek("Excel: teks '0123' tidak menjadi angka; 1e-7 terbaca", s1.baris[3][1] === "0123" && s1.baris[3][4] === "1e-7", s1.baris[3]);
cek("Excel: data lebih lebar dari judul menambah kolom Col_N", sama(xl.tabel[2].kolom, ["x", "y", "Col_2"]) && sama(xl.tabel[2].baris, [["1", "2", "3"]]), xl.tabel[2]);

// tulis oleh LUNPIA -> dibaca openpyxl
const tulis = [
  { nama: "Hasil: Uji/1?", kolom: ["No", "Nama", "Catatan"], baris: [["001", "Kapsul & <tablet>", "baris\nbaru"], [null, "  spasi  ", 'kutip " ganda'], ["3", "中文 😀", "\u0001ctrl dibuang"]], ubahAsli: [] },
  { nama: "Hasil: Uji/1?", kolom: ["x"], baris: [["a"]], ubahAsli: [] }, // nama ganda
  { nama: "N".repeat(40), kolom: ["y"], baris: [], ubahAsli: [] },
];
const bytesX = tulisXlsx(tulis);
const f = path.join(os.tmpdir(), "lunpia_tulis.xlsx"); fs.writeFileSync(f, bytesX);
let py; try { py = JSON.parse(execFileSync("python", [PY, "baca", f], { encoding: "utf8" })); } catch (e) { py = { galat: String(e.message).slice(0, 300) }; }
const kunci = Object.keys(py);
cek("Excel tulis: nama lembar dibersihkan (karakter terlarang), dibuat unik, dan dipotong 31 huruf", sama(kunci, ["Hasil_ Uji_1_", "Hasil_ Uji_1__2", "N".repeat(31)]), kunci);
const la = py["Hasil_ Uji_1_"] || [];
cek("Excel tulis: openpyxl membaca judul, teks '001', simbol XML, baris baru, spasi, Unicode", sama(la[0], ["No", "Nama", "Catatan"]) && sama(la[1], ["001", "Kapsul & <tablet>", "baris\nbaru"]) && sama(la[2], ["", "  spasi  ", 'kutip " ganda']) && sama(la[3].slice(0, 2), ["3", "中文 😀"]), la);
cek("Excel tulis: karakter kontrol terlarang dibuang", la[3] && la[3][2] === "ctrl dibuang", la[3]);
const lagi = bacaXlsx(bytesX);
cek("Excel: tulis lalu baca ulang oleh LUNPIA sendiri", sama(lagi.tabel[0].baris.map((b) => b.slice(0, 2)), [["001", "Kapsul & <tablet>"], [null, "  spasi  "], ["3", "中文 😀"]]) && lagi.tabel.length === 3, lagi.tabel.map((t) => t.nama));

// ---------- Gabung (Import) ----------
const sek = [{ nama: "a", kolom: ["x", "y"], baris: [["1", "2"]] }, { nama: "b", kolom: ["z"], baris: [] }];
const g = gabungTabel(sek, [{ nama: "a", kolom: ["x", "y"], baris: [["3", "4"]] }, { nama: "b", kolom: ["beda"], baris: [["9"]] }, { nama: "c", kolom: ["q"], baris: [["7"]] }]);
cek("Import: kolom sama ditambah, kolom beda ditolak, nama baru dibuat, urut abjad", g.barisDitambah === 1 && sama(g.ditolak, ["b"]) && g.tabelBaru === 1 && sama(sek.map((t) => t.nama), ["a", "b", "c"]) && sek[0].baris.length === 2, g);

console.log(`\nRINGKAS: ${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
