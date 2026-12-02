// Model dokumen yang sedang dikerjakan. Berkas asli tidak pernah diubah: semua perubahan (urutan, putar, hapus,
// tanda tangan, teks, nomor halaman) disimpan sebagai daftar perintah, lalu baru diterapkan saat PDF dibuat.
// Karena itu setiap langkah bisa diurungkan.

let urutId = 0;
export const idBaru = (awalan) => awalan + "-" + Date.now().toString(36) + "-" + (++urutId).toString(36);

export const NOMOR_BAWAAN = Object.freeze({ format: "Halaman {n} dari {total} halaman", posisi: "kanan-bawah", ukuran: 9, mulai: 1 });

export class Dokumen {
  constructor(nama) {
    this.nama = nama || "Dokumen";
    this.sumber = new Map();   // id -> { bytes: Uint8Array, nama, sandi, jenis: "pdf" }
    this.gambar = new Map();   // id -> { png: Uint8Array, url: string, lebar, tinggi }
    this.halaman = [];         // [{ id, sumber, indeks, putar, rotasiAsli, box, tempelan: [] }]
    this.nomor = null;         // null atau { format, posisi, ukuran, mulai }
    this.riwayat = [];
    this.maju = [];
    this.adaPerubahan = false;
    this.pendengar = new Set();
  }

  // ---------- pemberitahuan dan riwayat ----------
  dengar(fn) { this.pendengar.add(fn); return () => this.pendengar.delete(fn); }
  kabari(jenis) { for (const fn of this.pendengar) fn(jenis); }
  potret() { return JSON.stringify({ halaman: this.halaman, nomor: this.nomor }); }
  pulihkan(teks) { const o = JSON.parse(teks); this.halaman = o.halaman; this.nomor = o.nomor; }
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
  sisipkanHalaman(daftar, posisi, tanpaCatat) {
    if (!tanpaCatat) this.catat();
    const p = posisi === undefined || posisi === null ? this.halaman.length : Math.max(0, Math.min(posisi, this.halaman.length));
    this.halaman.splice(p, 0, ...daftar);
    this.kabari("struktur");
  }

  // ---------- halaman ----------
  hapusHalaman(indeksDaftar) {
    const buang = new Set(indeksDaftar);
    if (buang.size === 0) return;
    this.catat();
    this.halaman = this.halaman.filter((_, i) => !buang.has(i));
    this.kabari("struktur");
  }
  pindahHalaman(i, ke) {
    if (i === ke || i < 0 || ke < 0 || i >= this.jumlah || ke >= this.jumlah) return false;
    this.catat();
    const [h] = this.halaman.splice(i, 1);
    this.halaman.splice(ke, 0, h);
    this.kabari("struktur");
    return true;
  }
  // derajat searah jarum jam (90, -90, 180); indeksDaftar berbasis 0
  putarHalaman(indeksDaftar, derajat) {
    if (indeksDaftar.length === 0) return;
    this.catat();
    for (const i of indeksDaftar) {
      const h = this.halaman[i];
      if (h) h.putar = (((h.putar || 0) + derajat) % 360 + 360) % 360;
    }
    this.kabari("struktur");
  }

  // ---------- tempelan (tanda tangan, gambar, teks) ----------
  // tempelan: { jenis: "gambar"|"teks", u, v, w, h, gambar?, teks?, ukuran?, warna? } dalam pecahan tampilan
  tambahTempelan(indeksHalaman, tempelan, tanpaCatat) {
    const h = this.halaman[indeksHalaman];
    if (!h) return null;
    if (!tanpaCatat) this.catat();
    const t = Object.assign({ id: idBaru("tmp") }, tempelan);
    h.tempelan.push(t);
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
  aturNomor(opsi) {
    this.catat();
    this.nomor = opsi ? Object.assign({}, NOMOR_BAWAAN, opsi) : null;
    this.kabari("tempelan");
  }
  teksNomor(urutan) { // urutan berbasis 0 dalam dokumen
    if (!this.nomor) return null;
    const mulai = Math.max(1, parseInt(this.nomor.mulai, 10) || 1);
    if (urutan + 1 < mulai) return null;
    return String(this.nomor.format)
      .replace(/\{n\}/g, String(urutan + 1))
      .replace(/\{total\}/g, String(this.jumlah));
  }

  ringkasan() {
    return { nama: this.nama, halaman: this.jumlah, tempelan: this.halaman.reduce((a, h) => a + h.tempelan.length, 0), nomor: !!this.nomor };
  }
}
