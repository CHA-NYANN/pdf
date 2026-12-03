// Layar Ekstraksi Data: membaca tabel dari berkas SQL atau Excel, menelusurinya, mengimpor berkas lain ke daftar yang sama,
// dan mengekspor ke SQL atau Excel (satu tabel atau semuanya).
import { ikon } from "../ui/ikon.js";
import { esc, toast, muat, selesaiMuat, jeda, konfirmasi, pesan } from "../ui/dialog.js";
import { pilihBerkas, simpanBerkas, bacaTeks } from "../layanan/berkas.js";
import { bacaSql, bacaXlsx, tulisSql, tulisXlsx, gabungTabel } from "../inti/data.js";

const BARIS_PER_HALAMAN = 100;
const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function htmlData() {
  return `<div class="data-layar">
    <header class="data-kepala">
      <button type="button" class="tombol hantu" data-data="beranda">${ikon("kiri")}<span>Beranda</span></button>
      <div class="data-judul"><strong>Ekstraksi Data</strong><span class="data-nama bantu"></span></div>
      <button type="button" class="tombol utama" data-data="buka" data-info="data-berkas">${ikon("buka")}<span>Buka berkas</span></button>
    </header>
    <div class="data-badan">
      <nav class="data-tab" aria-label="Daftar tabel" data-info="data-tabel" data-info-letak="sebaris"></nav>
      <section class="data-isi"></section>
    </div>
  </div>`;
}

export class TampilanData {
  constructor(akar, app) {
    this.akar = akar;
    this.app = app;
    this.tabel = [];
    this.namaDb = null;
    this.nama = "";
    this.aktif = 0;
    this.baru = new Set();
    this.halaman = {};   // nama tabel -> nomor halaman yang sedang dilihat
    this.cari = {};      // nama tabel -> kata cari
    this.pasang();
    this.gambarKosong();
  }

  pasang() {
    this.akar.addEventListener("click", (e) => {
      const d = e.target.closest("[data-data]");
      const tab = e.target.closest("[data-tab]");
      const aksi = e.target.closest("[data-aksi-data]");
      if (tab) { this.aktif = parseInt(tab.dataset.tab, 10); this.baru.delete(this.tabel[this.aktif].nama); this.gambar(); return; }
      if (d) { const a = d.dataset.data; if (a === "beranda") this.app.tampil("beranda"); else if (a === "buka") this.bukaBerkas(); return; }
      if (aksi) {
        // menu <details> ditutup setelah memilih
        const menu = e.target.closest("details"); if (menu) menu.open = false;
        this.jalankan(aksi.dataset.aksiData);
      }
    });
    this.akar.addEventListener("input", (e) => {
      if (e.target.matches("[data-cari]")) { const t = this.tabel[this.aktif]; this.cari[t.nama] = e.target.value; this.halaman[t.nama] = 1; this.gambarIsiTabel(); }
    });
    document.addEventListener("click", (e) => { // menu <details> lain menutup bila klik di luarnya
      this.akar.querySelectorAll("details.menu[open]").forEach((m) => { if (!m.contains(e.target)) m.open = false; });
    });
  }

  gambarKosong() {
    this.akar.querySelector(".data-tab").innerHTML = "";
    this.akar.querySelector(".data-isi").innerHTML = `<div class="data-kosong">${ikon("database")}<h2>Belum ada berkas</h2><p>Buka berkas SQL (cadangan database) atau Excel untuk melihat tabel di dalamnya.</p>
      <button type="button" class="tombol utama besar" data-data="buka">${ikon("buka")}<span>Buka berkas data</span></button></div>`;
  }

  async muatBerkas(b) {
    const ext = (b.nama.match(/\.([^.]+)$/) || [])[1] || "";
    if (/^xls$/i.test(ext)) throw new Error("Berkas Excel lama (.xls) belum bisa dibaca. Buka di Excel lalu simpan sebagai .xlsx, kemudian pilih lagi.");
    if (/^(xlsx|xlsm)$/i.test(ext)) return bacaXlsx(b.bytes);
    return bacaSql(bacaTeks(b.bytes));
  }

  laporkan(r) {
    if (!r.dilewati && !r.peringatan.length) return;
    pesan("Catatan saat membaca", `<p>${r.dilewati ? `<strong>${r.dilewati} baris dilewati</strong> karena jumlah nilainya tidak cocok dengan kolom tabel. ` : ""}Rincian:</p><ul>${r.peringatan.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`);
  }

  async bukaBerkas() {
    const [b] = await pilihBerkas({ jenis: "data" });
    if (b) await this.bukaBerkasDari(b);
  }

  async bukaBerkasDari(b) {
    try {
      muat("Membaca " + b.nama + "…");
      await jeda();
      const r = await this.muatBerkas(b);
      selesaiMuat();
      this.tabel = r.tabel.sort((a, c) => a.nama.localeCompare(c.nama));
      this.namaDb = r.namaDb;
      this.nama = b.nama;
      this.aktif = 0; this.baru.clear(); this.halaman = {}; this.cari = {};
      this.akar.querySelector(".data-nama").textContent = b.nama;
      this.gambar();
      this.laporkan(r);
      if (!this.tabel.length) toast("Tidak ada tabel yang dikenali di berkas ini.", { jenis: "peringatan" });
    } catch (e) { selesaiMuat(); this.app.galat("Berkas data tidak bisa dibaca", e); }
  }

  gambar() {
    const tab = this.akar.querySelector(".data-tab");
    if (!this.tabel.length) {
      tab.innerHTML = "";
      this.akar.querySelector(".data-isi").innerHTML = `<div class="data-kosong">${ikon("database")}<h2>Tidak ada tabel</h2><p>Tidak ada tabel yang dikenali. Untuk SQL, berkas harus memuat CREATE TABLE.</p>
        <button type="button" class="tombol utama besar" data-data="buka">${ikon("buka")}<span>Buka berkas lain</span></button></div>`;
      return;
    }
    tab.innerHTML = this.tabel.map((t, i) => `<button type="button" class="data-tab-btn${i === this.aktif ? " aktif" : ""}" data-tab="${i}">${ikon("tabel")}<span class="data-tab-nama">${esc(t.nama)}</span>${this.baru.has(t.nama) ? '<span class="pil-baru">NEW</span>' : ""}<small>${t.baris.length}</small></button>`).join("");
    const t = this.tabel[this.aktif];
    this.akar.querySelector(".data-isi").innerHTML = `<div class="data-pane-kepala">
        <h3>Tabel: ${esc(t.nama)}</h3>
        <div class="data-alat">
          <label class="cari-kotak" data-info="data-cari" data-info-letak="sebaris">${ikon("cari")}<input type="search" data-cari placeholder="Cari di tabel…" value="${esc(this.cari[t.nama] || "")}" autocomplete="off"></label>
          <span class="badge-baris"></span>
          <details class="menu"><summary class="tombol kecil" data-info="data-ekspor" data-info-letak="sebaris">Ekspor ${ikon("bawah")}</summary><div class="menu-isi"><button type="button" data-aksi-data="ekspor-sql">Ekspor ke SQL</button><button type="button" data-aksi-data="ekspor-xlsx">Ekspor ke Excel</button></div></details>
          <details class="menu"><summary class="tombol kecil utama" data-info="data-ekspor-semua" data-info-letak="sebaris">Ekspor semua ${ikon("bawah")}</summary><div class="menu-isi"><button type="button" data-aksi-data="semua-sql">Semua ke SQL</button><button type="button" data-aksi-data="semua-xlsx">Semua ke Excel</button></div></details>
          <button type="button" class="tombol kecil" data-aksi-data="impor" data-info="data-impor">${ikon("impor")}<span>Import</span></button>
          <button type="button" class="tombol kecil bahaya" data-aksi-data="kosongkan" data-info="data-bersihkan">${ikon("hapus")}<span>Kosongkan</span></button>
        </div></div>
      <div class="data-tabel-wadah"><table class="data-tabel"><thead><tr>${t.kolom.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody></tbody></table></div>
      <div class="data-halaman"><span class="data-info-halaman"></span><span><button type="button" class="tombol kecil" data-aksi-data="sebelumnya">${ikon("kiri")}<span>Sebelumnya</span></button> <button type="button" class="tombol kecil" data-aksi-data="berikutnya"><span>Berikutnya</span>${ikon("kanan")}</button></span></div>`;
    this.gambarIsiTabel();
  }

  barisTersaring() {
    const t = this.tabel[this.aktif];
    const q = (this.cari[t.nama] || "").toLowerCase();
    if (!q) return t.baris;
    return t.baris.filter((b) => b.some((v) => v !== null && String(v).toLowerCase().includes(q)));
  }

  gambarIsiTabel() {
    const t = this.tabel[this.aktif];
    const baris = this.barisTersaring();
    const jml = Math.max(1, Math.ceil(baris.length / BARIS_PER_HALAMAN));
    const hal = Math.min(Math.max(1, this.halaman[t.nama] || 1), jml);
    this.halaman[t.nama] = hal;
    const awal = (hal - 1) * BARIS_PER_HALAMAN, akhir = Math.min(baris.length, awal + BARIS_PER_HALAMAN);
    const tbody = this.akar.querySelector(".data-tabel tbody");
    tbody.innerHTML = baris.length ? baris.slice(awal, akhir).map((b) => `<tr>${t.kolom.map((_, i) => { const v = b[i]; return v === null || v === undefined ? '<td><span class="null-val">NULL</span></td>' : `<td title="${esc(String(v).slice(0, 300))}">${esc(v)}</td>`; }).join("")}</tr>`).join("") : `<tr><td colspan="${Math.max(1, t.kolom.length)}" class="data-tanpa-baris">${(this.cari[t.nama] || "") ? "Tidak ada baris yang cocok." : "Tidak ada data."}</td></tr>`;
    this.akar.querySelector(".badge-baris").textContent = `${baris.length}${baris.length !== t.baris.length ? " dari " + t.baris.length : ""} baris`;
    const info = this.akar.querySelector(".data-info-halaman");
    info.textContent = baris.length ? `Menampilkan ${awal + 1}–${akhir} dari ${baris.length}` : "";
    const nav = this.akar.querySelector(".data-halaman");
    nav.hidden = jml <= 1;
    this.akar.querySelector('[data-aksi-data="sebelumnya"]').disabled = hal <= 1;
    this.akar.querySelector('[data-aksi-data="berikutnya"]').disabled = hal >= jml;
    this.akar.querySelector(".data-tabel-wadah").scrollTop = 0;
  }

  async jalankan(aksi) {
    const t = this.tabel[this.aktif];
    if (aksi === "sebelumnya") { this.halaman[t.nama]--; this.gambarIsiTabel(); return; }
    if (aksi === "berikutnya") { this.halaman[t.nama]++; this.gambarIsiTabel(); return; }
    if (aksi === "kosongkan") {
      if (!(await konfirmasi("Kosongkan tabel?", `Semua baris pada tabel "${t.nama}" dikosongkan dari daftar ini. Berkas asli tidak berubah.`, { ya: "Kosongkan", bahaya: true }))) return;
      t.baris = [];
      this.gambar();
      toast("Baris tabel dikosongkan.", { jenis: "sukses" });
      return;
    }
    if (aksi === "impor") { await this.impor(); return; }
    const semua = aksi.startsWith("semua");
    const format = aksi.endsWith("sql") ? "sql" : "xlsx";
    try {
      muat(semua ? "Mengekspor semua tabel…" : "Mengekspor tabel…");
      await jeda();
      const daftar = semua ? this.tabel : [t];
      const bytes = format === "sql" ? new TextEncoder().encode(tulisSql(daftar, this.namaDb)) : tulisXlsx(daftar);
      selesaiMuat();
      const nama = semua ? "LUNPIA_All_Tables_Export" : `${t.nama}_Export`;
      const s = await simpanBerkas(bytes, nama + (format === "sql" ? ".sql" : ".xlsx"), format === "sql" ? "application/sql" : MIME_XLSX);
      if (s) toast(`${semua ? "Semua tabel" : "Tabel"} diekspor ke ${format === "sql" ? "SQL" : "Excel"}: ${s.nama}` + (s.cara === "unduh" ? " (folder Unduhan)" : ""), { jenis: "sukses", lama: 6000 });
    } catch (e) { selesaiMuat(); this.app.galat("Ekspor gagal", e); }
  }

  async impor() {
    const [b] = await pilihBerkas({ jenis: "data" });
    if (!b) return;
    try {
      muat("Membaca " + b.nama + "…");
      await jeda();
      const r = await this.muatBerkas(b);
      selesaiMuat();
      if (!r.tabel.length) { pesan("Import gagal", "<p>Tidak ada struktur tabel yang ditemukan di berkas yang dipilih.</p>"); return; }
      const namaAktif = this.tabel[this.aktif] && this.tabel[this.aktif].nama;
      const g = gabungTabel(this.tabel, r.tabel);
      g.baru.forEach((n) => this.baru.add(n));
      const idx = this.tabel.findIndex((x) => x.nama === namaAktif);
      this.aktif = idx >= 0 ? idx : 0;
      this.gambar();
      this.laporkan(r);
      if (g.ditolak.length) pesan("Import sebagian", `<p>Kolom berbeda untuk tabel: <strong>${g.ditolak.map(esc).join(", ")}</strong>. Data tabel itu ditolak agar tidak merusak isi.</p>${g.barisDitambah || g.tabelBaru ? `<p>Yang berhasil: ${g.barisDitambah} baris ditambahkan, ${g.tabelBaru} tabel baru.</p>` : ""}`);
      else if (g.barisDitambah || g.tabelBaru) toast(`Import berhasil: ${g.barisDitambah} baris ditambahkan, ${g.tabelBaru} tabel baru.`, { jenis: "sukses", lama: 6000 });
      else pesan("Import gagal", "<p>Tidak ada data yang cocok atau bisa ditambahkan.</p>");
    } catch (e) { selesaiMuat(); this.app.galat("Import gagal", e); }
  }
}
