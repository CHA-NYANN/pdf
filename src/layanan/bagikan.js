// Membagikan hasil ke aplikasi lain (WhatsApp, email, Drive, ...) lewat lembar "Bagikan" bawaan perangkat
// (Web Share API), dan mengambil berkas yang dikirim aplikasi lain KE LUNPIA (Web Share Target, lihat public/sw-bagikan.js).

const keBerkas = (daftar) => daftar.map((b) => new File([b.bytes], b.nama, { type: b.mime || "application/pdf" }));

export function bisaBagikan(daftar) {
  try {
    if (typeof navigator === "undefined" || !navigator.share || !navigator.canShare) return false;
    return navigator.canShare({ files: keBerkas(daftar) });
  } catch (e) { return false; }
}
// perangkat/peramban ini bisa membagikan PDF sama sekali?
export const dukungBagikan = () => bisaBagikan([{ bytes: new Uint8Array([37, 80, 68, 70]), nama: "a.pdf" }]);

// Harus dipanggil langsung dari ketukan pengguna. false = pengguna membatalkan.
export async function bagikan(daftar) {
  try {
    await navigator.share({ files: keBerkas(daftar) });
    return true;
  } catch (e) {
    if (e && e.name === "AbortError") return false;
    throw e;
  }
}

// Tombol "Bagikan" pada pemberitahuan setelah menyimpan; undefined bila perangkat tidak mendukung.
export function aksiBagikan(daftar, saatGagal) {
  if (!bisaBagikan(daftar)) return undefined;
  return { teks: "Bagikan", fn: () => bagikan(daftar).catch((e) => saatGagal && saatGagal(e)) };
}

// Berkas yang dibagikan aplikasi lain ke LUNPIA: disimpan sementara oleh service worker, diambil sekali lalu dihapus.
export async function ambilBerkasDibagikan() {
  if (typeof caches === "undefined") return [];
  const gudang = await caches.open("lunpia-bagikan");
  const hasil = [];
  for (const kunci of await gudang.keys()) {
    const r = await gudang.match(kunci);
    if (!r) continue;
    const bytes = new Uint8Array(await r.arrayBuffer());
    let nama = "berkas";
    try { nama = decodeURIComponent(r.headers.get("X-Nama") || "berkas"); } catch (e) { /* pakai bawaan */ }
    hasil.push({ nama, bytes, ukuran: bytes.length, tipe: r.headers.get("Content-Type") || "", handle: null });
    await gudang.delete(kunci);
  }
  return hasil;
}
