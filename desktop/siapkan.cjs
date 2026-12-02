// Menyalin hasil build web (../dist) ke desktop/app dan ikon ke desktop/build sebelum dikemas.
const fs = require("fs");
const path = require("path");
const dist = path.join(__dirname, "..", "dist");
const app = path.join(__dirname, "app");
if (!fs.existsSync(path.join(dist, "index.html"))) { console.error("Jalankan dulu: npm run build (di folder LUNPIA-Web)"); process.exit(1); }
fs.rmSync(app, { recursive: true, force: true });
fs.cpSync(dist, app, { recursive: true });
fs.mkdirSync(path.join(__dirname, "build"), { recursive: true });
fs.copyFileSync(path.join(__dirname, "..", "public", "ikon", "ikon-512.png"), path.join(__dirname, "build", "icon.png"));
console.log("app/ siap");
