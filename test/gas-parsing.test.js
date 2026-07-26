const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..");
const { buildWordBankPayload, buildScoreLogRows, SCORE_LOG_HEADER, extractFolderId, CERT_LOG_HEADER, buildCertOutcomeResponse } = require(path.join(dir, "google-apps-script", "Code.gs"));
const { WORD_BANK, CATEGORY_ORDER } = require(path.join(dir, "js", "words.js"));
const { SyncEngine } = (() => {
  // sync.js guna 'window'/'localStorage' global browser - muatkan dlm jsdom
  // ringkas khas utk akses fungsi validate() sahaja.
  const { JSDOM } = require("jsdom");
  const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>", {
    url: "http://localhost/", runScripts: "dangerously"
  });
  const scriptEl = dom.window.document.createElement("script");
  scriptEl.textContent = fs.readFileSync(path.join(dir, "js", "words.js"), "utf8");
  dom.window.document.body.appendChild(scriptEl);
  const scriptEl2 = dom.window.document.createElement("script");
  scriptEl2.textContent = fs.readFileSync(path.join(dir, "js", "sync.js"), "utf8");
  dom.window.document.body.appendChild(scriptEl2);
  return { SyncEngine: dom.window.SyncEngine };
})();

let failCount = 0;
function log(label, ok, extra) {
  console.log((ok ? "PASS" : "FAIL") + " - " + label + (extra !== undefined ? " :: " + extra : ""));
  if (!ok) failCount++;
}

/** Parser CSV mudah tapi betul - kendali field yg disebat dgn tanda petik. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else { inQuotes = false; }
      } else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c === "\r") { /* skip */ }
      else field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.length > 1 || r[0] !== "");
}

(async () => {
  try {
    const catRows = parseCsv(fs.readFileSync(path.join(dir, "google-apps-script", "categories.csv"), "utf8"));
    const wordRows = parseCsv(fs.readFileSync(path.join(dir, "google-apps-script", "words.csv"), "utf8"));
    const sentRows = parseCsv(fs.readFileSync(path.join(dir, "google-apps-script", "sentences.csv"), "utf8"));

    log("categories.csv parse: 9 baris data + 1 header", catRows.length === 10, catRows.length);
    log("words.csv parse: 86 baris data + 1 header", wordRows.length === 87, wordRows.length);
    log("sentences.csv parse: 27 baris data + 1 header", sentRows.length === 28, sentRows.length);

    const payload = buildWordBankPayload(catRows, wordRows, sentRows);

    log("categoryOrder dari CSV sepadan dgn CATEGORY_ORDER asal",
      JSON.stringify(payload.categoryOrder) === JSON.stringify(CATEGORY_ORDER),
      JSON.stringify(payload.categoryOrder));

    let allWordsMatch = true;
    let mismatchDetail = "";
    CATEGORY_ORDER.forEach(key => {
      const original = WORD_BANK[key];
      const parsed = payload.wordBank[key];
      if (!parsed) { allWordsMatch = false; mismatchDetail = "kategori hilang: " + key; return; }
      if (parsed.words.length !== original.words.length) {
        allWordsMatch = false;
        mismatchDetail = `${key}: bilangan kata tak sepadan (${parsed.words.length} vs ${original.words.length})`;
        return;
      }
      original.words.forEach((w, i) => {
        const pw = parsed.words[i];
        if (pw.word !== w.word || pw.emoji !== w.emoji || JSON.stringify(pw.syllables) !== JSON.stringify(w.syllables)) {
          allWordsMatch = false;
          mismatchDetail = `${key}[${i}]: ${JSON.stringify(w)} vs parsed ${JSON.stringify(pw)}`;
        }
      });
      if (JSON.stringify(parsed.sentences) !== JSON.stringify(original.sentences || [])) {
        allWordsMatch = false;
        mismatchDetail = `${key}: sentences tak sepadan`;
      }
      if (parsed.label !== original.label || parsed.pattern !== original.pattern || parsed.color !== original.color) {
        allWordsMatch = false;
        mismatchDetail = `${key}: label/pattern/color tak sepadan`;
      }
    });
    log("SETIAP perkataan (word+syllables+emoji) hasil parse CSV 100% sepadan dgn words.js asal",
      allWordsMatch, mismatchDetail || "semua padan");

    // cincin (syllables duplikat "cin-cin") - kes tepi yg penting
    const cincin = payload.wordBank.kvkkvk.words.find(w => w.word === "cincin");
    log("Kes tepi 'cincin' (suku kata duplikat cin-cin) parse betul",
      cincin && JSON.stringify(cincin.syllables) === JSON.stringify(["cin", "cin"]), JSON.stringify(cincin));

    // payload yg terhasil drpd CSV mesti lulus validate() SyncEngine jugak
    const err = SyncEngine.validate(JSON.parse(JSON.stringify(payload)));
    log("Payload hasil parsing CSV lulus SyncEngine.validate()", err === null, err);

    // ---- Uji baris kosong / kategori x wujud dilangkau dgn selamat ----
    const messyCatRows = [
      ["key", "label", "pattern", "color"],
      ["demo", "Demo", "de-mo", "#111111"],
      ["", "", "", ""] // baris kosong patut dilangkau
    ];
    const messyWordRows = [
      ["category", "word", "syllables", "emoji"],
      ["demo", "abu", "a-bu", "🌋"],
      ["tiadakategori", "xxx", "x-x", "❓"], // kategori x wujud - patut dilangkau
      ["", "", "", ""] // baris kosong - patut dilangkau
    ];
    const messyPayload = buildWordBankPayload(messyCatRows, messyWordRows, [["category", "sentence"]]);
    log("Baris kosong dlm Categories dilangkau dgn selamat", messyPayload.categoryOrder.length === 1);
    log("Baris dgn kategori x wujud dlm Words dilangkau dgn selamat", messyPayload.wordBank.demo.words.length === 1);

    // ---------------- buildScoreLogRows() (utk doPost - rekod markah) ----------------
    log("SCORE_LOG_HEADER ada 11 lajur", SCORE_LOG_HEADER.length === 11, SCORE_LOG_HEADER.length);

    const sampleEntry = {
      timestamp: "2026-07-18T10:30:00.000Z",
      studentName: "Aiman",
      profileId: "p_abc123",
      mode: "his",
      category: "kvkv",
      categoryLabel: "KV + KV",
      correct: 9,
      total: 10,
      percent: 90,
      stars: 3,
      totalStarsAllTime: 27
    };
    const rows = buildScoreLogRows([sampleEntry]);
    log("buildScoreLogRows() pulang 1 baris utk 1 entry", rows.length === 1, rows.length);
    log("Baris ada 11 lajur (padan SCORE_LOG_HEADER)", rows[0].length === 11, rows[0].length);
    log("Lajur timestamp ditukar jadi objek Date", rows[0][0] instanceof Date, rows[0][0]);
    log("Lajur Nama Murid betul (indeks 1)", rows[0][1] === "Aiman", rows[0][1]);
    log("Lajur Bintang betul (indeks 9)", rows[0][9] === 3, rows[0][9]);
    log("Lajur Jumlah Bintang Keseluruhan betul (indeks 10)", rows[0][10] === 27, rows[0][10]);

    // batch - >1 entry dlm 1 panggilan (macam yg dihantar SyncEngine.flushScoreQueue)
    const batchRows = buildScoreLogRows([
      { studentName: "Aiman", mode: "his", category: "kvkv", correct: 9, total: 10, stars: 3 },
      { studentName: "Balqis", mode: "hit", category: "kvk", correct: 10, total: 10, stars: 3 }
    ]);
    log("buildScoreLogRows() kendali batch (2 entry -> 2 baris)", batchRows.length === 2, batchRows.length);
    log("Peratus AUTO-DIKIRA bila 'percent' tiada dlm entry (9/10 -> 90)", batchRows[0][8] === 90, batchRows[0][8]);

    // rekod tak lengkap (medan hilang) - TAK PATUT crash, isi kosong dgn selamat
    const incompleteRows = buildScoreLogRows([{ studentName: "Cici" }]);
    log("Entry tak lengkap (medan lain hilang) TAK crash, isi String kosong",
      incompleteRows.length === 1 && incompleteRows[0][6] === "" && incompleteRows[0][9] === "",
      JSON.stringify(incompleteRows[0]));

    log("buildScoreLogRows() kendali array kosong dgn selamat", buildScoreLogRows([]).length === 0);

    // ---------------- extractFolderId() (utk sijil - link folder Drive) ----------------
    const REAL_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz1234567";
    log("extractFolderId() - URL penuh standard",
      extractFolderId("https://drive.google.com/drive/folders/" + REAL_ID) === REAL_ID);
    log("extractFolderId() - URL dgn /u/0/ (byk akaun Google)",
      extractFolderId("https://drive.google.com/drive/u/0/folders/" + REAL_ID) === REAL_ID);
    log("extractFolderId() - URL dgn query string ?usp=sharing",
      extractFolderId("https://drive.google.com/drive/folders/" + REAL_ID + "?usp=sharing") === REAL_ID);
    log("extractFolderId() - ID mentah sahaja (tanpa URL)", extractFolderId(REAL_ID) === REAL_ID);
    log("extractFolderId() - null utk input kosong", extractFolderId("") === null);
    log("extractFolderId() - null utk input null/undefined", extractFolderId(null) === null && extractFolderId(undefined) === null);
    log("extractFolderId() - null utk teks pendek/tak sah (bukan ID)", extractFolderId("https://google.com") === null);

    log("CERT_LOG_HEADER ada 6 lajur (termasuk Emel Dihantar Ke)", CERT_LOG_HEADER.length === 6, CERT_LOG_HEADER.length);
    log("CERT_LOG_HEADER lajur terakhir ialah 'Emel Dihantar Ke'",
      CERT_LOG_HEADER[CERT_LOG_HEADER.length - 1] === "Emel Dihantar Ke", CERT_LOG_HEADER.join(","));

    // ---------------- buildCertOutcomeResponse() (utk doPost - sijil, kes gabungan Drive+Emel) ----------------
    const rBoth = buildCertOutcomeResponse("https://drive.google.com/file/d/x/view", "cikgu@sekolah.edu.my", "", "");
    log("Dua-dua berjaya: ok=true, driveSaved=true, emailSent=true",
      rBoth.ok === true && rBoth.driveSaved === true && rBoth.emailSent === true, JSON.stringify(rBoth));
    log("Dua-dua berjaya: tiada 'warning' (undefined, bkn string kosong)", rBoth.warning === undefined);

    const rDriveOnly = buildCertOutcomeResponse("https://drive.google.com/file/d/x/view", "", "", "Emel gagal dihantar: quota habis");
    log("Drive sahaja berjaya (emel gagal): ok=true, driveSaved=true, emailSent=false",
      rDriveOnly.ok === true && rDriveOnly.driveSaved === true && rDriveOnly.emailSent === false, JSON.stringify(rDriveOnly));
    log("Drive sahaja berjaya: 'warning' catat sebab emel gagal", rDriveOnly.warning.indexOf("quota") !== -1, rDriveOnly.warning);

    const rEmailOnly = buildCertOutcomeResponse("", "cikgu@sekolah.edu.my", "Link Drive tidak sah.", "");
    log("Emel sahaja berjaya (drive gagal): ok=true, driveSaved=false, emailSent=true",
      rEmailOnly.ok === true && rEmailOnly.driveSaved === false && rEmailOnly.emailSent === true, JSON.stringify(rEmailOnly));
    log("Emel sahaja berjaya: fileUrl=null (bkn string kosong)", rEmailOnly.fileUrl === null);

    const rBothFail = buildCertOutcomeResponse("", "", "Link Drive tidak sah.", "Emel gagal dihantar: alamat tak wujud");
    log("Dua-dua gagal: pulang 'error' (bkn 'ok'), gabung DUA-DUA mesej ralat",
      typeof rBothFail.error === "string" && rBothFail.error.indexOf("Drive") !== -1 && rBothFail.error.indexOf("Emel") !== -1,
      rBothFail.error);
    log("Dua-dua gagal: tiada medan 'ok' langsung", rBothFail.ok === undefined);

    const rBothFailNoDetail = buildCertOutcomeResponse("", "", "", "");
    log("Dua-dua gagal tanpa mesej spesifik: fallback ke mesej generik",
      rBothFailNoDetail.error === "Kedua-dua tindakan gagal.", rBothFailNoDetail.error);

    console.log("\n=== SELESAI: " + (failCount === 0 ? "SEMUA UJIAN PARSING GAS LULUS" : failCount + " UJIAN GAGAL") + " ===");
    process.exitCode = failCount === 0 ? 0 : 1;
  } catch (err) {
    console.error("TEST THREW ERROR:", err);
    process.exitCode = 1;
  }
})();
