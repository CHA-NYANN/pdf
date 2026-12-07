// Uji tanda tangan tersimpan di perangkat dan fitur Bagikan (keluar lewat Web Share, masuk lewat service worker asli).
//   npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-bagikan.mjs [url]
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { createRequire } from "module";
import fs from "fs";
import { hitung, cek, berkasUji, daftarkan, pdfTeks, bukaPdfNode, SUNTIK_PC, pembantu } from "./bantu-e2e.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
const sharp = createRequire(import.meta.url)("D:/Projek Web Cleo/ATLAS FORM/node_modules/sharp");
const goresan = await sharp({ create: { width: 300, height: 120, channels: 3, background: { r: 255, g: 255, b: 255 } } })
  .composite([{ input: { create: { width: 220, height: 14, channels: 3, background: { r: 20, g: 30, b: 120 } } }, left: 40, top: 54 }]).png().toBuffer();
daftarkan("paraf.png", goresan, "image/png");
daftarkan("Contoh.pdf", fs.readFileSync("tes/contoh.pdf"), "application/pdf");
daftarkan("WA Laporan.pdf", await pdfTeks("WA", 3), "application/pdf");
daftarkan("WA Foto.png", goresan, "image/png");

// Web Share dipalsukan supaya bisa dicatat (lembar bagikan asli tidak bisa diklik otomatis)
const SUNTIK_BAGI = `(() => {
  window.__dibagikan = [];
  const dukung = localStorage.getItem('uji.tanpaBagikan') !== '1';
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => dukung });
  Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__dibagikan.push(await Promise.all(d.files.map(async (f) => ({ nama: f.name, tipe: f.type, awal: new TextDecoder().decode(new Uint8Array(await f.arrayBuffer()).slice(0, 5)), ukuran: f.size })))); } });
})();`;

const c = await bukaChrome({ lebar: 1366, tinggi: 860, port: 9471 });
const p = pembantu(c);
const bagian = async (nama, fn) => { console.log("\n[" + nama + "]"); try { await fn(); } catch (e) { cek(nama + ": langkah uji berjalan sampai selesai", false, String(e.stack).split("\n").slice(0, 3).join(" / ")); await c.foto("tes/foto/e2e-bagikan-gagal.png").catch(() => {}); await c.ev(`document.querySelectorAll('dialog[open] .dialog-x').forEach(x=>x.click())`).catch(() => {}); } };
const jumlahSimpanan = () => c.ev(`document.querySelectorAll('dialog[open] [data-simpanan]').length`);
// muat ulang tanpa dialog 'keluar dari halaman?' yang menahan Chrome otomatis
const muatUlang = async () => { await c.ev(`window.__lunpia && window.__lunpia.dok && (window.__lunpia.dok.adaPerubahan = false)`); await c.buka(URL_APP, 2500); };
const bukaTtd = async () => { await c.klik('[data-aksi="ttd"]'); await p.tunggu(`!!document.querySelector('dialog[open] .pratinjau-ttd')`, 5000, "dialog tanda tangan"); await tidur(200); };

try {
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_PC });
  await c.kirim("Page.addScriptToEvaluateOnNewDocument", { source: SUNTIK_BAGI });
  await c.buka(URL_APP, 2500);
  await c.ev(`localStorage.clear(); new Promise((r) => { const q = indexedDB.deleteDatabase('lunpia'); q.onsuccess = q.onerror = q.onblocked = () => r(); })`);
  await c.buka(URL_APP, 2500);

  await bagian("Tanda tangan tersimpan di perangkat", async () => {
    await p.bukaDokumen("Contoh.pdf");
    await bukaTtd();
    cek("Bawaan: kotak 'Simpan di perangkat ini' TIDAK dicentang (aman untuk PC bersama)", (await c.ev(`document.querySelector('#f-ttd-simpan').checked`)) === false && (await jumlahSimpanan()) === 0);
    await p.antre("paraf.png");
    await c.klik("[data-unggah]");
    await p.tunggu(`!!document.querySelector('.pratinjau-ttd img')`, 5000, "pratinjau");
    await p.tombolDialog("Tempel");
    await muatUlang();
    await p.bukaDokumen("Contoh.pdf");
    await bukaTtd();
    cek("Tanpa dicentang: tidak ada yang tersimpan setelah aplikasi dibuka lagi", (await jumlahSimpanan()) === 0);
    await p.antre("paraf.png");
    await c.klik("[data-unggah]");
    await p.tunggu(`!!document.querySelector('.pratinjau-ttd img')`, 5000, "pratinjau 2");
    await c.klik("#f-ttd-simpan");
    await p.tombolDialog("Tempel");
    await muatUlang();
    await p.bukaDokumen("Contoh.pdf");
    await bukaTtd();
    cek("Dicentang: tanda tangan ada lagi setelah aplikasi dibuka ulang, dan langsung terpilih", (await jumlahSimpanan()) === 1 && (await c.ev(`document.querySelector('dialog[open] [data-simpanan]').classList.contains('dipilih') && !!document.querySelector('.pratinjau-ttd img')`)) === true);
    cek("Pilihan tersimpan terpilih: kotak 'simpan' tidak ditampilkan lagi", (await c.ev(`document.querySelector('.baris-simpan-ttd').hidden`)) === true);
    await c.foto("tes/foto/e2e-bagikan-ttd.png");
    await p.tombolDialog("Tempel");
    cek("Satu ketukan 'Tempel' langsung menempelkan tanda tangan tersimpan", (await p.dok("d.halaman[0].tempelan.length")) === 1);
    await p.tutupToast();
    await c.klik('[data-aksi="ttdotomatis"]');
    await p.tunggu(`!!document.querySelector('dialog[open] [data-simpanan]')`, 5000, "ttd otomatis");
    cek("TTD Otomatis juga memakai tanda tangan tersimpan", (await jumlahSimpanan()) === 1);
    await p.tombolDialog("Batal");
    // hapus satu dari dialog
    await bukaTtd();
    await c.klik("dialog[open] [data-hapus-ttd]");
    await p.tombolDialog("Hapus");
    await tidur(300);
    cek("Hapus dari dialog: hilang dari daftar dan pratinjau", (await jumlahSimpanan()) === 0 && (await c.ev(`!document.querySelector('.pratinjau-ttd img')`)) === true);
    // pilihan centang diingat; simpan lagi lalu hapus semua lewat Pengaturan
    cek("Pilihan 'simpan' diingat (tetap dicentang)", (await c.ev(`document.querySelector('#f-ttd-simpan').checked`)) === true);
    await p.antre("paraf.png");
    await c.klik("[data-unggah]");
    await p.tunggu(`!!document.querySelector('.pratinjau-ttd img')`, 5000, "pratinjau 3");
    await p.tombolDialog("Tempel");
    await p.tutupToast();
    await c.ev(`window.__lunpia.dok.adaPerubahan = false; window.__lunpia.tampil('beranda')`);
    await c.klik("[data-pengaturan]");
    await p.tunggu(`/1 tanda tangan/.test((document.querySelector('[data-jumlah-ttd]')||{}).textContent||'')`, 5000, "jumlah di pengaturan");
    cek("Pengaturan menyebut jumlah tanda tangan tersimpan", true);
    await c.klik("[data-hapus-semua-ttd]");
    await p.tombolDialog("Hapus semua");
    await p.tunggu(`document.querySelector('[data-jumlah-ttd]').textContent==='Belum ada'`, 5000, "kosong");
    cek("'Hapus semua' mengosongkan simpanan", true);
    await p.tombolDialog("Selesai");
    await p.tutupToast();
  });

  await bagian("Bagikan hasil (keluar)", async () => {
    await p.bukaDokumen("Contoh.pdf");
    cek("Tombol Bagikan ada di bilah alat (perangkat mendukung)", (await c.ev(`document.querySelector('[data-aksi="bagikan"]').getClientRects().length`)) > 0);
    await c.klik('[data-aksi="bagikan"]');
    await p.tunggu(`(document.querySelector('dialog[open] h2')||{}).textContent && /Siap dibagikan/.test(document.querySelector('dialog[open] h2').textContent)`, 8000, "siap dibagikan");
    await p.tombolDialog("Bagikan");
    await p.tunggu(`window.__dibagikan.length===1`, 5000, "dibagikan");
    const f = await c.ev(`JSON.stringify(window.__dibagikan[0])`);
    cek("Bagikan dari bilah alat mengirim satu PDF sungguhan bernama dokumennya", /"nama":"Contoh\.pdf"/.test(f) && /"tipe":"application\/pdf"/.test(f) && /%PDF-/.test(f), f);
    await p.dok("(d.putarHalaman([0],90), 1)");
    await c.klik('[data-aksi="simpan"]');
    await p.tombolDialog("Simpan");
    await p.tunggu(`!!document.querySelector('.toast .toast-aksi')`, 8000, "tombol bagikan di pemberitahuan");
    await c.klik(".toast .toast-aksi");
    await p.tunggu(`window.__dibagikan.length===2`, 5000, "dibagikan dari toast");
    cek("Setelah Simpan, tombol Bagikan di pemberitahuan mengirim berkas yang baru disimpan", /Contoh_edit\.pdf/.test(await c.ev(`JSON.stringify(window.__dibagikan[1])`)), await c.ev(`JSON.stringify(window.__dibagikan[1])`));
    await p.tutupToast();
    await c.ev(`window.__lunpia.tampil('beranda')`);
    await c.klik('[data-aksi-cepat="qrbuat"]');
    await p.isi("#f-qr-isi", "https://pom.go.id");
    await p.tunggu(`!!document.querySelector('.qr-hasil img')`, 5000, "qr");
    await p.tombolDialog("Simpan PNG");
    await p.tunggu(`!!document.querySelector('.toast .toast-aksi')`, 8000, "bagikan qr");
    await c.klik(".toast .toast-aksi");
    await p.tunggu(`window.__dibagikan.length===3`, 5000, "dibagikan qr");
    cek("QR Code juga bisa langsung dibagikan sebagai gambar PNG", /"tipe":"image\/png"/.test(await c.ev(`JSON.stringify(window.__dibagikan[2])`)));
    await c.ev(`localStorage.setItem('uji.tanpaBagikan','1'); window.__lunpia.dok.adaPerubahan = false`);
    await muatUlang();
    await p.bukaDokumen("Contoh.pdf");
    cek("Perangkat tanpa dukungan berbagi: tombol Bagikan disembunyikan", (await c.ev(`document.querySelector('[data-aksi="bagikan"]').getClientRects().length`)) === 0);
    await c.ev(`localStorage.removeItem('uji.tanpaBagikan')`);
  });

  await bagian("Terima berkas dari aplikasi lain (service worker asli)", async () => {
    await muatUlang();
    await p.tunggu(`navigator.serviceWorker.getRegistration().then((r) => !!(r && r.active))`, 15000, "service worker aktif");
    const kirim = (nama) => c.ev(`(function(){var u=Uint8Array.from(atob(${JSON.stringify(berkasUji[nama][0].toString("base64"))}),function(x){return x.charCodeAt(0);}); var dt=new DataTransfer(); dt.items.add(new File([u], ${JSON.stringify(nama)}, {type:${JSON.stringify(berkasUji[nama][1])}})); var f=document.createElement('form'); f.method='POST'; f.action='/bagikan'; f.enctype='multipart/form-data'; var i=document.createElement('input'); i.type='file'; i.name='berkas'; i.multiple=true; i.files=dt.files; f.appendChild(i); document.body.appendChild(f); setTimeout(function(){ f.submit(); }, 50); return true;})()`);
    await kirim("WA Laporan.pdf");
    await tidur(2500);
    await p.tunggu(`!!(window.__lunpia && window.__lunpia.dok && window.__lunpia.dok.nama==='WA Laporan.pdf')`, 12000, "PDF dari aplikasi lain terbuka");
    cek("PDF yang dibagikan ke LUNPIA langsung terbuka di penyunting (3 halaman)", (await p.dok("d.jumlah")) === 3 && (await c.ev(`!document.getElementById('editorWadah').hidden`)) === true);
    cek("Alamat dibersihkan lagi (tanpa ?bagikan)", (await c.ev(`location.search`)) === "");
    cek("Salinan sementara berkas dihapus dari perangkat", (await c.ev(`caches.open('lunpia-bagikan').then((g)=>g.keys()).then((k)=>k.length)`)) === 0);
    await muatUlang();
    await kirim("WA Foto.png");
    await tidur(2500);
    await p.tunggu(`!!document.querySelector('dialog[open] .daftar-gabung li')`, 12000, "gambar dari aplikasi lain");
    cek("Gambar yang dibagikan membuka dialog Berkas ke PDF", /WA Foto\.png/.test(await c.ev(`document.querySelector('dialog[open] .daftar-gabung').textContent`)));
    await p.tombolDialog("Batal");
  });

  cek("Tidak ada galat JavaScript", c.galat.length === 0, c.galat);
  cek("Tidak ada pesan galat/peringatan di konsol", c.konsol.length === 0, c.konsol);
} finally { c.tutup(); }
console.log(`\n${hitung.lulus} lulus, ${hitung.gagal} gagal`);
process.exit(hitung.gagal ? 1 : 0);
