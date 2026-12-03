// Jembatan kecil antara jendela Electron dan aplikasi web: hanya untuk "Buka dengan LUNPIA".
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lunpiaDesktop", {
  // nama pengguna Windows: nama petugas bawaan pada Riwayat Perubahan (sama dengan LUNPIA 2.x)
  pengguna: process.env.USERNAME || process.env.USER || "",
  saatBukaBerkas(fn) {
    ipcRenderer.on("buka-berkas", (_e, daftar) => fn(daftar));
    ipcRenderer.send("siap");
  },
});
