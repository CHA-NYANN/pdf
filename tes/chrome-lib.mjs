// Pembantu uji di Chrome sungguhan lewat DevTools Protocol (tanpa pustaka tambahan; WebSocket bawaan Node 22).
import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import http from "http";

export const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const getJson = (u) => new Promise((ok, gagal) => http.get(u, (r) => { let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => { try { ok(JSON.parse(d)); } catch (e) { gagal(e); } }); }).on("error", gagal));

// program: { exe, args } untuk menjalankan selain Chrome (mis. aplikasi Electron); ukuran layar tidak diubah bila tanpaEmulasi
export async function bukaChrome({ port = 9361, lebar = 1366, tinggi = 860, hp = false, program = null, tanpaEmulasi = false, args = [] } = {}) {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "lunpia-chrome-"));
  const proses = program
    ? spawn(program.exe, [...program.args, "--remote-debugging-port=" + port], { stdio: "ignore", cwd: program.cwd })
    : spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", ...args, "--remote-debugging-port=" + port, "--user-data-dir=" + profil, "about:blank"], { stdio: "ignore" });
  let tab = null;
  for (let i = 0; i < 75 && !tab; i++) { try { tab = (await getJson(`http://127.0.0.1:${port}/json`)).find((t) => t.type === "page"); } catch (e) { /* belum siap */ } if (!tab) await tidur(200); }
  if (!tab) { proses.kill(); throw new Error("tidak ada halaman di port " + port); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const tunggu = new Map(), galat = [], konsol = [], pendengar = [];
  ws.onmessage = (m) => {
    const o = JSON.parse(m.data);
    if (o.id && tunggu.has(o.id)) { tunggu.get(o.id)(o); tunggu.delete(o.id); }
    if (o.method) for (const [nama, fn] of pendengar) if (nama === o.method) fn(o.params);
    if (o.method === "Runtime.exceptionThrown") galat.push(String((o.params.exceptionDetails.exception || {}).description || o.params.exceptionDetails.text).slice(0, 300));
    if (o.method === "Runtime.consoleAPICalled" && (o.params.type === "error" || o.params.type === "warning")) konsol.push(o.params.type + ": " + o.params.args.map((a) => a.value || a.description || "").join(" ").slice(0, 200));
  };
  const kirim = (method, params) => new Promise((r) => { const n = ++id; tunggu.set(n, r); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  await kirim("Runtime.enable"); await kirim("Page.enable");
  if (!tanpaEmulasi) await kirim("Emulation.setDeviceMetricsOverride", { width: lebar, height: tinggi, deviceScaleFactor: hp ? 2 : 1, mobile: hp });
  if (hp) await kirim("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const ev = async (expr) => {
    const r = await kirim("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) throw new Error("evaluasi gagal: " + (r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : r.result.exceptionDetails.text));
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  const foto = async (berkas) => { const s = await kirim("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(berkas, Buffer.from(s.result.data, "base64")); };
  const buka = async (url, tungguMs = 1500) => { await kirim("Page.navigate", { url }); await tidur(tungguMs); };
  // klik sungguhan pada titik tengah elemen (melewati tombol i yang menutupinya bila ada)
  const klik = async (selektor) => {
    const r = await ev(`(function(){var e=document.querySelector(${JSON.stringify(selektor)}); if(!e) return null; e.scrollIntoView({block:'center'}); var b=e.getBoundingClientRect(); return [b.left+b.width/2, b.top+b.height/2];})()`);
    if (!r) throw new Error("elemen tidak ada: " + selektor);
    for (const type of ["mousePressed", "mouseReleased"]) await kirim("Input.dispatchMouseEvent", { type, x: r[0], y: r[1], button: "left", clickCount: 1 });
    await tidur(120);
  };
  const seret = async (x1, y1, x2, y2) => {
    await kirim("Input.dispatchMouseEvent", { type: "mousePressed", x: x1, y: y1, button: "left", clickCount: 1 });
    for (let i = 1; i <= 8; i++) await kirim("Input.dispatchMouseEvent", { type: "mouseMoved", x: x1 + ((x2 - x1) * i) / 8, y: y1 + ((y2 - y1) * i) / 8, button: "left" });
    await kirim("Input.dispatchMouseEvent", { type: "mouseReleased", x: x2, y: y2, button: "left", clickCount: 1 });
    await tidur(150);
  };
  const tutup = () => { try { ws.close(); } catch (e) { /* abaikan */ } proses.kill(); };
  const pada = (method, fn) => pendengar.push([method, fn]);
  const ketik = async (teks) => { await kirim("Input.insertText", { text: teks }); await tidur(60); };
  const tekan = async (key, code, vk, mod = 0) => {
    await kirim("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, modifiers: mod });
    await kirim("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, modifiers: mod });
    await tidur(80);
  };
  // klik dua kali sungguhan (untuk mengubah teks tempelan)
  const klikDua = async (selektor) => {
    const r = await ev(`(function(){var e=document.querySelector(${JSON.stringify(selektor)}); if(!e) return null; e.scrollIntoView({block:'center'}); var b=e.getBoundingClientRect(); return [b.left+b.width/2, b.top+b.height/2];})()`);
    if (!r) throw new Error("elemen tidak ada: " + selektor);
    for (const n of [1, 2]) for (const type of ["mousePressed", "mouseReleased"]) await kirim("Input.dispatchMouseEvent", { type, x: r[0], y: r[1], button: "left", clickCount: n });
    await tidur(150);
  };
  return { kirim, ev, foto, buka, klik, klikDua, seret, tutup, galat, konsol, pada, ketik, tekan, proses };
}
