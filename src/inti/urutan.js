// Mengurutkan daftar berkas sebelum digabung. Nama diurutkan "alami": "hal2.pdf" mendahului "hal10.pdf", huruf besar dan
// kecil dianggap sama, dan berkas yang namanya sama persis tetap berurutan seperti semula.

export const CARA_URUT = Object.freeze({
  nama: "Nama A–Z",
  "nama-balik": "Nama Z–A",
  tanggal: "Tanggal (lama ke baru)",
  balik: "Balik urutan",
});

const bandingNama = (a, b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id", { numeric: true, sensitivity: "base" });

// Mengembalikan daftar baru; daftar asli tidak diubah. waktu = tanggal ubah berkas (ms); yang tidak diketahui dianggap paling lama.
export function urutkanBerkas(daftar, cara) {
  const salinan = daftar.slice();
  if (cara === "balik") return salinan.reverse();
  if (cara === "nama") return salinan.sort(bandingNama);
  if (cara === "nama-balik") return salinan.sort((a, b) => bandingNama(b, a));
  if (cara === "tanggal") return salinan.sort((a, b) => (a.waktu || 0) - (b.waktu || 0) || bandingNama(a, b));
  return salinan;
}

// Memindahkan satu butir dari indeks dari ke indeks ke (hasil akhir): mengembalikan daftar baru
export function pindahButir(daftar, dari, ke) {
  if (dari === ke || dari < 0 || ke < 0 || dari >= daftar.length || ke >= daftar.length) return daftar.slice();
  const salinan = daftar.slice();
  const [x] = salinan.splice(dari, 1);
  salinan.splice(ke, 0, x);
  return salinan;
}
