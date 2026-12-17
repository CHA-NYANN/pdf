// Uji form Masukan dan identitas instansi di Chrome sungguhan, mode PC dan HP. Penerimanya masukan/Code.js asli
// yang dijalankan di server tiruan lokal.
//   VITE_MASUKAN_URL=http://localhost:9555/exec npm run build && npx vite preview --port 4173   lalu:   node tes/e2e-masukan.mjs
// (bangun ulang TANPA variabel itu setelah selesai, supaya dist/ tidak menunjuk ke server tiruan)
import http from "http";
import { bukaChrome, tidur } from "./chrome-lib.mjs";
import { muatPenerima } from "./tiruan-masukan.mjs";

const URL_APP = process.argv[2] || "http://localhost:4173/";
let lulus = 0, gagal = 0;
const cek = (nama, ok, info) => { if (ok) { lulus++; console.log("  ok    " + nama); } else { gagal++; console.log("  GAGAL " + nama + (info ? "  -> " + info : "")); } };

const penerima = muatPenerima();
let mati = false;
const kiriman = [];
const server = http.createServer((req, res) => {
  if (mati) return req.socket.destroy();
  let isi = "";
  req.on("data", (c) => (isi += c));
  req.on("end", () => {
    if (req.method !== "POST") { res.writeHead(405); return res.end(); } // preflight tidak dilayani, seperti Apps Script
    kiriman.push({ tipe: req.headers["content-type"], isi });
    res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
    res.end(JSON.stringify(penerima.kirimMentah(isi)));
  });
});
await new Promise((r) => server.listen(9555, r));

async function jalankan(hp) {
  console.log(hp ? "\n[HP 390x844]" : "\n[PC 1366x860]");
  const c = await bukaChrome(hp ? { port: 9482, lebar: 390, tinggi: 844, hp: true } : { port: 9481 });
  const tunggu = async (expr, ms = 6000) => { const sampai = Date.now() + ms; while (Date.now() < sampai) { if (await c.ev(expr)) return true; await tidur(150); } return false; };
  const dialogAda = () => c.ev(`!!document.querySelector('dialog[open] .form-masukan')`);
  const galat = () => c.ev(`(document.querySelector('dialog[open] [data-galat]:not([hidden])') || {}).textContent || ''`);
  const tekanKirim = async () => { await c.klik("dialog[open] .dialog-kaki .utama"); await tidur(600); };
  const isiTeks = async (sel, teks) => { await c.ev(`(function(){var e=document.querySelector(${JSON.stringify(sel)}); e.value=''; e.focus();})()`); await c.ketik(teks); };
  try {
    await c.buka(URL_APP, 2000);
    await c.ev(`localStorage.clear()`);
    await c.buka(URL_APP, 2000);
    cek("logo dan nama instansi ada di kaki halaman", await c.ev(`(function(){var k=document.querySelector('.kaki-instansi'); var g=k&&k.querySelector('img'); return !!k && k.textContent.includes('Balai Besar POM di Semarang') && g.complete && g.naturalWidth>0 && k.offsetHeight>0;})()`));
    cek("identitas ada di kepala halaman" + (hp ? " (logo saja di HP)" : " (logo dan nama)"), await c.ev(`(function(){var i=document.querySelector('.instansi'); var s=i.querySelector('span'); var g=i.querySelector('img'); return g.offsetHeight>0 && g.naturalWidth>0 && (s.offsetHeight>0) === ${!hp};})()`));
    cek("halaman tidak melebar ke samping", await c.ev(`(function(){var b=document.getElementById('beranda'); return b.scrollWidth <= b.clientWidth && document.documentElement.scrollWidth <= innerWidth;})()`));
    await c.foto(`tes/foto/e2e-masukan-beranda-${hp ? "hp" : "pc"}.png`);
    await c.klik(".kepala-aplikasi [data-masukan]");
    cek("tombol Masukan di kepala halaman membuka form", await tunggu(`!!document.querySelector('dialog[open] .form-masukan')`));
    await tidur(200);
    const awalKiriman = kiriman.length;
    await tekanKirim();
    cek("form kosong tidak dikirim, ada pesan", (await dialogAda()) && /minimal/.test(await galat()) && kiriman.length === awalKiriman, await galat());

    await c.klik('dialog[open] input[value="fitur"]');
    cek("contoh isian mengikuti jenis", /Fitur apa/.test(await c.ev(`document.querySelector('#f-masukan-isi').placeholder`)));
    await c.ev(`document.querySelector('#f-masukan-bagian').value='Gabung PDF'`);
    await isiTeks("#f-masukan-nama", "Penguji Uji");
    await isiTeks("#f-masukan-unit", "Teranapza");
    await isiTeks("#f-masukan-isi", "Tolong tambahkan urutkan berkas sebelum digabung.");
    await c.foto(`tes/foto/e2e-masukan-form-${hp ? "hp" : "pc"}.png`);

    mati = true;
    await tekanKirim();
    await tunggu(`!!document.querySelector('dialog[open] [data-galat]:not([hidden])')`);
    cek("tanpa sambungan: form tetap terbuka dan memberi tahu", (await dialogAda()) && /Belum terkirim/.test(await galat()), await galat());
    cek("tombol Kirim bisa ditekan lagi", (await c.ev(`(function(){var b=document.querySelector('dialog[open] .dialog-kaki .utama'); return b.disabled===false && b.textContent==='Kirim';})()`)) === true);
    await c.klik("dialog[open] .dialog-x");
    await tidur(200);
    await c.klik(".kaki-aplikasi [data-masukan]");
    await tunggu(`!!document.querySelector('dialog[open] .form-masukan')`);
    cek("ditutup lalu dibuka lagi (dari kaki halaman): tulisan tidak hilang", await c.ev(`document.querySelector('#f-masukan-isi').value.includes('urutkan berkas') && document.querySelector('input[value="fitur"]').checked && document.querySelector('#f-masukan-bagian').value==='Gabung PDF'`));

    mati = false;
    await tidur(200);
    const sebelum = penerima.baris.length;
    await c.ev(`(function(){var b=document.querySelector('dialog[open] .dialog-kaki .utama'); b.click(); b.click();})()`);
    cek("terkirim: form tertutup", await tunggu(`!document.querySelector('dialog[open] .form-masukan')`));
    const baris = penerima.baris[penerima.baris.length - 1];
    cek("tepat satu baris masuk walau tombol ditekan dua kali", penerima.baris.length === (sebelum || 1) + 1, `${sebelum} -> ${penerima.baris.length}`);
    cek("isi baris sesuai form", baris[1] === "Usulan fitur" && baris[2] === "Gabung PDF" && /urutkan berkas/.test(baris[3]) && baris[4] === "Penguji Uji" && baris[5] === "Teranapza" && /^'\d+\.\d+\.\d+$/.test(baris[6]), JSON.stringify(baris));
    cek("jenis perangkat ikut tercatat", hp ? /layar 390x/.test(baris[7]) : /Peramban, Windows, layar 1366x/.test(baris[7]), baris[7]);
    const terakhir = kiriman[kiriman.length - 1];
    cek("dikirim sebagai text/plain (tanpa preflight)", /^text\/plain/.test(terakhir.tipe), terakhir.tipe);
    cek("yang dikirim hanya isian form", Object.keys(JSON.parse(terakhir.isi)).sort().join() === "bagian,isi,jenis,nama,perangkat,unit,versi");
    await c.klik(".kepala-aplikasi [data-masukan]");
    await tunggu(`!!document.querySelector('dialog[open] .form-masukan')`);
    cek("setelah terkirim: tulisan kosong, lab/bagian diingat", await c.ev(`document.querySelector('#f-masukan-isi').value==='' && document.querySelector('#f-masukan-unit').value==='Teranapza'`));
    await c.klik("dialog[open] .dialog-x");

    await c.klik("[data-pengaturan]");
    cek("Pengaturan tetap bisa dibuka", await tunggu(`!!document.querySelector('dialog[open] [data-saklar-i]')`));
    await c.klik("dialog[open] .dialog-x");

    await c.kirim("Emulation.setEmulatedMedia", { features: [] });
    await c.ev(`document.documentElement.dataset.tema='gelap'`);
    await c.klik(".kepala-aplikasi [data-masukan]");
    await tunggu(`!!document.querySelector('dialog[open] .form-masukan')`);
    await tidur(300);
    await c.foto(`tes/foto/e2e-masukan-gelap-${hp ? "hp" : "pc"}.png`);
    cek("tanpa galat di halaman", c.galat.length === 0, c.galat.slice(0, 2).join(" | "));
  } finally { c.tutup(); }
}

try {
  await jalankan(false);
  await jalankan(true);
} finally { server.close(); }
console.log(`\nRINGKAS: ${lulus}/${lulus + gagal} lulus`);
process.exit(gagal ? 1 : 0);
