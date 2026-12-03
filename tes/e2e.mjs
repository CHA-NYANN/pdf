// Uji ujung-ke-ujung LUNPIA di Chrome sungguhan: setiap fitur ditekan lewat tombolnya, lalu PDF hasilnya diperiksa
// dengan pdf.js (pembaca yang sama dengan aplikasi) dan Poppler pdfinfo (pembaca independen).
//   1) jalankan dulu: npm run build && npx vite preview --port 4173
//   2) node tes/e2e.mjs [url]
// Mode PC: pemilih berkas/simpan File System Access dipalsukan (isi berkas tetap berkas sungguhan).
// Mode HP: tanpa File System Access, jadi memakai pemilih berkas dan unduhan Chrome yang sungguhan.
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { PDFDocument, StandardFonts, degrees } from "@cantoo/pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { unzipSync } from "fflate";
import { execFileSync } from "child_process";
import { createRequire } from "module";
import zlib from "zlib";
import fs from "fs";
import path from "path";
import { INFO } from "../src/ui/info.js";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const DIR = path.resolve("tes/tmp-e2e");
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(DIR, "unduhan"), { recursive: true });
fs.mkdirSync("tes/foto", { recursive: true });

let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { ok ? lulus++ : gagal++; console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + String(typeof info === "string" ? info : JSON.stringify(info)).slice(0, 400) : "")); };
const dekat = (a, b, tol) => Math.abs(a - b) <= tol;
const bukaPdfNode = (bytes, password) => pdfjs.getDocument({ data: new Uint8Array(bytes), password, isEvalSupported: false, verbosity: 0 }).promise;
const pdfinfo = (berkas, args = []) => { try { return execFileSync("pdfinfo", [...args, berkas], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "GALAT " + String(e.stderr || e.message); } };
const tulis = (nama, bytes) => { const f = path.join(DIR, nama); fs.writeFileSync(f, bytes); return f; };

// ---------- berkas uji ----------
function png(lebar, tinggi, warna) {
  const crcTab = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const x of buf) c = crcTab[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const potong = (jenis, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const isi = Buffer.concat([Buffer.from(jenis), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(isi)); return Buffer.concat([len, isi, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(lebar, 0); ihdr.writeUInt32BE(tinggi, 4); ihdr[8] = 8; ihdr[9] = 6;
  const baris = Buffer.alloc(tinggi * (1 + lebar * 4));
  for (let y = 0; y < tinggi; y++) for (let x = 0; x < lebar; x++) baris.set(warna(x, y), y * (1 + lebar * 4) + 1 + x * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), potong("IHDR", ihdr), potong("IDAT", zlib.deflateSync(baris)), potong("IEND", Buffer.alloc(0))]);
}
// tanda tangan: goresan biru tua di kertas putih (agak keabuan, seperti hasil foto)
const TTD = png(300, 120, (x, y) => { const g = 60 + 30 * Math.sin(x / 18) + (x - 150) * 0.1; return Math.abs(y - g) < 4 && x > 20 && x < 280 ? [20, 30, 110, 255] : [246, 246, 243, 255]; });
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const FOTO = await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 40, g: 120, b: 200 } } }).jpeg().toBuffer();

async function pdfTeks(label, n, enkripsi) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) d.addPage([595, 842]).drawText(`${label}-${i}`, { x: 60, y: 760, size: 16, font: f });
  if (enkripsi) d.encrypt(enkripsi);
  return Buffer.from(await d.save());
}
const CONTOH = fs.readFileSync("tes/contoh.pdf");
const KEDUA = await pdfTeks("KEDUA", 2);
const BERSANDI = await pdfTeks("RAHASIA", 2, { userPassword: "rahasia", ownerPassword: "pemilik-uji" });
const berkasUji = {
  "CP_26.105.101.01.01.0072 Contoh.pdf": [CONTOH, "application/pdf"],
  "Kedua.pdf": [KEDUA, "application/pdf"],
  "Bersandi.pdf": [BERSANDI, "application/pdf"],
  "ttd.png": [TTD, "image/png"],
  "foto.jpg": [FOTO, "image/jpeg"],
};
for (const [n, [b]] of Object.entries(berkasUji)) tulis(n, b);

// ---------- membaca PDF hasil: teks per halaman dan letak gambar/teks dalam pecahan halaman tampilan ----------
const kali = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
const titik = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
async function bacaHasil(bytes, password) {
  const d = await bukaPdfNode(bytes, password);
  const hal = [];
  for (let i = 1; i <= d.numPages; i++) {
    const p = await d.getPage(i);
    const vp = p.getViewport({ scale: 1 });
    const isi = await p.getTextContent();
    const teks = isi.items.map((t) => {
      const [x, y] = titik(vp.transform, t.transform[4], t.transform[5]);
      return { s: t.str, u: x / vp.width, v: y / vp.height };
    }).filter((t) => t.s.trim());
    const ops = await p.getOperatorList();
    let ctm = [1, 0, 0, 1, 0, 0]; const tumpuk = []; const gambar = [];
    for (let k = 0; k < ops.fnArray.length; k++) {
      const fn = ops.fnArray[k], a = ops.argsArray[k];
      if (fn === pdfjs.OPS.save) tumpuk.push(ctm.slice());
      else if (fn === pdfjs.OPS.restore) ctm = tumpuk.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === pdfjs.OPS.transform) ctm = kali(a, ctm);
      else if (fn === pdfjs.OPS.paintFormXObjectBegin) { tumpuk.push(ctm.slice()); if (a[0]) ctm = kali(a[0], ctm); }
      else if (fn === pdfjs.OPS.paintFormXObjectEnd) ctm = tumpuk.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintInlineImageXObject) {
        const m = kali(ctm, vp.transform);
        const pt = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => titik(m, x, y));
        const xs = pt.map((q) => q[0]), ys = pt.map((q) => q[1]);
        gambar.push({ u: Math.min(...xs) / vp.width, v: Math.min(...ys) / vp.height, w: (Math.max(...xs) - Math.min(...xs)) / vp.width, h: (Math.max(...ys) - Math.min(...ys)) / vp.height });
      }
    }
    hal.push({ teks, gambar, lebar: vp.width, tinggi: vp.height, putar: p.rotate });
  }
  return hal;
}
const penanda = (h) => { const t = h.teks.map((x) => x.s).join(" "); const m = t.match(/Halaman sumber (\d)|KEDUA-(\d)|RAHASIA-(\d)/); return m ? (m[1] ? "S" + m[1] : m[2] ? "K" + m[2] : "R" + m[3]) : "GAMBAR"; };

// ---------- skrip yang disuntikkan sebelum aplikasi dimuat ----------
const SUNTIK_PC = `(() => {
  window.__antrian = []; window.__simpan = []; window.__infoDilihat = new Set();
  const keB64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const dariB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const tulisan = (nama, folder) => ({ name: nama, kind: 'file', createWritable: async () => { const bag = []; return { write: async (x) => { bag.push(x); }, close: async () => { window.__simpan.push({ nama, folder: folder || null, b64: await keB64(new Blob(bag)) }); } }; } });
  window.showOpenFilePicker = async () => { const a = window.__antrian.shift(); if (!a) throw new DOMException('batal', 'AbortError'); return a.map((f) => ({ kind: 'file', name: f.nama, getFile: async () => new File([dariB64(f.b64)], f.nama, { type: f.tipe }) })); };
  window.showSaveFilePicker = async (o) => tulisan(o.suggestedName);
  window.showDirectoryPicker = async () => ({ name: 'FolderUji', getFileHandle: async (n) => tulisan(n, 'FolderUji') });
  new MutationObserver(() => document.querySelectorAll('[data-info]').forEach((e) => window.__infoDilihat.add(e.dataset.info))).observe(document, { subtree: true, childList: true });
})();`;
const SUNTIK_HP = `(() => {
  window.__infoDilihat = new Set();
  for (const k of ['showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker']) { try { delete window[k]; } catch (e) {} try { delete Window.prototype[k]; } catch (e) {} }
  new MutationObserver(() => document.querySelectorAll('[data-info]').forEach((e) => window.__infoDilihat.add(e.dataset.info))).observe(document, { subtree: true, childList: true });
})();`;

// ---------- pembantu langkah ----------
function pembantu(c) {
  const tunggu = async (expr, ms = 8000, ket) => { const t0 = Date.now(); for (;;) { const r = await c.ev(expr); if (r) return r; if (Date.now() - t0 > ms) throw new Error("waktu habis menunggu: " + (ket || expr)); await tidur(100); } };
  const tombolDialog = async (teks) => {
    await tunggu(`!!document.querySelector('dialog[open]')`, 5000, "dialog terbuka");
    const ok = await c.ev(`(function(){var ds=document.querySelectorAll('dialog[open]'); var d=ds[ds.length-1]; var b=[...d.querySelectorAll('.dialog-kaki button')].find(x=>x.textContent.trim()===${JSON.stringify(teks)}); if(!b) return false; b.setAttribute('data-uji','tombol'); return true;})()`);
    if (!ok) throw new Error("tombol dialog tidak ada: " + teks + " | " + (await c.ev(`[...document.querySelectorAll('dialog[open] .dialog-kaki button')].map(x=>x.textContent).join('/')`)));
    await c.klik('[data-uji="tombol"]');
    await c.ev(`document.querySelectorAll('[data-uji]').forEach(x=>x.removeAttribute('data-uji'))`);
    await tidur(150);
  };
  const judulDialog = () => c.ev(`(function(){var ds=document.querySelectorAll('dialog[open]'); var d=ds[ds.length-1]; return d ? d.querySelector('h2').textContent : null;})()`);
  const isi = async (sel, nilai) => { await c.klik(sel); await c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); e.focus(); if(e.select) try{e.select();}catch(x){} if(e.type==='number'){e.value='';}})()`); await c.ketik(nilai); };
  const pilihOpsi = (sel, nilai) => c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); e.value=${JSON.stringify(nilai)}; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); return e.value;})()`);
  const tutupToast = () => c.ev(`document.querySelectorAll('.toast').forEach(t=>t.remove())`);
  const dok = (expr) => c.ev(`(function(){var d=window.__lunpia.dok; return ${expr};})()`);
  const antre = (...nama) => c.ev(`window.__antrian.push(${JSON.stringify(nama.map((n) => ({ nama: n, tipe: berkasUji[n][1], b64: berkasUji[n][0].toString("base64") })))})`);
  const ambilSimpan = async (sejak, jumlah = 1) => { await tunggu(`window.__simpan.length >= ${sejak + jumlah}`, 20000, "berkas tersimpan"); return (await c.ev(`JSON.stringify(window.__simpan.slice(${sejak}))`)) && JSON.parse(await c.ev(`JSON.stringify(window.__simpan.slice(${sejak}).map(x=>({nama:x.nama,folder:x.folder,b64:x.b64})))`)); };
  const jumlahSimpan = () => c.ev(`window.__simpan.length`);
  // letak tempelan dan nomor yang TERLIHAT di layar, dalam pecahan lembar halaman
  const terlihat = () => c.ev(`JSON.stringify([...document.querySelectorAll('.hal')].sort((a,b)=>a.dataset.urutan-b.dataset.urutan).map(function(h){
      var L=h.querySelector('.lembar').getBoundingClientRect();
      var fr=function(r){return {u:(r.left-L.left)/L.width, v:(r.top-L.top)/L.height, w:r.width/L.width, h:r.height/L.height};};
      var n=h.querySelector('.nomor-halaman'), nb=null;
      if(n){var r=n.getBoundingClientRect(); var fs=parseFloat(n.style.fontSize); nb={s:n.textContent, u:(r.left-L.left)/L.width, vDasar:(r.top-L.top+0.97*fs)/L.height};}
      return { gambar:[...h.querySelectorAll('.tempel.gambar')].map(function(e){return fr(e.getBoundingClientRect());}),
               teks:[...h.querySelectorAll('.tempel.teks')].map(function(e){var r=e.querySelector('.teks-isi').getBoundingClientRect(); var fs=parseFloat(e.style.fontSize); return {s:e.innerText, u:(r.left-L.left)/L.width, vDasar:(r.top-L.top+0.97*fs)/L.height};}),
               nomor:nb };
    }))`).then(JSON.parse);
  return { tunggu, tombolDialog, judulDialog, isi, pilihOpsi, tutupToast, dok, antre, ambilSimpan, jumlahSimpan, terlihat };
}

// bandingkan yang terlihat di layar dengan isi PDF hasil
function bandingkan(label, layar, hasil) {
  let maksGeser = 0, cocok = true, ket = "";
  layar.forEach((l, i) => {
    const h = hasil[i];
    if (!h) { cocok = false; ket = "halaman hilang " + (i + 1); return; }
    // gambar PDF = gambar tempelan + (halaman foto) gambar latar; cocokkan setiap tempelan dengan gambar terdekat
    for (const g of l.gambar) {
      const t = h.gambar.map((x) => Math.max(Math.abs(x.u - g.u), Math.abs(x.v - g.v), Math.abs(x.w - g.w), Math.abs(x.h - g.h))).sort((a, b) => a - b)[0];
      if (t === undefined) { cocok = false; ket = `hal ${i + 1}: gambar tidak ada di PDF`; continue; }
      maksGeser = Math.max(maksGeser, t);
    }
    if (l.nomor) {
      const t = h.teks.find((x) => x.s.trim() === l.nomor.s.trim());
      if (!t) { cocok = false; ket = `hal ${i + 1}: nomor "${l.nomor.s}" tidak ada`; }
      else maksGeser = Math.max(maksGeser, Math.abs(t.u - l.nomor.u), Math.abs(t.v - l.nomor.vDasar));
    }
    for (const tk of l.teks) {
      const baris = tk.s.split("\n")[0].replace(/[^\x20-\x7e]/g, "?").trim();
      const t = h.teks.find((x) => x.s.trim() === baris);
      if (!t) { cocok = false; ket = `hal ${i + 1}: teks "${baris}" tidak ada (${h.teks.map((x) => x.s).join("|").slice(0, 120)})`; }
      else maksGeser = Math.max(maksGeser, Math.abs(t.u - tk.u), Math.abs(t.v - tk.vDasar));
    }
  });
  cek(`${label}: letak tanda tangan, teks, dan nomor di PDF sama dengan di layar (geser maks ${(maksGeser * 100).toFixed(2)}% halaman)`, cocok && maksGeser < 0.012, ket || maksGeser);
}

// =====================================================================================
async function ujiPC() {
  console.log("\n== PC (1366x860, File System Access) ==");
  const c = await bukaChrome({ lebar: 1366, tinggi: 860, port: 9371 });
  const p = pembantu(c);
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
    await c.buka(URL_APP, 2500);
    cek("Beranda tampil dengan 13 kartu aksi + tombol Buka di sampul", (await c.ev(`document.querySelectorAll('.kartu-aksi').length`)) === 13 && (await c.ev(`document.querySelectorAll('.kategori h2').length`)) === 5);

    // --- Buka PDF dari kartu Beranda
    await p.antre("CP_26.105.101.01.01.0072 Contoh.pdf");
    await c.klik('[data-aksi-cepat="buka"]');
    await p.tunggu(`!document.getElementById('editorWadah').hidden && document.querySelectorAll('.hal').length===6`, 8000, "editor 6 halaman");
    await p.tunggu(`document.querySelectorAll('.lembar.siap').length>=1`, 8000, "halaman tergambar");
    cek("Buka PDF: 6 halaman tampil dan tergambar", true);
    cek("Judul tab memuat nama berkas", (await c.ev("document.title")).includes("Contoh.pdf"));

    // --- Putar halaman 2 ke kiri lewat dialog
    await c.klik('[data-aksi="putar"]');
    await p.isi("#f-putar-hal", "2");
    await c.klik('input[name=arah][value="-90"]');
    await p.tombolDialog("Putar");
    cek("Putar: halaman 2 diputar 90° ke kiri", (await p.dok("d.halaman[1].putar")) === 270, await p.dok("d.halaman.map(h=>h.putar)"));
    // rentang salah ditolak
    await c.klik('[data-aksi="putar"]');
    await p.isi("#f-putar-hal", "9");
    await p.tombolDialog("Putar");
    cek("Putar: halaman di luar jangkauan ditolak dengan pesan", (await c.ev(`(function(){var g=document.querySelector('dialog[open] .galat'); return g && !g.hidden && g.textContent;})()`)) || false);
    await p.tombolDialog("Batal");

    // --- bilah per halaman: turunkan halaman 3, hapus halaman 6, urungkan, ulangi, urungkan
    await c.klik('.hal[data-urutan="2"] [data-hal="turun"]');
    const urut = await p.dok(`d.halaman.map(h=>h.indeks+1).join(',')`);
    cek("Bilah halaman: turunkan halaman 3", urut === "1,2,4,3,5,6", urut);
    await p.tutupToast();
    await c.klik('.hal[data-urutan="5"] [data-hal="hapus"]');
    cek("Bilah halaman: hapus halaman 6", (await p.dok("d.jumlah")) === 5);
    await c.klik('[data-aksi="urung"]');
    cek("Urungkan (tombol) mengembalikan halaman yang dihapus", (await p.dok("d.jumlah")) === 6);
    await c.tekan("y", "KeyY", 89, 2);
    cek("Ulangi (Ctrl+Y) menghapus lagi", (await p.dok("d.jumlah")) === 5);
    await c.tekan("z", "KeyZ", 90, 2);
    cek("Urungkan (Ctrl+Z)", (await p.dok("d.jumlah")) === 6 && (await p.dok(`d.halaman.map(h=>h.indeks+1).join(',')`)) === "1,2,4,3,5,6");
    await p.tutupToast();

    // --- Nomor halaman
    await c.klik('[data-aksi="nomor"]');
    await c.klik('.chip[data-format="{n} / {total}"]');
    await p.pilihOpsi("#f-no-posisi", "tengah-bawah");
    await p.tombolDialog("Tambahkan nomor");
    cek("Nomor halaman: tampil di setiap halaman", (await c.ev(`[...document.querySelectorAll('.nomor-halaman')].map(e=>e.textContent).join('|')`)) === "1 / 6|2 / 6|3 / 6|4 / 6|5 / 6|6 / 6");
    await p.tutupToast();

    // --- Tanda tangan manual di halaman 1
    await c.klik('.hal[data-urutan="0"] .hal-label');
    await c.klik('[data-aksi="ttd"]');
    await p.antre("ttd.png");
    await c.klik("[data-unggah]");
    await p.tunggu(`!!document.querySelector('.pratinjau-ttd img')`, 5000, "pratinjau tanda tangan");
    const pratinjau = JSON.parse(await c.ev(`JSON.stringify((function(){var i=document.querySelector('.pratinjau-ttd img'); return [i.naturalWidth,i.naturalHeight];})())`));
    cek("Tanda tangan: latar dipangkas ke goresan (lebih kecil dari 300x120)", pratinjau[0] < 300 && pratinjau[1] < 120, pratinjau);
    await c.foto("tes/foto/e2e-dialog-ttd.png");
    await p.tombolDialog("Tempel");
    cek("Tanda tangan: tertempel di halaman 1", (await p.dok("d.halaman[0].tempelan.length")) === 1);
    // geser dan ubah ukuran dengan tetikus
    const sebelum = JSON.parse(await p.dok("JSON.stringify(d.halaman[0].tempelan[0])"));
    const r = JSON.parse(await c.ev(`JSON.stringify((function(){var e=document.querySelector('.tempel.gambar'); e.scrollIntoView({block:'center'}); var b=e.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2,b.right-3,b.bottom-3];})())`));
    await c.seret(r[0], r[1], r[0] - 150, r[1] - 80);
    const sesudah = JSON.parse(await p.dok("JSON.stringify(d.halaman[0].tempelan[0])"));
    cek("Tanda tangan: bisa digeser", sesudah.u < sebelum.u - 0.05 && sesudah.v < sebelum.v - 0.03, [sebelum, sesudah]);
    const r2 = JSON.parse(await c.ev(`JSON.stringify((function(){var b=document.querySelector('.tempel.gambar .pegangan').getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2];})())`));
    await c.seret(r2[0], r2[1], r2[0] + 60, r2[1] + 10);
    const besar = JSON.parse(await p.dok("JSON.stringify(d.halaman[0].tempelan[0])"));
    cek("Tanda tangan: bisa diperbesar, perbandingan tetap", besar.w > sesudah.w + 0.03 && dekat(besar.h / besar.w, sesudah.h / sesudah.w, 1e-6), [sesudah, besar]);
    await c.klik('[data-aksi="urung"]');
    cek("Urungkan ubah ukuran", dekat((await p.dok("d.halaman[0].tempelan[0].w")), sesudah.w, 1e-9));
    await c.klik('[data-aksi="ulang"]');
    await c.ev(`window.__lunpia.editor.pilihTempelan(window.__lunpia.dok.halaman[0].tempelan[0].id)`); // pilih lagi (seperti mengklik tanda tangannya)

    // --- Tanda tangan otomatis ke halaman 2-4, ikut posisi halaman 1
    await c.klik('[data-aksi="ttdotomatis"]');
    cek("TTD Otomatis: menawarkan 'samakan dengan halaman 1'", (await c.ev(`document.querySelector('#f-oto-posisi').value`)) === "ikut");
    await c.klik('[data-sesi="0"]');
    await p.isi("#f-oto-hal", "2-4");
    await p.tombolDialog("Tempel");
    const ttdHal = JSON.parse(await p.dok(`JSON.stringify(d.halaman.map(h=>h.tempelan.filter(t=>t.jenis==='gambar').length))`));
    cek("TTD Otomatis: tertempel di halaman 2-4 saja", ttdHal.join(",") === "1,1,1,1,0,0", ttdHal);
    const lay = await p.terlihat();
    const pusat = (g) => [g.u + g.w / 2, g.v + g.h / 2];
    const p0 = pusat(lay[0].gambar[0]);
    cek("TTD Otomatis: pusatnya sama dengan halaman 1 (termasuk halaman yang diputar dan mendatar)", [1, 2, 3].every((i) => { const q = pusat(lay[i].gambar[0]); return dekat(q[0], p0[0], 0.01) && dekat(q[1], p0[1], 0.01); }), lay.slice(0, 4).map((l) => l.gambar[0] && pusat(l.gambar[0])));
    await p.tutupToast();

    // --- Teks: tambah, ketik, ubah lewat klik dua kali, ubah ukuran
    await c.klik('[data-aksi="teks"]');
    await tidur(200);
    await c.ketik("Awal");
    await c.klik('.hal[data-urutan="0"] .hal-label');
    cek("Teks: isi tersimpan setelah mengetik", (await p.dok(`d.halaman[0].tempelan.find(t=>t.jenis==='teks').teks`)) === "Awal");
    await c.klikDua(".tempel.teks .teks-isi");
    await c.ketik("Diperiksa: Lab Kimia ✓");
    await c.klik('.hal[data-urutan="0"] .hal-label');
    cek("Teks: klik dua kali untuk mengubah", (await p.dok(`d.halaman[0].tempelan.find(t=>t.jenis==='teks').teks`)) === "Diperiksa: Lab Kimia ✓", await p.dok(`d.halaman[0].tempelan.find(t=>t.jenis==='teks').teks`));
    await c.klik(".tempel.teks");
    await p.tunggu(`!!document.querySelector('.alat-tempel [data-ubah="ukuran"]')`, 3000, "bilah teks");
    await p.pilihOpsi('.alat-tempel [data-ubah="ukuran"]', "16");
    cek("Teks: ukuran huruf bisa diubah", (await p.dok(`d.halaman[0].tempelan.find(t=>t.jenis==='teks').ukuran`)) === 16);
    await c.klik('.hal[data-urutan="0"] .hal-label');

    // --- Gambar sebagai halaman baru di akhir
    await p.antre("foto.jpg");
    await c.klik('[data-aksi="gambar"]');
    await p.tunggu(`!!document.querySelector('dialog[open] input[name=mode][value=akhir]')`, 5000, "dialog gambar");
    await c.klik("dialog[open] input[name=mode][value=akhir]");
    await p.tombolDialog("Tambahkan");
    await p.tunggu(`window.__lunpia.dok.jumlah===7`, 8000, "halaman gambar");
    cek("Gambar: menjadi halaman 7", true);
    await p.tutupToast();

    // --- Gabung PDF lain di awal
    await p.antre("Kedua.pdf");
    await c.klik('[data-aksi="gabung"]');
    await p.tunggu(`!!document.querySelector('dialog[open] input[name=posisi][value=awal]')`, 5000, "dialog gabung");
    await c.klik("dialog[open] input[name=posisi][value=awal]");
    await p.tombolDialog("Gabungkan");
    await p.tunggu(`window.__lunpia.dok.jumlah===9`, 8000, "gabung");
    cek("Gabung: 2 halaman ditambahkan di awal", true);
    await p.tutupToast();
    await c.foto("tes/foto/e2e-editor-pc.png");

    // --- Simpan dan periksa isi PDF
    const layar = await p.terlihat();
    let n0 = await p.jumlahSimpan();
    await c.klik('[data-aksi="simpan"]');
    const namaSaran = await c.ev(`document.querySelector('#f-simpan-nama').value`);
    cek("Simpan: nama saran berakhiran _sign", namaSaran === "CP_26.105.101.01.01.0072 Contoh_sign.pdf", namaSaran);
    await p.tombolDialog("Simpan");
    let [s] = await p.ambilSimpan(n0);
    const bytes = Buffer.from(s.b64, "base64");
    const fUtama = tulis("hasil_utama.pdf", bytes);
    const hasil = await bacaHasil(bytes);
    cek("Hasil: 9 halaman dengan urutan K1,K2,S1,S2,S4,S3,S5,S6,GAMBAR", hasil.map(penanda).join(",") === "K1,K2,S1,S2,S4,S3,S5,S6,GAMBAR", hasil.map(penanda).join(","));
    cek("Hasil: putaran halaman (S2 = 270, S5 = 90 asli)", hasil[3].putar === 270 && hasil[6].putar === 90, hasil.map((h) => h.putar));
    cek("Hasil: nomor '1 / 9' sampai '9 / 9'", hasil.every((h, i) => h.teks.some((t) => t.s.trim() === `${i + 1} / 9`)), hasil.map((h) => h.teks.filter((t) => / \/ /.test(t.s)).map((t) => t.s)));
    cek("Hasil: halaman gambar A4 mendatar", dekat(hasil[8].lebar, 842, 1) && dekat(hasil[8].tinggi, 595, 1), [hasil[8].lebar, hasil[8].tinggi]);
    cek("Hasil: huruf ✓ diganti '?' (huruf PDF standar) dan ada peringatannya", hasil[2].teks.some((t) => t.s.trim() === "Diperiksa: Lab Kimia ?") && (await c.ev(`[...document.querySelectorAll('.toast')].some(t=>/huruf khusus/.test(t.textContent))`)));
    bandingkan("Hasil", layar, hasil);
    cek("Hasil: Poppler membaca 9 halaman", /Pages:\s+9/.test(pdfinfo(fUtama)), pdfinfo(fUtama));
    cek("Simpan: status 'ada perubahan' hilang", (await p.dok("d.adaPerubahan")) === false);
    await p.tutupToast();

    // --- Password: dua isian berbeda ditolak, lalu berhasil
    await c.klik('[data-aksi="sandi"]');
    await p.isi("#f-pw-1", "uji1234");
    await p.isi("#f-pw-2", "uji12");
    await p.tombolDialog("Lanjut simpan");
    cek("Password: kata sandi berbeda ditolak", /tidak sama/.test(await c.ev(`document.querySelector('dialog[open] .galat').textContent`)));
    await p.isi("#f-pw-2", "uji1234");
    await p.tombolDialog("Lanjut simpan");
    n0 = await p.jumlahSimpan();
    cek("Password: nama saran berakhiran _password", (await c.ev(`document.querySelector('#f-simpan-nama').value`)).endsWith("_password.pdf"));
    await p.tombolDialog("Simpan");
    [s] = await p.ambilSimpan(n0);
    const fSandi = tulis("hasil_password.pdf", Buffer.from(s.b64, "base64"));
    cek("Password: tidak bisa dibuka tanpa kata sandi (Poppler)", /Incorrect password|Command Line Error|GALAT/i.test(pdfinfo(fSandi)), pdfinfo(fSandi));
    cek("Password: terbuka dengan kata sandi yang benar (Poppler)", /Pages:\s+9/.test(pdfinfo(fSandi, ["-upw", "uji1234"])), pdfinfo(fSandi, ["-upw", "uji1234"]));
    let salahPdfjs = false; try { await bukaPdfNode(fs.readFileSync(fSandi)); } catch (e) { salahPdfjs = e.name === "PasswordException"; }
    cek("Password: pdf.js juga meminta kata sandi", salahPdfjs);
    await p.tutupToast();

    // --- Kunci: cetak boleh, salin tidak
    await c.klik('[data-aksi="kunci"]');
    await c.klik("#f-kunci-salin");
    await p.tombolDialog("Lanjut simpan");
    n0 = await p.jumlahSimpan();
    await p.tombolDialog("Simpan");
    [s] = await p.ambilSimpan(n0);
    const fKunci = tulis("hasil_terkunci.pdf", Buffer.from(s.b64, "base64"));
    const ik = pdfinfo(fKunci);
    cek("Kunci: terbuka tanpa kata sandi, ubah dilarang, cetak boleh, salin dilarang (Poppler)", /Pages:\s+9/.test(ik) && /print:yes/.test(ik) && /copy:no/.test(ik) && /change:no/.test(ik) && /addNotes:no/.test(ik), ik.split("\n").find((x) => /Encrypted/.test(x)));
    await p.tutupToast();

    // --- Pisah tiap 4 halaman (ke folder) dan ambil halaman tertentu
    await c.klik('[data-aksi="pisah"]');
    await p.isi("#f-pisah-tiap", "4");
    cek("Pisah: pratinjau '3 berkas'", /3 berkas/.test(await c.ev(`document.querySelector('dialog[open] .pratinjau').textContent`)));
    n0 = await p.jumlahSimpan();
    await p.tombolDialog("Proses");
    const bagian = await p.ambilSimpan(n0, 3);
    const jml = [];
    for (const b of bagian) jml.push((await PDFDocument.load(Buffer.from(b.b64, "base64"))).getPageCount());
    cek("Pisah tiap 4: 3 berkas (4, 4, 1 halaman) di folder pilihan", jml.join(",") === "4,4,1" && bagian.every((b) => b.folder === "FolderUji"), [jml, bagian.map((b) => b.nama)]);
    await p.tutupToast();
    await c.klik('[data-aksi="pisah"]');
    await p.isi("#f-pisah-pilih", "1, 3-4");
    n0 = await p.jumlahSimpan();
    await p.tombolDialog("Proses");
    [s] = await p.ambilSimpan(n0);
    const hp = await bacaHasil(Buffer.from(s.b64, "base64"));
    cek("Pisah ambil 1, 3-4: satu berkas K1,S1,S2 dengan tanda tangan ikut", hp.map(penanda).join(",") === "K1,S1,S2" && hp[1].gambar.length === 1 && hp[2].gambar.length === 1, hp.map(penanda));
    await p.tutupToast();

    // --- Perubahan belum disimpan dilindungi
    await c.klik('.hal[data-urutan="0"] [data-hal="putar"]');
    await c.klik('[data-aksi="beranda"]');
    cek("Beranda: kartu Lanjutkan menyebut ada perubahan", /belum disimpan/.test(await c.ev(`document.querySelector('.kartu-lanjut').textContent`)));
    await p.antre("Kedua.pdf");
    await c.klik('[data-aksi-cepat="buka"]');
    cek("Buka berkas lain saat ada perubahan: minta konfirmasi", (await p.judulDialog()) === "Tutup dokumen ini?");
    await p.tombolDialog("Batal");
    cek("Batal: dokumen lama tetap", (await p.dok("d.jumlah")) === 9);
    await c.klik(".kartu-lanjut");
    cek("Lanjutkan: kembali ke editor", (await c.ev(`!document.getElementById('editorWadah').hidden`)) === true);
    await c.klik('[data-aksi="urung"]');
    await c.klik('[data-aksi="beranda"]');

    // --- Membuka PDF bersandi: salah lalu benar; hasil simpan tanpa sandi
    await p.antre("Bersandi.pdf");
    await c.klik('[data-aksi-cepat="buka"]');
    if ((await p.judulDialog()) === "Tutup dokumen ini?") await p.tombolDialog("Ya, tutup");
    await p.tunggu(`(function(){var d=document.querySelector('dialog[open] h2'); return d && d.textContent==='Masukkan kata sandi';})()`, 5000, "minta sandi");
    await p.isi("#f-buka-pw", "salah");
    await p.tombolDialog("Buka");
    await p.tunggu(`!!document.querySelector('dialog[open] .teks-bahaya')`, 5000, "pesan sandi salah");
    cek("PDF bersandi: sandi salah diberi tahu dan diminta lagi", true);
    await p.isi("#f-buka-pw", "rahasia");
    await p.tombolDialog("Buka");
    await p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.nama==='Bersandi.pdf' && document.querySelectorAll('.lembar.siap').length>=1`, 8000, "PDF bersandi terbuka");
    n0 = await p.jumlahSimpan();
    await c.klik('[data-aksi="simpan"]');
    await p.tombolDialog("Simpan");
    [s] = await p.ambilSimpan(n0);
    const fBuka = tulis("hasil_dari_bersandi.pdf", Buffer.from(s.b64, "base64"));
    const hb = await bacaHasil(fs.readFileSync(fBuka));
    cek("PDF bersandi: hasil simpan terbuka tanpa sandi dan isinya utuh", hb.map(penanda).join(",") === "R1,R2" && /Pages:\s+2/.test(pdfinfo(fBuka)), hb.map(penanda));
    await p.tutupToast();

    // --- Gambar ke PDF dari Beranda (JPG mendatar + PNG)
    await c.klik('[data-aksi="beranda"]');
    await p.antre("foto.jpg", "ttd.png");
    await c.ev(`window.__antrian.splice(0, 2, window.__antrian.slice(0, 2).flat())`); // dua gambar dalam satu pilihan
    await c.klik('[data-aksi-cepat="berkaspdf"]');
    await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-gabung li').length===2`, 5000, "daftar berkas");
    await p.tombolDialog("Buat PDF");
    await p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.jumlah===2 && !document.getElementById('editorWadah').hidden`, 8000, "gambar ke PDF");
    n0 = await p.jumlahSimpan();
    await c.klik('[data-aksi="simpan"]');
    await p.tombolDialog("Simpan");
    [s] = await p.ambilSimpan(n0);
    const hg = await bacaHasil(Buffer.from(s.b64, "base64"));
    cek("Gambar ke PDF: 2 halaman A4 mendatar, gambar tidak diregangkan", hg.length === 2 && hg.every((h) => dekat(h.lebar, 842, 1) && h.gambar.length === 1) && dekat(hg[0].gambar[0].w * 842 / (hg[0].gambar[0].h * 595), 800 / 600, 0.01) && dekat(hg[1].gambar[0].w * 842 / (hg[1].gambar[0].h * 595), 300 / 120, 0.01), hg.map((h) => h.gambar));
    await p.tutupToast();

    // --- Gabung dari Beranda dengan urutan diubah
    await c.klik('[data-aksi="beranda"]');
    await p.antre("CP_26.105.101.01.01.0072 Contoh.pdf", "Kedua.pdf");
    await c.ev(`window.__antrian.splice(0, 2, window.__antrian.slice(0, 2).flat())`);
    await c.klik('[data-aksi-cepat="gabung"]');
    await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-gabung li').length===2`, 5000, "daftar gabung");
    await c.klik('dialog[open] [data-gerak="0:1"]');
    cek("Gabung: urutan bisa diubah", /Kedua/.test(await c.ev(`document.querySelector('dialog[open] .daftar-gabung li').textContent`)));
    await p.tombolDialog("Gabungkan");
    await p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.jumlah===8`, 8000, "hasil gabung");
    const urutGabung = await p.dok(`d.halaman.map(h=>d.sumber.get(h.sumber).nama.slice(0,5)+(h.indeks+1)).join(',')`);
    cek("Gabung dari Beranda: Kedua lalu Contoh (8 halaman)", urutGabung.startsWith("Kedua1,Kedua2,CP_261"), urutGabung);
    cek("Judul dokumen gabungan", (await p.dok("d.nama")) === "Gabungan.pdf");

    // --- tombol i: semua kunci yang muncul punya penjelasan, dan bisa dibuka
    await c.klik('[data-aksi="simpan"] + .info-btn');
    cek("Tombol i: penjelasan Simpan muncul", /Simpan/.test(await c.ev(`(document.querySelector('.info-pop')||{}).textContent||''`)));
    await c.tekan("Escape", "Escape", 27);
    const kunci = JSON.parse(await c.ev(`JSON.stringify([...window.__infoDilihat])`));
    const hilang = kunci.filter((k) => !INFO[k]);
    cek(`Tombol i: ${kunci.length} kunci terlihat selama uji, semuanya punya penjelasan`, hilang.length === 0, hilang);
    const tanpaI = await c.ev(`[...document.querySelectorAll('.bilah-alat .alat')].filter(b=>!(b.nextElementSibling&&b.nextElementSibling.classList.contains('info-btn'))).map(b=>b.dataset.aksi).join(',')`);
    cek("Tombol i: setiap tombol bilah alat punya tombol i", tanpaI === "", tanpaI);

    cek("Tidak ada galat JavaScript (PC)", c.galat.length === 0, c.galat);
    cek("Tidak ada pesan galat/peringatan di konsol (PC)", c.konsol.length === 0, c.konsol);
  } catch (e) {
    cek("PC: langkah uji berjalan sampai selesai", false, e.message);
    await c.foto("tes/foto/e2e-gagal-pc.png").catch(() => {});
    console.log("   galat halaman:", c.galat.slice(0, 3), "konsol:", c.konsol.slice(0, 3));
  } finally { c.tutup(); }
}

// =====================================================================================
async function ujiHP() {
  console.log("\n== HP (390x844, sentuh, pemilih berkas & unduhan biasa) ==");
  const c = await bukaChrome({ lebar: 390, tinggi: 844, hp: true, port: 9372 });
  const p = pembantu(c);
  const unduhan = path.join(DIR, "unduhan");
  let antrianHP = [];
  c.pada("Page.fileChooserOpened", async (prm) => {
    const files = (antrianHP.shift() || []).map((n) => path.join(DIR, n));
    await c.kirim("DOM.setFileInputFiles", { files, backendNodeId: prm.backendNodeId });
  });
  const tungguUnduhan = async (cocok, ms = 15000) => {
    const t0 = Date.now();
    for (;;) {
      const f = fs.readdirSync(unduhan).filter((x) => cocok.test(x) && !x.endsWith(".crdownload"));
      if (f.length) { await tidur(300); return path.join(unduhan, f[0]); }
      if (Date.now() - t0 > ms) throw new Error("unduhan tidak muncul: " + cocok);
      await tidur(150);
    }
  };
  const sentuhGeser = async (x1, y1, x2, y2) => {
    await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x1, y: y1 }] });
    for (let i = 1; i <= 8; i++) await c.kirim("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x1 + ((x2 - x1) * i) / 8, y: y1 + ((y2 - y1) * i) / 8 }] });
    await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await tidur(200);
  };
  const ketuk = async (sel) => {
    const r = await c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; e.scrollIntoView({block:'center', inline:'center'}); var b=e.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2];})()`);
    if (!r) throw new Error("elemen tidak ada: " + sel);
    await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r[0], y: r[1] }] });
    await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await tidur(250);
  };
  try {
    await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_HP });
    await c.kirim("Page.setInterceptFileChooserDialog", { enabled: true });
    await c.kirim("Page.setDownloadBehavior", { behavior: "allow", downloadPath: unduhan });
    await c.kirim("DOM.enable");
    await c.buka(URL_APP, 2500);
    cek("HP: tanpa File System Access (jalur pemilih biasa)", (await c.ev(`'showOpenFilePicker' in window`)) === false);
    cek("HP: halaman tidak melebar ke samping", (await c.ev(`document.documentElement.scrollWidth`)) <= 390);

    antrianHP.push(["CP_26.105.101.01.01.0072 Contoh.pdf"]);
    await ketuk('[data-aksi-cepat="buka"]');
    await p.tunggu(`document.querySelectorAll('.hal').length===6 && document.querySelectorAll('.lembar.siap').length>=1`, 10000, "editor HP");
    cek("HP: Buka PDF lewat pemilih berkas", true);
    const tepi = JSON.parse(await c.ev(`JSON.stringify((function(){var b=document.querySelector('.hal[data-urutan="0"] .lembar').getBoundingClientRect(); return [b.left,b.right];})())`));
    cek("HP: halaman tegak muat di layar (tidak terpotong)", tepi[0] >= 0 && tepi[1] <= 390, tepi);

    await ketuk('[data-aksi="ttd"]');
    antrianHP.push(["ttd.png"]);
    await ketuk("[data-unggah]");
    await p.tunggu(`!!document.querySelector('.pratinjau-ttd img')`, 6000, "pratinjau ttd HP");
    await p.tombolDialog("Tempel");
    const a = JSON.parse(await p.dok("JSON.stringify(d.halaman[0].tempelan[0])"));
    const r = JSON.parse(await c.ev(`JSON.stringify((function(){var e=document.querySelector('.tempel.gambar'); e.scrollIntoView({block:'center'}); var b=e.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2];})())`));
    await sentuhGeser(r[0], r[1], r[0] - 90, r[1] - 120);
    const b = JSON.parse(await p.dok("JSON.stringify(d.halaman[0].tempelan[0])"));
    cek("HP: tanda tangan bisa digeser dengan jari", b.u < a.u - 0.1 && b.v < a.v - 0.05, [a, b]);
    await c.foto("tes/foto/e2e-hp-ttd.png");

    const layar = await p.terlihat();
    await tidur(400); // beri jeda setelah gerakan geser: ketukan yang langsung menyusul kadang tertelan emulasi sentuh
    await ketuk('[data-aksi="simpan"]');
    if (!(await c.ev(`!!document.querySelector('dialog[open]')`))) await ketuk('[data-aksi="simpan"]');
    await p.tombolDialog("Simpan");
    const fHasil = await tungguUnduhan(/_sign\.pdf$/);
    const hasil = await bacaHasil(fs.readFileSync(fHasil));
    cek("HP: Simpan mengunduh berkas _sign.pdf (6 halaman)", hasil.length === 6, path.basename(fHasil));
    bandingkan("HP", layar, hasil);
    await p.tutupToast();

    await ketuk('[data-aksi="pisah"]');
    await p.isi("#f-pisah-tiap", "2");
    await p.tombolDialog("Proses");
    const fZip = await tungguUnduhan(/\.zip$/);
    const isiZip = unzipSync(fs.readFileSync(fZip));
    const jml = [];
    for (const [n, isi] of Object.entries(isiZip)) jml.push(n + ":" + (await PDFDocument.load(isi)).getPageCount());
    cek("HP: Pisah tiap 2 menjadi ZIP berisi 3 PDF x 2 halaman", jml.length === 3 && jml.every((x) => x.endsWith(":2")), jml);
    await p.tutupToast();

    // Berkas Terbaru: salinan tersimpan di perangkat dan bisa dibuka lagi
    await ketuk('[data-aksi="beranda"]');
    await p.tunggu(`!!document.querySelector('[data-terbaru]')`, 5000, "berkas terbaru");
    cek("HP: Berkas Terbaru mencatat berkas yang dibuka", /Contoh\.pdf/.test(await c.ev(`document.querySelector('.tabel-terbaru').textContent`)));
    await c.foto("tes/foto/e2e-hp-beranda.png");
    await ketuk("[data-terbaru]");
    await p.tunggu(`!document.getElementById('editorWadah').hidden && window.__lunpia.dok.jumlah===6 && window.__lunpia.dok.halaman[0].tempelan.length===0`, 8000, "buka dari terbaru");
    cek("HP: dibuka lagi dari Berkas Terbaru (berkas asli, tanpa tempelan)", true);

    // tombol i di HP: popover tidak keluar layar
    await ketuk('[data-aksi="kunci"] + .info-btn');
    const pop = JSON.parse(await c.ev(`JSON.stringify((function(){var b=document.querySelector('.info-pop').getBoundingClientRect(); return [b.left,b.right,b.top,b.bottom];})())`));
    cek("HP: penjelasan tombol i tetap di dalam layar", pop[0] >= 0 && pop[1] <= 390 && pop[2] >= 0 && pop[3] <= 844, pop);
    cek("HP: halaman tidak melebar ke samping di editor", (await c.ev(`document.documentElement.scrollWidth`)) <= 390);

    cek("Tidak ada galat JavaScript (HP)", c.galat.length === 0, c.galat);
    cek("Tidak ada pesan galat/peringatan di konsol (HP)", c.konsol.length === 0, c.konsol);
  } catch (e) {
    cek("HP: langkah uji berjalan sampai selesai", false, String(e.stack).split("\n").slice(0, 4).join(" / "));
    await c.foto("tes/foto/e2e-gagal-hp.png").catch(() => {});
    console.log("   galat halaman:", c.galat.slice(0, 3), "konsol:", c.konsol.slice(0, 3));
  } finally { c.tutup(); }
}

const cuma = process.argv[3];
if (cuma !== "hp") await ujiPC();
if (cuma !== "pc") await ujiHP();
console.log(`\n${lulus} lulus, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
