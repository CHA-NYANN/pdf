// Server kompres mendalam LUNPIA (opsional). Menjalankan Ghostscript pada PDF yang dikirim pengguna SECARA SUKARELA
// dan mengembalikan hasilnya. Tidak menyimpan apa pun: berkas sementara dihapus begitu selesai (juga saat gagal atau terputus),
// dan log hanya berisi angka (tanpa nama berkas atau isi).
//   node server.mjs        lingkungan: PORT (8080), GS_BIN, ALLOWED_ORIGINS (dipisah koma), MAX_MB (40), PARALEL (2), BATAS_IP (20 per 10 menit)
import http from "http";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import { fileURLToPath } from "url";
import { argumenGs, rencana, MODE } from "./gs.mjs";

export function buatServer(env = process.env) {
  const GS = env.GS_BIN || (process.platform === "win32" ? "gswin64c" : "gs");
  const ASAL = (env.ALLOWED_ORIGINS || "https://lunpia.vercel.app,http://localhost:4173,http://localhost:5173").split(",").map((s) => s.trim()).filter(Boolean);
  const MAKS = Math.round(parseFloat(env.MAX_MB || "40") * 1e6);
  const PARALEL = parseInt(env.PARALEL || "2", 10);
  const BATAS_IP = parseInt(env.BATAS_IP || "20", 10);
  const JENDELA = 10 * 60 * 1000;
  const WAKTU_GS = parseInt(env.WAKTU_GS_MS || "90000", 10);
  const AWALAN = "lunpia-gs-";
  let sibuk = 0;
  const hitIp = new Map();

  const cors = (req, res) => {
    const asal = req.headers.origin;
    if (asal && ASAL.includes(asal)) {
      res.setHeader("Access-Control-Allow-Origin", asal);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Expose-Headers", "X-Awal, X-Akhir, X-Tercapai, X-Langkah");
      res.setHeader("Access-Control-Max-Age", "600");
      return true;
    }
    return !asal; // tanpa Origin (curl, uji) boleh; Origin asing ditolak
  };
  const kirim = (res, kode, obj) => { res.writeHead(kode, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
  const ip = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const dibatasi = (kunci) => {
    const t = Date.now();
    const daftar = (hitIp.get(kunci) || []).filter((x) => t - x < JENDELA);
    daftar.push(t);
    hitIp.set(kunci, daftar);
    if (hitIp.size > 5000) for (const [k, v] of hitIp) if (!v.some((x) => t - x < JENDELA)) hitIp.delete(k);
    return daftar.length > BATAS_IP;
  };

  function jalankanGs(argumen) {
    return new Promise((selesai, gagal) => {
      const p = spawn(GS, argumen, { stdio: ["ignore", "ignore", "pipe"] });
      let galat = "";
      p.stderr.on("data", (d) => { if (galat.length < 2000) galat += d; });
      const mati = setTimeout(() => { p.kill("SIGKILL"); gagal(new Error("waktu habis")); }, WAKTU_GS);
      p.on("error", (e) => { clearTimeout(mati); gagal(e); });
      p.on("close", (kode) => { clearTimeout(mati); kode === 0 ? selesai() : gagal(new Error("gs keluar dengan kode " + kode + (galat ? ": " + galat.split("\n")[0] : ""))); });
    });
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (!cors(req, res)) return kirim(res, 403, { galat: "asal tidak diizinkan" });
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (url.pathname === "/sehat") return kirim(res, 200, { ok: true });
    if (url.pathname !== "/kompres" || req.method !== "POST") return kirim(res, 404, { galat: "tidak ditemukan" });
    if (dibatasi(ip(req))) return kirim(res, 429, { galat: "terlalu banyak permintaan, coba lagi nanti" });
    const mode = MODE.includes(url.searchParams.get("mode")) ? url.searchParams.get("mode") : "sedang";
    const target = Math.max(0, parseInt(url.searchParams.get("target") || "0", 10) || 0);
    const panjang = parseInt(req.headers["content-length"] || "0", 10);
    if (panjang > MAKS) return kirim(res, 413, { galat: `berkas melebihi batas ${Math.round(MAKS / 1e6)} MB` });
    if (sibuk >= PARALEL) return kirim(res, 503, { galat: "server sedang sibuk, coba lagi sebentar lagi" });
    sibuk++;
    let dir = null;
    try {
      const potongan = []; let total = 0, lebih = false;
      for await (const c of req) { total += c.length; if (total > MAKS) { lebih = true; break; } potongan.push(c); }
      if (lebih) return kirim(res, 413, { galat: `berkas melebihi batas ${Math.round(MAKS / 1e6)} MB` });
      const isi = Buffer.concat(potongan);
      if (isi.length < 8 || isi.subarray(0, 1024).indexOf("%PDF-") < 0) return kirim(res, 400, { galat: "bukan berkas PDF" });
      dir = await fs.mkdtemp(path.join(os.tmpdir(), AWALAN));
      const masuk = path.join(dir, "masuk.pdf");
      await fs.writeFile(masuk, isi);
      let terbaik = null, tercapai = false, langkahDipakai = "";
      const langkah = rencana(mode, target);
      for (let i = 0; i < langkah.length; i++) {
        const keluar = path.join(dir, `keluar-${i}.pdf`);
        await jalankanGs(argumenGs(langkah[i], masuk, keluar));
        const h = await fs.readFile(keluar);
        if (h.length < 8 || h.subarray(0, 1024).indexOf("%PDF-") < 0) throw new Error("hasil bukan PDF");
        if (!terbaik || h.length < terbaik.length) { terbaik = h; langkahDipakai = langkah[i].nama; }
        if (target && h.length <= target) { tercapai = true; terbaik = h; langkahDipakai = langkah[i].nama; break; }
      }
      // tidak pernah mengembalikan berkas yang lebih besar dari aslinya
      if (terbaik.length >= isi.length) { terbaik = isi; langkahDipakai = "asli"; }
      if (target && terbaik.length <= target) tercapai = true;
      res.writeHead(200, { "Content-Type": "application/pdf", "Content-Length": terbaik.length, "X-Awal": String(isi.length), "X-Akhir": String(terbaik.length), "X-Tercapai": tercapai ? "1" : "0", "X-Langkah": langkahDipakai, "Cache-Control": "no-store" });
      res.end(terbaik);
      console.log(`kompres ok: ${isi.length} -> ${terbaik.length} (${langkahDipakai}${target ? ", sasaran " + (tercapai ? "tercapai" : "belum") : ""})`);
    } catch (e) {
      console.log("kompres gagal: " + String(e && e.message).slice(0, 120));
      if (!res.headersSent) kirim(res, 422, { galat: "Server tidak bisa memproses PDF ini." });
    } finally {
      sibuk--;
      if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  });
  server.requestTimeout = 120000;
  server.sibuk = () => sibuk;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = parseInt(process.env.PORT || "8080", 10);
  buatServer().listen(port, () => console.log("kompres-server mendengarkan di :" + port));
}
