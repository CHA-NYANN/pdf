// Gambar bebas di atas halaman: pena, garis, panah, kotak, dan elips. Seperti tempelan lain, tiap bentuk disimpan sebagai
// kotak { u, v, w, h } dalam pecahan tampilan halaman. Garis, panah, dan pena menyimpan titik-titiknya sebagai pecahan
// kotak itu ("titik"), sehingga kotaknya bisa ditarik membesar atau mengecil dan bentuknya ikut. Ketebalan garis
// ("tebalGaris") dalam poin, sama di layar dan di PDF hasil.
//
// Satu fungsi, geometriBentuk, menghitung semua garis bentuk dalam poin. Tampilan layar (SVG) dan PDF sama-sama memakainya,
// jadi yang terlihat saat menyunting sama dengan yang tersimpan. Elips digambar sebagai banyak ruas pendek dengan alasan
// yang sama: tidak ada selisih antara dua penggambar, dan putaran halaman tidak perlu penanganan khusus.

export const ALAT_BENTUK = Object.freeze({
  pena: { nama: "Pena", riwayat: "Gambar Pena" },
  garis: { nama: "Garis", riwayat: "Gambar Garis" },
  panah: { nama: "Panah", riwayat: "Gambar Panah" },
  kotak: { nama: "Kotak", riwayat: "Gambar Kotak" },
  elips: { nama: "Elips", riwayat: "Gambar Elips" },
});

export const WARNA_BENTUK = "#d11a2a";
export const TEBAL_BAWAAN = 2; // poin
export const PILIHAN_TEBAL = Object.freeze([[1, "Tipis"], [2, "Sedang"], [4, "Tebal"], [7, "Sangat tebal"]]);

const RUAS_ELIPS = 96;
const SUDUT_KEPALA = (28 * Math.PI) / 180;
const MAKS_TITIK_PENA = 400;

export const adalahBentuk = (t) => !!t && Object.prototype.hasOwnProperty.call(ALAT_BENTUK, t.jenis);
export const berTitik = (t) => t.jenis === "pena" || t.jenis === "garis" || t.jenis === "panah";

export function warnaAman(w) {
  return /^#[0-9a-f]{6}$/i.test(String(w || "")) ? String(w) : WARNA_BENTUK;
}
export function tebalAman(n) {
  const v = Number(n);
  return v >= 0.5 && v <= 24 ? v : TEBAL_BAWAAN;
}

// Panjang sisi kepala panah (poin): ikut tebal garis, tetapi tidak lebih dari separuh panjang panahnya
export function ukuranKepala(tebal, panjang) {
  return Math.max(2, Math.min(Math.max(8, tebal * 4.5), panjang * 0.6));
}

// Penyederhanaan garis (Ramer-Douglas-Peucker, tanpa rekursi: goresan pena bisa ribuan titik)
export function sederhanakan(titik, toleransi) {
  if (titik.length < 3) return titik.slice();
  const simpan = new Uint8Array(titik.length);
  simpan[0] = simpan[titik.length - 1] = 1;
  const tumpukan = [[0, titik.length - 1]];
  while (tumpukan.length) {
    const [a, b] = tumpukan.pop();
    let jauh = -1, pos = -1;
    const [ax, ay] = titik[a], [bx, by] = titik[b];
    const dx = bx - ax, dy = by - ay, pj = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const [px, py] = titik[i];
      const d = pj === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * (px - ax) - dx * (py - ay)) / pj;
      if (d > jauh) { jauh = d; pos = i; }
    }
    if (jauh > toleransi) { simpan[pos] = 1; tumpukan.push([a, pos], [pos, b]); }
  }
  return titik.filter((_, i) => simpan[i]);
}

// Bentuk dari goresan. titik = [[x, y], ...] dalam poin tampilan (kiri atas halaman = 0, 0); tampil = { w, h } halaman.
// Hasilnya bagian-bagian tempelan (tanpa id), atau null bila goresannya terlalu pendek untuk dianggap bentuk.
export function buatBentuk(jenis, titik, tebal, warna, tampil) {
  if (!Object.prototype.hasOwnProperty.call(ALAT_BENTUK, jenis) || !titik || titik.length < 2) return null;
  const tb = tebalAman(tebal);
  let pts, pad;
  if (jenis === "pena") {
    pts = titik.filter((p, i) => i === 0 || Math.hypot(p[0] - titik[i - 1][0], p[1] - titik[i - 1][1]) >= 0.6);
    pts = sederhanakan(pts, 0.35);
    if (pts.length > MAKS_TITIK_PENA) { const langkah = Math.ceil(pts.length / MAKS_TITIK_PENA); pts = pts.filter((_, i) => i % langkah === 0 || i === pts.length - 1); }
    if (pts.length < 2) return null;
    pad = tb / 2 + 1;
  } else {
    const a = titik[0], b = titik[titik.length - 1];
    if (jenis === "garis" || jenis === "panah") {
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) return null;
      pts = [a, b];
      pad = jenis === "panah" ? Math.max(8, tb * 4.5) + tb : tb / 2 + 1;
    } else {
      if (Math.abs(b[0] - a[0]) < 3 && Math.abs(b[1] - a[1]) < 3) return null;
      pts = [a, b];
      pad = tb / 2;
    }
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(tampil.w, x1 + pad); y1 = Math.min(tampil.h, y1 + pad);
  if (jenis === "kotak" || jenis === "elips") { // ukuran terkecil supaya masih bisa dipegang
    if (x1 - x0 < 6) x1 = Math.min(tampil.w, x0 + 6);
    if (y1 - y0 < 6) y1 = Math.min(tampil.h, y0 + 6);
  }
  const lebar = Math.max(1, x1 - x0), tinggi = Math.max(1, y1 - y0);
  const hasil = { jenis, u: x0 / tampil.w, v: y0 / tampil.h, w: lebar / tampil.w, h: tinggi / tampil.h, warna: warnaAman(warna), tebalGaris: tb };
  if (berTitik({ jenis })) {
    const p = jenis === "pena" ? pts : [pts[0], pts[pts.length - 1]];
    hasil.titik = p.map(([x, y]) => [Math.round(((x - x0) / lebar) * 1e5) / 1e5, Math.round(((y - y0) / tinggi) * 1e5) / 1e5]);
  }
  return hasil;
}

// Garis-garis bentuk dalam poin, titik asal di pojok kiri atas kotaknya: [{ titik: [[x, y], ...], tutup: bool }]
export function geometriBentuk(t, tampil) {
  const w = t.w * tampil.w, h = t.h * tampil.h;
  const tb = tebalAman(t.tebalGaris);
  const keluar = { w, h, garis: [] };
  if (berTitik(t)) {
    const p = (t.titik || []).map(([a, b]) => [a * w, b * h]);
    if (p.length < 2) return keluar;
    if (t.jenis === "panah") {
      const [ax, ay] = p[0], [bx, by] = p[p.length - 1];
      const pj = Math.hypot(bx - ax, by - ay);
      keluar.garis.push({ titik: [[ax, ay], [bx, by]], tutup: false });
      if (pj > 0) {
        const L = ukuranKepala(tb, pj);
        const dx = (bx - ax) / pj, dy = (by - ay) / pj;
        const ujung = (s) => { const c = Math.cos(s), n = Math.sin(s); return [bx - L * (dx * c - dy * n), by - L * (dx * n + dy * c)]; };
        keluar.garis.push({ titik: [ujung(SUDUT_KEPALA), [bx, by], ujung(-SUDUT_KEPALA)], tutup: false });
      }
    } else keluar.garis.push({ titik: p, tutup: false });
    return keluar;
  }
  const i = tb / 2; // garis digambar di dalam kotak supaya tidak keluar dari batasnya
  const lebar = Math.max(0.5, w - 2 * i), tinggi = Math.max(0.5, h - 2 * i);
  if (t.jenis === "kotak") {
    keluar.garis.push({ titik: [[i, i], [i + lebar, i], [i + lebar, i + tinggi], [i, i + tinggi]], tutup: true });
  } else {
    const pts = [];
    for (let k = 0; k < RUAS_ELIPS; k++) { const a = (2 * Math.PI * k) / RUAS_ELIPS; pts.push([i + lebar / 2 + (lebar / 2) * Math.cos(a), i + tinggi / 2 + (tinggi / 2) * Math.sin(a)]); }
    keluar.garis.push({ titik: pts, tutup: true });
  }
  return keluar;
}

// Kotak dan titiknya setelah halaman diputar searah jarum jam sebesar derajat (titik pecahan kotak ikut berputar)
export function putarBentuk(t, derajat) {
  const d = ((derajat % 360) + 360) % 360;
  const k = d === 90 ? { u: 1 - t.v - t.h, v: t.u, w: t.h, h: t.w }
    : d === 180 ? { u: 1 - t.u - t.w, v: 1 - t.v - t.h, w: t.w, h: t.h }
    : d === 270 ? { u: t.v, v: 1 - t.u - t.w, w: t.h, h: t.w }
    : { u: t.u, v: t.v, w: t.w, h: t.h };
  if (t.titik) {
    const f = d === 90 ? ([a, b]) => [1 - b, a] : d === 180 ? ([a, b]) => [1 - a, 1 - b] : d === 270 ? ([a, b]) => [b, 1 - a] : (p) => p;
    k.titik = t.titik.map(f);
  }
  return k;
}

const nomor = (n) => (Math.round(n * 100) / 100).toString();

// SVG satu bentuk untuk layar. Satuan viewBox = poin halaman, jadi 1 poin = s piksel di semua arah.
export function svgBentuk(t, tampil, s) {
  const g = geometriBentuk(t, tampil);
  const tb = tebalAman(t.tebalGaris);
  const warna = warnaAman(t.warna);
  const bentuk = (kelas, tebal, gaya) => g.garis.map((x) => {
    const pts = x.titik.map((p) => nomor(p[0]) + "," + nomor(p[1])).join(" ");
    return `<${x.tutup ? "polygon" : "polyline"} class="${kelas}" points="${pts}" fill="none" stroke-width="${nomor(tebal)}" ${gaya}/>`;
  }).join("");
  const garis = `stroke="${warna}" stroke-linecap="round" stroke-linejoin="round"`;
  // garis tipis susah dikenai jari: lapisan tak terlihat yang lebih tebal menerima sentuhan
  const kena = `stroke="transparent" stroke-linecap="round" stroke-linejoin="round"`;
  return `<svg class="gambar-bentuk" viewBox="0 0 ${nomor(g.w)} ${nomor(g.h)}" preserveAspectRatio="none" aria-hidden="true">${bentuk("kena", Math.max(tb, 12 / Math.max(0.25, s)), kena)}${bentuk("garis-bentuk", tb, garis)}</svg>`;
}
