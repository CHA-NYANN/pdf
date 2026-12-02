// Dialog, pemberitahuan singkat (toast), dan layar "sedang memproses".
import { ikon } from "./ikon.js";

export function esc(t) {
  return String(t === undefined || t === null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// tombol: [{ teks, jenis: "utama"|"biasa"|"bahaya", nilai, sebelum?(el) -> false untuk batal menutup }]
export function bukaDialog({ judul, isi, tombol, lebar, info }) {
  return new Promise((selesai) => {
    const d = document.createElement("dialog");
    d.className = "dialog";
    if (lebar) d.style.maxWidth = lebar;
    d.innerHTML = `<form method="dialog" class="dialog-form" novalidate>
        <header class="dialog-kepala"><h2${info ? ` data-info="${esc(info)}"` : ""}>${esc(judul)}</h2>
          <button type="button" class="ikon-tombol dialog-x" aria-label="Tutup">${ikon("tutup")}</button></header>
        <div class="dialog-isi"></div>
        <footer class="dialog-kaki"></footer></form>`;
    const wadah = d.querySelector(".dialog-isi");
    if (typeof isi === "string") wadah.innerHTML = isi; else if (isi) wadah.appendChild(isi);
    const kaki = d.querySelector(".dialog-kaki");
    let hasil = null;
    (tombol || [{ teks: "Tutup", jenis: "utama", nilai: true }]).forEach((t) => {
      const b = document.createElement("button");
      b.type = t.jenis === "utama" ? "submit" : "button";
      b.className = "tombol " + (t.jenis || "biasa");
      b.textContent = t.teks;
      b.addEventListener("click", async (e) => {
        e.preventDefault();
        if (t.sebelum) { const ok = await t.sebelum(d); if (ok === false) return; }
        hasil = t.nilai;
        d.close();
      });
      kaki.appendChild(b);
    });
    d.querySelector(".dialog-x").onclick = () => { hasil = null; d.close(); };
    d.addEventListener("cancel", () => { hasil = null; });
    d.addEventListener("close", () => { selesai(hasil === null ? null : { nilai: hasil, el: d }); setTimeout(() => d.remove(), 0); });
    document.body.appendChild(d);
    d.showModal();
    const pertama = d.querySelector(".dialog-isi input:not([type=hidden]):not([disabled]), .dialog-isi select, .dialog-isi textarea");
    if (pertama) setTimeout(() => pertama.focus(), 30);
  });
}

export async function konfirmasi(judul, pesan, opsi) {
  opsi = opsi || {};
  const r = await bukaDialog({
    judul,
    isi: `<p>${esc(pesan)}</p>`,
    tombol: [{ teks: opsi.tidak || "Batal", jenis: "biasa", nilai: false }, { teks: opsi.ya || "Ya", jenis: opsi.bahaya ? "bahaya" : "utama", nilai: true }],
  });
  return !!(r && r.nilai);
}

export function pesan(judul, isiHtml) {
  return bukaDialog({ judul, isi: isiHtml, tombol: [{ teks: "Mengerti", jenis: "utama", nilai: true }] });
}

let wadahToast = null;
export function toast(teks, opsi) {
  opsi = opsi || {};
  if (!wadahToast) { wadahToast = document.createElement("div"); wadahToast.className = "toast-wadah"; wadahToast.setAttribute("aria-live", "polite"); document.body.appendChild(wadahToast); }
  const t = document.createElement("div");
  t.className = "toast " + (opsi.jenis || "info");
  t.innerHTML = `<span>${esc(teks)}</span>`;
  if (opsi.aksi) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "toast-aksi"; b.textContent = opsi.aksi.teks;
    b.onclick = () => { opsi.aksi.fn(); t.remove(); };
    t.appendChild(b);
  }
  const x = document.createElement("button");
  x.type = "button"; x.className = "toast-x"; x.setAttribute("aria-label", "Tutup"); x.innerHTML = "&times;";
  x.onclick = () => t.remove();
  t.appendChild(x);
  wadahToast.appendChild(t);
  setTimeout(() => t.remove(), opsi.lama || (opsi.aksi ? 8000 : 4500));
}

let layarMuat = null;
export function muat(teks, persen) {
  if (!layarMuat) {
    layarMuat = document.createElement("div");
    layarMuat.className = "layar-muat";
    layarMuat.innerHTML = `<div class="layar-muat-kotak" role="status"><div class="putaran"></div><div class="layar-muat-teks"></div><div class="bilah"><div class="bilah-isi"></div></div></div>`;
    document.body.appendChild(layarMuat);
  }
  layarMuat.hidden = false;
  layarMuat.querySelector(".layar-muat-teks").textContent = teks || "Memproses...";
  const bilah = layarMuat.querySelector(".bilah");
  bilah.hidden = persen === undefined || persen === null;
  if (!bilah.hidden) layarMuat.querySelector(".bilah-isi").style.width = Math.max(2, Math.min(100, persen)) + "%";
}
export function selesaiMuat() { if (layarMuat) layarMuat.hidden = true; }

// Memberi kesempatan layar menggambar ulang (mis. menampilkan "Memproses...") sebelum pekerjaan berat
export const jeda = () => new Promise((r) => setTimeout(r, 30));
