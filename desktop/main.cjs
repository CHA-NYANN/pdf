// LUNPIA untuk Windows: membungkus aplikasi web yang sama (folder app/, hasil build) dalam jendela Electron.
// Semua berkas aplikasi ada di dalam paket, jadi berjalan tanpa internet. Bila ada internet, versi baru diambil
// dari GitHub Releases di latar belakang dan terpasang sendiri saat aplikasi ditutup.
const { app, BrowserWindow, protocol, net, dialog, shell, ipcMain, Menu } = require("electron");
const { autoUpdater } = require("electron-updater");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");

const AKAR = path.join(__dirname, "app");
const SKEMA = "lunpia";
protocol.registerSchemesAsPrivileged([{ scheme: SKEMA, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);

let jendela = null;
let rendererSiap = false;
const antrean = []; // berkas PDF yang diminta dibuka sebelum halaman siap
let versiSiap = null; // versi baru yang sudah selesai diunduh
const SELANG_CEK = 4 * 60 * 60 * 1000;

function kabariPembaruan() {
  if (versiSiap && rendererSiap && jendela) jendela.webContents.send("pembaruan-siap", versiSiap);
}

function pasangPembaruan() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("update-downloaded", (info) => { versiSiap = info.version; kabariPembaruan(); });
  autoUpdater.on("error", () => {}); // tanpa internet: diam saja, dicoba lagi nanti
  const cek = () => { if (!versiSiap) autoUpdater.checkForUpdates().catch(() => {}); };
  setTimeout(cek, 5000);
  setInterval(cek, SELANG_CEK);
}

const berkasDariArgv = (argv) => argv.slice(1).filter((a) => /\.pdf$/i.test(a) && fs.existsSync(a));

function kirimBerkas(daftar) {
  if (!daftar.length) return;
  if (!rendererSiap || !jendela) { antrean.push(...daftar); return; }
  const isi = daftar.map((f) => { const b = fs.readFileSync(f); return { nama: path.basename(f), ukuran: b.length, bytes: new Uint8Array(b.buffer, b.byteOffset, b.length) }; });
  jendela.webContents.send("buka-berkas", isi);
}

function buatJendela() {
  jendela = new BrowserWindow({
    width: 1280, height: 860, minWidth: 360, minHeight: 480,
    title: "LUNPIA", backgroundColor: "#f3f5f9", show: false,
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true, spellcheck: false },
  });
  jendela.once("ready-to-show", () => { jendela.maximize(); jendela.show(); });
  // tautan ke luar dibuka di peramban, bukan di jendela aplikasi
  jendela.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  jendela.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(SKEMA + "://")) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); } });
  // halaman menahan penutupan bila ada perubahan belum disimpan: tanyakan dulu
  jendela.webContents.on("will-prevent-unload", (e) => {
    const pilih = dialog.showMessageBoxSync(jendela, { type: "warning", title: "LUNPIA", buttons: ["Tutup tanpa menyimpan", "Batal"], defaultId: 1, cancelId: 1, noLink: true, message: "Ada perubahan yang belum disimpan.", detail: "Bila ditutup sekarang, perubahan pada dokumen hilang." });
    if (pilih === 0) e.preventDefault();
  });
  jendela.on("closed", () => { jendela = null; rendererSiap = false; });
  jendela.loadURL(SKEMA + "://app/index.html");
}

ipcMain.on("siap", () => { rendererSiap = true; const d = antrean.splice(0); kirimBerkas(d); kabariPembaruan(); });
// "Pasang sekarang": halaman hanya mengirim ini bila tidak ada perubahan yang belum disimpan
ipcMain.on("pasang-pembaruan", () => { if (versiSiap) autoUpdater.quitAndInstall(true, true); });

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_e, argv) => {
    kirimBerkas(berkasDariArgv(argv));
    if (jendela) { if (jendela.isMinimized()) jendela.restore(); jendela.focus(); }
  });
  app.whenReady().then(() => {
    protocol.handle(SKEMA, (req) => {
      let p = decodeURIComponent(new URL(req.url).pathname);
      if (p === "/" || p === "") p = "/index.html";
      const f = path.normalize(path.join(AKAR, p));
      const ada = f.startsWith(AKAR + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile();
      return net.fetch(pathToFileURL(ada ? f : path.join(AKAR, "index.html")).toString());
    });
    Menu.setApplicationMenu(null);
    antrean.push(...berkasDariArgv(process.argv));
    buatJendela();
    pasangPembaruan();
  });
  app.on("window-all-closed", () => app.quit());
}
