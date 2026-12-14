// Form "Masukan": laporan bug dan usulan fitur dari pengguna. Yang dikirim hanya isian form ini (plus versi dan jenis
// perangkat); berkas PDF tidak pernah ikut. Penerimanya Apps Script di folder masukan/ yang menulis ke Google Sheet.
import { bukaDialog, toast, esc } from "../ui/dialog.js";
import { VERSI, MASUKAN_URL } from "../konfigurasi.js";

const DRAF = "lunpia.drafMasukan";
const UNIT = "lunpia.unit";
const MINIMAL = 10;
const JENIS = [["bug", "Laporan bug"], ["fitur", "Usulan fitur"], ["lain", "Lainnya"]];
const CONTOH = {
  bug: "Apa yang Anda lakukan, apa yang terjadi, dan apa yang seharusnya terjadi?",
  fitur: "Fitur apa yang Anda butuhkan, dan untuk pekerjaan apa?",
  lain: "Tulis masukan Anda.",
};
const BAGIAN = ["Buka dan sunting PDF", "Gabung PDF", "Pisah PDF", "Putar PDF", "Nomor halaman", "Tanda tangan", "Password atau Kunci PDF",
  "Kompres PDF", "Berkas ke PDF", "QR Code", "Ekstraksi Data", "Pemasangan atau pembaruan", "Tampilan", "Lainnya"];

export const masukanAktif = () => !!MASUKAN_URL;

export function jenisPerangkat() {
  const ua = navigator.userAgent;
  const wadah = window.lunpiaDesktop ? "Aplikasi Windows" : window.matchMedia("(display-mode: standalone)").matches ? "Aplikasi terpasang" : "Peramban";
  const sistem = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS/i.test(ua) ? "macOS" : "lainnya";
  return `${wadah}, ${sistem}, layar ${window.innerWidth}x${window.innerHeight}`;
}

const baca = (kunci) => { try { return localStorage.getItem(kunci) || ""; } catch (e) { return ""; } };
const tulis = (kunci, nilai) => { try { if (nilai) localStorage.setItem(kunci, nilai); else localStorage.removeItem(kunci); } catch (e) { /* penyimpanan dinonaktifkan */ } };
const bacaDraf = () => { try { return JSON.parse(baca(DRAF)) || {}; } catch (e) { return {}; } };

// text/plain supaya peramban tidak mengirim preflight (Apps Script tidak melayaninya)
async function kirim(data) {
  const kendali = new AbortController();
  const batas = setTimeout(() => kendali.abort(), 20000);
  let jawab;
  try {
    const r = await fetch(MASUKAN_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data), signal: kendali.signal });
    jawab = await r.json();
  } catch (e) {
    throw new Error("Belum terkirim. Periksa sambungan internet lalu tekan Kirim lagi. Tulisan Anda disimpan di perangkat ini.");
  } finally { clearTimeout(batas); }
  if (!jawab || !jawab.ok) throw new Error((jawab && jawab.pesan) || "Masukan ditolak. Coba lagi.");
}

export async function bukaMasukan(nama) {
  const draf = bacaDraf();
  const isi = document.createElement("div");
  isi.className = "form-masukan";
  isi.innerHTML = `<div class="isian"><span class="label" id="l-masukan-jenis">Jenis masukan</span>
      <div class="jenis-masukan" role="radiogroup" aria-labelledby="l-masukan-jenis">${JENIS.map(([v, j]) => `<label><input type="radio" name="masukan-jenis" value="${v}" ${(draf.jenis || "bug") === v ? "checked" : ""}><span>${j}</span></label>`).join("")}</div></div>
    <div class="isian"><label for="f-masukan-bagian">Bagian yang dimaksud (boleh dikosongkan)</label>
      <select id="f-masukan-bagian"><option value="">Tidak tahu / umum</option>${BAGIAN.map((b) => `<option ${draf.bagian === b ? "selected" : ""}>${esc(b)}</option>`).join("")}</select></div>
    <div class="isian"><label for="f-masukan-isi">Ceritakan</label>
      <textarea id="f-masukan-isi" rows="5" maxlength="3000">${esc(draf.isi || "")}</textarea></div>
    <div class="masukan-dua">
      <div class="isian"><label for="f-masukan-nama">Nama (boleh dikosongkan)</label><input type="text" id="f-masukan-nama" maxlength="80" autocomplete="name" value="${esc(draf.nama ?? nama ?? "")}"></div>
      <div class="isian"><label for="f-masukan-unit">Lab / bagian</label><input type="text" id="f-masukan-unit" maxlength="80" value="${esc(draf.unit ?? baca(UNIT))}"></div>
    </div>
    <p class="bantu">Yang dikirim hanya isian form ini, versi LUNPIA (${esc(VERSI)}), dan jenis perangkat. Berkas PDF Anda tidak ikut dikirim.</p>
    <p class="teks-bahaya" data-galat role="alert" hidden></p>`;

  const q = (s) => isi.querySelector(s);
  const nilai = () => ({
    jenis: q('input[name="masukan-jenis"]:checked').value,
    bagian: q("#f-masukan-bagian").value,
    isi: q("#f-masukan-isi").value,
    nama: q("#f-masukan-nama").value,
    unit: q("#f-masukan-unit").value,
  });
  const sesuaikan = () => { q("#f-masukan-isi").placeholder = CONTOH[nilai().jenis]; };
  const simpanDraf = () => { const n = nilai(); tulis(DRAF, n.isi.trim() ? JSON.stringify(n) : ""); tulis(UNIT, n.unit.trim()); };
  const galat = (teks) => { const p = q("[data-galat]"); p.textContent = teks || ""; p.hidden = !teks; };
  sesuaikan();
  isi.addEventListener("input", () => { simpanDraf(); galat(""); });
  isi.addEventListener("change", () => { sesuaikan(); simpanDraf(); });

  let sedang = false;
  await bukaDialog({
    judul: "Kirim masukan",
    isi,
    tombol: [
      { teks: "Batal", jenis: "biasa", nilai: false },
      {
        teks: "Kirim", jenis: "utama", nilai: true,
        sebelum: async (dialog) => {
          if (sedang) return false;
          const n = nilai();
          if (n.isi.trim().length < MINIMAL) { galat(`Tulis ceritanya dulu, minimal ${MINIMAL} huruf.`); q("#f-masukan-isi").focus(); return false; }
          const tombol = dialog.querySelector(".dialog-kaki .utama");
          sedang = true; tombol.disabled = true; tombol.textContent = "Mengirim…"; galat("");
          try {
            await kirim({ ...n, versi: VERSI, perangkat: jenisPerangkat() });
            tulis(DRAF, "");
            toast("Masukan terkirim. Terima kasih.", { jenis: "sukses" });
            return true;
          } catch (e) {
            simpanDraf();
            galat(e.message);
            return false;
          } finally { sedang = false; tombol.disabled = false; tombol.textContent = "Kirim"; }
        },
      },
    ],
  });
}
