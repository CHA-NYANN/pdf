// Kompres PDF: gambar di dalam PDF disimpan ulang sebagai JPEG yang lebih kecil (dan diperkecil bila terlalu besar),
// sedangkan teks, huruf, dan struktur halaman tidak disentuh sehingga teks tetap bisa dipilih dan dicari.
// Berjalan di peramban (memakai kanvas untuk menyandikan JPEG). Tingkat sama dengan LUNPIA 2.x.
import { PDFDocument, PDFName, PDFNumber, PDFArray, PDFDict, PDFRef, PDFRawStream, PDFString, PDFHexString, PDFBool } from "@cantoo/pdf-lib";
import { unzlibSync, zlibSync } from "fflate";

export const TINGKAT = {
  // Selektif: hanya gambar yang berat (>= minByte) yang diperkecil, dengan mutu tinggi; gambar ringan dan logo dibiarkan
  selektif: { maks: 1600, mutu: 0.7, minByte: 120000, nama: "Selektif (kualitas tinggi)", ket: "Hanya gambar yang berat diperkecil; yang lain dibiarkan apa adanya" },
  less: { maks: 2000, mutu: 0.75, nama: "Kompresi ringan", ket: "Kualitas tinggi, ukuran sedikit berkurang" },
  recommended: { maks: 1200, mutu: 0.5, nama: "Kompresi sedang (disarankan)", ket: "Kualitas baik, ukuran jauh lebih kecil" },
  extreme: { maks: 720, mutu: 0.25, nama: "Kompresi maksimal", ket: "Kualitas lebih rendah, ukuran sekecil mungkin" },
};

const N = (s) => PDFName.of(s);
// Catatan diagnostik: gambar yang dilewati dan alasannya (dibaca lewat konsol: __kompresDilewati)
const lewati = (ref, alasan) => { (globalThis.__kompresDilewati = globalThis.__kompresDilewati || []).push(ref.toString() + ": " + alasan); };

// ---------- pembantu murni (diuji terpisah) ----------
// Membatalkan prediktor PNG (10-15) atau TIFF (2) pada data hasil Flate. Mengembalikan data piksel mentah.
export function batalPrediktor(data, { prediktor = 1, kolom = 1, warna = 1, bpc = 8 } = {}) {
  if (prediktor < 2) return data;
  const bpp = Math.max(1, Math.ceil((warna * bpc) / 8));
  const lebarBaris = Math.ceil((warna * bpc * kolom) / 8);
  if (prediktor === 2) {
    if (bpc !== 8) throw new Error("Prediktor TIFF selain 8 bit tidak didukung.");
    const keluar = new Uint8Array(data);
    const baris = Math.floor(data.length / lebarBaris);
    for (let r = 0; r < baris; r++) for (let i = r * lebarBaris + warna; i < (r + 1) * lebarBaris; i++) keluar[i] = (keluar[i] + keluar[i - warna]) & 255;
    return keluar;
  }
  const jumlahBaris = Math.floor(data.length / (lebarBaris + 1));
  const keluar = new Uint8Array(jumlahBaris * lebarBaris);
  for (let r = 0; r < jumlahBaris; r++) {
    const jenis = data[r * (lebarBaris + 1)];
    const masuk = r * (lebarBaris + 1) + 1, tujuan = r * lebarBaris, atas = (r - 1) * lebarBaris;
    for (let i = 0; i < lebarBaris; i++) {
      const x = data[masuk + i];
      const a = i >= bpp ? keluar[tujuan + i - bpp] : 0;
      const b = r > 0 ? keluar[atas + i] : 0;
      const c = r > 0 && i >= bpp ? keluar[atas + i - bpp] : 0;
      let v;
      switch (jenis) {
        case 0: v = x; break;
        case 1: v = x + a; break;
        case 2: v = x + b; break;
        case 3: v = x + ((a + b) >> 1); break;
        case 4: { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); break; }
        default: throw new Error("Jenis filter PNG tidak dikenal.");
      }
      keluar[tujuan + i] = v & 255;
    }
  }
  return keluar;
}

// ---------- membaca objek PDF ----------
const nilai = (dict, kunci) => dict.lookup(N(kunci));
// Larik Decode bawaan (0 1 0 1 ...) tidak mengubah warna; selain itu (mis. 1 0 = dibalik) tidak kita sentuh.
function decodeBukanBawaan(dict) {
  const d = nilai(dict, "Decode");
  if (!d) return false;
  if (!(d instanceof PDFArray)) return true;
  return d.asArray().some((x, i) => (dict.context.lookup(x) instanceof PDFNumber ? dict.context.lookup(x).asNumber() : -1) !== i % 2);
}
const angka = (o) => (o instanceof PDFNumber ? o.asNumber() : null);
const namaDari = (o) => (o instanceof PDFName ? o.decodeText() : null);

function daftarFilter(dict) {
  const f = nilai(dict, "Filter");
  if (!f) return [];
  if (f instanceof PDFName) return [f.decodeText()];
  if (f instanceof PDFArray) return f.asArray().map((x) => namaDari(dict.context.lookup(x))).filter(Boolean);
  return ["?"];
}

// Mengenali ruang warna yang aman diproses. Mengembalikan { komponen, palet? } atau null.
function ruangWarna(dict) {
  let cs = nilai(dict, "ColorSpace");
  if (cs instanceof PDFName) {
    const n = cs.decodeText();
    if (n === "DeviceGray" || n === "G" || n === "CalGray") return { komponen: 1 };
    if (n === "DeviceRGB" || n === "RGB" || n === "CalRGB") return { komponen: 3 };
    return null;
  }
  if (cs instanceof PDFArray) {
    const a = cs.asArray().map((x) => dict.context.lookup(x));
    const jenis = namaDari(a[0]);
    if (jenis === "ICCBased") { const s = a[1]; const n = s && s.dict ? angka(s.dict.lookup(N("N"))) : null; return n === 1 || n === 3 ? { komponen: n } : null; }
    if (jenis === "CalRGB") return { komponen: 3 };
    if (jenis === "CalGray") return { komponen: 1 };
    if (jenis === "Indexed" || jenis === "I") {
      const dasar = a[1], hival = angka(a[2]);
      let kd = null;
      if (dasar instanceof PDFName) kd = dasar.decodeText() === "DeviceRGB" ? 3 : dasar.decodeText() === "DeviceGray" ? 1 : null;
      else if (dasar instanceof PDFArray) { const x = dasar.asArray().map((y) => dict.context.lookup(y)); if (namaDari(x[0]) === "ICCBased" && x[1] && x[1].dict) { const n = angka(x[1].dict.lookup(N("N"))); kd = n === 1 || n === 3 ? n : null; } }
      let tabel = a[3];
      if (!kd || hival === null || !tabel) return null;
      let bytes = null;
      if (tabel instanceof PDFString || tabel instanceof PDFHexString) bytes = tabel.asBytes();
      else if (tabel instanceof PDFRawStream && daftarFilter(tabel.dict).length === 0) bytes = tabel.contents;
      if (!bytes || bytes.length < (hival + 1) * kd) return null;
      return { komponen: 1, palet: { bytes, dasar: kd, hival } };
    }
  }
  return null;
}

// Mengurai gambar menjadi piksel RGBA. Mengembalikan { lebar, tinggi, rgba } atau null bila jenisnya tidak didukung.
async function dekodeGambar(strm) {
  const d = strm.dict;
  const lebar = angka(nilai(d, "Width")), tinggi = angka(nilai(d, "Height"));
  if (!lebar || !tinggi || lebar * tinggi > 60e6) return null;
  const filter = daftarFilter(d);
  const ruang = ruangWarna(d);
  if (!ruang) return null;
  if (filter.length === 1 && filter[0] === "DCTDecode") {
    const bmp = await createImageBitmap(new Blob([strm.contents], { type: "image/jpeg" }));
    const k = document.createElement("canvas");
    k.width = bmp.width; k.height = bmp.height;
    const ctx = k.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0);
    bmp.close && bmp.close();
    const id = ctx.getImageData(0, 0, k.width, k.height);
    return { lebar: k.width, tinggi: k.height, rgba: id.data };
  }
  if (filter.length === 1 && filter[0] === "FlateDecode" && angka(nilai(d, "BitsPerComponent")) === 8) {
    let mentah = unzlibSync(strm.contents);
    const dp = nilai(d, "DecodeParms");
    if (dp instanceof PDFDict) {
      const pred = angka(dp.lookup(N("Predictor"))) || 1;
      if (pred > 1) mentah = batalPrediktor(mentah, { prediktor: pred, kolom: angka(dp.lookup(N("Columns"))) || 1, warna: angka(dp.lookup(N("Colors"))) || ruang.komponen, bpc: 8 });
    } else if (dp) return null;
    const kom = ruang.komponen;
    if (mentah.length < lebar * tinggi * kom) return null;
    const rgba = new Uint8ClampedArray(lebar * tinggi * 4);
    for (let i = 0, p = 0, q = 0; i < lebar * tinggi; i++, q += 4) {
      if (ruang.palet) {
        const idx = Math.min(mentah[i], ruang.palet.hival) * ruang.palet.dasar;
        if (ruang.palet.dasar === 3) { rgba[q] = ruang.palet.bytes[idx]; rgba[q + 1] = ruang.palet.bytes[idx + 1]; rgba[q + 2] = ruang.palet.bytes[idx + 2]; }
        else rgba[q] = rgba[q + 1] = rgba[q + 2] = ruang.palet.bytes[idx];
      } else if (kom === 3) { rgba[q] = mentah[p]; rgba[q + 1] = mentah[p + 1]; rgba[q + 2] = mentah[p + 2]; p += 3; }
      else { rgba[q] = rgba[q + 1] = rgba[q + 2] = mentah[p]; p += 1; }
      rgba[q + 3] = 255;
    }
    return { lebar, tinggi, rgba };
  }
  return null;
}

// Peta keabuan SMask (tembus pandang) -> larik 8 bit selebar piksel gambar
async function dekodeKeabuan(strm) {
  const d = strm.dict;
  if (nilai(d, "Matte") || decodeBukanBawaan(d)) return null;
  const cs = nilai(d, "ColorSpace");
  if (!(cs instanceof PDFName) || cs.decodeText() !== "DeviceGray" || angka(nilai(d, "BitsPerComponent")) !== 8) return null;
  const g = await dekodeGambar(strm);
  if (!g) return null;
  const abu = new Uint8Array(g.lebar * g.tinggi);
  for (let i = 0; i < abu.length; i++) abu[i] = g.rgba[i * 4];
  return { lebar: g.lebar, tinggi: g.tinggi, abu };
}

async function kanvasKeJpeg(kanvas, mutu) {
  const blob = await new Promise((ok) => kanvas.toBlob(ok, "image/jpeg", mutu));
  return new Uint8Array(await blob.arrayBuffer());
}

function ubahUkuranAbu(g, w, h) {
  if (g.lebar === w && g.tinggi === h) return g.abu;
  const asal = document.createElement("canvas");
  asal.width = g.lebar; asal.height = g.tinggi;
  const a = asal.getContext("2d", { willReadFrequently: true });
  const id = a.createImageData(g.lebar, g.tinggi);
  for (let i = 0; i < g.abu.length; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = g.abu[i]; id.data[i * 4 + 3] = 255; }
  a.putImageData(id, 0, 0);
  const tujuan = document.createElement("canvas");
  tujuan.width = w; tujuan.height = h;
  const t = tujuan.getContext("2d", { willReadFrequently: true });
  t.imageSmoothingQuality = "high";
  t.drawImage(asal, 0, 0, w, h);
  const hasil = t.getImageData(0, 0, w, h).data;
  const keluar = new Uint8Array(w * h);
  for (let i = 0; i < keluar.length; i++) keluar[i] = hasil[i * 4];
  return keluar;
}

// bytes: PDF. opsi: { mode: "less"|"recommended"|"extreme", sandi?: kata sandi buka, enkripsi?: opsi encrypt untuk hasil }
// Mengembalikan { bytes, awal, akhir, gambarDiperkecil, gambarTotal, lebihKecil }
export async function kompresPdf(bytes, opsi, kemajuan) {
  // opsi.maks + opsi.mutu = tingkat khusus (dipakai pencarian target ukuran); selain itu opsi.mode
  const { maks, mutu, minByte = 6000 } = opsi.maks && opsi.mutu ? opsi : (TINGKAT[opsi.mode] || TINGKAT.recommended);
  const muat = { updateMetadata: false };
  if (opsi.sandi !== undefined && opsi.sandi !== null) muat.password = opsi.sandi;
  let doc;
  try { doc = await PDFDocument.load(bytes, muat); } catch (e) {
    if (/encrypt/i.test(String(e && e.message))) doc = await PDFDocument.load(bytes, Object.assign(muat, { password: "" })); else throw e;
  }
  const ctx = doc.context;
  const semua = ctx.enumerateIndirectObjects();
  // gambar yang dipakai sebagai SMask/Mask gambar lain diproses bersama induknya, bukan sendiri-sendiri
  const anak = new Map(); // refString -> jumlah pemakai
  const gambar = [];
  for (const [ref, obj] of semua) {
    if (!(obj instanceof PDFRawStream)) continue;
    if (namaDari(obj.dict.lookup(N("Subtype"))) !== "Image") continue;
    gambar.push([ref, obj]);
    for (const k of ["SMask", "Mask"]) { const r = obj.dict.get(N(k)); if (r instanceof PDFRef) anak.set(r.toString(), (anak.get(r.toString()) || 0) + 1); }
  }
  let diperkecil = 0, i = 0;
  for (const [ref, strm] of gambar) {
    i++;
    if (kemajuan && i % 2 === 0) { kemajuan(i / gambar.length); await new Promise((r) => setTimeout(r, 0)); }
    try {
      const d = strm.dict;
      if (anak.has(ref.toString())) { lewati(ref, "anak SMask"); continue; }
      if (strm.contents.length < minByte) { lewati(ref, "kecil"); continue; } // gambar kecil: tidak sepadan
      const im = nilai(d, "ImageMask");
      if (im instanceof PDFBool && im.asBoolean()) { lewati(ref, "ImageMask"); continue; }
      if (decodeBukanBawaan(d) || nilai(d, "Matte")) { lewati(ref, "Decode/Matte"); continue; }
      const mask = d.lookup(N("Mask"));
      if (mask) { lewati(ref, "Mask"); continue; }
      const smaskRef = d.get(N("SMask"));
      const smask = smaskRef ? d.lookup(N("SMask")) : null;
      if (smaskRef && (!(smask instanceof PDFRawStream) || anak.get(smaskRef.toString()) !== 1)) { lewati(ref, "SMask dipakai bersama / bukan aliran"); continue; }

      const g = await dekodeGambar(strm);
      if (!g) { lewati(ref, "format tidak didukung"); continue; }
      const skala = Math.min(1, maks / Math.max(g.lebar, g.tinggi));
      const w = Math.max(1, Math.round(g.lebar * skala)), h = Math.max(1, Math.round(g.tinggi * skala));
      let abu = null;
      if (smask) { const gs = await dekodeKeabuan(smask); if (!gs) { lewati(ref, "SMask tidak didukung"); continue; } abu = ubahUkuranAbu(gs, w, h); }
      const asal = document.createElement("canvas");
      asal.width = g.lebar; asal.height = g.tinggi;
      asal.getContext("2d").putImageData(new ImageData(g.rgba, g.lebar, g.tinggi), 0, 0);
      let sumber = asal;
      if (skala < 1) {
        sumber = document.createElement("canvas");
        sumber.width = w; sumber.height = h;
        const c = sumber.getContext("2d");
        c.imageSmoothingQuality = "high";
        c.drawImage(asal, 0, 0, w, h);
      }
      const jpeg = await kanvasKeJpeg(sumber, mutu);
      let abuZ = null;
      if (abu) abuZ = zlibSync(abu, { level: 6 });
      const lamaTotal = strm.contents.length + (smask ? smask.contents.length : 0);
      const baruTotal = jpeg.length + (abuZ ? abuZ.length : 0);
      if (baruTotal >= lamaTotal) { lewati(ref, `tidak lebih kecil (${baruTotal} >= ${lamaTotal})`); continue; }
      ctx.assign(ref, ctx.stream(jpeg, { Type: "XObject", Subtype: "Image", Width: w, Height: h, ColorSpace: "DeviceRGB", BitsPerComponent: 8, Filter: "DCTDecode", ...(smaskRef ? { SMask: smaskRef } : {}) }));
      if (abuZ) ctx.assign(smaskRef, ctx.stream(abuZ, { Type: "XObject", Subtype: "Image", Width: w, Height: h, ColorSpace: "DeviceGray", BitsPerComponent: 8, Filter: "FlateDecode" }));
      diperkecil++;
    } catch (e) { lewati(ref, "galat: " + String((e && e.message) || e)); /* gambar yang tidak bisa diproses dibiarkan apa adanya */ }
  }
  if (opsi.enkripsi) doc.encrypt(opsi.enkripsi);
  const hasil = await doc.save({ useObjectStreams: true });
  const lebihKecil = hasil.length < bytes.length;
  return { bytes: lebihKecil ? hasil : bytes, awal: bytes.length, akhir: lebihKecil ? hasil.length : bytes.length, gambarDiperkecil: diperkecil, gambarTotal: gambar.length, lebihKecil };
}

// ---------- target ukuran ----------
// Tangga kekuatan dari yang paling lembut sampai paling kuat. Ukuran hasil makin kecil ke bawah, sehingga tingkat terlembut yang
// masih memenuhi target bisa dicari dengan pencarian biner (3-4 kali kompres, bukan 8).
export const TANGGA = Object.freeze([
  { maks: 2000, mutu: 0.75 }, { maks: 1600, mutu: 0.65 }, { maks: 1200, mutu: 0.5 }, { maks: 1000, mutu: 0.4 },
  { maks: 800, mutu: 0.3 }, { maks: 640, mutu: 0.25 }, { maks: 480, mutu: 0.2 }, { maks: 360, mutu: 0.15 },
].map((x) => Object.freeze(x)));

// Mencari tingkat terlembut (indeks terkecil) yang ukurannya <= target. ukuranDi(i) -> Promise<ukuran> untuk tingkat i.
// Mengembalikan { indeks, ukuran, tercapai, percobaan }: bila bahkan tingkat terkuat tidak cukup, indeks = tingkat terkuat dan
// tercapai = false. Mengandaikan ukuran tidak naik saat tingkat makin kuat.
export async function cariTingkatTarget(jumlah, ukuranDi, target) {
  const percobaan = [];
  const coba = async (i) => { const u = await ukuranDi(i); percobaan.push([i, u]); return u; };
  const terkuat = jumlah - 1;
  const uTerkuat = await coba(terkuat);
  if (uTerkuat > target) return { indeks: terkuat, ukuran: uTerkuat, tercapai: false, percobaan };
  let lo = 0, hi = terkuat, ukuranHi = uTerkuat;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const u = await coba(mid);
    if (u <= target) { hi = mid; ukuranHi = u; } else lo = mid + 1;
  }
  return { indeks: hi, ukuran: ukuranHi, tercapai: true, percobaan };
}

// Mengompres sampai ukuran <= target byte dengan tingkat selembut mungkin.
// Mengembalikan seperti kompresPdf ditambah { target, tercapai, tingkat }. Berkas yang sudah <= target dikembalikan apa adanya.
export async function kompresKeTarget(bytes, target, opsi, kemajuan) {
  if (bytes.length <= target) return { bytes, awal: bytes.length, akhir: bytes.length, gambarDiperkecil: 0, gambarTotal: 0, lebihKecil: false, target, tercapai: true, tingkat: null, sudahMemenuhi: true };
  const total = 1 + Math.ceil(Math.log2(TANGGA.length));
  let ke = 0;
  const cache = new Map();
  const jalan = async (i) => {
    if (!cache.has(i)) {
      const mulai = ke++;
      cache.set(i, await kompresPdf(bytes, Object.assign({}, opsi, TANGGA[i]), kemajuan ? (p) => kemajuan((mulai + p) / total) : undefined));
    }
    return cache.get(i);
  };
  const c = await cariTingkatTarget(TANGGA.length, async (i) => (await jalan(i)).akhir, target);
  const h = await jalan(c.indeks);
  return Object.assign({}, h, { target, tercapai: c.tercapai, tingkat: TANGGA[c.indeks], sudahMemenuhi: false });
}
