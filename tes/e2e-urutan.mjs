// Uji urutan berkas di dialog Gabung dan Berkas ke PDF (tombol Urutkan dan seret) di Chrome sungguhan, PC dan HP.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-urutan.mjs [url]
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, daftarkan, pdfTeks, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
for (const [n, k] of [["hal10.pdf", "SEPULUH"], ["Hal2.pdf", "DUA"], ["hal1.pdf", "SATU"]]) daftarkan(n, await pdfTeks(k, 1), "application/pdf");

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const urutan = (c) => c.ev(`[...document.querySelectorAll('dialog[open] .daftar-gabung li .nama-berkas')].map(x=>x.textContent.replace(/\\s+/g,' ').trim().split(' ')[0]).join(',')`);
async function seretPegangan(c, dari, ke) {
  const r = await c.ev(`(function(){var li=[...document.querySelectorAll('dialog[open] .daftar-gabung li')]; var a=li[${dari}].querySelector('[data-seret]').getBoundingClientRect(), b=li[${ke}].getBoundingClientRect(); return {x:a.left+a.width/2, y:a.top+a.height/2, ty:${ke} > ${dari} ? b.bottom - 3 : b.top + 3};})()`);
  await c.kirim("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", clickCount: 1 });
  for (let i = 1; i <= 8; i++) await c.kirim("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y + ((r.ty - r.y) * i) / 8, button: "left" });
  const garis = await c.ev(`!!document.querySelector('dialog[open] .daftar-gabung li.sasaran-atas, dialog[open] .daftar-gabung li.sasaran-bawah')`);
  await c.kirim("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x, y: r.ty, button: "left", clickCount: 1 });
  await tidur(200);
  return garis;
}

async function seretSentuh(c, dari, ke) {
  const r = await c.ev(`(function(){var li=[...document.querySelectorAll('dialog[open] .daftar-gabung li')]; var a=li[${dari}].querySelector('[data-seret]').getBoundingClientRect(), b=li[${ke}].getBoundingClientRect(); return {x:a.left+a.width/2, y:a.top+a.height/2, ty:${ke} > ${dari} ? b.bottom - 3 : b.top + 3};})()`);
  await c.kirim("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x, y: r.y }] });
  for (let i = 1; i <= 8; i++) { await c.kirim("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: r.x, y: r.y + ((r.ty - r.y) * i) / 8 }] }); await tidur(20); }
  await c.kirim("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await tidur(300);
}

for (const [judul, opsi] of [["PC 1366x860", { port: 9391, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9392, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);
  await c.ev(`window.__lunpia.tampil('beranda')`);
  await p.antre("hal10.pdf", "Hal2.pdf", "hal1.pdf");
  await c.klik('[data-aksi-cepat="gabung"]');
  await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-gabung li').length===3`, 6000, "tiga berkas");
  cek("daftar awal menurut urutan dipilih", (await urutan(c)) === "hal10.pdf,Hal2.pdf,hal1.pdf", await urutan(c));
  cek("tombol Urutkan ada empat dan aktif", (await c.ev(`[...document.querySelectorAll('dialog[open] [data-urut]')].filter(b=>!b.disabled).length`)) === 4);
  cek("ada pegangan seret di tiap berkas", (await c.ev(`document.querySelectorAll('dialog[open] .daftar-gabung [data-seret]').length`)) === 3);
  await c.klik('dialog[open] [data-urut="nama"]');
  cek("Nama A–Z: hal1, Hal2, hal10 (angka dibaca angka)", (await urutan(c)) === "hal1.pdf,Hal2.pdf,hal10.pdf", await urutan(c));
  await c.klik('dialog[open] [data-urut="nama-balik"]');
  cek("Nama Z–A", (await urutan(c)) === "hal10.pdf,Hal2.pdf,hal1.pdf", await urutan(c));
  await c.klik('dialog[open] [data-urut="balik"]');
  cek("Balik urutan", (await urutan(c)) === "hal1.pdf,Hal2.pdf,hal10.pdf", await urutan(c));
  const tampak = await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); var u=document.querySelector('dialog[open] .alat-urut').getBoundingClientRect(); return {muat: d.left>=0 && d.right<=window.innerWidth+1 && u.right<=d.right+1, lebarHal: document.documentElement.scrollWidth<=window.innerWidth};})()`);
  cek("dialog dan tombol Urutkan muat di layar", tampak.muat && tampak.lebarHal, tampak);

  // seret: butir pertama ke akhir, lalu butir terakhir ke awal
  let garis = await seretPegangan(c, 0, 2);
  cek("seret pertama ke akhir: garis sasaran tampak saat diseret", garis === true);
  cek("seret pertama ke akhir: urutan berubah", (await urutan(c)) === "Hal2.pdf,hal10.pdf,hal1.pdf", await urutan(c));
  await seretPegangan(c, 2, 0);
  cek("seret terakhir ke awal", (await urutan(c)) === "hal1.pdf,Hal2.pdf,hal10.pdf", await urutan(c));
  await seretPegangan(c, 1, 1);
  cek("dilepas di tempat sama: urutan tetap, tidak ada sisa gaya seret", (await urutan(c)) === "hal1.pdf,Hal2.pdf,hal10.pdf" && (await c.ev(`!document.querySelector('dialog[open] li.diseret') && !document.querySelector('dialog[open] li[style*="transform"]')`)));
  if (judul.startsWith("HP")) {
    const gulir = await c.ev(`document.querySelector('.ruang') ? document.querySelector('.ruang').scrollTop : 0`);
    await seretSentuh(c, 0, 2);
    cek("HP: seret dengan jari memindah urutan (hal1,Hal2,hal10 -> Hal2,hal10,hal1)", (await urutan(c)) === "Hal2.pdf,hal10.pdf,hal1.pdf", await urutan(c));
    await c.foto("tes/foto/urutan-hp.png");
    await seretSentuh(c, 2, 0);
  } else await c.foto("tes/foto/urutan-pc.png");
  // panah lama tetap bekerja
  await c.klik('dialog[open] [data-gerak="0:1"]');
  cek("tombol panah turun masih bekerja", (await urutan(c)) === "Hal2.pdf,hal1.pdf,hal10.pdf", await urutan(c));
  // hasil gabungan mengikuti urutan di daftar
  await p.tombolDialog("Gabungkan");
  await p.tunggu(`window.__lunpia.dok && window.__lunpia.dok.jumlah===3`, 15000, "dokumen gabungan");
  const teks = await c.ev(`(async function(){var d=window.__lunpia.dok; var out=[]; for(var i=0;i<d.halaman.length;i++){ var pdf=await window.__lunpia.pdfSumber(d.halaman[i].sumber); var h=await pdf.getPage(d.halaman[i].indeks+1); var t=await h.getTextContent(); out.push(t.items.map(x=>x.str).join('')); } return out.join(' | ');})()`);
  cek("PDF gabungan mengikuti urutan akhir: DUA, SATU, SEPULUH", /DUA-1.*SATU-1.*SEPULUH-1/.test(teks), teks);
  await p.tutupToast();
  await c.ev(`window.__lunpia.dok.adaPerubahan = false`);

  // Berkas ke PDF memakai pengatur yang sama
  if (judul.startsWith("PC")) {
    daftarkan("b.txt", Buffer.from("isi b"), "text/plain"); daftarkan("a.txt", Buffer.from("isi a"), "text/plain");
    await c.ev(`window.__lunpia.tampil('beranda')`);
    await p.antre("b.txt", "a.txt");
    await c.klik('[data-aksi-cepat="berkaspdf"]');
    await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-gabung li').length===2`, 6000, "dua berkas teks");
    await c.klik('dialog[open] [data-urut="nama"]');
    cek("Berkas ke PDF: Urutkan Nama A–Z bekerja (a.txt lebih dulu)", (await urutan(c)) === "a.txt,b.txt", await urutan(c));
    cek("Berkas ke PDF: pegangan seret ada", (await c.ev(`document.querySelectorAll('dialog[open] .daftar-gabung [data-seret]').length`)) === 2);
    await seretPegangan(c, 0, 1);
    cek("Berkas ke PDF: seret bekerja", (await urutan(c)) === "b.txt,a.txt", await urutan(c));
    await p.tutupDialog();
  }
  cek(`tanpa galat JavaScript (${judul})`, c.galat.length === 0, c.galat);
  c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
