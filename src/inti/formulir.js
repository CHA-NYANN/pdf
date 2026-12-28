// Isi Formulir PDF: membaca kolom formulir (AcroForm) sebuah berkas dan mengisinya. Hasilnya diratakan (kolom menjadi isi
// halaman biasa), sehingga nilai terlihat di semua penampil dan tidak bisa diubah lagi.
import { PDFDocument, StandardFonts, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList } from "@cantoo/pdf-lib";
import { muatSumber } from "./buatpdf.js";

const jenisKolom = (f) => f instanceof PDFTextField ? "teks" : f instanceof PDFCheckBox ? "centang" : f instanceof PDFDropdown ? "pilihan" : f instanceof PDFRadioGroup ? "radio" : f instanceof PDFOptionList ? "daftar" : null;

// halaman (indeks 0) tempat tiap kolom berada, lewat anotasi widget pada tiap halaman
function petaHalaman(d) {
  const peta = new Map(); // "obj gen" widget -> indeks halaman
  d.getPages().forEach((p, i) => {
    const annots = p.node.Annots();
    if (!annots) return;
    for (let k = 0; k < annots.size(); k++) { const r = annots.get(k); if (r && r.objectNumber !== undefined) peta.set(r.toString(), i); }
  });
  return peta;
}

// s = { bytes, sandi }. Mengembalikan [{ nama, jenis, nilai, pilihan?, banyakBaris?, maksPanjang?, halaman (indeks 0 atau -1), bacaSaja }]
// Tombol dan kolom tanda tangan dilewati (tidak bisa diisi di sini).
export async function bacaKolom(s) {
  const d = await muatSumber(s);
  let form;
  try { form = d.getForm(); } catch (e) { return []; }
  const peta = petaHalaman(d);
  const hasil = [];
  for (const f of form.getFields()) {
    const jenis = jenisKolom(f);
    if (!jenis) continue;
    let halaman = -1;
    for (const w of f.acroField.getWidgets()) {
      const ref = d.context.getObjectRef(w.dict);
      if (ref && peta.has(ref.toString())) { halaman = peta.get(ref.toString()); break; }
    }
    const o = { nama: f.getName(), jenis, halaman, bacaSaja: f.isReadOnly() };
    if (jenis === "teks") { o.nilai = f.getText() || ""; o.banyakBaris = f.isMultiline(); const m = f.getMaxLength(); if (m) o.maksPanjang = m; }
    else if (jenis === "centang") o.nilai = f.isChecked();
    else if (jenis === "radio") { o.pilihan = f.getOptions(); o.nilai = f.getSelected() || ""; }
    else if (jenis === "pilihan") { o.pilihan = f.getOptions(); o.nilai = (f.getSelected() || [])[0] || ""; }
    else { o.pilihan = f.getOptions(); o.nilai = f.getSelected() || []; o.banyak = true; }
    hasil.push(o);
  }
  return hasil;
}

// nilai: { namaKolom: nilai baru } hanya untuk kolom yang diubah. Mengembalikan { bytes, gagal: [{ nama, alasan }] }.
// Bila isi sebuah kolom tidak bisa ditulis (mis. huruf di luar Latin dasar), kolom itu dikembalikan ke isi semula,
// dilewati, dan dilaporkan; kolom lain tetap terisi.
// Kolom berbaris banyak dengan ukuran huruf "otomatis" (0 pada DA) digambar pdf-lib dengan huruf raksasa. Untuk kolom seperti itu
// dipilih ukuran terbesar (maks. 12) yang membuat seluruh teks muat; kolom dengan ukuran tetap tidak disentuh.
export function ukuranMuat(f, font, teks) {
  let da = "";
  try { da = String(f.acroField.getDefaultAppearance() || ""); } catch (e) { return null; }
  const m = /([\d.]+)\s+Tf/.exec(da);
  if (m && parseFloat(m[1]) > 0) return null; // penyusun formulir sudah menetapkan ukuran
  const w = f.acroField.getWidgets()[0];
  if (!w) return null;
  const { width, height } = w.getRectangle();
  const lebar = Math.max(10, width - 6), tinggi = Math.max(10, height - 4);
  for (let u = 12; u >= 5; u -= 0.5) {
    let baris = 0;
    for (const para of String(teks).split(/\r?\n/)) {
      let kini = "";
      let n = 1;
      for (const kata of para.split(/(\s+)/)) {
        const coba = kini + kata;
        if (kini && font.widthOfTextAtSize(coba, u) > lebar) { n++; kini = kata.trimStart(); } else kini = coba;
      }
      baris += n;
    }
    if (baris * u * 1.2 <= tinggi) return u;
  }
  return 5;
}

export async function isiKolom(s, nilai) {
  const d = await muatSumber(s);
  const form = d.getForm();
  const font = await d.embedFont(StandardFonts.Helvetica);
  const gagal = [];
  const didukung = new Set(font.getCharacterSet());
  const tulis = (f, v) => {
    if (f instanceof PDFTextField) {
      const tak = Array.from(String(v)).filter((c) => c !== "\n" && c !== "\r" && !didukung.has(c.codePointAt(0)));
      if (tak.length) throw new Error("huruf tidak didukung: " + [...new Set(tak)].slice(0, 5).join(" "));
      if (f.isMultiline()) { const u = ukuranMuat(f, font, v); if (u) f.setFontSize(u); }
      f.setText(String(v));
    }
    else if (f instanceof PDFCheckBox) { if (v) f.check(); else f.uncheck(); }
    else if (f instanceof PDFDropdown || f instanceof PDFRadioGroup) { if (v === "" || v == null) f.clear(); else f.select(String(v)); }
    else if (f instanceof PDFOptionList) f.select(Array.isArray(v) ? v : [String(v)]);
  };
  const baca = (f) => f instanceof PDFTextField ? (f.getText() || "") : f instanceof PDFCheckBox ? f.isChecked() : f instanceof PDFOptionList ? f.getSelected() : (f.getSelected ? (Array.isArray(f.getSelected()) ? f.getSelected()[0] : f.getSelected()) || "" : "");
  for (const [nama, v] of Object.entries(nilai)) {
    let f = null, semula;
    try {
      f = form.getField(nama);
      semula = baca(f);
      tulis(f, v);
      if (f instanceof PDFTextField || f instanceof PDFDropdown || f instanceof PDFOptionList) f.updateAppearances(font); else f.updateAppearances();
    } catch (e) {
      gagal.push({ nama, alasan: String((e && e.message) || e).slice(0, 120) });
      try { if (f) { tulis(f, semula); } } catch (e2) { /* biarkan */ }
    }
  }
  form.flatten();
  return { bytes: await d.save(), gagal };
}
