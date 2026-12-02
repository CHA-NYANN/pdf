// Foto layar LUNPIA (laptop dan HP) untuk diperiksa mata: node tes/foto.mjs [url]
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import fs from "fs";
const URL_APP = process.argv[2] || "http://localhost:4173/";
const KELUAR = "tes/foto";
fs.mkdirSync(KELUAR, { recursive: true });

// PDF contoh dibuat di halaman itu sendiri lewat pdf-lib milik aplikasi tidak tersedia, jadi pakai berkas uji.
const contoh = fs.readFileSync("tes/contoh.pdf");
const b64 = contoh.toString("base64");

for (const [nama, opsi] of [["laptop", { lebar: 1366, tinggi: 860 }], ["hp", { lebar: 390, tinggi: 844, hp: true, port: 9362 }]]) {
  const c = await bukaChrome(opsi);
  try {
    await c.buka(URL_APP, 2500);
    await c.foto(`${KELUAR}/${nama}-beranda.png`);
    await c.ev(`(async()=>{const b=Uint8Array.from(atob(${JSON.stringify(b64)}),c=>c.charCodeAt(0)); await window.__lunpia.bukaBanyak([{nama:'CP_26.105.101.01.01.0072 Contoh.pdf',ukuran:b.length,bytes:b}], 'CP_26.105.101.01.01.0072 Contoh.pdf');})()`);
    await tidur(1800);
    await c.foto(`${KELUAR}/${nama}-editor.png`);
    // buka satu penjelasan i
    await c.klik('[data-aksi="ttdotomatis"] + .info-btn');
    await tidur(300);
    await c.foto(`${KELUAR}/${nama}-info.png`);
    await c.ev("document.querySelector('.info-pop-tutup') && document.querySelector('.info-pop-tutup').click()");
    // dialog nomor halaman
    await c.klik('[data-aksi="nomor"]');
    await tidur(400);
    await c.foto(`${KELUAR}/${nama}-dialog-nomor.png`);
    console.log(nama, "galat:", c.galat.slice(0, 3), "konsol:", c.konsol.slice(0, 3));
  } finally { c.tutup(); }
}
