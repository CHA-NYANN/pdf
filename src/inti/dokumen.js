// Model dokumen yang sedang dikerjakan. Berkas asli tidak pernah diubah: semua perubahan (urutan, putar, hapus,
// tanda tangan, teks, nomor halaman) disimpan sebagai daftar perintah, lalu baru diterapkan saat PDF dibuat.
// Karena itu setiap langkah bisa diurungkan.

import { susunTeksNomor } from "./nomor.js";
import { entriBaru, MAKS_ENTRI } from "./riwayat.js";
import { ringkasRentang } from "./rentang.js";
import { adalahTanda, putarTanda } from "./tanda.js";
import { adalahBentuk, putarBentuk } from "./bentuk.js";

let urutId = 0;
export const idBaru = (awalan) => awalan + "-" + Date.now().toString(36) + "-" + (++urutId).toString(36);

// gaya: arab | romawi-kecil | romawi-besar | huruf-kecil | huruf-besar
// target: null (semua halaman) atau daftar id halaman yang diberi nomor
// awal: null (nomor mengikuti urutan halaman sebenarnya) atau nomor yang dipakai halaman bernomor pertama
export const NOMOR_BAWAAN = Object.freeze({ format: "Halaman {n} dari {total} halaman", posisi: "kanan-bawah", ukuran: 9, gaya: "arab", awal: null, target: null });

export class Dokumen {
  constructor(nama) {
    this.nama = nama || "Dokumen";
    this.sumber = new Map();   // id -> { bytes: Uint8Array, nama, sandi, jenis: "pdf" }
    this.gambar = new Map();   // id -> { png: Uint8Array, url: string, lebar, tinggi }
    this.halaman = [];         // [{ id, sumber, indeks, putar, rotasiAsli, box, tempelan: [] }]
    this.nomor = null;         // null atau { format, posisi, ukuran, gaya, awal, target }
    this.watermark = null;     // null atau pilihan watermark (lihat watermark.js)
    this.ukuranHalaman = null; // null atau { kertas: "A4"|"F4"|..., orientasi: "ikuti"|"tegak"|"mendatar" } (diterapkan saat dibuat PDF)
    this.meta = null;          // null atau { judul, penulis, subjek, kataKunci, tanpaPembuat } (null = bawaan LUNPIA)
    this.infoAsli = { judul: "", penulis: "", subjek: "" }; // isian berkas pertama, untuk mengisi dialog Metadata
    this.log = [];             // riwayat perubahan, terbaru di depan: [{ timestamp, user, action, details }]
    this.kataKunci = "";       // isi Keywords berkas asli tanpa riwayat (dipertahankan saat menyimpan)
    this.petugas = "";         // nama yang dicatat pada riwayat; kosong = diisi saat menyimpan
    this.catatRiwayat = true;  // false = riwayat tidak ditanam ke berkas hasil
    this.izin = null;          // null = tanpa pembatasan; atau { editing, signing, printing, copying, ... }
    this.riwayat = [];
    this.maju = [];
    this.adaPerubahan = false;
    this.pendengar = new Set();
  }

  // ---------- pemberitahuan dan riwayat ----------
  dengar(fn) { this.pendengar.add(fn); return () => this.pendengar.delete(fn); }
  kabari(jenis) { for (const fn of this.pendengar) fn(jenis); }
  potret() { return JSON.stringify({ halaman: this.halaman, nomor: this.nomor, watermark: this.watermark, ukuranHalaman: this.ukuranHalaman, meta: this.meta, log: this.log }); }
  pulihkan(teks) {
    const o = JSON.parse(teks);
    this.halaman = o.halaman; this.nomor = o.nomor; this.log = o.log || [];
    this.watermark = o.watermark || null; this.ukuranHalaman = o.ukuranHalaman || null; this.meta = o.meta || null;
  }
  // Mencatat satu baris riwayat. Dipanggil setelah catat() supaya Urungkan ikut menghapus catatannya.
  catatLog(aksi, detail) {
    if (!this.catatRiwayat) return;
    this.log.unshift(entriBaru(aksi, detail, this.petugas));
    if (this.log.length > MAKS_ENTRI) this.log.length = MAKS_ENTRI;
    this.kabari("log");
  }
  catat() {
    this.riwayat.push(this.potret());
    if (this.riwayat.length > 60) this.riwayat.shift();
    this.maju = [];
    this.adaPerubahan = true;
  }
  get bisaUrung() { return this.riwayat.length > 0; }
  get bisaUlang() { return this.maju.length > 0; }
  urungkan() {
    if (!this.bisaUrung) return false;
    this.maju.push(this.potret());
    this.pulihkan(this.riwayat.pop());
    this.adaPerubahan = true;
    this.kabari("struktur");
    return true;
  }
  ulangi() {
    if (!this.bisaUlang) return false;
    this.riwayat.push(this.potret());
    this.pulihkan(this.maju.pop());
    this.adaPerubahan = true;
    this.kabari("struktur");
    return true;
  }

  get jumlah() { return this.halaman.length; }
  sudut(h) { return (((h.rotasiAsli || 0) + (h.putar || 0)) % 360 + 360) % 360; }

  // ---------- sumber ----------
  // info = [{ box: {x,y,width,height}, rotasi }] satu per halaman sumber
  tambahSumber({ bytes, nama, sandi, info }) {
    const id = idBaru("src");
    this.sumber.set(id, { bytes, nama, sandi: sandi === undefined ? null : sandi, jumlah: info.length });
    return { id, info };
  }
  halamanDariSumber(idSumber, info) {
    return info.map((x, i) => ({ id: idBaru("hal"), sumber: idSumber, indeks: i, putar: 0, rotasiAsli: x.rotasi || 0, box: x.box, tempelan: [] }));
  }
  // posisi = indeks sisip (0..jumlah); bawaan di akhir
  // ket = { aksi, detail } bila perlu dicatat di riwayat
  sisipkanHalaman(daftar, posisi, tanpaCatat, ket) {
    if (!tanpaCatat) this.catat();
    const p = posisi === undefined || posisi === null ? this.halaman.length : Math.max(0, Math.min(posisi, this.halaman.length));
    this.halaman.splice(p, 0, ...daftar);
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("struktur");
  }

  // ---------- halaman ----------
  hapusHalaman(indeksDaftar) {
    const buang = new Set(indeksDaftar);
    if (buang.size === 0) return;
    this.catat();
    const nomorBuang = [...buang].sort((a, b) => a - b).map((i) => i + 1);
    this.halaman = this.halaman.filter((_, i) => !buang.has(i));
    this.catatLog("Hapus Halaman", "Halaman " + ringkasRentang(nomorBuang));
    this.kabari("struktur");
  }
  pindahHalaman(i, ke) {
    if (i === ke || i < 0 || ke < 0 || i >= this.jumlah || ke >= this.jumlah) return false;
    this.catat();
    const [h] = this.halaman.splice(i, 1);
    this.halaman.splice(ke, 0, h);
    this.catatLog("Pindah Halaman", `Halaman ${i + 1} dipindah ke posisi ${ke + 1}`);
    this.kabari("struktur");
    return true;
  }
  // derajat searah jarum jam (90, -90, 180); indeksDaftar berbasis 0
  putarHalaman(indeksDaftar, derajat) {
    if (indeksDaftar.length === 0) return;
    this.catat();
    for (const i of indeksDaftar) {
      const h = this.halaman[i];
      if (!h) continue;
      h.putar = (((h.putar || 0) + derajat) % 360 + 360) % 360;
      for (const t of h.tempelan) {
        if (adalahTanda(t)) Object.assign(t, putarTanda(t, derajat)); // tanda koreksi ikut tulisannya
        else if (adalahBentuk(t)) Object.assign(t, putarBentuk(t, derajat)); // gambar bebas (pena, panah, kotak) ikut isi halaman
      }
    }
    this.catatLog("Putar Halaman", `Halaman ${ringkasRentang(indeksDaftar.map((i) => i + 1).sort((a, b) => a - b))}, ${derajat > 0 ? "+" : ""}${derajat}°`);
    this.kabari("struktur");
  }

  // ---------- tempelan (tanda tangan, gambar, teks) ----------
  // tempelan: { jenis: "gambar"|"teks"|"coret"|"garisbawah"|"stabilo"|"pena"|"garis"|"panah"|"kotak"|"elips", u, v, w, h, gambar?, teks?, ukuran?, font?, tebal?, miring?, warna?, arah?, titik?, tebalGaris? } dalam pecahan tampilan
  tambahTempelan(indeksHalaman, tempelan, tanpaCatat, ket) {
    const h = this.halaman[indeksHalaman];
    if (!h) return null;
    if (!tanpaCatat) this.catat();
    const t = Object.assign({ id: idBaru("tmp") }, tempelan);
    h.tempelan.push(t);
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("tempelan");
    return t;
  }
  cariTempelan(idTempelan) {
    for (let i = 0; i < this.halaman.length; i++) {
      const t = this.halaman[i].tempelan.find((x) => x.id === idTempelan);
      if (t) return { halaman: i, tempelan: t };
    }
    return null;
  }
  ubahTempelan(idTempelan, perubahan, tanpaCatat) {
    const c = this.cariTempelan(idTempelan);
    if (!c) return;
    if (!tanpaCatat) this.catat();
    Object.assign(c.tempelan, perubahan);
    this.kabari("tempelan");
  }
  hapusTempelan(idTempelan) {
    const c = this.cariTempelan(idTempelan);
    if (!c) return;
    this.catat();
    const h = this.halaman[c.halaman];
    h.tempelan = h.tempelan.filter((x) => x.id !== idTempelan);
    this.kabari("tempelan");
  }
  daftarGambar(png, url, lebar, tinggi) {
    for (const [id, g] of this.gambar) if (g.url === url) return id; // gambar sama tidak disimpan dua kali
    const id = idBaru("img");
    this.gambar.set(id, { png, url, lebar, tinggi });
    return id;
  }

  // ---------- nomor halaman ----------
  aturNomor(opsi, ket) {
    this.catat();
    this.nomor = opsi ? Object.assign({}, NOMOR_BAWAAN, opsi) : null;
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("tempelan");
  }
  // ---------- watermark, ukuran halaman, metadata ----------
  // Ketiganya disimpan sebagai pengaturan dokumen (seperti nomor halaman) dan baru "dipanggang" saat PDF dibuat, jadi
  // bisa diubah, dihapus, dan diurungkan kapan saja.
  aturWatermark(opsi, ket) {
    this.catat();
    this.watermark = opsi ? Object.assign({}, opsi) : null;
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("tempelan");
  }
  aturUkuran(opsi, ket) {
    this.catat();
    this.ukuranHalaman = opsi ? Object.assign({}, opsi) : null;
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("tempelan");
  }
  // peta: Map idHalaman -> { l, t, r, b } atau null (menghapus potongan halaman itu). Diterapkan saat PDF dibuat.
  aturPotong(peta, ket) {
    this.catat();
    for (const h of this.halaman) {
      if (!peta.has(h.id)) continue;
      const p = peta.get(h.id);
      if (p) h.potong = Object.assign({}, p); else delete h.potong;
    }
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("tempelan");
  }
  // Mengganti berkas sumber (mis. hasil Isi Formulir) untuk semua halaman yang memakainya; sumber lama tetap disimpan
  // supaya Urungkan bisa mengembalikannya.
  // daftar: [{ id: idSumberLama, bytes }]; satu langkah Urungkan untuk semuanya. Mengembalikan peta idLama -> idBaru.
  gantiSumber(daftar, ket) {
    this.catat();
    const peta = new Map();
    for (const { id: idLama, bytes } of daftar) {
      const lama = this.sumber.get(idLama);
      const id = idBaru("src");
      this.sumber.set(id, { bytes, nama: lama.nama, sandi: null, jumlah: lama.jumlah });
      peta.set(idLama, id);
    }
    for (const h of this.halaman) if (peta.has(h.sumber)) h.sumber = peta.get(h.sumber);
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("struktur");
    return peta;
  }
  aturMeta(opsi, ket) {
    this.catat();
    this.meta = opsi ? Object.assign({}, opsi) : null;
    if (ket) this.catatLog(ket.aksi, ket.detail);
    this.kabari("tempelan");
  }
  teksNomor(urutan) { // urutan berbasis 0 dalam dokumen
    const n = this.nomor;
    if (!n) return null;
    const h = this.halaman[urutan];
    if (!h) return null;
    if (n.target && !n.target.includes(h.id)) return null;
    let nomor = urutan + 1;
    if (n.awal) { // memakai nomor awal sendiri: dihitung dari halaman bernomor pertama
      let peringkat = 0;
      for (let k = 0; k < urutan; k++) if (!n.target || n.target.includes(this.halaman[k].id)) peringkat++;
      nomor = n.awal + peringkat;
    }
    return susunTeksNomor(n.format, nomor, this.jumlah, n.gaya || "arab");
  }

  ringkasan() {
    return { nama: this.nama, halaman: this.jumlah, tempelan: this.halaman.reduce((a, h) => a + h.tempelan.length, 0), nomor: !!this.nomor, watermark: !!this.watermark, ukuran: !!this.ukuranHalaman, meta: !!this.meta, potong: this.halaman.filter((h) => h.potong).length };
  }
}
