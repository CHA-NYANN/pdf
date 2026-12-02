// Membuat ikon aplikasi LUNPIA dari SVG (sekali jalan; hasilnya disimpan di public/ikon).
// node scripts/buat-ikon.cjs  (memakai sharp dari folder ATLAS FORM agar proyek ini tidak bergantung padanya)
const sharp = require("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const path = require("path");
const keluar = path.join(__dirname, "..", "public", "ikon");

// isi: lembar dokumen putih dengan sudut terlipat dan goresan tanda tangan biru, di atas latar biru membulat
function svg(ukuran, { bulat = true, tepi = 0 } = {}) {
  const s = ukuran;
  const r = bulat ? s * 0.22 : 0;
  const k = (s - 2 * tepi) / 512; // skala isi
  const t = tepi;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d6be0"/><stop offset="1" stop-color="#0d3f91"/></linearGradient></defs>
  <rect width="${s}" height="${s}" rx="${r}" fill="url(#g)"/>
  <g transform="translate(${t} ${t}) scale(${k})">
    <path d="M150 88h160l92 92v244a24 24 0 0 1-24 24H150a24 24 0 0 1-24-24V112a24 24 0 0 1 24-24z" fill="#ffffff"/>
    <path d="M310 88v68a24 24 0 0 0 24 24h68z" fill="#c9daf6"/>
    <rect x="166" y="196" width="150" height="16" rx="8" fill="#c9daf6"/>
    <rect x="166" y="236" width="196" height="16" rx="8" fill="#c9daf6"/>
    <rect x="166" y="276" width="170" height="16" rx="8" fill="#c9daf6"/>
    <path d="M172 382c24-44 44-66 60-66 22 0 2 62 24 62s34-44 50-44c12 0 12 22 24 22s18-10 30-10" fill="none" stroke="#1458c6" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`;
}

(async () => {
  const jadi = async (nama, ukuran, opsi) => { await sharp(Buffer.from(svg(ukuran, opsi))).png({ compressionLevel: 9 }).toFile(path.join(keluar, nama)); console.log(nama); };
  await jadi("ikon-32.png", 32);
  await jadi("ikon-192.png", 192);
  await jadi("ikon-512.png", 512);
  await jadi("ikon-maskable-512.png", 512, { bulat: false, tepi: 72 }); // area aman ikon Android
  await jadi("apple-touch-icon.png", 180, { bulat: false });
})().catch((e) => { console.error(e); process.exit(1); });
