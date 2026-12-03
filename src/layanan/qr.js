// QR Code: membuat (dengan logo BBPOM di tengah, seperti LUNPIA 2.x) dan memindai (dari gambar atau kamera).
import qrcode from "qrcode-generator";
import jsQR from "jsqr";

// Teks (URL, tulisan apa pun) disandikan UTF-8 supaya huruf non-Latin terbaca benar oleh pemindai.
qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));

export const MODUL = 10;   // piksel per kotak kecil (sama dengan LUNPIA 2.x)
export const TEPI = 4;     // kotak kosong di sekeliling

// Tingkat koreksi H (30%) bila memakai logo supaya tetap terbaca; L bila polos.
export function susunQr(teks, { logo = false } = {}) {
  const q = qrcode(0, logo ? "H" : "L");
  q.addData(String(teks));
  q.make();
  const n = q.getModuleCount();
  const gelap = (r, c) => q.isDark(r, c);
  return { n, gelap };
}

function muatLogo() {
  return new Promise((ok, gagal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => gagal(new Error("Logo BBPOM tidak bisa dimuat."));
    img.src = (import.meta.env.BASE_URL || "/") + "aset/bpom.png";
  });
}

// Mengembalikan { blob, url, ukuran } berupa PNG. Logo selebar seperempat kode, diberi alas putih supaya pemindai tidak terganggu.
export async function buatQrPng(teks, { logo = false } = {}) {
  const { n, gelap } = susunQr(teks, { logo });
  const ukuran = (n + TEPI * 2) * MODUL;
  const k = document.createElement("canvas");
  k.width = ukuran; k.height = ukuran;
  const ctx = k.getContext("2d");
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, ukuran, ukuran);
  ctx.fillStyle = "#000000";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (gelap(r, c)) ctx.fillRect((c + TEPI) * MODUL, (r + TEPI) * MODUL, MODUL, MODUL);
  if (logo) {
    const img = await muatLogo();
    const lebar = Math.round(ukuran / 4), tinggi = Math.round(lebar * (img.naturalHeight / img.naturalWidth));
    const x = Math.round((ukuran - lebar) / 2), y = Math.round((ukuran - tinggi) / 2);
    const alas = Math.round(lebar * 0.06);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - alas, y - alas, lebar + alas * 2, tinggi + alas * 2);
    ctx.drawImage(img, x, y, lebar, tinggi);
  }
  const blob = await new Promise((ok) => k.toBlob(ok, "image/png"));
  return { blob, url: URL.createObjectURL(blob), ukuran };
}

// Memindai data piksel RGBA. Mencoba beberapa ukuran karena jsQR kadang gagal pada gambar yang sangat besar.
export function pindaiPiksel(data, lebar, tinggi) {
  const r = jsQR(data, lebar, tinggi, { inversionAttempts: "attemptBoth" });
  return r ? r.data : null;
}
export async function pindaiGambar(sumber) { // sumber: Blob atau File
  const bmp = await createImageBitmap(sumber);
  try {
    for (const maks of [1600, 1000, 600, 2400]) {
      const s = Math.min(1, maks / Math.max(bmp.width, bmp.height));
      if (maks === 2400 && s === 1 && Math.max(bmp.width, bmp.height) <= 1600) continue;
      const w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
      const k = document.createElement("canvas");
      k.width = w; k.height = h;
      const ctx = k.getContext("2d", { willReadFrequently: true });
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h); // PNG transparan dipindai di atas putih
      ctx.drawImage(bmp, 0, 0, w, h);
      const hasil = pindaiPiksel(ctx.getImageData(0, 0, w, h).data, w, h);
      if (hasil !== null) return hasil;
    }
    return null;
  } finally { bmp.close && bmp.close(); }
}

// Pemindaian langsung dari kamera. Mengembalikan { berhenti() }. saatTemu(teks) dipanggil sekali.
export async function mulaiKamera(video, saatTemu, saatGalat) {
  let jalan = true, aliran = null;
  try {
    aliran = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
  } catch (e) {
    saatGalat && saatGalat(e && e.name === "NotAllowedError" ? "Izin kamera ditolak. Izinkan kamera di pengaturan peramban, atau pindai dari gambar." : "Kamera tidak ditemukan atau tidak bisa dibuka.");
    return { berhenti() {} };
  }
  video.srcObject = aliran;
  video.setAttribute("playsinline", "true");
  await video.play().catch(() => {});
  const k = document.createElement("canvas");
  const ctx = k.getContext("2d", { willReadFrequently: true });
  const putaran = () => {
    if (!jalan) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const s = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
      k.width = Math.round(video.videoWidth * s); k.height = Math.round(video.videoHeight * s);
      ctx.drawImage(video, 0, 0, k.width, k.height);
      const hasil = pindaiPiksel(ctx.getImageData(0, 0, k.width, k.height).data, k.width, k.height);
      if (hasil !== null) { jalan = false; berhenti(); saatTemu(hasil); return; }
    }
    setTimeout(() => requestAnimationFrame(putaran), 120);
  };
  const berhenti = () => { jalan = false; if (aliran) aliran.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  putaran();
  return { berhenti };
}
