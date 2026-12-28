// Uji server kompres mendalam (kompres-server/) dengan Ghostscript sungguhan. Server dijalankan di port acak, lalu diuji lewat HTTP.
//   GS_BIN=<jalur gswin64c.exe / gs> node tes/kompresserver.test.mjs
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { createRequire } from "module";
import { execFileSync } from "child_process";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { buatServer } from "../kompres-server/server.mjs";
import { argumenGs, rencana, TANGGA } from "../kompres-server/gs.mjs";
import { cek, ringkas, tulisTmp } from "./bantu.mjs";
const tulis = (nama, bytes) => tulisTmp(bytes, nama);

const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const GS = process.env.GS_BIN || "D:/Projek Web Cleo/_scratch/gs/bin/gswin64c.exe";
if (!fs.existsSync(GS)) { console.log("Ghostscript tidak ditemukan (" + GS + "); atur GS_BIN. Uji dilewati."); process.exit(0); }

// ---- murni ----
const a = argumenGs({ nama: "x", pengaturan: "/ebook", resolusi: 110, qfaktor: 1.0 }, "in.pdf", "out.pdf");
cek("argumen: aman dan memakai pdfwrite", a.includes("-dSAFER") && a.includes("-sDEVICE=pdfwrite") && a.includes("-dPDFSETTINGS=/ebook"));
cek("argumen: resolusi menyalakan downsampling untuk warna, abu, dan mono", a.includes("-dColorImageResolution=110") && a.includes("-dGrayImageResolution=110") && a.includes("-dMonoImageResolution=110"));
cek("argumen: berkas masuk dan keluar benar (masuk paling akhir)", a.at(-1) === "in.pdf" && a.at(-2) === "-f" && a.includes("-sOutputFile=out.pdf"));
cek("argumen: ambang downsample 1.0, JPEG dipaksa dengan QFactor langkah", a.includes("-dColorImageDownsampleThreshold=1.0") && a.includes("-dAutoFilterColorImages=false") && a.some((x) => /QFactor 1 /.test(x)));
cek("rencana: tanpa sasaran satu langkah sesuai mode", rencana("maksimal").length === 1 && rencana("maksimal")[0].pengaturan === "/screen");
cek("rencana: dengan sasaran memakai seluruh tangga lembut ke keras", rencana("sedang", 5e5).length === TANGGA.length && rencana("sedang", 5e5)[0].nama === "ringan");
cek("mode tak dikenal jatuh ke sedang", rencana("aneh")[0].nama === "sedang");

// ---- berkas uji ----
const derau = async (seed) => { const b = Buffer.alloc(1600 * 1200 * 3); const h = crypto.createHash("sha256").update(String(seed)).digest(); for (let i = 0; i < b.length; i++) b[i] = (h[i % 32] ^ ((i * 2654435761) >>> 24) ^ (i >> 7)) & 255; return sharp(b, { raw: { width: 1600, height: 1200, channels: 3 } }).blur(1.2).jpeg({ quality: 92 }).toBuffer(); };
const d = await PDFDocument.create(); const f = await d.embedFont(StandardFonts.Helvetica);
for (const n of ["SATU", "DUA"]) { const h = d.addPage([595, 842]); h.drawText("TEKS-" + n + "-DAPAT-DICARI", { x: 40, y: 800, size: 14, font: f }); h.drawImage(await d.embedJpg(await derau(n)), { x: 40, y: 300, width: 515, height: 386 }); }
const asli = Buffer.from(await d.save());
console.log(`berkas uji ${(asli.length / 1e6).toFixed(2)} MB`);

const tmpAwal = () => fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith("lunpia-gs-")).length;
const sebelum = tmpAwal();
const server = buatServer({ GS_BIN: GS, ALLOWED_ORIGINS: "http://localhost:4173", MAX_MB: "3", PARALEL: "2", BATAS_IP: "1000" });
await new Promise((r) => server.listen(0, r));
const dasar = "http://localhost:" + server.address().port;
const kirim = (q, isi, asal = "http://localhost:4173") => fetch(dasar + "/kompres" + q, { method: "POST", body: isi, headers: Object.assign({ "Content-Type": "application/pdf" }, asal ? { Origin: asal } : {}) });

let r = await kirim("?mode=sedang", asli);
const sedang = Buffer.from(await r.arrayBuffer());
cek("mode sedang: 200, PDF, lebih kecil dari asli", r.status === 200 && sedang.subarray(0, 5).toString() === "%PDF-" && sedang.length < asli.length * 0.8, [r.status, sedang.length]);
cek("header ukuran awal dan akhir sesuai", +r.headers.get("x-awal") === asli.length && +r.headers.get("x-akhir") === sedang.length);
cek("CORS: asal yang diizinkan dipantulkan", r.headers.get("access-control-allow-origin") === "http://localhost:4173");
const info = execFileSync("pdfinfo", [tulis("ks-sedang.pdf", sedang)], { encoding: "utf8" });
cek("Poppler membaca hasil: 2 halaman, ukuran 595x842", /Pages:\s+2/.test(info) && /595(\.\d+)? x 842/.test(info), info);
const teks = execFileSync("pdftotext", [tulis("ks-sedang.pdf", sedang), "-"], { encoding: "utf8" });
cek("teks tetap bisa dicari setelah kompres Ghostscript", /TEKS-SATU-DAPAT-DICARI/.test(teks) && /TEKS-DUA-DAPAT-DICARI/.test(teks), teks.slice(0, 80));

r = await kirim("?mode=maksimal", asli); const maks = Buffer.from(await r.arrayBuffer());
cek(`mode maksimal (${(maks.length / 1e3).toFixed(0)} KB) tidak lebih besar dari sedang (${(sedang.length / 1e3).toFixed(0)} KB)`, r.status === 200 && maks.length <= sedang.length);

r = await kirim("?mode=sedang&target=300000", asli); const tgt = Buffer.from(await r.arrayBuffer());
cek(`sasaran 300 KB: hasil ${(tgt.length / 1e3).toFixed(0)} KB, header tercapai sesuai`, r.status === 200 && (tgt.length <= 300000) === (r.headers.get("x-tercapai") === "1"), [tgt.length, r.headers.get("x-tercapai"), r.headers.get("x-langkah")]);
r = await kirim("?mode=sedang&target=1", asli); const mus = Buffer.from(await r.arrayBuffer());
cek("sasaran mustahil (1 byte): tetap 200, hasil terkecil, tercapai=0, bukan lebih besar dari asli", r.status === 200 && r.headers.get("x-tercapai") === "0" && mus.length <= asli.length, [mus.length, r.headers.get("x-langkah")]);
r = await kirim("?mode=sedang&target=" + (asli.length + 1000), asli); const sudah = Buffer.from(await r.arrayBuffer());
cek("sasaran di atas ukuran asli: tercapai=1", r.status === 200 && r.headers.get("x-tercapai") === "1" && sudah.length <= asli.length);

// berkas kecil yang sudah efisien tidak boleh membesar
const kecil = await PDFDocument.create(); kecil.addPage([200, 200]).drawText("kecil", { x: 10, y: 100, size: 12, font: await kecil.embedFont(StandardFonts.Helvetica) });
const kecilBytes = Buffer.from(await kecil.save());
r = await kirim("?mode=sedang", kecilBytes); const kk = Buffer.from(await r.arrayBuffer());
cek("PDF kecil tidak pernah dikembalikan lebih besar dari aslinya", r.status === 200 && kk.length <= kecilBytes.length, [kecilBytes.length, kk.length]);

// penolakan
r = await kirim("", Buffer.from("ini bukan pdf sama sekali, hanya teks biasa")); cek("bukan PDF: 400", r.status === 400);
const rusak = Buffer.concat([Buffer.from("%PDF-1.4\n"), crypto.randomBytes(500)]);
r = await kirim("", rusak); const rr = Buffer.from(await r.arrayBuffer());
cek("PDF rusak: ditolak 422, atau dikembalikan persis apa adanya (tidak pernah berkas baru yang aneh); server tetap hidup", r.status === 422 || (r.status === 200 && rr.equals(rusak) && r.headers.get("x-langkah") === "asli"), [r.status, rr.length]);
r = await kirim("", Buffer.alloc(3.5e6, 1)); cek("lebih dari batas 3 MB: 413", r.status === 413);
r = await kirim("?mode=sedang", asli, "https://situs-asing.example"); cek("asal tidak diizinkan: 403 dan tanpa header CORS", r.status === 403 && !r.headers.get("access-control-allow-origin"));
r = await fetch(dasar + "/kompres", { method: "OPTIONS", headers: { Origin: "http://localhost:4173", "Access-Control-Request-Method": "POST" } });
cek("preflight OPTIONS: 204 dengan metode POST", r.status === 204 && /POST/.test(r.headers.get("access-control-allow-methods")));
r = await fetch(dasar + "/sehat"); cek("/sehat: 200", r.status === 200);
r = await fetch(dasar + "/kompres", { method: "GET" }); cek("GET /kompres: 404", r.status === 404);

// beban: 4 permintaan bersamaan dengan batas paralel 2 -> ada yang ditolak 503, yang diterima tetap benar
const serempak = await Promise.all([1, 2, 3, 4].map(async () => { const x = await kirim("?mode=maksimal", asli); await x.arrayBuffer(); return x.status; }));
cek("4 permintaan serempak (batas 2): hanya 200 atau 503, dan minimal dua berhasil", serempak.every((s) => s === 200 || s === 503) && serempak.filter((s) => s === 200).length >= 2, serempak);
await new Promise((rs) => setTimeout(rs, 300));
cek("tidak ada permintaan tersisa dan berkas sementara semua terhapus", server.sibuk() === 0 && tmpAwal() === sebelum, [server.sibuk(), tmpAwal(), sebelum]);

// batas laju
const ketat = buatServer({ GS_BIN: GS, ALLOWED_ORIGINS: "http://localhost:4173", BATAS_IP: "2" });
await new Promise((rs) => ketat.listen(0, rs));
const kode = []; for (let i = 0; i < 4; i++) { const x = await fetch("http://localhost:" + ketat.address().port + "/kompres", { method: "POST", body: "bukan pdf" }); kode.push(x.status); await x.arrayBuffer(); }
cek("batas laju per IP: permintaan ke-3 dan seterusnya 429", kode[0] === 400 && kode[1] === 400 && kode[2] === 429 && kode[3] === 429, kode);
ketat.close(); server.close();
ringkas();
