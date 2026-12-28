// Pengaturan yang mudah diubah tanpa menyentuh kode lain.
export const VERSI = "3.7.0";
// versionCode APK Android paling baru. Naikkan HANYA bila cangkang APK diganti (ikon, nama, kemampuan Android);
// perubahan tampilan/fitur web sampai ke APK sendiri tanpa unduh ulang.
export const APK_TERBARU = 2;
export const INSTANSI = "Balai Besar POM di Semarang";

// Alamat penerima form "Masukan" (aplikasi web Apps Script, lihat folder masukan/). Kosong = tombol Masukan disembunyikan.
// VITE_MASUKAN_URL hanya dipakai uji browser untuk mengarahkan form ke server tiruan.
export const MASUKAN_URL = import.meta.env?.VITE_MASUKAN_URL || "https://script.google.com/macros/s/AKfycbx6cixkW1l5RLOyg3GoUfgQPxTfSba5U4AyXJT7PRVXjIrdSw3Az1NCqqXlgcSSiwUU/exec";

// Alamat server kompres mendalam (folder kompres-server/, Ghostscript). Kosong = pilihan "Kompres mendalam (online)" tidak muncul.
// Memakai server berarti PDF dikirim lewat internet, jadi hanya jalan bila pengguna mencentang sendiri di dialog Kompres.
export const KOMPRES_URL = import.meta.env?.VITE_KOMPRES_URL || "";

// Tautan berkas pemasang.
// - Alamat di situs sendiri (mis. "/unduh/LUNPIA-Android.apk"): berkasnya diletakkan di public/unduh/ (maks. ±100 MB).
// - Alamat luar (mis. GitHub Releases, untuk pemasang Windows yang ±115 MB): langsung dibuka.
// - Kosong (""): tombolnya menjelaskan bahwa pemasang belum tersedia.
export const UNDUHAN = {
  windows: "https://github.com/CHA-NYANN/pdf/releases/latest/download/LUNPIA-Setup-Windows.exe",
  android: "https://github.com/CHA-NYANN/pdf/releases/latest/download/LUNPIA-Android.apk",
};
