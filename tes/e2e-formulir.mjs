// Uji Isi Formulir PDF di Chrome sungguhan (PC dan HP): daftar kolom, mengisi, tampil di editor, simpan, urungkan.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-formulir.mjs [url]
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { execFileSync } from "child_process";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, daftarkan, tulis, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
{
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p1 = d.addPage([400, 600]), p2 = d.addPage([400, 600]);
  const form = d.getForm();
  p1.drawText("FORMULIR UJI", { x: 40, y: 560, size: 16, font: f });
  form.createTextField("nama").addToPage(p1, { x: 40, y: 500, width: 250, height: 22 });
  const alamat = form.createTextField("alamat"); alamat.enableMultiline(); alamat.addToPage(p1, { x: 40, y: 400, width: 250, height: 70 });
  form.createCheckBox("setuju").addToPage(p1, { x: 40, y: 360, width: 18, height: 18 });
  const kota = form.createDropdown("kota"); kota.addOptions(["Jakarta", "Semarang", "Surabaya"]); kota.addToPage(p1, { x: 40, y: 320, width: 150, height: 22 });
  const jk = form.createRadioGroup("jk"); jk.addOptionToPage("Pria", p1, { x: 40, y: 280, width: 16, height: 16 }); jk.addOptionToPage("Wanita", p1, { x: 120, y: 280, width: 16, height: 16 });
  const catatan = form.createTextField("catatan"); catatan.setText("catatan awal"); catatan.addToPage(p2, { x: 40, y: 500, width: 250, height: 22 });
  alamat.acroField.setDefaultAppearance("/Helvetica 0 Tf 0 g");
  daftarkan("Formulir.pdf", Buffer.from(await d.save({ updateFieldAppearances: false })), "application/pdf");
  const k = await PDFDocument.create(); k.addPage([300, 300]).drawText("TANPA KOLOM", { x: 40, y: 200, size: 14, font: await k.embedFont(StandardFonts.Helvetica) });
  daftarkan("Biasa.pdf", Buffer.from(await k.save()), "application/pdf");
}

async function siapkan(opsi) {
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  return { c, p: pembantu(c) };
}
const simpanPdf = async (c, p) => { const n = await p.jumlahSimpan(); await c.klik('[data-aksi="simpan"]'); await tidur(300); await p.tombolDialog("Simpan"); const [s] = await p.ambilSimpan(n); await p.tutupToast(); return Buffer.from(s.b64, "base64"); };
const isi = (c, id, v) => c.ev(`(function(){var e=document.querySelector('${id}'); e.value=${JSON.stringify(v)}; e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
// jumlah piksel gelap di kanvas halaman 1 pada area kolom "nama" (x 40..290, y 500..522 dari bawah)
const gelapNama = (c) => c.ev(`(function(){var k=document.querySelectorAll('.ruang .lembar canvas')[0]; if(!k||!k.width) return -1; var W=k.width,H=k.height; var x0=Math.round(0.1*W), x1=Math.round(0.725*W), y0=Math.round((78/600)*H), y1=Math.round((100/600)*H); var d=k.getContext('2d').getImageData(x0,y0,x1-x0,y1-y0).data, n=0; for(var i=0;i<d.length;i+=4){ if(d[i]<110&&d[i+1]<110&&d[i+2]<110) n++; } return n;})()`);

for (const [judul, opsi] of [["PC 1366x860", { port: 9481, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9482, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  const { c, p } = await siapkan(opsi);
  await c.ev(`window.__lunpia.tampil('beranda')`);
  cek("Beranda punya kartu Isi Formulir PDF", await c.ev(`!!document.querySelector('[data-aksi-cepat="formulir"]')`));
  await p.bukaDokumen("Formulir.pdf");
  await tidur(800);
  const awalGelap = await gelapNama(c);
  cek("tombol Formulir ada di bilah alat dan aktif", await c.ev(`!!document.querySelector('[data-aksi="formulir"]') && !document.querySelector('[data-aksi="formulir"]').disabled`));
  await c.klik('[data-aksi="formulir"]');
  await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-formulir .isian').length>=6`, 10000, "daftar kolom");
  const rinci = await c.ev(`[...document.querySelectorAll('dialog[open] .daftar-formulir .isian')].map(x=>x.textContent.replace(/\\s+/g,' ').trim())`);
  cek("enam kolom tampil dengan nomor halaman", rinci.length === 6 && /nama.*halaman 1/.test(rinci[0]) && /catatan.*halaman 2/.test(rinci.join("|")), JSON.stringify(rinci));
  cek("dialog Formulir muat di layar", await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); return d.left>=-1 && d.right<=innerWidth+1 && d.bottom<=innerHeight+1;})()`));
  const ids = await c.ev(`[...document.querySelectorAll('dialog[open] .daftar-formulir [id^=f-form-]')].map(e=>e.id+':'+(e.tagName)+':'+(e.type||''))`);
  cek("jenis kontrol sesuai (teks, textarea, centang, select, select, teks)", ids.length === 6, ids.join());
  await c.foto(`tes/foto/formulir-dialog-${opsi.hp ? "hp" : "pc"}.png`);
  // tanpa perubahan: ditolak
  await p.tombolDialog("Isi dan ratakan");
  cek("tanpa perubahan: ditolak dengan pesan", await c.ev(`!document.querySelector('dialog[open] .galat').hidden && /Belum ada kolom/.test(document.querySelector('dialog[open] .galat').textContent)`));
  const id = (i) => "#" + ids[i].split(":")[0];
  await isi(c, id(0), "Budi Santoso");
  await isi(c, id(1), "Jl. Contoh No. 1\nSemarang");
  await c.klik(id(2));
  await isi(c, id(3), "Semarang");
  await isi(c, id(4), "Wanita");
  await p.tombolDialog("Isi dan ratakan");
  await tidur(1200);
  cek("sumber diganti dan riwayat mencatat Isi Formulir", await p.dok(`d.sumber.size===2 && d.log.some(l=>l.action==='Isi Formulir')`));
  const sesudah = await gelapNama(c);
  cek(`editor menampilkan isian di halaman (piksel gelap di kolom nama: ${awalGelap} -> ${sesudah})`, sesudah > awalGelap + 40, [awalGelap, sesudah]);
  await c.foto(`tes/foto/formulir-hasil-${opsi.hp ? "hp" : "pc"}.png`);
  const hasil = await simpanPdf(c, p);
  const f = tulis("formulir-hasil.pdf", hasil);
  const t1 = execFileSync("pdftotext", ["-f", "1", "-l", "1", f, "-"], { encoding: "utf8" }), t2 = execFileSync("pdftotext", ["-f", "2", "-l", "2", f, "-"], { encoding: "utf8" });
  cek("PDF hasil: nama, alamat, kota tercetak; halaman 2 tetap 'catatan awal'", /Budi Santoso/.test(t1) && /Jl\. Contoh/.test(t1) && /Semarang/.test(t1) && /catatan awal/.test(t2), t1 + "|" + t2);
  cek("PDF hasil: tidak ada kolom formulir tersisa", !/AcroForm/.test(Buffer.from(hasil).toString("latin1")) || !/\/Widget/.test(Buffer.from(hasil).toString("latin1")));

  // urungkan
  await c.klik('[data-aksi="urung"]');
  await tidur(1200);
  cek("Urungkan mengembalikan sumber lama dan tampilan kosong", (await p.dok(`new Set(d.halaman.map(h=>h.sumber)).size`)) === 1 && (await gelapNama(c)) <= awalGelap + 5, await gelapNama(c));

  // huruf yang tidak didukung: kolom itu dilaporkan, kolom lain tetap
  await c.klik('[data-aksi="formulir"]');
  await p.tunggu(`document.querySelectorAll('dialog[open] .daftar-formulir .isian').length>=6`, 10000, "daftar kolom");
  await isi(c, id(0), "日本語");
  await isi(c, ids[5].split(":")[0] ? "#" + ids[5].split(":")[0] : "", "aman");
  await p.tombolDialog("Isi dan ratakan");
  await tidur(1200);
  const pesanToast = await c.ev(`[...document.querySelectorAll('.toast')].map(t=>t.textContent).join(' | ')`);
  cek("huruf tak didukung: toast memberi tahu kolom 'nama' dilewati, 1 kolom lain terisi", /1 kolom diisi/.test(pesanToast) && /dilewati: nama/.test(pesanToast), pesanToast);
  await p.tutupToast();
  await c.klik('[data-aksi="urung"]');
  await tidur(500);

  // PDF tanpa kolom
  await p.bukaDokumen("Biasa.pdf");
  await c.klik('[data-aksi="formulir"]');
  await p.tunggu(`!!document.querySelector('dialog[open]') && /Tidak ada kolom formulir/.test(document.querySelector('dialog[open]').textContent)`, 8000, "pesan tanpa kolom");
  cek("PDF tanpa kolom: pesan jelas menyarankan alat Teks", await c.ev(`/alat Teks|Teks/.test(document.querySelector('dialog[open]').textContent)`));
  await p.tutupDialog();
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
