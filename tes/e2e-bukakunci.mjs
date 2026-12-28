// Uji Buka Kunci PDF di Chrome sungguhan (PC dan HP): kata sandi salah lalu benar, salinan tanpa sandi, berkas tanpa sandi, berkas dikunci pemilik.
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-bukakunci.mjs [url]
import { execFileSync } from "child_process";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { hitung, cek, daftarkan, tulis, SUNTIK_PC, pembantu, pdfTeks } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
daftarkan("Rahasia.pdf", await pdfTeks("RAHASIA", 2, { enkripsi: { userPassword: "rahasia", ownerPassword: "pemilik", permissions: { printing: "highResolution", copying: true, modifying: true } } }), "application/pdf");
daftarkan("Terbuka.pdf", await pdfTeks("TERBUKA", 1), "application/pdf");
daftarkan("Dikunci.pdf", await pdfTeks("DIKUNCI", 1, { enkripsi: { userPassword: "", ownerPassword: "pemilik", permissions: { printing: "highResolution", copying: true, modifying: false, annotating: false, fillingForms: false, documentAssembly: false } } }), "application/pdf");

for (const [judul, opsi] of [["PC 1366x860", { port: 9501, lebar: 1366, tinggi: 860 }], ["HP 390x844", { port: 9502, lebar: 390, tinggi: 844, hp: true }]]) {
  console.log(`\n[${judul}]`);
  const c = await bukaChrome(opsi);
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.buka(URL_APP, 1800);
  for (let i = 0; i < 150 && !(await c.ev("!!window.__lunpia")); i++) await tidur(100);
  const p = pembantu(c);
  const judulDialog = () => c.ev(`(document.querySelector('dialog[open] h2')||{}).textContent||''`);
  const bukaDari = async (nama) => { await c.ev(`window.__lunpia.tampil('beranda')`); await p.antre(nama); await c.klik('[data-aksi-cepat="bukakunci"]'); await tidur(500); };

  cek("Beranda punya kartu Buka Kunci PDF", await c.ev(`!!document.querySelector('[data-aksi-cepat="bukakunci"]')`));
  // 1. berkas bersandi: sandi salah dulu, lalu benar
  await bukaDari("Rahasia.pdf");
  await p.tunggu(`!!document.querySelector('#f-buka-pw')`, 8000, "minta kata sandi");
  await p.isi("#f-buka-pw", "salah"); await p.tombolDialog("Buka"); await tidur(600);
  cek("sandi salah: diminta lagi dengan pesan", await c.ev(`!!document.querySelector('#f-buka-pw') && /salah/.test(document.querySelector('dialog[open]').textContent)`));
  await p.isi("#f-buka-pw", "rahasia"); await p.tombolDialog("Buka");
  await p.tunggu(`/Buka Kunci PDF/.test((document.querySelector('dialog[open] h2')||{}).textContent||'')`, 8000, "dialog Buka Kunci");
  cek("dialog Buka Kunci muat di layar", await c.ev(`(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(); return d.left>=-1 && d.right<=innerWidth+1 && d.bottom<=innerHeight+1;})()`));
  await c.foto(`tes/foto/bukakunci-${opsi.hp ? "hp" : "pc"}.png`);
  await p.tombolDialog("Lanjut simpan");
  await p.tunggu(`/Simpan salinan tanpa kata sandi/.test((document.querySelector('dialog[open] h2')||{}).textContent||'')`, 8000, "dialog simpan");
  cek("nama bawaan berakhiran _unlocked", await c.ev(`/_unlocked\\.pdf$/.test(document.querySelector('#f-simpan-nama').value)`));
  const n = await p.jumlahSimpan();
  await p.tombolDialog("Simpan");
  const [s] = await p.ambilSimpan(n);
  const f = tulis("bukakunci-hasil.pdf", Buffer.from(s.b64, "base64"));
  const info = execFileSync("pdfinfo", [f], { encoding: "utf8" });
  cek("hasil: tidak terenkripsi, 2 halaman", /Encrypted:\s+no/.test(info) && /Pages:\s+2/.test(info), info);
  const teks = execFileSync("pdftotext", [f, "-"], { encoding: "utf8" });
  cek("hasil: isi terbaca tanpa kata sandi", /RAHASIA-1/.test(teks) && /RAHASIA-2/.test(teks), teks);
  await p.tutupToast();

  // 2. berkas tanpa sandi: dijelaskan, tidak menyimpan apa pun
  const sebelum = await p.jumlahSimpan();
  await bukaDari("Terbuka.pdf");
  await p.tunggu(`/tidak memakai kata sandi/.test((document.querySelector('dialog[open]')||{textContent:''}).textContent)`, 8000, "pesan tanpa sandi");
  cek("berkas tanpa sandi: pesan jelas", true);
  await p.tutupDialog();
  cek("berkas tanpa sandi: tidak ada yang tersimpan", (await p.jumlahSimpan()) === sebelum);

  // 3. berkas dikunci pemilik: pembatasan tidak dihapus
  await bukaDari("Dikunci.pdf");
  await p.tunggu(`/dikunci pemiliknya/i.test((document.querySelector('dialog[open]')||{textContent:''}).textContent)`, 8000, "pesan dikunci pemilik");
  cek("berkas dikunci pemilik: ditolak dengan penjelasan, tidak ada yang tersimpan", (await c.ev(`/tidak menghapus pembatasan/.test(document.querySelector('dialog[open]').textContent)`)) && (await p.jumlahSimpan()) === sebelum);
  await p.tutupDialog();
  cek("tanpa galat skrip", c.galat.length === 0, c.galat);
  await c.tutup();
}
console.log(`\nRINGKAS: ${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
