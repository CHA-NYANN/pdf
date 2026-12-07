// Uji pembaruan otomatis aplikasi Windows dari ujung ke ujung:   npm run build && node tes/desktop-update.mjs
// Membuat dua pemasang uji "LUNPIA-Uji" (9.0.0 dan 9.0.1; identitas terpisah, tanpa pintasan, tanpa asosiasi .pdf),
// memasang yang lama di PC ini, membiarkannya memperbarui diri dari server lokal, lalu mencopotnya lagi.
// Argumen "pakai-lama" melewati pembuatan pemasang bila sudah ada.
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import http from "http";

const DESKTOP = path.resolve("desktop");
const DIR = path.resolve("tes/tmp-update");
const NAMA = "LUNPIA-Uji";
const ALAMAT = "http://127.0.0.1:4199/";
const LAMA = "9.0.0", BARU = "9.0.1";
const pasangDi = path.join(process.env.LOCALAPPDATA, "Programs");
const cacheUnduh = path.join(process.env.LOCALAPPDATA, "lunpia-uji-updater");
const dataApp = path.join(process.env.APPDATA, NAMA);
const profil = path.join(DIR, "profil");

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + JSON.stringify(info).slice(0, 300) : "")); };

function buatPemasang(versi) {
  const asli = JSON.parse(fs.readFileSync(path.join(DESKTOP, "package.json"), "utf8")).build;
  const cfg = {
    ...asli,
    appId: "app.lunpia.ujiperbarui",
    productName: NAMA,
    compression: "store",
    directories: { output: path.join(DIR, versi), buildResources: "build" },
    publish: [{ provider: "generic", url: ALAMAT }],
    extraMetadata: { name: "lunpia-uji", productName: NAMA, version: versi },
    win: { ...asli.win, artifactName: NAMA + "-Setup.${ext}" },
    nsis: { ...asli.nsis, createDesktopShortcut: false, createStartMenuShortcut: false, shortcutName: NAMA, uninstallDisplayName: NAMA },
    fileAssociations: [],
  };
  const berkas = path.join(DIR, `cfg-${versi}.json`);
  fs.writeFileSync(berkas, JSON.stringify(cfg, null, 2));
  execFileSync("node", [path.join(DESKTOP, "node_modules", "electron-builder", "cli.js"), "--win", "--x64", "--publish", "never", "--config", berkas], { cwd: DESKTOP, stdio: ["ignore", fs.openSync(path.join(DIR, `bangun-${versi}.log`), "w"), "inherit"] });
}

if (process.argv[2] !== "pakai-lama") {
  fs.rmSync(DIR, { recursive: true, force: true });
  fs.mkdirSync(DIR, { recursive: true });
  execFileSync("node", [path.join(DESKTOP, "siapkan.cjs")], { stdio: "inherit" });
  console.log("membuat pemasang uji " + LAMA + " dan " + BARU + " ...");
  buatPemasang(LAMA);
  buatPemasang(BARU);
}

// server "rilis": menyajikan isi folder versi baru
const permintaan = [];
let hidup = true;
const server = http.createServer((req, res) => {
  const nama = path.basename(decodeURIComponent(new URL(req.url, ALAMAT).pathname));
  permintaan.push(nama);
  const f = path.join(DIR, BARU, nama);
  if (!hidup || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": fs.statSync(f).size });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4199, "127.0.0.1", r));

const exePasang = () => {
  for (const d of ["lunpia-uji", NAMA]) { const f = path.join(pasangDi, d, NAMA + ".exe"); if (fs.existsSync(f)) return f; }
  return null;
};
const versiTerpasang = () => {
  const f = exePasang();
  if (!f) return null;
  try { return execFileSync("powershell", ["-NoProfile", "-Command", `(Get-Item -LiteralPath '${f}').VersionInfo.ProductVersion`], { encoding: "utf8" }).trim(); } catch (e) { return null; }
};
const berjalan = () => { try { return execFileSync("tasklist", ["/FI", `IMAGENAME eq ${NAMA}.exe`, "/NH"], { encoding: "utf8" }).includes(NAMA); } catch (e) { return false; } };
const matikan = () => { try { execFileSync("taskkill", ["/F", "/T", "/IM", NAMA + ".exe"], { stdio: "ignore" }); } catch (e) { /* tidak berjalan */ } };
const tungguHingga = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await tidur(1000); } return false; };
const pasangLama = async () => {
  matikan();
  fs.rmSync(cacheUnduh, { recursive: true, force: true });
  execFileSync(path.join(DIR, LAMA, NAMA + "-Setup.exe"), ["/S"]);
  await tungguHingga(() => (versiTerpasang() || "").startsWith(LAMA), 120000);
};
let port = 9395;
const jalankan = async () => {
  const exe = exePasang();
  const c = await bukaChrome({ port: ++port, tanpaEmulasi: true, program: { exe, args: ["--user-data-dir=" + profil], cwd: path.dirname(exe) } });
  c.tunggu = (expr, ms) => tungguHingga(() => c.ev(expr).catch(() => false), ms);
  await c.tunggu(`!!window.__lunpia`, 30000);
  return c;
};
const TOAST = `[...document.querySelectorAll('.toast')].some((t) => /sudah diunduh/.test(t.textContent))`;
const klikPasang = (c) => c.ev(`[...document.querySelectorAll('.toast .toast-aksi')].find((b) => b.textContent === 'Pasang sekarang').click()`);
const PDF = fs.readFileSync("tes/contoh.pdf").toString("base64");
const bukaDanUbah = async (c) => {
  await c.ev(`(function(){var u=Uint8Array.from(atob('${PDF}'),(x)=>x.charCodeAt(0)); return window.__lunpia.bukaBanyak([{nama:'Uji.pdf',bytes:u,ukuran:u.length}],'Uji.pdf');})()`);
  await c.ev(`window.__lunpia.dok.putarHalaman([0], 90)`);
};

try {
  console.log("\n[Tanpa internet]");
  await pasangLama();
  cek("Versi lama terpasang seperti pengguna biasa", (versiTerpasang() || "").startsWith(LAMA), versiTerpasang());
  hidup = false;
  let c = await jalankan();
  await tidur(9000);
  cek("Server rilis tidak terjangkau: aplikasi jalan normal tanpa pesan galat", (await c.ev(`document.querySelectorAll('.toast.galat, .toast.peringatan').length`)) === 0 && c.galat.length === 0 && permintaan.includes("latest.yml"), c.galat);
  c.tutup(); matikan(); hidup = true; await tidur(1500);

  console.log("\n[Terpasang saat aplikasi ditutup]");
  c = await jalankan();
  cek("Versi baru diunduh sendiri di latar belakang dan diberitahukan", await c.tunggu(TOAST, 120000), permintaan.slice(-5));
  await bukaDanUbah(c);
  await klikPasang(c);
  await tidur(4000);
  cek("'Pasang sekarang' saat ada perubahan belum disimpan: aplikasi TIDAK ditutup, diminta simpan dulu", berjalan() && (versiTerpasang() || "").startsWith(LAMA) && (await c.ev(`[...document.querySelectorAll('.toast')].some((t) => /Simpan dulu/.test(t.textContent))`)) === true);
  c.ev(`window.__lunpia.dok.adaPerubahan = false; setTimeout(() => window.close(), 50)`).catch(() => {});
  cek("Setelah aplikasi ditutup, versi baru terpasang sendiri", await tungguHingga(() => (versiTerpasang() || "").startsWith(BARU), 150000), versiTerpasang());
  c.tutup(); await tidur(3000); matikan();

  console.log("\n[Tombol Pasang sekarang]");
  await pasangLama();
  c = await jalankan();
  cek("Versi lama lagi: pemberitahuan versi baru muncul", await c.tunggu(TOAST, 120000));
  klikPasang(c).catch(() => {});
  cek("'Pasang sekarang' memasang versi baru", await tungguHingga(() => (versiTerpasang() || "").startsWith(BARU), 150000), versiTerpasang());
  c.tutup();
  cek("Aplikasi dibuka lagi sendiri setelah dipasang", await tungguHingga(() => berjalan(), 60000));
  await tidur(3000); matikan();

  console.log("\n[Sudah versi terbaru]");
  permintaan.length = 0;
  c = await jalankan();
  await tidur(10000);
  cek("Tidak mengunduh ulang dan tidak ada pemberitahuan", permintaan.includes("latest.yml") && !permintaan.includes(NAMA + "-Setup.exe") && (await c.ev(TOAST)) === false, permintaan);
  c.tutup(); matikan();
} catch (e) { cek("uji berjalan sampai selesai", false, String(e.stack).split("\n").slice(0, 3).join(" / ")); }
finally {
  // bersih-bersih: copot aplikasi uji beserta datanya
  matikan();
  const exe = exePasang();
  if (exe) {
    const copot = path.join(path.dirname(exe), "Uninstall " + NAMA + ".exe");
    if (fs.existsSync(copot)) { try { execFileSync(copot, ["/S"]); } catch (e) { /* dicek di bawah */ } }
    await tungguHingga(() => !exePasang(), 60000);
  }
  for (const d of [cacheUnduh, dataApp, profil]) { try { fs.rmSync(d, { recursive: true, force: true }); } catch (e) { /* terkunci sebentar */ } }
  console.log("\naplikasi uji " + (exePasang() ? "MASIH terpasang di " + exePasang() : "sudah dicopot"));
  server.close();
}
console.log(`${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
