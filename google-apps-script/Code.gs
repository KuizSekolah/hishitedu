/**
 * BacaTulis Ceria — Apps Script (Code.gs)
 * ----------------------------------------------------------------
 * Skrip ni jadikan Google Sheet kau sebagai "backend" percuma utk app
 * BacaTulis Ceria, DUA HALA:
 *   - doGet()  : app FETCH soalan/perkataan drpd Sheet (Categories/Words/Sentences)
 *   - doPost() : app HANTAR markah murid ke Sheet (ScoreLog), + auto-jana
 *                helaian "Summary" utk guru pantau prestasi sepintas lalu
 *
 * CARA PASANG (ringkas — penuh dlm README.md):
 *  1. Buka Google Sheet kau (yg dah ada 3 helaian: Categories, Words, Sentences)
 *  2. Extensions -> Apps Script
 *  3. Padam kod contoh, paste SELURUH fail ni
 *  4. Deploy -> New deployment -> Type: Web app
 *       - Execute as: Me
 *       - Who has access: Anyone
 *  5. Deploy, benarkan kebenaran (Advanced -> Go to [nama projek] (unsafe) -
 *     ni normal utk skrip peribadi yg kau tulis sendiri)
 *  6. Salin URL yg diberi (berakhir dgn /exec)
 *  7. Tampal URL tu dlm app -> Tetapan -> Segerak Data (Admin) — URL yg SAMA
 *     ni jugak akan diguna utk terima markah (Rekod Markah).
 *
 * PENTING: Bila kau ubah DATA dlm Sheet (tambah/tukar perkataan), TAKYAH
 * deploy semula — URL yg sama akan sentiasa baca versi TERKINI Sheet.
 * Kau HANYA perlu deploy semula (Manage deployments -> Edit -> New version)
 * kalau kau ubah KOD skrip ni sendiri (cth. lepas update Code.gs ni).
 *
 * Helaian "ScoreLog" dan "Summary" akan DICIPTA SECARA AUTOMATIK oleh
 * skrip ni bila markah pertama diterima — kau tak perlu buat sendiri.
 * ----------------------------------------------------------------
 */

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const catSheet = findSheet(ss, "categories");
    const wordsSheet = findSheet(ss, "words");
    const sentSheet = findSheet(ss, "sentences");

    if (!catSheet || !wordsSheet) {
      return jsonResponse({
        error: "Helaian 'Categories' atau 'Words' tidak dijumpai. Pastikan ada helaian (tab) bernama Categories dan Words."
      });
    }

    const catRows = catSheet.getDataRange().getValues();
    const wordRows = wordsSheet.getDataRange().getValues();
    const sentRows = sentSheet ? sentSheet.getDataRange().getValues() : [["category", "sentence"]];

    const payload = buildWordBankPayload(catRows, wordRows, sentRows);
    return jsonResponse(payload);
  } catch (err) {
    return jsonResponse({ error: "Ralat skrip (doGet): " + err.message });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ error: "Tiada data diterima dlm permintaan POST." });
    }
    const body = JSON.parse(e.postData.contents);

    if (body.type === "certificate") {
      return handleCertificateUpload(body);
    }

    const entries = Array.isArray(body.entries) ? body.entries : (body.studentName ? [body] : []);
    if (!entries.length) {
      return jsonResponse({ error: "Tiada rekod markah (entries) dlm permintaan." });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let logSheet = findSheet(ss, "scorelog");
    if (!logSheet) {
      logSheet = ss.insertSheet("ScoreLog");
      logSheet.appendRow(SCORE_LOG_HEADER);
      logSheet.getRange(1, 1, 1, SCORE_LOG_HEADER.length).setFontWeight("bold");
      logSheet.setFrozenRows(1);
    }

    const rows = buildScoreLogRows(entries);
    if (rows.length) {
      logSheet.getRange(logSheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }

    ensureSummarySheet(ss);

    return jsonResponse({ ok: true, count: entries.length });
  } catch (err) {
    return jsonResponse({ error: "Ralat skrip (doPost): " + err.message });
  }
}

/**
 * Terima 1 sijil (PNG base64) drpd app, simpan ke folder Drive yg
 * dinyatakan, & log 1 baris dlm helaian "Sijil" (dicipta automatik pd
 * kali pertama). Folder MESTI folder yg boleh diakses oleh pemilik
 * deployment ni (skrip jalan sbg "Me" - lihat nota pemasangan di atas).
 */
/**
 * Terima 1 sijil (PDF base64) drpd app & lakukan mana-mana (atau
 * kedua-dua) drpd 2 tindakan berikut, ikut apa yg guru konfigur:
 *   1. Simpan salinan ke folder Google Drive (jika driveFolderLink diberi)
 *   2. Emelkan terus (dgn PDF dilampir) ke emel guru (jika teacherEmail diberi)
 * Dua-dua tindakan INDEPENDENT - kegagalan satu tak menghalang yg lain.
 * 1 baris log dicipta dlm helaian "Sijil" (dicipta automatik kali pertama)
 * merekod apa yg sebenarnya berjaya.
 */
function handleCertificateUpload(body) {
  try {
    if (!body.pdfBase64) {
      return jsonResponse({ error: "Tiada data fail sijil (pdfBase64) dlm permintaan." });
    }
    if (!body.driveFolderLink && !body.teacherEmail) {
      return jsonResponse({ error: "Tiada folder Drive atau emel guru dikonfigur - tiada tindakan dilakukan." });
    }

    const safeStudent = (body.studentName || "murid").replace(/[^\w]+/g, "_");
    const fileName = "Sijil_" + (body.certType || "").toUpperCase() + "_" + safeStudent + "_" + new Date().getTime() + ".pdf";
    const bytes = Utilities.base64Decode(body.pdfBase64);

    let fileUrl = "";
    let driveError = "";
    if (body.driveFolderLink) {
      const folderId = extractFolderId(body.driveFolderLink);
      if (!folderId) {
        driveError = "Link Drive tidak sah.";
      } else {
        try {
          const folder = DriveApp.getFolderById(folderId);
          const blob = Utilities.newBlob(bytes, "application/pdf", fileName);
          const file = folder.createFile(blob);
          fileUrl = file.getUrl();
        } catch (folderErr) {
          driveError = "Tidak dapat akses folder Drive tu. Pastikan folder wujud & guru yg deploy skrip ni ada akses tulis padanya.";
        }
      }
    }

    let emailSentTo = "";
    let emailError = "";
    if (body.teacherEmail) {
      try {
        const blob = Utilities.newBlob(bytes, "application/pdf", fileName);
        MailApp.sendEmail({
          to: body.teacherEmail,
          subject: "🏆 Sijil " + (body.certType || "").toUpperCase() + " — " + (body.studentName || "Murid"),
          body: "Salam,\n\n" + (body.studentName || "Murid") + " telah berjaya memperoleh Sijil " +
            (body.certType || "").toUpperCase() + " dalam BacaTulis Ceria.\n\n" +
            "Sijil (PDF) dilampirkan bersama emel ini." +
            (fileUrl ? "\nSalinan juga disimpan dlm Drive: " + fileUrl : "") +
            "\n\n— BacaTulis Ceria (auto-emel)",
          attachments: [blob]
        });
        emailSentTo = body.teacherEmail;
      } catch (mailErr) {
        emailError = "Emel gagal dihantar: " + mailErr.message;
      }
    }

    // log ke helaian "Sijil" - rekod apa yg SEBENARNYA berjaya
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let certSheet = findSheet(ss, "sijil");
    if (!certSheet) {
      certSheet = ss.insertSheet("Sijil");
      certSheet.appendRow(CERT_LOG_HEADER);
      certSheet.getRange(1, 1, 1, CERT_LOG_HEADER.length).setFontWeight("bold");
      certSheet.setFrozenRows(1);
    }
    certSheet.appendRow([
      new Date(), body.studentName || "", body.profileId || "",
      (body.certType || "").toUpperCase(), fileUrl, emailSentTo
    ]);

    // "ok" kalau SEKURANG-KURANGNYA satu tindakan berjaya; kalau dua-dua
    // gagal (cth. folder Drive tak sah DAN emel tak sah), lapor ralat jelas
    return jsonResponse(buildCertOutcomeResponse(fileUrl, emailSentTo, driveError, emailError));
  } catch (err) {
    return jsonResponse({ error: "Ralat skrip (sijil): " + err.message });
  }
}

/**
 * Fungsi TULEN — putuskan bentuk respons akhir drpd apa yg SEBENARNYA
 * berjaya (fileUrl bermakna Drive berjaya; emailSentTo bermakna emel
 * berjaya). "ok" true selagi SEKURANG-KURANGNYA satu berjaya; ralat jelas
 * dipulangkan hanya bila DUA-DUA gagal. Diekstrak sbg fungsi tulen (tiada
 * panggilan API Apps Script) supaya boleh diuji terus dgn Node.js.
 */
function buildCertOutcomeResponse(fileUrl, emailSentTo, driveError, emailError) {
  if (!fileUrl && !emailSentTo) {
    return { error: [driveError, emailError].filter(Boolean).join(" ") || "Kedua-dua tindakan gagal." };
  }
  return {
    ok: true,
    fileUrl: fileUrl || null,
    driveSaved: !!fileUrl,
    emailSent: !!emailSentTo,
    warning: [driveError, emailError].filter(Boolean).join(" ") || undefined
  };
}

const CERT_LOG_HEADER = ["Timestamp", "Nama Murid", "ID Profil", "Jenis Sijil", "Link Fail Drive", "Emel Dihantar Ke"];

/**
 * Fungsi TULEN — cari ID folder Drive drpd pelbagai format link yg guru
 * mungkin tampal (URL penuh /drive/folders/ID, URL dgn /u/0/, atau ID
 * mentah sahaja). ID Drive biasanya rentetan alfanumerik+tanda sengkang/
 * garis bawah sepanjang 25+ aksara.
 */
function extractFolderId(link) {
  if (!link) return null;
  const match = String(link).match(/[-\w]{25,}/);
  return match ? match[0] : null;
}

const SCORE_LOG_HEADER = [
  "Timestamp", "Nama Murid", "ID Profil", "Mod", "Kategori", "Label Kategori",
  "Betul", "Jumlah Soalan", "Peratus", "Bintang", "Jumlah Bintang Keseluruhan"
];

/**
 * Fungsi TULEN — tukar array rekod markah (dari app) kepada array baris
 * (utk setValues/appendRow). Tiada panggilan API Apps Script, jadi boleh
 * diuji terus dgn Node.js (lihat test/gas-parsing.test.js).
 */
function buildScoreLogRows(entries) {
  return entries.map(function (en) {
    en = en || {};
    const correct = en.correct != null ? en.correct : "";
    const total = en.total != null ? en.total : "";
    const percent = en.percent != null

      ? en.percent
      : (correct !== "" && total ? Math.round((correct / total) * 100) : "");
    return [
      en.timestamp ? new Date(en.timestamp) : new Date(),
      en.studentName || "",
      en.profileId || "",
      en.mode || "",
      en.category || "",
      en.categoryLabel || "",
      correct,
      total,
      percent,
      en.stars != null ? en.stars : "",
      en.totalStarsAllTime != null ? en.totalStarsAllTime : ""
    ];
  });
}

/**
 * Cipta helaian "Summary" (sekali sahaja - tak timpa kalau guru dah ada
 * satu) dgn formula QUERY yg auto-kira ringkasan per-murid drpd ScoreLog:
 * jumlah bintang semasa, bilangan percubaan, purata peratus, dan tarikh
 * kemaskini terakhir. Formula ni hidup (live) - akan auto-update bila
 * baris baharu masuk ke ScoreLog, guru tak perlu buat apa-apa.
 */
function ensureSummarySheet(ss) {
  if (findSheet(ss, "summary")) return;
  const sheet = ss.insertSheet("Summary");
  sheet.getRange("A1").setValue("📊 Ringkasan Prestasi Murid (kemaskini automatik - jangan edit lajur di bawah)");
  sheet.getRange("A1").setFontWeight("bold");
  sheet.getRange("A3").setFormula(
    "=QUERY(ScoreLog!A2:K,\"select B, max(K), count(A), avg(I), max(A) where B is not null group by B order by B label B 'Nama Murid', max(K) 'Jumlah Bintang Semasa', count(A) 'Bilangan Percubaan', avg(I) 'Purata Peratus (%)', max(A) 'Kemaskini Terakhir'\",0)"
  );
  sheet.autoResizeColumns(1, 5);
}

/**
 * Fungsi TULEN (pure function) — terima array mentah (macam yg dipulangkan
 * oleh getDataRange().getValues()) dan pulangkan payload JSON siap format
 * utk SyncEngine. Tiada panggilan API Apps Script di sini, jadi fungsi ni
 * boleh diuji terus dgn Node.js (lihat test/gas-parsing.test.js).
 */
function buildWordBankPayload(catRows, wordRows, sentRows) {
  const wordBank = {};
  const categoryOrder = [];

  const catHeader = catRows[0].map(h => String(h).trim().toLowerCase());
  const idxKey = catHeader.indexOf("key");
  const idxLabel = catHeader.indexOf("label");
  const idxPattern = catHeader.indexOf("pattern");
  const idxColor = catHeader.indexOf("color");

  for (let i = 1; i < catRows.length; i++) {
    const row = catRows[i];
    const key = String(row[idxKey] == null ? "" : row[idxKey]).trim();
    if (!key) continue; // baris kosong - langkau
    wordBank[key] = {
      label: String((row[idxLabel] == null ? "" : row[idxLabel]) || key).trim(),
      pattern: String(row[idxPattern] == null ? "" : row[idxPattern]).trim(),
      color: String((row[idxColor] == null ? "" : row[idxColor]) || "#2A9DB8").trim(),
      words: [],
      sentences: []
    };
    categoryOrder.push(key);
  }

  const wordHeader = wordRows[0].map(h => String(h).trim().toLowerCase());
  const wIdxCat = wordHeader.indexOf("category");
  const wIdxWord = wordHeader.indexOf("word");
  const wIdxSyl = wordHeader.indexOf("syllables");
  const wIdxEmoji = wordHeader.indexOf("emoji");

  for (let i = 1; i < wordRows.length; i++) {
    const row = wordRows[i];
    const cat = String(row[wIdxCat] == null ? "" : row[wIdxCat]).trim();
    const word = String(row[wIdxWord] == null ? "" : row[wIdxWord]).trim();
    if (!cat || !word || !wordBank[cat]) continue; // langkau baris kosong/kategori x wujud
    const sylRaw = String(row[wIdxSyl] == null ? "" : row[wIdxSyl]).trim();
    const syllables = sylRaw.split("-").map(s => s.trim()).filter(Boolean);
    wordBank[cat].words.push({
      word: word,
      syllables: syllables,
      emoji: String((row[wIdxEmoji] == null ? "" : row[wIdxEmoji]) || "❓").trim()
    });
  }

  if (sentRows && sentRows.length) {
    const sentHeader = sentRows[0].map(h => String(h).trim().toLowerCase());
    const sIdxCat = sentHeader.indexOf("category");
    const sIdxSentence = sentHeader.indexOf("sentence");
    for (let i = 1; i < sentRows.length; i++) {
      const row = sentRows[i];
      const cat = String(row[sIdxCat] == null ? "" : row[sIdxCat]).trim();
      const sentence = String(row[sIdxSentence] == null ? "" : row[sIdxSentence]).trim();
      if (!cat || !sentence || !wordBank[cat]) continue;
      wordBank[cat].sentences.push(sentence);
    }
  }

  const finalOrder = categoryOrder.filter(k => wordBank[k].words.length > 0);

  return {
    updatedAt: new Date().toISOString(),
    categoryOrder: finalOrder,
    wordBank: wordBank
  };
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Cari helaian ikut nama tanpa kira huruf besar/kecil (senangkan guru). */
function findSheet(ss, nameLower) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getName().trim().toLowerCase() === nameLower) return sheets[i];
  }
  return null;
}

// Apps Script tiada 'module' global, jadi blok ni senyap diabaikan bila
// dijalankan sbg Web App sebenar. Ia hanya aktif semasa ujian Node.js.
if (typeof module !== "undefined") {
  module.exports = { buildWordBankPayload, buildScoreLogRows, SCORE_LOG_HEADER, extractFolderId, CERT_LOG_HEADER, buildCertOutcomeResponse };
}
