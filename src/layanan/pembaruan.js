// Pembaruan aplikasi.
// 1) Isi aplikasi (situs/PWA, juga yang dibuka APK Android) diperbarui lewat service worker. Versi baru dipasang
//    sendiri bila tidak ada yang bisa hilang; bila pengguna sedang bekerja, ditawarkan dulu.
// 2) Cangkang APK (ikon, nama, "Bagikan -> LUNPIA") tidak bisa memasang diri sendiri di luar Play Store; bila sudah
//    tertinggal, pengguna diberi tahu.
// 3) Aplikasi Windows mengunduh versi barunya sendiri (desktop/main.cjs); di sini hanya pemberitahuannya.
import { registerSW } from "virtual:pwa-register";
import { toast } from "../ui/dialog.js";
import { APK_TERBARU } from "../konfigurasi.js";

const SELANG_CEK = 60 * 60 * 1000;
const PAKET_ANDROID = "android-app://com.bbpomsemarang.lunpia";

export function pasangPembaruan(app) {
  // dibuka sambil membawa berkas (Bagikan / Buka dengan): memuat ulang akan menghilangkannya
  let dipakai = new URLSearchParams(location.search).has("bagikan");
  const tandai = () => { dipakai = true; };
  for (const e of ["pointerdown", "keydown", "drop"]) window.addEventListener(e, tandai, { capture: true, once: true });

  let terakhirCek = Date.now();
  const perbarui = registerSW({
    onNeedRefresh() {
      if (!dipakai && !app.dok && !document.querySelector("dialog[open]")) { perbarui(true); return; }
      toast("Versi baru LUNPIA tersedia.", { aksi: { teks: "Muat ulang", fn: () => perbarui(true) }, lama: 120000 });
    },
    onOfflineReady() { toast("LUNPIA siap dipakai tanpa internet.", { jenis: "sukses", lama: 3000 }); },
    // aplikasi yang lama tidak ditutup tetap memeriksa versi baru saat dibuka lagi
    onRegisteredSW(_url, daftar) {
      if (!daftar) return;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible" || Date.now() - terakhirCek < SELANG_CEK) return;
        terakhirCek = Date.now();
        daftar.update().catch(() => {});
      });
    },
  });
}

export function pembaruanWindows(app, desktop) {
  if (!desktop.saatPembaruan) return;
  desktop.saatPembaruan((versi) => {
    const pasang = () => {
      // pemasang menutup aplikasi, jadi pekerjaan harus sudah tersimpan
      if (app.dok && app.dok.adaPerubahan) { toast("Simpan dulu perubahan Anda. Versi baru terpasang saat aplikasi ditutup.", { jenis: "peringatan", lama: 8000 }); return; }
      desktop.pasangPembaruan();
    };
    toast(`LUNPIA ${versi} sudah diunduh. Terpasang sendiri saat aplikasi ditutup.`, { jenis: "sukses", aksi: { teks: "Pasang sekarang", fn: pasang }, lama: 60000 });
  });
}

// APK mengirim ?apk=<versionCode> saat dibuka. APK 3.1.x belum mengirimnya, dikenali dari document.referrer.
export function cekCangkangAndroid(unduh) {
  const q = new URLSearchParams(location.search);
  const dariParameter = Number(q.get("apk")) || 0;
  let tersimpan = 0;
  try { tersimpan = Number(localStorage.getItem("lunpia.apk")) || 0; } catch (e) { /* abaikan */ }
  if (dariParameter) {
    try { localStorage.setItem("lunpia.apk", String(dariParameter)); } catch (e) { /* abaikan */ }
    q.delete("apk");
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : ""));
  }
  const diApk = dariParameter > 0 || (document.referrer.startsWith(PAKET_ANDROID) && !q.has("bagikan"));
  if (!diApk) return;
  const kode = dariParameter || tersimpan || 1;
  if (kode >= APK_TERBARU) return;
  toast("Ada aplikasi Android LUNPIA versi baru. Pasang saja menimpa yang lama.", { aksi: { teks: "Unduh", fn: unduh }, lama: 30000 });
}
