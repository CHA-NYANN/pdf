// Menjalankan masukan/Code.js ASLI di Node dengan layanan Google tiruan (dipakai uji server dan uji browser).
import fs from "fs";
import vm from "vm";

export function muatPenerima() {
  const baris = [];
  const cache = new Map();
  const rantai = new Proxy({}, { get: () => () => rantai });
  let ada = false;
  const lembar = {
    getName: () => "Masukan", getLastRow: () => baris.length, appendRow: (r) => baris.push(r.slice()),
    setFrozenRows() {}, setColumnWidth() {}, getRange: () => rantai,
  };
  const ctx = {
    console: { error: () => {} }, Logger: { log: () => {} }, Date,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => (ada ? lembar : null), insertSheet: () => ((ada = true), lembar), setSpreadsheetTimeZone() {} }), newDataValidation: () => ({ requireValueInList: () => ({ build: () => ({}) }) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, v) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ teks: t, setMimeType() { return this; } }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL("../masukan/Code.js", import.meta.url), "utf8"), ctx);
  const kirimMentah = (contents) => JSON.parse(ctx.doPost({ postData: { contents } }).teks);
  return { baris, cache, ctx, kirimMentah, kirim: (d) => kirimMentah(JSON.stringify(d)) };
}
