// Pembantu uji Chrome sungguhan untuk e2e-fitur.mjs: berkas uji, pemilih berkas palsu (isi berkas tetap nyata),
// pembaca PDF hasil (pdf.js dan Poppler), dan langkah-langkah umum.
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { tidur } from "./chrome-lib.mjs";

export const DIR = path.resolve("tes/tmp-fitur");
fs.mkdirSync(DIR, { recursive: true });
fs.mkdirSync("tes/foto", { recursive: true });

export const hitung = { lulus: 0, gagal: 0 };
export const cek = (nama, ok, info) => {
  ok ? hitung.lulus++ : hitung.gagal++;
  console.log((ok ? "  ok    " : "  GAGAL ") + nama + (!ok && info !== undefined ? "   -> " + String(typeof info === "string" ? info : JSON.stringify(info)).slice(0, 500) : ""));
};
export const dekat = (a, b, tol) => Math.abs(a - b) <= tol;
export const sama = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const bukaPdfNode = (bytes, password) => pdfjs.getDocument({ data: new Uint8Array(bytes), password, isEvalSupported: false, verbosity: 0 }).promise;
export const pdfinfo = (berkas, args = []) => { try { return execFileSync("pdfinfo", [...args, berkas], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return "GALAT " + String(e.stderr || e.message); } };
export const tulis = (nama, bytes) => { const f = path.join(DIR, nama); fs.writeFileSync(f, bytes); return f; };

// ---------- berkas uji ----------
export const berkasUji = {}; // nama -> [Buffer, tipe]
export function daftarkan(nama, bytes, tipe) { berkasUji[nama] = [Buffer.from(bytes), tipe]; fs.writeFileSync(path.join(DIR, nama), bytes); }
export async function pdfTeks(label, n, opsi = {}) {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= n; i++) d.addPage([595, 842]).drawText(`${label}-${i}`, { x: 60, y: 760, size: 16, font: f });
  if (opsi.kataKunci !== undefined) d.setKeywords([opsi.kataKunci]);
  if (opsi.enkripsi) d.encrypt(opsi.enkripsi);
  return Buffer.from(await d.save());
}

// ---------- membaca PDF hasil ----------
export async function teksHalaman(bytes, password) {
  const d = await bukaPdfNode(bytes, password);
  const hasil = [];
  for (let i = 1; i <= d.numPages; i++) hasil.push((await (await d.getPage(i)).getTextContent()).items.map((x) => x.str).join(" "));
  return hasil;
}

// ---------- skrip yang disuntikkan sebelum aplikasi dimuat ----------
export const SUNTIK_PC = `(() => {
  window.__antrian = []; window.__simpan = [];
  const keB64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
  const dariB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
  const tulisan = (nama, folder) => ({ name: nama, kind: 'file', createWritable: async () => { const bag = []; return { write: async (x) => { bag.push(x); }, close: async () => { window.__simpan.push({ nama, folder: folder || null, b64: await keB64(new Blob(bag)) }); } }; } });
  window.showOpenFilePicker = async () => { const a = window.__antrian.shift(); if (!a) throw new DOMException('batal', 'AbortError'); return a.map((f) => ({ kind: 'file', name: f.nama, getFile: async () => new File([dariB64(f.b64)], f.nama, { type: f.tipe }) })); };
  window.showSaveFilePicker = async (o) => tulisan(o.suggestedName);
  window.showDirectoryPicker = async () => ({ name: 'FolderUji', getFileHandle: async (n) => tulisan(n, 'FolderUji') });
})();`;
export const SUNTIK_HP = `(() => {
  for (const k of ['showOpenFilePicker', 'showSaveFilePicker', 'showDirectoryPicker']) { try { delete window[k]; } catch (e) {} try { delete Window.prototype[k]; } catch (e) {} }
})();`;

// ---------- langkah umum ----------
export function pembantu(c) {
  const tunggu = async (expr, ms = 8000, ket) => { const t0 = Date.now(); for (;;) { const r = await c.ev(expr); if (r) return r; if (Date.now() - t0 > ms) throw new Error("waktu habis menunggu: " + (ket || expr)); await tidur(100); } };
  const tombolDialog = async (teks) => {
    await tunggu(`!!document.querySelector('dialog[open]')`, 6000, "dialog terbuka (untuk tombol " + teks + ")");
    const ok = await c.ev(`(function(){var ds=document.querySelectorAll('dialog[open]'); var d=ds[ds.length-1]; var b=[...d.querySelectorAll('.dialog-kaki button')].find(x=>x.textContent.trim()===${JSON.stringify(teks)}); if(!b) return false; b.setAttribute('data-uji','tombol'); return true;})()`);
    if (!ok) throw new Error("tombol dialog tidak ada: " + teks + " | " + (await c.ev(`[...document.querySelectorAll('dialog[open] .dialog-kaki button')].map(x=>x.textContent).join('/')`)));
    await c.klik('[data-uji="tombol"]');
    await c.ev(`document.querySelectorAll('[data-uji]').forEach(x=>x.removeAttribute('data-uji'))`);
    await tidur(150);
  };
  const tutupDialog = async () => { await c.ev(`(function(){var d=[...document.querySelectorAll('dialog[open]')].pop(); if(d){var x=d.querySelector('.dialog-x'); x&&x.click();}})()`); await tidur(150); };
  const judulDialog = () => c.ev(`(function(){var ds=document.querySelectorAll('dialog[open]'); var d=ds[ds.length-1]; return d ? d.querySelector('h2').textContent.replace(/i$/,'') : null;})()`);
  const isi = async (sel, nilai) => { await c.klik(sel); await c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); e.focus(); if(e.select) try{e.select();}catch(x){} if(e.type==='number'){e.value='';}})()`); await c.ketik(nilai); };
  const pilihOpsi = (sel, nilai) => c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); e.value=${JSON.stringify(nilai)}; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); return e.value;})()`);
  const tutupToast = () => c.ev(`document.querySelectorAll('.toast').forEach(t=>t.remove())`);
  const dok = (expr) => c.ev(`(function(){var d=window.__lunpia.dok; return ${expr};})()`);
  const antre = (...nama) => c.ev(`window.__antrian.push(${JSON.stringify(nama.map((n) => ({ nama: n, tipe: berkasUji[n][1], b64: berkasUji[n][0].toString("base64") })))})`);
  const jumlahSimpan = () => c.ev(`window.__simpan.length`);
  const ambilSimpan = async (sejak, jumlah = 1) => { await tunggu(`window.__simpan.length >= ${sejak + jumlah}`, 30000, "berkas tersimpan"); return JSON.parse(await c.ev(`JSON.stringify(window.__simpan.slice(${sejak}))`)); };
  const toastTeks = () => c.ev(`[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ')`);
  // buka berkas uji lewat tombol Buka PDF di Beranda
  const bukaDokumen = async (nama) => {
    await c.ev(`window.__lunpia.tampil('beranda')`);
    await antre(nama);
    await c.klik('[data-aksi-cepat="buka"]');
    await tidur(400);
    if (/^Tutup dokumen/.test((await judulDialog()) || "")) await tombolDialog("Ya, tutup"); // dokumen sebelumnya ada perubahan
    await tunggu(`!document.getElementById('editorWadah').hidden && window.__lunpia.dok && window.__lunpia.dok.nama===${JSON.stringify(nama)} && document.querySelectorAll('.lembar.siap').length>=1`, 10000, "dokumen terbuka " + nama);
    await tutupToast();
  };
  return { tunggu, tombolDialog, tutupDialog, judulDialog, isi, pilihOpsi, tutupToast, dok, antre, ambilSimpan, jumlahSimpan, toastTeks, bukaDokumen };
}

// ---------- letak gambar/teks di PDF hasil (pecahan halaman tampilan) ----------
const kali = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];
const titik = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export async function bacaHasil(bytes, password) {
  const d = await bukaPdfNode(bytes, password);
  const hal = [];
  for (let i = 1; i <= d.numPages; i++) {
    const p = await d.getPage(i);
    const vp = p.getViewport({ scale: 1 });
    const isi = await p.getTextContent();
    const teks = isi.items.map((t) => { const [x, y] = titik(vp.transform, t.transform[4], t.transform[5]); return { s: t.str, u: x / vp.width, v: y / vp.height }; }).filter((t) => t.s.trim());
    const ops = await p.getOperatorList();
    let ctm = [1, 0, 0, 1, 0, 0]; const tumpuk = []; const gambar = [];
    for (let k = 0; k < ops.fnArray.length; k++) {
      const fn = ops.fnArray[k], a = ops.argsArray[k];
      if (fn === pdfjs.OPS.save) tumpuk.push(ctm.slice());
      else if (fn === pdfjs.OPS.restore) ctm = tumpuk.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === pdfjs.OPS.transform) ctm = kali(a, ctm);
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
