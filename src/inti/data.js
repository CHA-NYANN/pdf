// Ekstraksi Data: membaca struktur dan isi tabel dari berkas SQL (dump MySQL/MariaDB) dan Excel (.xlsx), lalu
// menulisnya kembali sebagai SQL atau Excel. Tidak memakai pustaka luar selain fflate (zip) dan berjalan di peramban
// maupun Node (untuk pengujian).
//
// Bentuk data tabel: { nama, kolom: [teks], baris: [[teks|null]], buatAsli?: teks, ubahAsli?: [teks] }
// null = NULL. Semua nilai selain NULL berupa teks.
import { unzipSync, zipSync, strToU8, strFromU8 } from "fflate";

// =====================================================================================
// SQL: pemecah pernyataan yang memahami tanda kutip dan komentar
// =====================================================================================
// Mengembalikan [{ teks, mulai, akhir }] — satu per pernyataan (tanpa titik koma penutup di `inti`, dengan titik koma di `teks`).
export function pecahPernyataan(sql) {
  const hasil = [];
  const n = sql.length;
  let i = 0, awal = -1;
  const mulaiBila = (k) => { if (awal < 0) awal = k; };
  while (i < n) {
    const c = sql[i], d = sql[i + 1];
    if (c === "'" || c === '"' || c === "`") { // teks bertanda kutip
      mulaiBila(i);
      const q = c; i++;
      while (i < n) {
        if (sql[i] === "\\" && q !== "`") { i += 2; continue; }
        if (sql[i] === q) { if (sql[i + 1] === q) { i += 2; continue; } break; }
        i++;
      }
      i++;
      continue;
    }
    if (c === "-" && d === "-" && (i + 2 >= n || /\s/.test(sql[i + 2]))) { // komentar baris
      while (i < n && sql[i] !== "\n") i++;
      continue;
    }
    if (c === "#") { while (i < n && sql[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { // komentar blok (termasuk /*!40101 ... */ milik dump MySQL)
      const e = sql.indexOf("*/", i + 2);
      i = e < 0 ? n : e + 2;
      continue;
    }
    if (c === ";") {
      if (awal >= 0) hasil.push({ teks: sql.slice(awal, i + 1), mulai: awal, akhir: i + 1 });
      awal = -1; i++;
      continue;
    }
    if (!/\s/.test(c)) mulaiBila(i);
    i++;
  }
  if (awal >= 0) { const t = sql.slice(awal).trim(); if (t) hasil.push({ teks: t, mulai: awal, akhir: n }); }
  return hasil;
}

// Membuang komentar (-- ..., # ..., /* ... */) di luar tanda kutip. Dipakai sebelum membaca isi CREATE/INSERT.
function buangKomentar(sql) {
  let hasil = "", i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i], d = sql[i + 1];
    if (c === "'" || c === '"' || c === "`") {
      const q = c; let j = i + 1;
      while (j < n) { if (sql[j] === "\\" && q !== "`") { j += 2; continue; } if (sql[j] === q) { if (sql[j + 1] === q) { j += 2; continue; } break; } j++; }
      hasil += sql.slice(i, j + 1); i = j + 1; continue;
    }
    if ((c === "-" && d === "-" && (i + 2 >= n || /\s/.test(sql[i + 2]))) || c === "#") { while (i < n && sql[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { const e = sql.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; hasil += " "; continue; }
    hasil += c; i++;
  }
  return hasil;
}

const bukaKutip = (s) => {
  s = String(s).trim();
  if (s.length >= 2 && ((s[0] === "`" && s[s.length - 1] === "`") || (s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "[" && s[s.length - 1] === "]"))) return s.slice(1, -1);
  return s;
};
// nama tabel bisa berupa `db`.`tabel`; ambil bagian terakhir
function bacaNama(teks, dari) {
  const re = /\s*((?:`[^`]*`|"[^"]*"|\[[^\]]*\]|\w+)(?:\s*\.\s*(?:`[^`]*`|"[^"]*"|\[[^\]]*\]|\w+))*)/y;
  re.lastIndex = dari;
  const m = re.exec(teks);
  if (!m) return null;
  const bagian = m[1].match(/`[^`]*`|"[^"]*"|\[[^\]]*\]|\w+/g);
  return { nama: bukaKutip(bagian[bagian.length - 1]), akhir: re.lastIndex };
}

// Memecah isi di antara tanda kurung terluar menurut koma tingkat-0. Mengembalikan daftar teks mentah.
function pecahKoma(isi) {
  const bagian = [];
  let dalam = 0, awal = 0, i = 0;
  while (i < isi.length) {
    const c = isi[i];
    if (c === "'" || c === '"' || c === "`") {
      const q = c; i++;
      while (i < isi.length) {
        if (isi[i] === "\\" && q !== "`") { i += 2; continue; }
        if (isi[i] === q) { if (isi[i + 1] === q) { i += 2; continue; } break; }
        i++;
      }
    } else if (c === "(") dalam++;
    else if (c === ")") dalam--;
    else if (c === "," && dalam === 0) { bagian.push(isi.slice(awal, i)); awal = i + 1; }
    i++;
  }
  bagian.push(isi.slice(awal));
  return bagian;
}

const ESC = { n: "\n", r: "\r", t: "\t", "0": "\0", b: "\b", Z: "\x1a", "\\": "\\", "'": "'", '"': '"', "%": "\\%", _: "\\_" };
function bacaNilai(mentah) {
  const s = mentah.trim();
  if (s === "") return "";
  if (/^NULL$/i.test(s)) return null;
  const q = s[0];
  if ((q === "'" || q === '"') && s.length >= 2 && s[s.length - 1] === q) {
    const isi = s.slice(1, -1);
    let hasil = "";
    for (let i = 0; i < isi.length; i++) {
      const c = isi[i];
      if (c === "\\" && i + 1 < isi.length) { const e = isi[++i]; hasil += e in ESC ? ESC[e] : e; }
      else if (c === q && isi[i + 1] === q) { hasil += q; i++; }
      else hasil += c;
    }
    return hasil;
  }
  return s; // angka, fungsi (NOW()), heksadesimal, dll. disimpan apa adanya
}

// Mengurai bagian setelah VALUES: (..),(..),(..) -> [[nilai]]
function bacaTuple(teks) {
  const baris = [];
  let i = 0;
  const n = teks.length;
  while (i < n) {
    while (i < n && teks[i] !== "(") i++;
    if (i >= n) break;
    let dalam = 0, awal = i + 1;
    for (; i < n; i++) {
      const c = teks[i];
      if (c === "'" || c === '"' || c === "`") {
        const q = c; i++;
        while (i < n) {
          if (teks[i] === "\\" && q !== "`") { i += 2; continue; }
          if (teks[i] === q) { if (teks[i + 1] === q) { i += 2; continue; } break; }
          i++;
        }
      } else if (c === "(") dalam++;
      else if (c === ")") { dalam--; if (dalam === 0) { baris.push(pecahKoma(teks.slice(awal, i)).map(bacaNilai)); i++; break; } }
    }
  }
  return baris;
}

const KUNCI_BUKAN_KOLOM = /^(PRIMARY|UNIQUE|KEY|INDEX|CONSTRAINT|FOREIGN|FULLTEXT|SPATIAL|CHECK)\b/i;

export function bacaSql(teks) {
  const tabel = new Map();
  const peringatan = [];
  let namaDb = null, dilewati = 0;
  const ambil = (nama) => tabel.get(nama.toLowerCase());
  const peringat = (t) => { if (peringatan.length < 20) peringatan.push(t); };

  for (const p of pecahPernyataan(teks)) {
    const asli = p.teks;           // disimpan apa adanya untuk ekspor
    const st = buangKomentar(asli).trim(); // dipakai untuk membaca isi
    let m;
    if ((m = /^CREATE\s+(?:DATABASE|SCHEMA)\s+(?:IF\s+NOT\s+EXISTS\s+)?/i.exec(st))) {
      const b = bacaNama(st, m[0].length);
      if (b && !namaDb) namaDb = b.nama;
    } else if ((m = /^CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?/i.exec(st))) {
      const b = bacaNama(st, m[0].length);
      if (!b) continue;
      const buka = st.indexOf("(", b.akhir);
      if (buka < 0) continue;
      // cari kurung tutup pasangannya (memperhatikan tanda kutip)
      let dalam = 0, tutup = -1;
      for (let i = buka; i < st.length; i++) {
        const c = st[i];
        if (c === "'" || c === '"' || c === "`") { const q = c; i++; while (i < st.length) { if (st[i] === "\\" && q !== "`") { i += 2; continue; } if (st[i] === q) { if (st[i + 1] === q) { i += 2; continue; } break; } i++; } }
        else if (c === "(") dalam++;
        else if (c === ")") { dalam--; if (dalam === 0) { tutup = i; break; } }
      }
      if (tutup < 0) continue;
      const kolom = [];
      for (const def of pecahKoma(st.slice(buka + 1, tutup))) {
        const d = def.trim();
        if (!d || KUNCI_BUKAN_KOLOM.test(d)) continue;
        const nm = /^(`[^`]*`|"[^"]*"|\[[^\]]*\]|[^\s(]+)/.exec(d);
        if (nm) kolom.push(bukaKutip(nm[1]));
      }
      tabel.set(b.nama.toLowerCase(), { nama: b.nama, kolom, baris: [], buatAsli: asli, ubahAsli: [] });
    } else if ((m = /^ALTER\s+TABLE\s+(?:ONLY\s+)?(?:IF\s+EXISTS\s+)?/i.exec(st))) {
      const b = bacaNama(st, m[0].length);
      const t = b && ambil(b.nama);
      if (t) t.ubahAsli.push(asli);
    } else if ((m = /^(?:INSERT|REPLACE)\s+(?:LOW_PRIORITY\s+|DELAYED\s+|HIGH_PRIORITY\s+)?(?:IGNORE\s+)?INTO\s+/i.exec(st))) {
      const b = bacaNama(st, m[0].length);
      if (!b) continue;
      let pos = b.akhir;
      let daftarKolom = null;
      const mk = /\s*\(/y; mk.lastIndex = pos;
      if (mk.test(st)) { // INSERT INTO t (a,b) VALUES ...
        const buka = st.indexOf("(", pos);
        let dalam = 0, tutup = -1;
        for (let i = buka; i < st.length; i++) { const c = st[i]; if (c === "(") dalam++; else if (c === ")") { dalam--; if (dalam === 0) { tutup = i; break; } } }
        if (tutup > 0) { daftarKolom = pecahKoma(st.slice(buka + 1, tutup)).map((x) => bukaKutip(x.trim())); pos = tutup + 1; }
      }
      const mv = /\s*VALUES?\b/iy; mv.lastIndex = pos;
      if (!mv.exec(st)) continue; // INSERT ... SELECT / SET: tidak didukung
      const baris = bacaTuple(st.slice(mv.lastIndex));
      let t = ambil(b.nama);
      if (!t) { // tabel tanpa CREATE TABLE: bentuk dari daftar kolom, atau beri nama kolom otomatis
        const lebar = daftarKolom ? daftarKolom.length : (baris[0] ? baris[0].length : 0);
        t = { nama: b.nama, kolom: daftarKolom || Array.from({ length: lebar }, (_, i) => "Kolom_" + (i + 1)), baris: [], ubahAsli: [] };
        tabel.set(b.nama.toLowerCase(), t);
        peringat(`Tabel "${b.nama}" tidak punya CREATE TABLE di berkas ini; strukturnya disusun dari data.`);
      }
      let peta = null; // urutan kolom pada INSERT -> indeks kolom tabel
      if (daftarKolom) {
        const idx = daftarKolom.map((k) => t.kolom.findIndex((x) => x.toLowerCase() === k.toLowerCase()));
        if (idx.every((x) => x >= 0)) peta = idx;
        else peringat(`INSERT ke "${b.nama}" memakai kolom yang tidak ada di tabel (${daftarKolom.filter((_, i) => idx[i] < 0).join(", ")}); baris dilewati.`);
        if (!peta) { dilewati += baris.length; continue; }
      }
      for (const r of baris) {
        const lebarHarus = peta ? peta.length : t.kolom.length;
        if (r.length !== lebarHarus) { dilewati++; if (dilewati <= 5) peringat(`Baris dengan ${r.length} nilai dilewati pada tabel "${b.nama}" (seharusnya ${lebarHarus}).`); continue; }
        if (peta) { const baru = new Array(t.kolom.length).fill(null); peta.forEach((ix, k) => { baru[ix] = r[k]; }); t.baris.push(baru); }
        else t.baris.push(r);
      }
    }
  }
  return { namaDb, tabel: [...tabel.values()], dilewati, peringatan };
}

// =====================================================================================
// SQL: penulisan
// =====================================================================================
const BARIS_PER_INSERT = 60;
const namaAman = (n) => (/^[A-Za-z0-9_]+$/.test(n) ? n : "`" + String(n).replace(/`/g, "``") + "`");
export function lolosNilai(v) {
  if (v === null || v === undefined) return "NULL";
  const s = String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\0/g, "\\0").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\x1a/g, "\\Z");
  return '"' + s + '"';
}

function tulisTabelSql(t) {
  let k = "";
  if (t.buatAsli) k += t.buatAsli + "\n";
  else k += `CREATE TABLE \`${String(t.nama).replace(/`/g, "``")}\` (\n${t.kolom.map((c) => `  \`${String(c).replace(/`/g, "``")}\` TEXT DEFAULT NULL`).join(",\n")}\n);\n`;
  for (const a of t.ubahAsli || []) k += a + "\n";
  if (t.baris.length) {
    k += "\n";
    for (let i = 0; i < t.baris.length; i += BARIS_PER_INSERT) {
      if (i > 0) k += "\n";
      k += `INSERT INTO ${namaAman(t.nama)} VALUES ` + t.baris.slice(i, i + BARIS_PER_INSERT).map((r) => "(" + t.kolom.map((_, j) => lolosNilai(r[j])).join(",") + ")").join(",\n") + ";\n";
    }
  }
  return k;
}

export function tulisSql(daftarTabel, namaDb) {
  let k = "";
  if (namaDb) k += `create database ${namaDb};\nuse ${namaDb};\n`;
  daftarTabel.forEach((t, idx) => {
    k += tulisTabelSql(t);
    if (idx < daftarTabel.length - 1) k += t.baris.length || (t.ubahAsli && t.ubahAsli.length) ? "\n" : "\n\n";
  });
  return k;
}

// =====================================================================================
// Excel (.xlsx)
// =====================================================================================
const unEntity = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => {
  if (e[0] === "#") return String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[e.toLowerCase()];
});
const entity = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bersihXml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ""); // karakter yang dilarang XML

const atr = (tag, nama) => { const m = new RegExp("\\b" + nama + '="([^"]*)"').exec(tag); return m ? unEntity(m[1]) : null; };
function kolomDariRef(ref) {
  const m = /^([A-Z]+)/.exec(ref);
  if (!m) return -1;
  let n = 0;
  for (const c of m[1]) n = n * 26 + (c.charCodeAt(0) - 64);
  return n - 1;
}
const hurufKolom = (i) => { let s = ""; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };

function formatTanggal(serial, sistem1904) {
  const dasar = sistem1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const detik = Math.round(serial * 86400); // dibulatkan ke detik: selisih desimal Excel tidak boleh menggeser detik
  const d = new Date(dasar + detik * 1000);
  const dua = (x) => String(x).padStart(2, "0");
  const tgl = `${d.getUTCFullYear()}-${dua(d.getUTCMonth() + 1)}-${dua(d.getUTCDate())}`;
  const jam = `${dua(d.getUTCHours())}:${dua(d.getUTCMinutes())}:${dua(d.getUTCSeconds())}`;
  if (serial > 0 && serial < 1) return jam;
  return detik % 86400 === 0 ? tgl : `${tgl} ${jam}`;
}
const FORMAT_TANGGAL_BAWAAN = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
function adalahFormatTanggal(kode) {
  const k = kode.replace(/"[^"]*"/g, "").replace(/\[[^\]]*\]/g, "").replace(/\\./g, "").replace(/_./g, "");
  return /[dmyhs]/i.test(k) && !/^general$/i.test(k.trim());
}

export function bacaXlsx(bytes) {
  let berkas;
  try { berkas = unzipSync(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)); } catch (e) { throw new Error("Berkas Excel tidak bisa dibuka (bukan .xlsx yang sah atau rusak). Berkas .xls lama belum didukung: simpan ulang sebagai .xlsx."); }
  const teksDari = (nama) => (berkas[nama] ? strFromU8(berkas[nama]) : null);
  const wb = teksDari("xl/workbook.xml");
  if (!wb) throw new Error("Berkas ini bukan buku kerja Excel (.xlsx).");
  const rels = teksDari("xl/_rels/workbook.xml.rels") || "";
  const targetDari = new Map();
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) { const id = atr(m[0], "Id"), t = atr(m[0], "Target"); if (id && t) targetDari.set(id, t.startsWith("/") ? t.slice(1) : "xl/" + t.replace(/^\.\//, "")); }
  const sistem1904 = /<workbookPr\b[^>]*date1904="(1|true)"/i.test(wb);

  // teks bersama
  const bersama = [];
  const ss = teksDari("xl/sharedStrings.xml");
  if (ss) for (const m of ss.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
    const isi = m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
    bersama.push([...isi.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => unEntity(x[1])).join(""));
  }
  // gaya sel: mana yang berformat tanggal
  const tanggalXf = [];
  const st = teksDari("xl/styles.xml");
  if (st) {
    const kustom = new Map();
    for (const m of st.matchAll(/<numFmt\b[^>]*>/g)) { const id = atr(m[0], "numFmtId"), kode = atr(m[0], "formatCode"); if (id !== null && kode !== null) kustom.set(parseInt(id, 10), kode); }
    const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(st);
    if (xfs) for (const m of xfs[1].matchAll(/<xf\b[^>]*?\/?>/g)) {
      const id = parseInt(atr(m[0], "numFmtId") || "0", 10);
      tanggalXf.push(kustom.has(id) ? adalahFormatTanggal(kustom.get(id)) : FORMAT_TANGGAL_BAWAAN.has(id));
    }
  }

  const tabel = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const nama = atr(m[0], "name");
    const rid = atr(m[0], "r:id") || atr(m[0], "id");
    const lokasi = targetDari.get(rid);
    const xml = lokasi && teksDari(lokasi);
    if (!xml) continue;
    const semua = []; // baris-baris (array sel)
    for (const r of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const baris = [];
      let urut = 0;
      for (const c of (r[1] || "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const tag = c[1];
        const ref = atr(tag, "r");
        const kol = ref ? kolomDariRef(ref) : urut;
        urut = kol + 1;
        const tipe = atr(tag, "t");
        const gaya = parseInt(atr(tag, "s") || "0", 10);
        const dalam = c[2] || "";
        let nilai = null;
        const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(dalam);
        if (tipe === "inlineStr") nilai = [...dalam.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => unEntity(x[1])).join("");
        else if (v) {
          const mentah = unEntity(v[1]);
          if (tipe === "s") nilai = bersama[parseInt(mentah, 10)] ?? null;
          else if (tipe === "str" || tipe === "e") nilai = mentah;
          else if (tipe === "b") nilai = mentah === "1" ? "True" : "False";
          else if (tipe === "d") nilai = mentah;
          else if (mentah !== "") {
            const angka = Number(mentah);
            if (tanggalXf[gaya] && isFinite(angka)) nilai = formatTanggal(angka, sistem1904);
            else nilai = /^-?\d+$/.test(mentah) ? mentah : String(angka);
          }
        }
        if (nilai === "") nilai = null;
        baris[kol] = nilai;
      }
      for (let i = 0; i < baris.length; i++) if (baris[i] === undefined) baris[i] = null;
      semua.push(baris);
    }
    if (!semua.length) continue;
    const kepala = semua[0];
    if (kepala.every((h) => h === null)) continue;
    let lebar = kepala.length;
    const isi = semua.slice(1).filter((b) => b.some((x) => x !== null && String(x).trim() !== ""));
    for (const b of isi) { let l = b.length; while (l > lebar && b[l - 1] === null) l--; if (l > lebar) lebar = l; }
    const kolom = Array.from({ length: lebar }, (_, i) => (kepala[i] !== null && kepala[i] !== undefined ? String(kepala[i]) : "Col_" + i));
    const baris = isi.map((b) => Array.from({ length: lebar }, (_, i) => (b[i] === undefined ? null : b[i])));
    tabel.push({ nama, kolom, baris, ubahAsli: [] });
  }
  return { namaDb: null, tabel, dilewati: 0, peringatan: [] };
}

function namaLembar(nama, dipakai) {
  let n = String(nama).replace(/[\[\]:*?\/\\]/g, "_").replace(/^'+|'+$/g, "").trim().slice(0, 31) || "Sheet";
  let dasar = n, k = 2;
  while (dipakai.has(n.toLowerCase())) { const akhiran = "_" + k++; n = dasar.slice(0, 31 - akhiran.length) + akhiran; }
  dipakai.add(n.toLowerCase());
  return n;
}

export function tulisXlsx(daftarTabel) {
  if (!daftarTabel.length) throw new Error("Tidak ada tabel untuk diekspor.");
  const dipakai = new Set();
  const lembar = daftarTabel.map((t) => ({ t, nama: namaLembar(t.nama, dipakai) }));
  const berkas = {};
  berkas["[Content_Types].xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${lembar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  berkas["_rels/.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  berkas["xl/workbook.xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${lembar.map((l, i) => `<sheet name="${entity(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`);
  berkas["xl/_rels/workbook.xml.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${lembar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${lembar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  berkas["xl/styles.xml"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  const sel = (ref, nilai, gaya) => {
    if (nilai === null || nilai === undefined) return "";
    const t = bersihXml(nilai);
    return `<c r="${ref}"${gaya ? ' s="1"' : ""} t="inlineStr"><is><t${/^\s|\s$|\n/.test(t) ? ' xml:space="preserve"' : ""}>${entity(t)}</t></is></c>`;
  };
  lembar.forEach(({ t }, i) => {
    if (t.baris.length + 1 > 1048576) throw new Error(`Tabel "${t.nama}" terlalu besar untuk satu lembar Excel (maksimum 1.048.575 baris).`);
    if (t.kolom.length > 16384) throw new Error(`Tabel "${t.nama}" punya terlalu banyak kolom untuk Excel.`);
    const lebar = t.kolom.map((c, j) => { let m = String(c).length; for (let r = 0; r < Math.min(t.baris.length, 200); r++) { const v = t.baris[r][j]; if (v !== null && v !== undefined) m = Math.max(m, String(v).length); } return Math.min(60, Math.max(8, m + 2)); });
    const akhir = hurufKolom(Math.max(0, t.kolom.length - 1));
    let x = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${lebar.map((w, j) => `<col min="${j + 1}" max="${j + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>`;
    x += `<row r="1">${t.kolom.map((c, j) => sel(hurufKolom(j) + "1", String(c), true)).join("")}</row>`;
    t.baris.forEach((b, r) => { x += `<row r="${r + 2}">${t.kolom.map((_, j) => sel(hurufKolom(j) + (r + 2), b[j], false)).join("")}</row>`; });
    x += `</sheetData>${t.kolom.length ? `<autoFilter ref="A1:${akhir}${t.baris.length + 1}"/>` : ""}</worksheet>`;
    berkas[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(x);
  });
  return zipSync(berkas, { level: 6 });
}

// =====================================================================================
// Gabungan: menyatukan tabel dari berkas lain ke daftar yang sedang dibuka (fitur Import)
// =====================================================================================
// Tabel bernama sama dan kolomnya sama persis: baris ditambahkan. Kolom beda: ditolak. Nama baru: ditambahkan sebagai tabel baru.
export function gabungTabel(sekarang, masuk) {
  let barisDitambah = 0, tabelBaru = 0;
  const ditolak = [], diubah = new Set(), baru = new Set();
  for (const t of masuk) {
    const ada = sekarang.find((x) => x.nama === t.nama);
    if (ada) {
      if (JSON.stringify(ada.kolom) === JSON.stringify(t.kolom)) { for (const b of t.baris) ada.baris.push(b); barisDitambah += t.baris.length; diubah.add(ada.nama); }
      else ditolak.push(t.nama);
    } else { sekarang.push(t); tabelBaru++; baru.add(t.nama); }
  }
  sekarang.sort((a, b) => a.nama.localeCompare(b.nama));
  return { barisDitambah, tabelBaru, ditolak, diubah, baru };
}
