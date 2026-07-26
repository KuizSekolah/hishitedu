/**
 * BacaTulis Ceria — Sync Engine
 * Membolehkan admin (guru) sambungkan sumber data luar (cth. Google Sheets
 * via Apps Script Web App) supaya senarai perkataan/kategori/ayat boleh
 * dikemaskini TANPA perlu tulis semula kod atau deploy semula app.
 *
 * Reka bentuk penting:
 *  - WORD_BANK & CATEGORY_ORDER (dari words.js) di-MUTATE terus (bukan
 *    ditulis-ganti sbg pembolehubah baharu) supaya semua kod app.js yang
 *    sudah wujud terus nampak data terkini tanpa perlu diubah.
 *  - Selepas sync berjaya, data itu di-cache dalam localStorage — jadi
 *    walaupun offline, app guna data TERKINI yang pernah disync, bukan
 *    semata data default yang dibundle.
 *  - Semua fetch dibungkus try/catch; jika gagal/rosak, app terus guna
 *    data sedia ada (cache atau default) — tidak pernah crash.
 */

const SyncEngine = (() => {
  const LS_URL = "btc.sync.url";
  const LS_CACHE = "btc.sync.cache";
  const LS_META = "btc.sync.meta"; // { lastSyncedAt, lastError }
  const LS_DRIVE_FOLDER = "btc.sync.driveFolder";
  const LS_SCHOOL_NAME = "btc.sync.schoolName";
  const LS_TEACHER_EMAIL = "btc.sync.teacherEmail";
  const LS_PROGRAM_NAME = "btc.sync.programName";
  const LS_DISTRICT_BANNER = "btc.sync.districtBanner";
  const LS_LOGO_PREFIX = "btc.sync.logo.";

  function getUrl() {
    try { return localStorage.getItem(LS_URL) || ""; } catch { return ""; }
  }
  function setUrl(url) {
    try { localStorage.setItem(LS_URL, url || ""); } catch {}
  }
  function getMeta() {
    try { return JSON.parse(localStorage.getItem(LS_META)) || {}; } catch { return {}; }
  }
  function setMeta(patch) {
    try { localStorage.setItem(LS_META, JSON.stringify(Object.assign(getMeta(), patch))); } catch {}
  }
  function getDriveFolderLink() {
    try { return localStorage.getItem(LS_DRIVE_FOLDER) || ""; } catch { return ""; }
  }
  function setDriveFolderLink(link) {
    try { localStorage.setItem(LS_DRIVE_FOLDER, link || ""); } catch {}
  }
  function getSchoolName() {
    try { return localStorage.getItem(LS_SCHOOL_NAME) || ""; } catch { return ""; }
  }
  function setSchoolName(name) {
    try { localStorage.setItem(LS_SCHOOL_NAME, name || ""); } catch {}
  }
  function getTeacherEmail() {
    try { return localStorage.getItem(LS_TEACHER_EMAIL) || ""; } catch { return ""; }
  }
  function setTeacherEmail(email) {
    try { localStorage.setItem(LS_TEACHER_EMAIL, email || ""); } catch {}
  }
  function getProgramName() {
    try { return localStorage.getItem(LS_PROGRAM_NAME) || ""; } catch { return ""; }
  }
  function setProgramName(name) {
    try { localStorage.setItem(LS_PROGRAM_NAME, name || ""); } catch {}
  }
  function getDistrictBanner() {
    try { return localStorage.getItem(LS_DISTRICT_BANNER) || ""; } catch { return ""; }
  }
  function setDistrictBanner(text) {
    try { localStorage.setItem(LS_DISTRICT_BANNER, text || ""); } catch {}
  }
  /** Logo disimpan sbg data-URI (hasil FileReader di app.js) dlm 3 slot:
   *  'left', 'center', 'right' - padan susunan header sijil. */
  function getLogo(slot) {
    try { return localStorage.getItem(LS_LOGO_PREFIX + slot) || ""; } catch { return ""; }
  }
  function setLogo(slot, dataUri) {
    try { localStorage.setItem(LS_LOGO_PREFIX + slot, dataUri || ""); } catch {}
  }
  /** Ciri sijil-ke-awan dianggap "dikonfigur" bila URL Apps Script (macro)
   *  ADA, DAN sekurang-kurangnya SATU drpd (folder Drive ATAU emel guru)
   *  diisi — dua-dua tu independent, guru boleh pilih nak simpan Drive
   *  sahaja, emel sahaja, atau dua-dua sekali. Kalau tiada satu pun, sijil
   *  tetap dijana tapi cuma dimuat turun tempatan (tiada cuba rangkaian). */
  function isCertCloudConfigured() {
    return !!(getUrl() && (getDriveFolderLink() || getTeacherEmail()));
  }

  /**
   * Semak bentuk data JSON dari sumber luar. Pulangkan mesej ralat (string)
   * jika tak sah, atau null jika sah. Mesej ditulis dlm BM mudah faham
   * supaya guru (bukan developer) boleh kesan kesilapan dlm Sheet mereka.
   */
  function validate(data) {
    if (!data || typeof data !== "object") return "Data tidak sah (bukan objek JSON).";
    if (!Array.isArray(data.categoryOrder) || data.categoryOrder.length === 0) {
      return "'categoryOrder' kosong atau tiada. Sekurang-kurangnya 1 kategori diperlukan.";
    }
    if (!data.wordBank || typeof data.wordBank !== "object") {
      return "'wordBank' tiada dalam data.";
    }
    for (const key of data.categoryOrder) {
      const cat = data.wordBank[key];
      if (!cat) return `Kategori '${key}' disenaraikan dlm categoryOrder tapi tiada dlm wordBank.`;
      if (!cat.label) return `Kategori '${key}' tiada 'label'.`;
      if (!Array.isArray(cat.words) || cat.words.length === 0) {
        return `Kategori '${key}' tiada senarai perkataan (words).`;
      }
      for (const w of cat.words) {
        if (!w || !w.word || !Array.isArray(w.syllables) || w.syllables.length === 0 || !w.emoji) {
          return `Perkataan tak lengkap dlm kategori '${key}': ${JSON.stringify(w)} — pastikan ada word, syllables, emoji.`;
        }
        if (w.syllables.join("") !== w.word) {
          return `Suku kata tak sepadan dgn ejaan penuh utk '${w.word}' (dapat: ${w.syllables.join("-")}). Semak lajur 'syllables' dlm Sheet.`;
        }
      }
      if (!Array.isArray(cat.sentences)) cat.sentences = [];
      if (!cat.pattern) cat.pattern = cat.words[0].syllables.join(" + ");
      if (!cat.color) cat.color = "#2A9DB8";
    }
    return null;
  }

  function applyToWordBank(data) {
    Object.keys(WORD_BANK).forEach(k => delete WORD_BANK[k]);
    Object.assign(WORD_BANK, data.wordBank);
    CATEGORY_ORDER.length = 0;
    data.categoryOrder.forEach(k => CATEGORY_ORDER.push(k));
  }

  function loadCachedIntoWordBank() {
    try {
      const raw = localStorage.getItem(LS_CACHE);
      if (!raw) return false;
      const cached = JSON.parse(raw);
      if (validate(cached)) return false; // cache rosak - abaikan senyap
      applyToWordBank(cached);
      return true;
    } catch { return false; }
  }

  async function fetchAndApply(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("Sambungan gagal (HTTP " + res.status + ").");
    const data = await res.json();
    if (data && data.error) throw new Error("Sumber data lapor ralat: " + data.error);
    const err = validate(data);
    if (err) throw new Error(err);
    applyToWordBank(data);
    try { localStorage.setItem(LS_CACHE, JSON.stringify(data)); } catch {}
    setMeta({ lastSyncedAt: new Date().toISOString(), lastError: null });
    return data;
  }

  /** Dipanggil sekali semasa app start. Cache (jika ada) diguna serta-merta
   *  (offline-safe, tiada delay), kemudian cuba fetch terkini di latar. */
  async function initialLoad() {
    const usedCache = loadCachedIntoWordBank();
    const url = getUrl();
    if (!url) return { attempted: false };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { attempted: false, reason: "offline", usedCache };
    }
    try {
      await fetchAndApply(url);
      return { attempted: true, ok: true, usedCache };
    } catch (e) {
      setMeta({ lastError: String((e && e.message) || e) });
      return { attempted: true, ok: false, error: String((e && e.message) || e), usedCache };
    }
  }

  /** Dipanggil dari skrin Tetapan bila admin tekan "Simpan & Sync Sekarang". */
  async function manualSync(url) {
    setUrl(url);
    if (!url) {
      setMeta({ lastError: null });
      return { ok: false, error: "Tiada URL diberikan." };
    }
    try {
      await fetchAndApply(url);
      return { ok: true };
    } catch (e) {
      const msg = String((e && e.message) || e);
      setMeta({ lastError: msg });
      return { ok: false, error: msg };
    }
  }

  /* =====================================================================
   * Sijil ke Google Drive (App -> Drive, satu hala, sekali sahaja per murid
   * per mod). Berbeza drpd rekod markah - TIADA queue/retry berterusan
   * disimpan (elak localStorage jadi besar dgn data imej); sebaliknya
   * sijil boleh dilukis SEMULA bila-bila masa drpd data profil (nama,
   * mod, tarikh diperoleh), jadi "cuba semula" cukup panggil semula
   * fungsi ni dgn imej yg dilukis segar.
   * ===================================================================== */

  /**
   * Hantar SATU sijil (base64 PNG) ke Apps Script utk disimpan ke Drive +
   * log dlm helaian "Sijil". Hanya dipanggil bila isCertCloudConfigured()
   * true - kalau tidak, terus pulang tanpa cuba rangkaian (sijil kekal
   * cuma dimuat turun tempatan, memenuhi keperluan "still boleh keluarkan
   * sijil ikut data semasa localStorage" walaupun Drive tak disambung).
   */
  async function sendCertificateToCloud({ studentName, profileId, certType, pdfBase64 }) {
    if (!isCertCloudConfigured()) return { ok: false, reason: "not-configured" };
    const url = getUrl();
    try {
      const res = await fetch(url, {
        method: "POST",
        // sengaja text/plain (default fetch bila body ialah string) - elak
        // CORS preflight, sama macam corak POST markah di atas.
        body: JSON.stringify({
          type: "certificate",
          studentName,
          profileId,
          certType,
          driveFolderLink: getDriveFolderLink(),
          teacherEmail: getTeacherEmail(),
          pdfBase64
        })
      });
      if (!res.ok) throw new Error("Sambungan gagal (HTTP " + res.status + ").");
      const data = await res.json();
      if (data && data.error) throw new Error(data.error);
      return {
        ok: true,
        fileUrl: data.fileUrl || null,
        driveSaved: !!data.driveSaved,
        emailSent: !!data.emailSent
      };
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  function resetToDefault() {
    Object.keys(WORD_BANK).forEach(k => delete WORD_BANK[k]);
    Object.assign(WORD_BANK, JSON.parse(JSON.stringify(DEFAULT_WORD_BANK)));
    CATEGORY_ORDER.length = 0;
    DEFAULT_CATEGORY_ORDER.forEach(k => CATEGORY_ORDER.push(k));
    try {
      localStorage.removeItem(LS_CACHE);
      localStorage.removeItem(LS_URL);
      localStorage.removeItem(LS_META);
      localStorage.removeItem(LS_DRIVE_FOLDER);
      localStorage.removeItem(LS_TEACHER_EMAIL);
      // kosongkan jua giliran markah - elak ia terhantar kelak ke Sheet
      // BAHARU yg lain kalau admin sambung URL berbeza selepas ni
      localStorage.removeItem(LS_SCORE_QUEUE);
      localStorage.removeItem(LS_SCORE_META);
    } catch {}
  }

  /* =====================================================================
   * Rekod Markah (App -> Google Sheet)
   * Arah SEBALIKNYA drpd config sync di atas: bila satu round tamat,
   * markah dihantar (append) ke helaian "ScoreLog" dlm Sheet yg SAMA
   * (guna URL sync yg sama). Direka supaya "sentiasa up to date" walaupun
   * rangkaian sekolah kurang stabil:
   *  - Setiap rekod disimpan dulu dlm queue tempatan (localStorage)
   *  - Cuba hantar serta-merta (fire-and-forget, tak block UI permainan)
   *  - Kalau gagal/offline, KEKAL dlm queue utk cuba lagi (app start,
   *    bila peranti online semula, atau butang "Hantar Sekarang" manual)
   *  - Berjaya = queue dikosongkan; gagal = queue dikekalkan sepenuhnya
   * ===================================================================== */
  const LS_SCORE_QUEUE = "btc.sync.scoreQueue";
  const LS_SCORE_META = "btc.sync.scoreMeta"; // { lastScoreSyncAt, lastScoreSyncError, lastScoreSyncCount }

  function getScoreQueue() {
    try { return JSON.parse(localStorage.getItem(LS_SCORE_QUEUE)) || []; } catch { return []; }
  }
  function setScoreQueue(q) {
    try { localStorage.setItem(LS_SCORE_QUEUE, JSON.stringify(q)); } catch {}
  }
  function getScoreMeta() {
    try { return JSON.parse(localStorage.getItem(LS_SCORE_META)) || {}; } catch { return {}; }
  }
  function setScoreMeta(patch) {
    try { localStorage.setItem(LS_SCORE_META, JSON.stringify(Object.assign(getScoreMeta(), patch))); } catch {}
  }
  function getScoreQueueLength() {
    return getScoreQueue().length;
  }

  /** Tambah satu rekod markah & cuba hantar serta-merta (tak di-await oleh
   *  pemanggil - sengaja fire-and-forget supaya skrin keputusan papar
   *  serta-merta tanpa tunggu rangkaian). */
  function queueScore(entry) {
    const q = getScoreQueue();
    q.push(entry);
    setScoreQueue(q);
    flushScoreQueue();
  }

  /** Buang sebarang rekod dlm queue yg tergolong pd profil yg baru dipadam,
   *  supaya markah "akaun" yg dah dipadam tak dihantar kemudian. */
  function purgeScoreQueueForProfile(profileId) {
    const q = getScoreQueue().filter(e => e.profileId !== profileId);
    setScoreQueue(q);
  }

  /** Hantar SEMUA rekod dlm queue dlm SATU permintaan (batch). */
  async function flushScoreQueue() {
    const url = getUrl();
    if (!url) return { sent: 0, reason: "no-url" };
    const q = getScoreQueue();
    if (!q.length) return { sent: 0, reason: "empty" };
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { sent: 0, reason: "offline" };
    }
    try {
      // SENGAJA tidak set header Content-Type: biar browser default ke
      // text/plain supaya ini kekal "simple request" & elak CORS preflight
      // (Apps Script Web App doPost tak layan preflight OPTIONS dgn baik).
      const res = await fetch(url, {
        method: "POST",
        body: JSON.stringify({ entries: q })
      });
      if (!res.ok) throw new Error("Sambungan gagal (HTTP " + res.status + ").");
      const data = await res.json();
      if (data && data.error) throw new Error("Sumber data lapor ralat: " + data.error);
      setScoreQueue([]);
      setScoreMeta({ lastScoreSyncAt: new Date().toISOString(), lastScoreSyncError: null, lastScoreSyncCount: q.length });
      return { sent: q.length, ok: true };
    } catch (e) {
      const msg = String((e && e.message) || e);
      setScoreMeta({ lastScoreSyncError: msg });
      return { sent: 0, ok: false, error: msg };
    }
  }

  return {
    getUrl, setUrl, getMeta, validate, fetchAndApply, initialLoad, manualSync, resetToDefault,
    queueScore, flushScoreQueue, purgeScoreQueueForProfile, getScoreQueueLength, getScoreMeta,
    getDriveFolderLink, setDriveFolderLink, getSchoolName, setSchoolName,
    getTeacherEmail, setTeacherEmail, getProgramName, setProgramName,
    getDistrictBanner, setDistrictBanner, getLogo, setLogo, isCertCloudConfigured,
    sendCertificateToCloud
  };
})();

if (typeof window !== "undefined") window.SyncEngine = SyncEngine;
if (typeof module !== "undefined") module.exports = { SyncEngine };
