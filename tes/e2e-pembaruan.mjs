// Uji pembaruan otomatis dan pemberitahuan cangkang APK, dengan service worker asli: server sementara yang isinya
// diganti dari "versi A" ke versi berikutnya, seperti saat ada rilis baru.   npm run build && node tes/e2e-pembaruan.mjs
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { cek, hitung, berkasUji, daftarkan, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";
import fs from "fs";
import path from "path";
import http from "http";

const DASAR = path.resolve("tes/tmp-fitur/versi");
fs.rmSync(DASAR, { recursive: true, force: true });
function buatVersi(nama) {
  const dir = path.join(DASAR, nama);
  fs.cpSync("dist", dir, { recursive: true });
  const index = path.join(dir, "index.html"), sw = path.join(dir, "sw.js");
  fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace("<head>", `<head><meta name="uji-versi" content="${nama}">`));
  const isi = fs.readFileSync(sw, "utf8"), baru = isi.replace(/(url:"index\.html",revision:")[^"]+/, "$1uji-" + nama);
  if (baru === isi) throw new Error("revisi index.html tidak ditemukan di sw.js");
  fs.writeFileSync(sw, baru);
  return dir;
}
const A = buatVersi("A"), B = buatVersi("B"), C = buatVersi("C");
let akar = A;
const TIPE = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") p = "/index.html";
  const f = path.join(akar, p);
  if (!f.startsWith(akar) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TIPE[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(4188, r));
const URL_APP = "http://localhost:4188/";
daftarkan("Contoh.pdf", fs.readFileSync("tes/contoh.pdf"), "application/pdf");

// APK lama dikenali dari document.referrer; di sini dipalsukan lewat penanda di localStorage
const SUNTIK_APK = `(() => { if (localStorage.getItem('uji.referrerApk') === '1') Object.defineProperty(Document.prototype, 'referrer', { configurable: true, get: () => 'android-app://com.bbpomsemarang.lunpia/' }); })();`;

const c = await bukaChrome({ port: 9491 });
const p = pembantu(c);
const versi = () => c.ev(`(document.querySelector('meta[name=uji-versi]')||{}).content`).catch(() => null);
const tungguVersi = async (v, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await versi()) === v) return true; await tidur(300); } return false; };
const adaToast = (pola) => c.ev(`[...document.querySelectorAll('.toast')].some((t) => ${pola}.test(t.textContent))`);
try {
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_APK });
  await c.buka(URL_APP, 2000);
  await p.tunggu(`navigator.serviceWorker.getRegistration().then((r) => !!(r && r.active))`, 20000, "service worker aktif");
  await c.buka(URL_APP, 2000);
  cek("Awal: versi A, dikendalikan service worker", (await versi()) === "A" && (await c.ev(`!!navigator.serviceWorker.controller`)) === true);

  console.log("\n[Pembaruan otomatis]");
  akar = B;
  await c.buka(URL_APP, 500);
  cek("Rilis baru, aplikasi dibuka tanpa dikerjakan apa-apa: terpasang sendiri tanpa tombol", await tungguVersi("B"), await versi());
  await tidur(1500);

  akar = C;
  await p.bukaDokumen("Contoh.pdf");
  await c.ev(`window.__penanda = 'belum dimuat ulang'; navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)`);
  await p.tunggu(`[...document.querySelectorAll('.toast')].some((t) => /Versi baru LUNPIA/.test(t.textContent))`, 20000, "tawaran versi baru");
  await tidur(1500);
  cek("Sedang mengerjakan dokumen: TIDAK dimuat ulang sendiri, hanya ditawarkan", (await c.ev(`window.__penanda`)) === "belum dimuat ulang" && (await versi()) === "B" && (await p.dok("d.nama")) === "Contoh.pdf");
  await c.klik(".toast .toast-aksi");
  cek("Tombol 'Muat ulang' memasang versi baru", await tungguVersi("C"), await versi());
  await tidur(1500);

  console.log("\n[Pemberitahuan APK lama]");
  const POLA = "/aplikasi Android LUNPIA versi baru/";
  await c.buka(URL_APP, 2000);
  cek("Di peramban biasa: tidak ada pemberitahuan APK", (await adaToast(POLA)) === false);
  await c.ev(`localStorage.setItem('uji.referrerApk','1'); localStorage.removeItem('lunpia.apk')`);
  await c.buka(URL_APP, 2000);
  cek("APK lama (3.1.x, tanpa ?apk): diberi tahu ada APK baru dengan tombol Unduh", (await adaToast(POLA)) === true && (await c.ev(`[...document.querySelectorAll('.toast .toast-aksi')].some((b) => b.textContent === 'Unduh')`)) === true);
  await c.buka(URL_APP + "?apk=2", 2000);
  cek("APK baru (?apk=2): tidak diberi tahu, alamat dibersihkan", (await adaToast(POLA)) === false && (await c.ev(`location.search`)) === "");
  await c.buka(URL_APP, 2000);
  cek("APK baru dibuka lewat tautan (tanpa ?apk): tetap tidak diberi tahu", (await adaToast(POLA)) === false);
  await c.ev(`localStorage.removeItem('uji.referrerApk')`);

  cek("Tidak ada galat JavaScript", c.galat.length === 0, c.galat);
} catch (e) { cek("uji berjalan sampai selesai", false, String(e.stack).split("\n").slice(0, 3).join(" / ")); }
finally { c.tutup(); server.close(); }
console.log(`\n${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
