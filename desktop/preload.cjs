// Jembatan kecil antara jendela Electron dan aplikasi web: "Buka dengan LUNPIA" dan pembaruan aplikasi.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lunpiaDesktop", {
  // nama pengguna Windows: nama petugas bawaan pada Riwayat Perubahan (sama dengan LUNPIA 2.x)
  pengguna: process.env.USERNAME || process.env.USER || "",
  saatPembaruan(fn) {
    ipcRenderer.on("pembaruan-siap", (_e, versi) => fn(versi));
  },
  pasangPembaruan() {
    ipcRenderer.send("pasang-pembaruan");
  },
  saatBukaBerkas(fn) {
    ipcRenderer.on("buka-berkas", (_e, daftar) => fn(daftar));
    ipcRenderer.send("siap");
  },
});
