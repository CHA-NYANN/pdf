// Penerima form "Masukan" LUNPIA. Skrip ini TERIKAT pada Google Sheet tempat masukan dikumpulkan.
// Siapa pun bisa mengirim (form ada di aplikasi), jadi isi dibatasi, rumus dinetralkan, dan laju dibatasi.
var LEMBAR = "Masukan";
var KOLOM = ["Waktu", "Jenis", "Bagian", "Isi", "Nama", "Lab / bagian", "Versi", "Perangkat", "Status", "Catatan"];
var LEBAR = [130, 110, 170, 480, 150, 150, 70, 250, 110, 250];
var STATUS = ["Baru", "Dikerjakan", "Selesai", "Ditolak"];
var JENIS = { bug: "Laporan bug", fitur: "Usulan fitur", lain: "Lainnya" };
var BATAS_PER_10_MENIT = 30;
var BATAS_BARIS = 5000;

// Jalankan SEKALI dari editor: meminta izin akses ke sheet ini dan menyiapkan judul kolom.
function siapkan() {
  var sh = lembar_();
  Logger.log("Siap. Masukan akan masuk ke tab '" + sh.getName() + "'.");
}

function doGet() {
  return jawab_({ ok: true, layanan: "Masukan LUNPIA" });
}

function doPost(e) {
  try {
    var teks = e && e.postData && e.postData.contents;
    if (!teks || teks.length > 8000) return tolak_("Isian kosong atau terlalu panjang.");
    var d = JSON.parse(teks);
    var jenis = Object.prototype.hasOwnProperty.call(JENIS, d.jenis) ? JENIS[d.jenis] : "";
    if (!jenis) return tolak_("Jenis masukan tidak dikenal.");
    var isi = bersih_(d.isi, 3000);
    if (isi.length < 10) return tolak_("Isi masukan terlalu pendek.");

    var kunci = LockService.getScriptLock();
    kunci.waitLock(10000);
    try {
      var cache = CacheService.getScriptCache();
      var jumlah = Number(cache.get("jumlah") || 0);
      if (jumlah >= BATAS_PER_10_MENIT) return tolak_("Sedang banyak masukan. Coba lagi beberapa menit lagi.");
      var sh = lembar_();
      if (sh.getLastRow() > BATAS_BARIS) return tolak_("Kotak masukan penuh. Beri tahu pengelola LUNPIA.");
      sh.appendRow([new Date(), jenis, teks_(d.bagian, 60), teks_(isi, 3000), teks_(d.nama, 80), teks_(d.unit, 80),
        teks_(d.versi, 20), teks_(d.perangkat, 200), STATUS[0], ""]);
      cache.put("jumlah", String(jumlah + 1), 600);
    } finally {
      kunci.releaseLock();
    }
    return jawab_({ ok: true });
  } catch (err) {
    console.error(err && err.stack || err);
    return tolak_("Masukan belum bisa disimpan. Coba lagi sebentar lagi.");
  }
}

function lembar_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(LEMBAR) || ss.insertSheet(LEMBAR);
  if (sh.getLastRow() === 0) {
    ss.setSpreadsheetTimeZone("Asia/Jakarta");
    sh.appendRow(KOLOM);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, KOLOM.length).setFontWeight("bold").setBackground("#e8f0fd");
    for (var i = 0; i < LEBAR.length; i++) sh.setColumnWidth(i + 1, LEBAR[i]);
    sh.getRange("A2:A").setNumberFormat("dd/mm/yyyy hh:mm");
    sh.getRange("A2:J").setVerticalAlignment("top").setWrap(true);
    sh.getRange("I2:I").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).build());
  }
  return sh;
}

function bersih_(v, maks) {
  return String(v === undefined || v === null ? "" : v).replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim().slice(0, maks);
}

// Teks yang diawali = + - @ akan dibaca Sheets sebagai rumus, dan yang hanya berisi angka bertitik (versi "3.4.0") dibaca
// sebagai tanggal: keduanya diberi tanda kutip supaya tetap teks.
function teks_(v, maks) {
  var s = bersih_(v, maks);
  return /^[=+\-@]/.test(s) || /^\d[\d\s.,:\/-]*$/.test(s) ? "'" + s : s;
}

function tolak_(pesan) {
  return jawab_({ ok: false, pesan: pesan });
}

function jawab_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
