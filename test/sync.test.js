const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dir = path.join(__dirname, "..");

const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>", {
  url: "http://localhost/",
  runScripts: "dangerously"
});
const { window } = dom;

function loadScript(file) {
  const code = fs.readFileSync(path.join(dir, file), "utf8");
  const scriptEl = window.document.createElement("script");
  scriptEl.textContent = code;
  window.document.body.appendChild(scriptEl);
}
loadScript("js/words.js");
loadScript("js/sync.js");

const WORD_BANK = window.WORD_BANK;
const CATEGORY_ORDER = window.CATEGORY_ORDER;
const SyncEngine = window.SyncEngine;

let failCount = 0;
function log(label, ok, extra) {
  console.log((ok ? "PASS" : "FAIL") + " - " + label + (extra !== undefined ? " :: " + extra : ""));
  if (!ok) failCount++;
}

function mockFetch(handler) { window.fetch = handler; }

const GOOD_PAYLOAD = {
  categoryOrder: ["demo"],
  wordBank: {
    demo: {
      label: "Demo",
      pattern: "cth",
      color: "#123456",
      words: [{ word: "abu", syllables: ["a", "bu"], emoji: "🌋" }],
      sentences: ["Ini abu gunung."]
    }
  }
};

(async () => {
  try {
    log("validate() terima data yg sah (pulang null)", SyncEngine.validate(GOOD_PAYLOAD) === null);
    log("validate() tolak data bukan objek", typeof SyncEngine.validate(null) === "string");
    log("validate() tolak categoryOrder kosong",
      typeof SyncEngine.validate({ categoryOrder: [], wordBank: {} }) === "string");
    log("validate() tolak wordBank tiada",
      typeof SyncEngine.validate({ categoryOrder: ["x"] }) === "string");
    log("validate() tolak kategori tiada label",
      typeof SyncEngine.validate({
        categoryOrder: ["x"],
        wordBank: { x: { words: [{ word: "ab", syllables: ["a", "b"], emoji: "1" }] } }
      }) === "string");
    log("validate() tolak perkataan tiada syllables",
      typeof SyncEngine.validate({
        categoryOrder: ["x"],
        wordBank: { x: { label: "X", words: [{ word: "ab", emoji: "1" }] } }
      }) === "string");
    log("validate() tolak syllables tak sepadan dgn word",
      typeof SyncEngine.validate({
        categoryOrder: ["x"],
        wordBank: { x: { label: "X", words: [{ word: "abu", syllables: ["a", "bu", "x"], emoji: "1" }] } }
      }) === "string");
    log("validate() auto-isi 'sentences' kosong jika tiada (bukan wajib)", (() => {
      const d = { categoryOrder: ["x"], wordBank: { x: { label: "X", words: [{ word: "ab", syllables: ["ab"], emoji: "1" }] } } };
      const err = SyncEngine.validate(d);
      return err === null && Array.isArray(d.wordBank.x.sentences) && d.wordBank.x.sentences.length === 0;
    })());

    const originalKvkvWordCount = WORD_BANK.kvkv.words.length;
    mockFetch(async () => ({ ok: true, json: async () => GOOD_PAYLOAD }));
    const r1 = await SyncEngine.manualSync("https://example.test/exec");
    log("manualSync() berjaya dgn data sah", r1.ok === true, JSON.stringify(r1));
    log("WORD_BANK ditulis-ganti dgn kategori baharu drpd sync", Object.keys(WORD_BANK).length === 1 && !!WORD_BANK.demo);
    log("Kategori lama (kvkv) tiada lagi selepas sync ganti keseluruhan", !WORD_BANK.kvkv);
    log("CATEGORY_ORDER dikemaskini", CATEGORY_ORDER.length === 1 && CATEGORY_ORDER[0] === "demo");
    const meta1 = SyncEngine.getMeta();
    log("Meta lastSyncedAt diset selepas sync berjaya", !!meta1.lastSyncedAt);
    log("Meta lastError dikosongkan selepas sync berjaya", meta1.lastError === null);
    log("URL disimpan utk sync akan datang", SyncEngine.getUrl() === "https://example.test/exec");

    const cached = JSON.parse(window.localStorage.getItem("btc.sync.cache"));
    log("Data sync di-cache dlm localStorage", cached && cached.categoryOrder[0] === "demo");

    const BAD_PAYLOAD = { categoryOrder: ["y"], wordBank: {} };
    mockFetch(async () => ({ ok: true, json: async () => BAD_PAYLOAD }));
    const r2 = await SyncEngine.manualSync("https://example.test/bad");
    log("manualSync() gagal dgn data tak sah (validation error)", r2.ok === false, r2.error);
    log("WORD_BANK KEKAL tidak berubah selepas sync GAGAL (masih demo dari sync sblm ini)",
      Object.keys(WORD_BANK).length === 1 && !!WORD_BANK.demo);
    const meta2 = SyncEngine.getMeta();
    log("Meta lastError diisi dgn mesej yg boleh difahami", typeof meta2.lastError === "string" && meta2.lastError.length > 0, meta2.lastError);

    mockFetch(async () => ({ ok: false, status: 404 }));
    const r3 = await SyncEngine.manualSync("https://example.test/404");
    log("manualSync() kendali HTTP error dgn baik (tak throw)", r3.ok === false);
    log("WORD_BANK masih tak berubah selepas ralat HTTP", Object.keys(WORD_BANK).length === 1 && !!WORD_BANK.demo);

    mockFetch(async () => { throw new Error("Network request failed"); });
    const r4 = await SyncEngine.manualSync("https://example.test/offline");
    log("manualSync() kendali exception fetch (offline) dgn baik", r4.ok === false && r4.error.indexOf("Network") !== -1, r4.error);

    mockFetch(async () => ({ ok: true, json: async () => ({ error: "Helaian 'Categories' tidak dijumpai." }) }));
    const r4b = await SyncEngine.manualSync("https://example.test/appscript-error");
    log("manualSync() papar mesej ralat eksplisit dari Apps Script (bkn generic)",
      r4b.ok === false && r4b.error.indexOf("Helaian 'Categories' tidak dijumpai") !== -1, r4b.error);

    SyncEngine.resetToDefault();
    log("resetToDefault() pulihkan bilangan kategori asal (9)", CATEGORY_ORDER.length === 9, CATEGORY_ORDER.length);
    log("resetToDefault() pulihkan kvkv", !!WORD_BANK.kvkv && WORD_BANK.kvkv.words.length === originalKvkvWordCount);
    log("resetToDefault() kosongkan URL tersimpan", SyncEngine.getUrl() === "");
    log("resetToDefault() kosongkan cache localStorage", window.localStorage.getItem("btc.sync.cache") === null);
    log("resetToDefault() kosongkan meta", Object.keys(SyncEngine.getMeta()).length === 0);

    // ---------------- Rekod Markah (App -> Sheet): queueScore/flushScoreQueue ----------------
    log("Queue markah kosong pd mulanya", SyncEngine.getScoreQueueLength() === 0);

    // tiada URL disambung - queueScore patut simpan dlm queue tapi TAK boleh hantar
    let fetchCallCount = 0;
    mockFetch(async () => { fetchCallCount++; return { ok: true, json: async () => ({ ok: true }) }; });
    SyncEngine.queueScore({ studentName: "Aiman", profileId: "p1", mode: "his", category: "kvkv", correct: 9, total: 10, stars: 3 });
    log("queueScore() simpan rekod dlm queue walaupun tiada URL", SyncEngine.getScoreQueueLength() === 1);
    log("queueScore() TAK panggil fetch bila tiada URL disambung", fetchCallCount === 0, fetchCallCount);

    const rFlushNoUrl = await SyncEngine.flushScoreQueue();
    log("flushScoreQueue() pulang reason 'no-url' bila blm sambung", rFlushNoUrl.reason === "no-url", JSON.stringify(rFlushNoUrl));

    // sambung URL (guna manualSync dgn payload sah dulu, supaya URL tersimpan)
    mockFetch(async () => ({ ok: true, json: async () => GOOD_PAYLOAD }));
    await SyncEngine.manualSync("https://example.test/scoretest");

    // tambah 1 lagi rekod - sepatutnya auto-flush (dipanggil dlm queueScore)
    let capturedBody = null;
    let capturedOptions = null;
    mockFetch(async (url, options) => {
      capturedOptions = options;
      capturedBody = JSON.parse(options.body);
      return { ok: true, json: async () => ({ ok: true, count: capturedBody.entries.length }) };
    });
    SyncEngine.queueScore({ studentName: "Balqis", profileId: "p2", mode: "hit", category: "kvk", correct: 10, total: 10, stars: 3 });
    await new Promise(r => setTimeout(r, 10)); // beri peluang fire-and-forget flush selesai

    log("flushScoreQueue() (auto via queueScore) hantar SEMUA rekod dlm 1 batch (2 rekod: Aiman+Balqis)",
      capturedBody && capturedBody.entries.length === 2, capturedBody ? capturedBody.entries.length : null);
    log("Permintaan POST TIDAK set header Content-Type custom (elak CORS preflight)",
      !capturedOptions.headers || !capturedOptions.headers["Content-Type"], JSON.stringify(capturedOptions.headers));
    log("Queue dikosongkan selepas hantar berjaya", SyncEngine.getScoreQueueLength() === 0);
    let scoreMeta = SyncEngine.getScoreMeta();
    log("Meta lastScoreSyncCount rekod 2", scoreMeta.lastScoreSyncCount === 2, JSON.stringify(scoreMeta));

    // ---------------- flushScoreQueue() - kegagalan KEKALKAN queue (tak hilang data) ----------------
    SyncEngine.queueScore({ studentName: "Cici", profileId: "p3", mode: "his", category: "vkv", correct: 5, total: 6, stars: 2 });
    mockFetch(async () => { throw new Error("Network request failed"); });
    const rFail = await SyncEngine.flushScoreQueue();
    log("flushScoreQueue() gagal (network) dilaporkan dgn baik", rFail.ok === false, JSON.stringify(rFail));
    log("Queue KEKAL (tak hilang) selepas kegagalan hantar", SyncEngine.getScoreQueueLength() === 1);
    scoreMeta = SyncEngine.getScoreMeta();
    log("Meta lastScoreSyncError diisi selepas kegagalan", typeof scoreMeta.lastScoreSyncError === "string", scoreMeta.lastScoreSyncError);

    // cuba lagi - kali ni berjaya - queue Cici yg tertangguh patut terhantar
    mockFetch(async (url, options) => {
      capturedBody = JSON.parse(options.body);
      return { ok: true, json: async () => ({ ok: true }) };
    });
    const rRetry = await SyncEngine.flushScoreQueue();
    log("Percubaan semula berjaya - rekod Cici yg tertangguh akhirnya terhantar",
      rRetry.ok === true && capturedBody.entries[0].studentName === "Cici", JSON.stringify(capturedBody));
    log("Queue kosong selepas percubaan semula berjaya", SyncEngine.getScoreQueueLength() === 0);

    // ---------------- purgeScoreQueueForProfile() ----------------
    SyncEngine.queueScore({ studentName: "Dini", profileId: "p4", mode: "his", category: "kvkv", correct: 8, total: 10, stars: 2 });
    // pastikan tak auto-flush utk ujian ni (offline-kan)
    mockFetch(async () => { throw new Error("offline utk ujian purge"); });
    SyncEngine.queueScore({ studentName: "Emi", profileId: "p5", mode: "hit", category: "kvk", correct: 7, total: 10, stars: 1 });
    log("2 rekod dlm queue sblm purge", SyncEngine.getScoreQueueLength() === 2, SyncEngine.getScoreQueueLength());
    SyncEngine.purgeScoreQueueForProfile("p4"); // padam akaun Dini
    log("purgeScoreQueueForProfile() buang HANYA rekod profil yg dipadam (Dini), Emi kekal",
      SyncEngine.getScoreQueueLength() === 1);

    // ---------------- resetToDefault() turut kosongkan queue markah ----------------
    SyncEngine.resetToDefault();
    log("resetToDefault() turut kosongkan queue markah (elak terhantar ke sheet lain kemudian)",
      SyncEngine.getScoreQueueLength() === 0);
    log("resetToDefault() kosongkan scoreMeta jua", Object.keys(SyncEngine.getScoreMeta()).length === 0);

    window.localStorage.setItem("btc.sync.cache", JSON.stringify(GOOD_PAYLOAD));
    const r5 = await SyncEngine.initialLoad();
    log("initialLoad() guna cache drpd localStorage bila tiada URL disimpan", !!WORD_BANK.demo && CATEGORY_ORDER[0] === "demo");
    log("initialLoad() pulang attempted:false bila tiada URL", r5.attempted === false, JSON.stringify(r5));

    // ---------------- Sijil ke Drive/Emel: konfigurasi & penghantaran ----------------
    SyncEngine.resetToDefault();
    log("getDriveFolderLink() kosong pd mulanya", SyncEngine.getDriveFolderLink() === "");
    log("getTeacherEmail() kosong pd mulanya", SyncEngine.getTeacherEmail() === "");
    SyncEngine.setDriveFolderLink("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567");
    log("setDriveFolderLink()/getDriveFolderLink() round-trip",
      SyncEngine.getDriveFolderLink() === "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567");
    SyncEngine.setTeacherEmail("cikgu@sekolah.edu.my");
    log("setTeacherEmail()/getTeacherEmail() round-trip", SyncEngine.getTeacherEmail() === "cikgu@sekolah.edu.my");

    SyncEngine.setSchoolName("SK Tualang Pokok Sena");
    log("setSchoolName()/getSchoolName() round-trip", SyncEngine.getSchoolName() === "SK Tualang Pokok Sena");

    SyncEngine.setProgramName("Projek Rintis Sinar Kenanga");
    log("setProgramName()/getProgramName() round-trip", SyncEngine.getProgramName() === "Projek Rintis Sinar Kenanga");
    SyncEngine.setDistrictBanner("Peringkat Daerah Kota Setar");
    log("setDistrictBanner()/getDistrictBanner() round-trip", SyncEngine.getDistrictBanner() === "Peringkat Daerah Kota Setar");

    log("getLogo() kosong utk slot yg blm diisi", SyncEngine.getLogo("left") === "");
    SyncEngine.setLogo("left", "data:image/png;base64,AAAA");
    log("setLogo()/getLogo() round-trip utk slot 'left'", SyncEngine.getLogo("left") === "data:image/png;base64,AAAA");
    log("Slot logo lain ('center') tak terjejas oleh setLogo('left', ...)", SyncEngine.getLogo("center") === "");
    SyncEngine.setLogo("left", "");
    log("setLogo(slot, '') kosongkan semula slot tu", SyncEngine.getLogo("left") === "");

    log("isCertCloudConfigured() FALSE bila URL kosong (walaupun drive+emel ada)",
      SyncEngine.isCertCloudConfigured() === false, "url=" + SyncEngine.getUrl());

    mockFetch(async () => ({ ok: true, json: async () => GOOD_PAYLOAD }));
    await SyncEngine.manualSync("https://example.test/cert-url");
    log("isCertCloudConfigured() TRUE bila url + drive + emel semua diisi",
      SyncEngine.isCertCloudConfigured() === true);

    // isCertCloudConfigured() longgar - HANYA satu drpd (drive ATAU emel) cukup
    SyncEngine.setDriveFolderLink("");
    log("isCertCloudConfigured() TRUE walaupun drive kosong, asalkan emel ada",
      SyncEngine.isCertCloudConfigured() === true);
    SyncEngine.setTeacherEmail("");
    log("isCertCloudConfigured() FALSE bila drive DAN emel kosong dua-dua",
      SyncEngine.isCertCloudConfigured() === false);

    // tiada rangkaian dipanggil langsung bila tak configured (dua-dua kosong)
    let certFetchCalled = false;
    mockFetch(async () => { certFetchCalled = true; return { ok: true, json: async () => ({ ok: true }) }; });
    const rNotConfigured = await SyncEngine.sendCertificateToCloud({
      studentName: "Aiman", profileId: "p1", certType: "his", pdfBase64: "AAAA"
    });
    log("sendCertificateToCloud() pulang not-configured bila drive+emel kosong",
      rNotConfigured.ok === false && rNotConfigured.reason === "not-configured", JSON.stringify(rNotConfigured));
    log("sendCertificateToCloud() TAK panggil fetch langsung bila tak configured", certFetchCalled === false);

    // sambung semula drive+emel - kali ni cuba hantar sijil sebenar
    SyncEngine.setDriveFolderLink("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567");
    SyncEngine.setTeacherEmail("cikgu@sekolah.edu.my");
    let certCapturedBody = null;
    mockFetch(async (url, options) => {
      certCapturedBody = JSON.parse(options.body);
      return { ok: true, json: async () => ({ ok: true, fileUrl: "https://drive.google.com/file/d/xyz/view", driveSaved: true, emailSent: true }) };
    });
    const rCertOk = await SyncEngine.sendCertificateToCloud({
      studentName: "Aiman", profileId: "p1", certType: "his", pdfBase64: "AAAA"
    });
    log("sendCertificateToCloud() berjaya bila configured", rCertOk.ok === true, JSON.stringify(rCertOk));
    log("sendCertificateToCloud() pulang fileUrl drpd respons", rCertOk.fileUrl === "https://drive.google.com/file/d/xyz/view");
    log("sendCertificateToCloud() pulang driveSaved:true", rCertOk.driveSaved === true);
    log("sendCertificateToCloud() pulang emailSent:true", rCertOk.emailSent === true);
    log("Payload dihantar ada type:'certificate'", certCapturedBody.type === "certificate", JSON.stringify(certCapturedBody.type));
    log("Payload sertakan driveFolderLink semasa", certCapturedBody.driveFolderLink === SyncEngine.getDriveFolderLink());
    log("Payload sertakan teacherEmail semasa", certCapturedBody.teacherEmail === "cikgu@sekolah.edu.my");
    log("Payload sertakan pdfBase64", certCapturedBody.pdfBase64 === "AAAA");

    // kegagalan rangkaian dikendali dgn baik (tiada throw ke pemanggil)
    mockFetch(async () => { throw new Error("Timeout"); });
    const rCertFail = await SyncEngine.sendCertificateToCloud({
      studentName: "Aiman", profileId: "p1", certType: "his", pdfBase64: "AAAA"
    });
    log("sendCertificateToCloud() kendali kegagalan rangkaian dgn baik (tak throw)",
      rCertFail.ok === false && typeof rCertFail.error === "string", JSON.stringify(rCertFail));

    // resetToDefault() kosongkan drive folder & emel tapi KEKALKAN nama sekolah (bkn sebahagian sync)
    SyncEngine.resetToDefault();
    log("resetToDefault() kosongkan drive folder link", SyncEngine.getDriveFolderLink() === "");
    log("resetToDefault() kosongkan emel guru", SyncEngine.getTeacherEmail() === "");
    log("resetToDefault() KEKALKAN nama sekolah (bkn tetapan sync)", SyncEngine.getSchoolName() === "SK Tualang Pokok Sena");

    SyncEngine.resetToDefault();

    console.log("\n=== SELESAI: " + (failCount === 0 ? "SEMUA UJIAN SYNC LULUS" : failCount + " UJIAN GAGAL") + " ===");
    process.exitCode = failCount === 0 ? 0 : 1;
  } catch (err) {
    console.error("TEST THREW ERROR:", err);
    process.exitCode = 1;
  }
})();
