// Membuat ikon aplikasi (PWA, Android, Windows) dari logo resmi: public/ikon/logo-lunpia.svg
//   node scripts/buat-ikon.cjs   (memakai sharp dari folder ATLAS FORM agar proyek ini tidak bergantung padanya)
// Ubah logo = ubah logo-lunpia.svg lalu jalankan ulang skrip ini, bangun ulang, dan pasang ulang aplikasinya.
const sharp = require("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "public", "ikon");
const logo = fs.readFileSync(path.join(dir, "logo-lunpia.svg"), "utf8");

// bentuk dokumen dari logo tanpa lembar putihnya, dipakai untuk ikon penuh
const bentuk = [...logo.matchAll(/<path[^>]*\/>/g)].map((m) => m[0]).join("\n  ");
// ikon penuh (tanpa sudut transparan) untuk maskable Android dan apple-touch-icon: bentuk di tengah dengan ruang aman
const penuh = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><rect width="36" height="36" fill="#ffffff"/>
  <g transform="translate(18 18) scale(0.9) translate(-18.5 -18)">${bentuk}</g></svg>`;

(async () => {
  const jadi = async (nama, svg, ukuran) => {
    await sharp(Buffer.from(svg), { density: Math.ceil((72 * ukuran) / 36) * 2 }).resize(ukuran, ukuran).png({ compressionLevel: 9 }).toFile(path.join(dir, nama));
    console.log(nama);
  };
  await jadi("ikon-32.png", logo, 32);
  await jadi("ikon-192.png", logo, 192);
  await jadi("ikon-512.png", logo, 512);
  await jadi("ikon-maskable-512.png", penuh, 512);
  await jadi("apple-touch-icon.png", penuh, 180);
})().catch((e) => { console.error(e); process.exit(1); });
