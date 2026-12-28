// Kompres mendalam di server (opsional, hanya bila pengguna sendiri memilihnya di dialog Kompres). Berkas dikirim ke
// server kompres (folder kompres-server/, Ghostscript) dan hasilnya dikembalikan; server tidak menyimpan apa pun.
// Mengembalikan bentuk yang sama dengan kompresPdf/kompresKeTarget supaya dialog Kompres memperlakukannya sama.
import { KOMPRES_URL } from "../konfigurasi.js";

export const MODE_SERVER = { selektif: "ringan", less: "ringan", recommended: "sedang", extreme: "maksimal" };
export const kompresOnlineTersedia = () => !!KOMPRES_URL;

export async function kompresDiServer(bytes, { mode = "recommended", target = 0, url = KOMPRES_URL, kemajuan, sinyal } = {}) {
  if (!url) throw new Error("Server kompres belum diatur.");
  const q = new URLSearchParams({ mode: MODE_SERVER[mode] || "sedang" });
  if (target > 0) q.set("target", String(Math.round(target)));
  let r;
  kemajuan && kemajuan(0.1);
  try {
    r = await fetch(url.replace(/\/+$/, "") + "/kompres?" + q, { method: "POST", body: bytes, headers: { "Content-Type": "application/pdf" }, signal: sinyal });
  } catch (e) {
    if (e && e.name === "AbortError") throw e;
    throw new Error("Tidak bisa menghubungi server kompres. Periksa sambungan internet, atau matikan pilihan online untuk mengompres di perangkat.");
  }
  if (!r.ok) {
    let pesan = "";
    try { pesan = (await r.json()).galat || ""; } catch (e) { /* bukan JSON */ }
    throw new Error(pesan || `Server kompres menolak berkas ini (kode ${r.status}).`);
  }
  kemajuan && kemajuan(0.9);
  const hasil = new Uint8Array(await r.arrayBuffer());
  if (hasil.length < 8 || String.fromCharCode(...hasil.subarray(0, 5)) !== "%PDF-") throw new Error("Jawaban server bukan berkas PDF yang sah.");
  const awal = bytes.length, akhir = hasil.length;
  const tercapai = target > 0 ? r.headers.get("x-tercapai") === "1" || akhir <= target : undefined;
  const o = { bytes: hasil, awal, akhir, gambarDiperkecil: 0, gambarTotal: 1, lebihKecil: akhir < awal, server: true };
  if (target > 0) Object.assign(o, { target, tercapai, tingkat: { nama: r.headers.get("x-langkah") || "" }, sudahMemenuhi: awal <= target });
  return o;
}
