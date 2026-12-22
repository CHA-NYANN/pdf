// Pengatur urutan daftar berkas di dialog Gabung dan Berkas ke PDF: tombol Urutkan dan seret lewat pegangan di kiri.
// Dipakai pointer events supaya jalan sama untuk mouse, jari, dan pena (seret HTML5 tidak andal di layar sentuh).
import { ikon } from "./ikon.js";
import { CARA_URUT } from "../inti/urutan.js";

export function htmlAlatUrut() {
  return `<div class="alat-urut" role="group" aria-label="Urutkan berkas"><span class="alat-urut-judul">Urutkan:</span>
    ${Object.entries(CARA_URUT).map(([k, n]) => `<button type="button" class="tombol kecil" data-urut="${k}">${n}</button>`).join("")}</div>`;
}

export const htmlPegangan = () => `<span class="pegangan-urut" data-seret role="img" aria-label="Seret untuk memindah urutan" title="Seret untuk memindah urutan">${ikon("seret")}</span>`;

// Memasang seretan pada daftar <ol>. pindah(dari, ke) dipanggil sekali saat dilepas; ke = indeks akhir butir itu.
export function pasangSeret(ol, pindah) {
  ol.addEventListener("pointerdown", (e) => {
    const peg = e.target.closest("[data-seret]");
    if (!peg || e.button !== 0) return;
    const li = peg.closest("li");
    const semua = [...ol.children];
    const dari = semua.indexOf(li);
    if (dari < 0) return;
    e.preventDefault();
    const lain = semua.filter((x) => x !== li);
    const tengah = lain.map((x) => { const r = x.getBoundingClientRect(); return r.top + r.height / 2; });
    const y0 = e.clientY;
    let ke = dari;
    li.classList.add("diseret");
    try { peg.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
    const tandai = () => {
      ol.querySelectorAll(".sasaran-atas, .sasaran-bawah").forEach((x) => x.classList.remove("sasaran-atas", "sasaran-bawah"));
      if (ke === dari) return;
      if (ke < lain.length) lain[ke].classList.add("sasaran-atas"); else lain[lain.length - 1].classList.add("sasaran-bawah");
    };
    const gerak = (ev) => {
      li.style.transform = `translateY(${ev.clientY - y0}px)`;
      ke = tengah.filter((t) => t < ev.clientY).length;
      tandai();
    };
    const selesai = (ev) => {
      peg.removeEventListener("pointermove", gerak); peg.removeEventListener("pointerup", selesai); peg.removeEventListener("pointercancel", batal);
      li.classList.remove("diseret"); li.style.transform = "";
      ol.querySelectorAll(".sasaran-atas, .sasaran-bawah").forEach((x) => x.classList.remove("sasaran-atas", "sasaran-bawah"));
      if (ev.type === "pointerup" && ke !== dari) pindah(dari, ke);
    };
    const batal = (ev) => selesai(ev);
    peg.addEventListener("pointermove", gerak); peg.addEventListener("pointerup", selesai); peg.addEventListener("pointercancel", batal);
  });
}
