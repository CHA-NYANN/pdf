// Jembatan kecil antara jendela Electron dan aplikasi web: hanya untuk "Buka dengan LUNPIA".
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("lunpiaDesktop", {
  saatBukaBerkas(fn) {
    ipcRenderer.on("buka-berkas", (_e, daftar) => fn(daftar));
    ipcRenderer.send("siap");
  },
});
