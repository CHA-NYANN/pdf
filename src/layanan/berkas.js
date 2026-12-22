// Membuka dan menyimpan berkas, serta daftar Berkas Terbaru.
// Chrome/Edge di PC: memakai File System Access API (pilih folder simpan, buka lagi berkas terbaru dari tempatnya).
// Peramban lain dan HP: berkas dipilih lewat pemilih biasa dan disimpan ke folder Unduhan.
import { zipSync } from "fflate";

const bisaPilihFs = typeof window !== "undefined" && "showOpenFilePicker" in window;
const bisaSimpanFs = typeof window !== "undefined" && "showSaveFilePicker" in window;
const bisaFolder = typeof window !== "undefined" && "showDirectoryPicker" in window;

export const MIME = { pdf: "application/pdf", gambar: "image/png,image/jpeg" };

// Jenis berkas yang bisa dipilih: ekstensi untuk pemilih bawaan dan untuk File System Access
const JENIS = {
  pdf: { deskripsi: "Berkas PDF", accept: { "application/pdf": [".pdf"] }, input: ".pdf,application/pdf" },
  gambar: { deskripsi: "Gambar", accept: { "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"], "image/webp": [".webp"], "image/bmp": [".bmp"], "image/gif": [".gif"] }, input: "image/png,image/jpeg,image/webp,image/bmp,image/gif,.png,.jpg,.jpeg,.webp,.bmp,.gif" },
  campur: { deskripsi: "Gambar dan teks", accept: { "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"], "image/webp": [".webp"], "image/bmp": [".bmp"], "image/gif": [".gif"], "text/plain": [".txt"] }, input: "image/png,image/jpeg,image/webp,image/bmp,image/gif,text/plain,.png,.jpg,.jpeg,.webp,.bmp,.gif,.txt" },
  data: { deskripsi: "Berkas data (SQL, Excel)", accept: { "application/sql": [".sql"], "text/plain": [".txt"], "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"], "application/vnd.ms-excel": [".xls"] }, input: ".sql,.txt,.xlsx,.xls" },
};

// Mengembalikan [{ nama, bytes: Uint8Array, ukuran, handle|null }] atau [] bila dibatalkan
export async function pilihBerkas({ jenis = "pdf", banyak = false } = {}) {
  const j = JENIS[jenis] || JENIS.pdf;
  if (bisaPilihFs) {
    try {
      const handles = await window.showOpenFilePicker({ multiple: banyak, types: [{ description: j.deskripsi, accept: j.accept }], excludeAcceptAllOption: false });
      const hasil = [];
      for (const h of handles) { const f = await h.getFile(); hasil.push({ nama: f.name, ukuran: f.size, bytes: new Uint8Array(await f.arrayBuffer()), handle: h, tipe: f.type, waktu: f.lastModified }); }
      return hasil;
    } catch (e) {
      if (e && e.name === "AbortError") return [];
      // keamanan peramban kadang menolak (mis. di dalam bingkai); jatuh ke pemilih biasa
    }
  }
  return new Promise((selesai) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = j.input;
    input.multiple = banyak;
    input.style.display = "none";
    document.body.appendChild(input);
    let sudah = false;
    input.addEventListener("change", async () => {
      sudah = true;
      const hasil = [];
      for (const f of input.files) hasil.push({ nama: f.name, ukuran: f.size, bytes: new Uint8Array(await f.arrayBuffer()), handle: null, tipe: f.type, waktu: f.lastModified });
      input.remove();
      selesai(hasil);
    });
    input.addEventListener("cancel", () => { if (!sudah) { input.remove(); selesai([]); } });
    input.click();
  });
}

// Isi teks dari berkas: UTF-8 (dengan atau tanpa BOM); bila bukan UTF-8 yang sah dibaca sebagai Windows-1252.
export function bacaTeks(bytes) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^﻿/, ""); } catch (e) { return new TextDecoder("windows-1252").decode(bytes); }
}

// Mengenali jenis berkas dari isinya (bukan dari nama): untuk pesan yang jelas bila yang dipilih ternyata bukan PDF.
// Mengembalikan { pdf: boolean, jenis: teks pendek, saran?: teks }
export function kenaliBerkas(bytes) {
  const n = bytes.length;
  if (n === 0) return { pdf: false, jenis: "kosong", saran: "Berkasnya kosong (0 byte). Bila berkas ini ada di Google Drive atau WhatsApp, unduh dulu ke HP lalu pilih lagi." };
  const awal = String.fromCharCode(...bytes.subarray(0, Math.min(n, 1024)));
  if (awal.includes("%PDF-")) return { pdf: true, jenis: "PDF" };
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8) return { pdf: false, jenis: "gambar JPG", saran: "Ini gambar, bukan PDF. Ubah dulu lewat kartu Berkas ke PDF." };
  if (b[0] === 0x89 && b[1] === 0x50) return { pdf: false, jenis: "gambar PNG", saran: "Ini gambar, bukan PDF. Ubah dulu lewat kartu Berkas ke PDF." };
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return { pdf: false, jenis: "gambar GIF", saran: "Ini gambar, bukan PDF. Ubah dulu lewat kartu Berkas ke PDF." };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return { pdf: false, jenis: "gambar WEBP", saran: "Ini gambar, bukan PDF. Ubah dulu lewat kartu Berkas ke PDF." };
  if (b[0] === 0x50 && b[1] === 0x4b) return { pdf: false, jenis: "berkas Office/ZIP", saran: "Ini dokumen Word/Excel/PowerPoint atau arsip ZIP, bukan PDF. Simpan atau ekspor dulu sebagai PDF dari aplikasi aslinya." };
  if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return { pdf: false, jenis: "dokumen Office lama", saran: "Ini dokumen Word/Excel lama (.doc/.xls), bukan PDF. Simpan atau ekspor dulu sebagai PDF." };
  if (/^\s*<(!doctype|html|\?xml)/i.test(awal)) return { pdf: false, jenis: "halaman web/XML", saran: "Isinya halaman web (HTML), bukan PDF. Biasanya terjadi bila tautan unduhan gagal atau perlu login: unduh ulang PDF-nya." };
  return { pdf: false, jenis: "bukan PDF", saran: "Isinya tidak dikenali sebagai PDF." };
}

export function namaAman(nama, akhiran) {
  let n = String(nama || "dokumen").replace(/[\\/:*?"<>|]+/g, "_").trim();
  if (!n) n = "dokumen";
  if (akhiran && !n.toLowerCase().endsWith(akhiran)) n += akhiran;
  return n;
}
export function namaDasar(nama) { return String(nama || "dokumen").replace(/\.pdf$/i, ""); }

const JENIS_SIMPAN = {
  "application/pdf": ["Berkas PDF", ".pdf"],
  "application/zip": ["Arsip ZIP", ".zip"],
  "image/png": ["Gambar PNG", ".png"],
  "image/jpeg": ["Gambar JPEG", ".jpg"],
  "application/sql": ["Berkas SQL", ".sql"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["Buku kerja Excel", ".xlsx"],
};

// Menyimpan satu berkas. Mengembalikan { nama, cara: "folder"|"unduh", handle } atau null bila dibatalkan.
export async function simpanBerkas(bytes, saranNama, mime = MIME.pdf) {
  const info = JENIS_SIMPAN[mime];
  const nama = namaAman(saranNama, info ? info[1] : "");
  if (bisaSimpanFs) {
    try {
      const h = await window.showSaveFilePicker({ suggestedName: nama, types: info ? [{ description: info[0], accept: { [mime]: [info[1]] } }] : undefined });
      const w = await h.createWritable();
      await w.write(bytes);
      await w.close();
      return { nama: h.name, cara: "folder", handle: h };
    } catch (e) {
      if (e && e.name === "AbortError") return null;
    }
  }
  unduh(bytes, nama, mime);
  return { nama, cara: "unduh", handle: null };
}

export function unduh(bytes, nama, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime || MIME.pdf }));
  const a = document.createElement("a");
  a.href = url; a.download = nama; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Menyimpan banyak berkas: ke folder pilihan (PC) atau satu berkas ZIP. daftar = [{ nama, bytes }]
export async function simpanBanyak(daftar, namaZip) {
  if (bisaFolder) {
    try {
      const folder = await window.showDirectoryPicker({ mode: "readwrite" });
      for (const b of daftar) {
        const h = await folder.getFileHandle(namaAman(b.nama, ".pdf"), { create: true });
        const w = await h.createWritable(); await w.write(b.bytes); await w.close();
      }
      return { cara: "folder", folder: folder.name, jumlah: daftar.length };
    } catch (e) {
      if (e && e.name === "AbortError") return null;
    }
  }
  const isi = {};
  for (const b of daftar) isi[namaAman(b.nama, ".pdf")] = b.bytes;
  const zip = zipSync(isi, { level: 0 });
  unduh(zip, namaAman(namaZip, ".zip"), "application/zip");
  return { cara: "zip", nama: namaAman(namaZip, ".zip"), jumlah: daftar.length };
}

export function ukuranTeks(byte) {
  if (byte < 1024) return byte + " B";
  if (byte < 1024 * 1024) return (byte / 1024).toFixed(1) + " KB";
  return (byte / 1024 / 1024).toFixed(1) + " MB";
}

// ---------- Berkas Terbaru (IndexedDB) ----------
const DB = "lunpia", STORE = "terbaru", STORE_TTD = "ttd", MAKS = 8, MAKS_SALINAN = 15 * 1024 * 1024, MAKS_TTD = 6;
function db() {
  return new Promise((ok, gagal) => {
    const r = indexedDB.open(DB, 2);
    r.onupgradeneeded = () => {
      for (const nama of [STORE, STORE_TTD]) if (!r.result.objectStoreNames.contains(nama)) r.result.createObjectStore(nama, { keyPath: "id" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(r.error);
  });
}
async function tx(mode, fn, toko = STORE) {
  const d = await db();
  return new Promise((ok, gagal) => {
    const t = d.transaction(toko, mode);
    const s = t.objectStore(toko);
    const hasil = fn(s);
    t.oncomplete = () => { ok(hasil && hasil.result !== undefined ? hasil.result : hasil); d.close(); };
    t.onerror = () => { gagal(t.error); d.close(); };
  });
}

export async function daftarTerbaru() {
  try {
    const semua = await tx("readonly", (s) => s.getAll());
    return (semua || []).sort((a, b) => b.waktu - a.waktu);
  } catch (e) { return []; }
}

// Catat berkas yang dibuka. Bila ada handle (PC) hanya handle yang disimpan; tanpa handle (HP) disimpan salinan
// isinya (maks. 15 MB per berkas) supaya bisa dibuka lagi.
export async function catatTerbaru(b) {
  try {
    const lama = await daftarTerbaru();
    const sama = lama.find((x) => x.nama === b.nama && x.ukuran === b.ukuran);
    const entri = { id: sama ? sama.id : "t" + Date.now() + Math.random().toString(36).slice(2, 6), nama: b.nama, ukuran: b.ukuran, waktu: Date.now(), handle: b.handle || null, bytes: !b.handle && b.ukuran <= MAKS_SALINAN ? b.bytes : null };
    await tx("readwrite", (s) => s.put(entri));
    const sisa = (await daftarTerbaru()).slice(MAKS);
    if (sisa.length) await tx("readwrite", (s) => sisa.forEach((x) => s.delete(x.id)));
  } catch (e) { /* daftar terbaru hanya kemudahan; kegagalan diabaikan */ }
}

export async function hapusTerbaru(id) {
  try { await tx("readwrite", (s) => (id ? s.delete(id) : s.clear())); } catch (e) { /* abaikan */ }
}

// Mengambil kembali isi berkas terbaru. Bisa meminta izin peramban (PC). Mengembalikan objek seperti pilihBerkas.
export async function bukaTerbaru(entri) {
  if (entri.handle) {
    const izin = await entri.handle.queryPermission({ mode: "read" });
    if (izin !== "granted" && (await entri.handle.requestPermission({ mode: "read" })) !== "granted") throw new Error("Izin membuka berkas ditolak.");
    const f = await entri.handle.getFile();
    return { nama: f.name, ukuran: f.size, bytes: new Uint8Array(await f.arrayBuffer()), handle: entri.handle };
  }
  if (entri.bytes) return { nama: entri.nama, ukuran: entri.ukuran, bytes: new Uint8Array(entri.bytes), handle: null };
  throw new Error("Salinan berkas ini tidak tersimpan (berkas terlalu besar). Silakan buka lewat tombol Buka PDF.");
}

// ---------- Tanda tangan dan paraf tersimpan di perangkat (hanya bila pengguna mencentangnya) ----------
// Isi: { id, png: Uint8Array, url: data URL, lebar, tinggi, waktu: terakhir dipakai }. Yang terakhir dipakai di depan.
export async function daftarTtd() {
  try {
    const semua = await tx("readonly", (s) => s.getAll(), STORE_TTD);
    return (semua || []).sort((a, b) => b.waktu - a.waktu);
  } catch (e) { return []; }
}
export async function simpanTtd({ png, url, lebar, tinggi }) {
  try {
    const lama = await daftarTtd();
    const sama = lama.find((x) => x.url === url);
    const entri = { id: sama ? sama.id : "s" + Date.now() + Math.random().toString(36).slice(2, 6), png, url, lebar, tinggi, waktu: Date.now() };
    await tx("readwrite", (s) => s.put(entri), STORE_TTD);
    const sisa = (await daftarTtd()).slice(MAKS_TTD);
    if (sisa.length) await tx("readwrite", (s) => sisa.forEach((x) => s.delete(x.id)), STORE_TTD);
    return true;
  } catch (e) { return false; }
}
export async function hapusTtd(id) {
  try { await tx("readwrite", (s) => (id ? s.delete(id) : s.clear()), STORE_TTD); } catch (e) { /* abaikan */ }
}

export const kemampuan = { bisaPilihFs, bisaSimpanFs, bisaFolder };
