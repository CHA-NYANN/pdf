// Riwayat perubahan dokumen ("Change History"), tersimpan di dalam berkas PDF pada kolom Keywords dengan penanda
// LUNPIA_LOG_JSON: — format yang sama dengan LUNPIA 2.x, sehingga riwayat dari berkas buatan versi lama ikut terbaca
// dan berkas buatan versi ini bisa dibaca versi lama.

export const PENANDA = "LUNPIA_LOG_JSON:";
export const MAKS_ENTRI = 500;

const dua = (n) => String(n).padStart(2, "0");
export function waktuSekarang(d) {
  d = d || new Date();
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())} ${dua(d.getHours())}:${dua(d.getMinutes())}:${dua(d.getSeconds())}`;
}

// Mengurai kolom Keywords: { bersih: teks Keywords tanpa riwayat, log: [{timestamp,user,action,details}] terbaru di depan }
export function bacaKeywords(keywords) {
  const s = typeof keywords === "string" ? keywords : "";
  const i = s.indexOf(PENANDA);
  if (i < 0) return { bersih: s, log: [] };
  const bersih = s.slice(0, i);
  let log = [];
  try {
    const j = JSON.parse(s.slice(i + PENANDA.length));
    if (Array.isArray(j)) log = j.filter((x) => x && typeof x === "object").map((x) => ({ timestamp: String(x.timestamp || ""), user: x.user === null || x.user === undefined ? null : String(x.user), action: String(x.action || ""), details: String(x.details || "") }));
  } catch (e) { /* riwayat rusak: abaikan, jangan menggagalkan pembukaan berkas */ }
  return { bersih, log };
}

export function tulisKeywords(bersih, log) {
  const daftar = (log || []).slice(0, MAKS_ENTRI);
  if (!daftar.length) return bersih || "";
  return (bersih || "") + PENANDA + JSON.stringify(daftar);
}

export function entriBaru(aksi, details, user) {
  return { timestamp: waktuSekarang(), user: user || null, action: aksi, details: details || "" };
}
