const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const dir = path.join(__dirname, "..");
let html = fs.readFileSync(path.join(dir, "index.html"), "utf8");

html = html.replace(
  /<script src="([^"]+)"><\/script>/g,
  (m, src) => `<script>${fs.readFileSync(path.join(dir, src), "utf8")}</script>`
);

const dom = new JSDOM(html, {
  url: "http://localhost/",
  runScripts: "dangerously",
  pretendToBeVisual: true
});

const { window } = dom;
const document = window.document;
window.scrollTo = function () {};

global.WORD_BANK = window.WORD_BANK;
global.CATEGORY_ORDER = window.CATEGORY_ORDER;
global.AudioEngine = window.AudioEngine;
global.SyncEngine = window.SyncEngine;

let failCount = 0;
function log(label, ok, extra) {
  console.log((ok ? "PASS" : "FAIL") + " - " + label + (extra !== undefined ? " :: " + extra : ""));
  if (!ok) failCount++;
}
function click(el) {
  if (!el) throw new Error("click() dipanggil pada elemen null");
  el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
}
function screenActive(id) { return document.getElementById(id).classList.contains("active"); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function currentHisTargetWord() {
  const tiles = document.querySelectorAll("#hisSyllableRow .syl-tile");
  let word = "";
  tiles.forEach(function (t) { word += t.textContent; });
  return word;
}

function hitCurrentWordObj() {
  const catLabel = document.getElementById("hitCatLabel").textContent;
  const cat = Object.values(WORD_BANK).find(function (c) { return c.label === catLabel; });
  const emoji = document.getElementById("hitEmoji").textContent;
  return cat.words.find(function (w) { return w.emoji === emoji; });
}

async function solveOneHitQuestion() {
  const syllableModeOn = document.getElementById("hitSyllableMode").style.display !== "none";
  const q = hitCurrentWordObj();
  if (syllableModeOn) {
    for (const syl of q.syllables) {
      const chipBtn = [...document.querySelectorAll("#hitChipBank .chip")]
        .find(function (b) { return b.textContent === syl && !b.classList.contains("used"); });
      click(chipBtn);
    }
  } else {
    const spans = [...document.querySelectorAll("#hitWordDisplay span")];
    const blankIdx = spans.findIndex(function (s) { return s.className === "blank"; });
    const correctLetter = q.word[blankIdx];
    const letterBtn = [...document.querySelectorAll("#hitLetterGrid .letter-btn")]
      .find(function (b) { return b.textContent === correctLetter; });
    click(letterBtn);
  }
  await sleep(1400);
}

async function playFullHisRound() {
  let i = 0;
  while (screenActive("screen-game-his") && i < 12) {
    const target = currentHisTargetWord();
    const btn = [...document.querySelectorAll("#hisOptionGrid .option-card")]
      .find(function (o) { return o.getAttribute("aria-label") === target; });
    click(btn);
    await sleep(1250);
    i++;
  }
  return i;
}

async function playFullHitRound() {
  let i = 0;
  while (screenActive("screen-game-hit") && i < 12) {
    await solveOneHitQuestion();
    i++;
  }
  return i;
}

(async () => {
  try {
    log("Bermula pada skrin profil", screenActive("screen-profile"));

    click(document.getElementById("btnNewProfile"));
    log("Skrin onboarding aktif selepas Profil Baharu", screenActive("screen-onboarding"));

    document.getElementById("nameInput").value = "Aiman";
    const avatarBtns = document.querySelectorAll("#avatarGrid .avatar-option");
    log("Avatar grid ada 8 pilihan", avatarBtns.length === 8, avatarBtns.length);
    click(avatarBtns[2]);
    log("Avatar terpilih ditanda selected", avatarBtns[2].classList.contains("selected"));

    click(document.getElementById("btnStartProfile"));
    log("Ke menu utama selepas isi nama", screenActive("screen-menu"));
    log("Nama dipaparkan betul di menu", document.getElementById("menuName").textContent === "Aiman");
    log("Jumlah bintang bermula 0", document.getElementById("menuStars").textContent === "0");

    click(document.querySelector('.mode-card[data-mode="his"]'));
    const catCards = document.querySelectorAll("#categoryGrid .category-card");
    log("9 kad kategori dipaparkan", catCards.length === 9, catCards.length);
    click(catCards[0]);
    log("Skrin game HIS aktif", screenActive("screen-game-his"));

    {
      const target = currentHisTargetWord();
      const options = [...document.querySelectorAll("#hisOptionGrid .option-card")];
      const wrongBtn = options.find(function (o) { return o.getAttribute("aria-label") !== target; });
      const correctBtn = options.find(function (o) { return o.getAttribute("aria-label") === target; });
      click(wrongBtn);
      log("Klik jawapan SALAH: banner wrong terpapar", document.getElementById("hisFeedback").className.indexOf("wrong") !== -1);
      log("Klik jawapan SALAH: kekal soalan sama", screenActive("screen-game-his"));
      await sleep(200);
      click(correctBtn);
      log("Selepas cuba semula & jawab betul: banner correct terpapar", document.getElementById("hisFeedback").className.indexOf("correct") !== -1);
      await sleep(1250);
    }

    const hisAnswered = 1 + await playFullHisRound();
    log("HIS: round selesai (jumlah soalan dilayan >=10)", hisAnswered >= 10, hisAnswered);
    log("Skrin keputusan aktif selepas HIS", screenActive("screen-result"));
    const hisScoreTxt = document.querySelector("#resultScore span").textContent;
    log("Skor result menunjukkan 9/10 (bukan 10/10 - retry tak dikira)", hisScoreTxt.indexOf("9/10") === 0, hisScoreTxt);
    const earnedStars = document.querySelectorAll("#resultStars .star.earned").length;
    log("3 bintang (90% cukup ambang cemerlang ikut design pemulihan)", earnedStars === 3, earnedStars);

    let profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("1 profil tersimpan dlm localStorage", profiles.length === 1, profiles.length);
    log("Progress kvkv his direkod dgn skor terbaik 9", profiles[0].progress.his.kvkv.best === 9, JSON.stringify(profiles[0].progress.his.kvkv));

    // ---------------- Ciri BAHARU: Sijil perlu KESEMUA kategori (bukan 1) ----------------
    log("Sijil HIS BELUM diperoleh (baru 1 drpd 9 kategori selesai)",
      profiles[0].certificates && profiles[0].certificates.his === null, JSON.stringify(profiles[0].certificates));
    log("Sijil HIT juga belum diperoleh (blm pernah main HIT lagi)",
      profiles[0].certificates.hit === null);
    log("Banner sijil TAK terpapar (blm cukup kategori lagi)", document.getElementById("resultCertBanner").style.display === "none");

    click(document.getElementById("btnResultMenu"));
    log("Seksyen 'Sijil Saya' TERSEMBUNYI di menu (tiada sijil lagi)",
      document.getElementById("certMenuSection").style.display === "none");

    click(document.getElementById("btnResultSentence"));
    log("Skrin bonus ayat aktif", screenActive("screen-sentence"));
    const sentenceTxt1 = document.getElementById("sentenceText").textContent.trim();
    log("Ayat pertama dipaparkan & tak kosong", sentenceTxt1.length > 0, sentenceTxt1);
    click(document.getElementById("btnSentenceNext"));
    const sentenceTxt2 = document.getElementById("sentenceText").textContent.trim();
    log("Ayat bertukar selepas Seterusnya", sentenceTxt2.length > 0);
    click(document.getElementById("btnSentenceNext"));
    click(document.getElementById("btnSentenceNext"));
    log("Selepas 3 ayat, kembali ke skrin kategori", screenActive("screen-levels"));

    const catCards2 = document.querySelectorAll("#categoryGrid .category-card");
    click(catCards2[0]);
    let n = await playFullHisRound();
    log("HIS kvkv percubaan ke-2 (semua betul): round selesai", n >= 10, n);
    const stars2 = document.querySelectorAll("#resultStars .star.earned").length;
    log("3 bintang diperoleh apabila semua betul first-try", stars2 === 3, stars2);
    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Bintang kvkv his naik jadi 3", profiles[0].progress.his.kvkv.stars === 3, JSON.stringify(profiles[0].progress.his.kvkv));
    log("Sijil HIS masih belum diperoleh (kvkv sahaja blm cukup, perlu SEMUA 9 kategori)",
      profiles[0].certificates.his === null);

    click(document.getElementById("btnResultOtherCategory"));
    click(document.getElementById("btnLevelsBack"));
    click(document.querySelector('.mode-card[data-mode="hit"]'));
    let catCardsHit = document.querySelectorAll("#categoryGrid .category-card");

    // ---------------- Uji ciri BAHARU: Kunci Peringkat (level lock) ----------------
    log("HIT kvkv (index 0) sentiasa terbuka (tiada class locked)",
      !catCardsHit[0].classList.contains("locked"));
    log("HIT kvk (index 1) BERKUNCI sebab HIT kvkv belum dimainkan",
      catCardsHit[1].classList.contains("locked"));
    log("Kad terkunci papar lencana 🔒", catCardsHit[1].innerHTML.indexOf("cat-lock-badge") !== -1);

    click(catCardsHit[1]); // cuba klik kad terkunci
    log("Klik kad terkunci TIDAK masuk skrin game", screenActive("screen-levels"));
    log("Toast amaran 'Berkunci' terpapar", document.getElementById("toast").classList.contains("show"));

    // selesaikan HIT kvkv dahulu (index 0, sentiasa terbuka) utk buka kvk
    click(catCardsHit[0]);
    log("Skrin game HIT aktif (kvkv)", screenActive("screen-game-hit"));
    const hitKvkvAnswered = await playFullHitRound();
    log("HIT kvkv: round selesai", hitKvkvAnswered === 10, hitKvkvAnswered);
    log("Skrin keputusan aktif", screenActive("screen-result"));
    log("Banner sijil TAK terpapar (HIT baru 1/9 kategori, blm cukup)",
      document.getElementById("resultCertBanner").style.display === "none");

    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Sijil HIT masih belum diperoleh (1 kategori tak cukup)", profiles[0].certificates.hit === null);
    log("Sijil HIS pun masih belum diperoleh (blm ada mod yg cukup 9 kategori lagi)",
      profiles[0].certificates.his === null);

    click(document.getElementById("btnResultOtherCategory"));
    catCardsHit = document.querySelectorAll("#categoryGrid .category-card");
    log("HIT kvk kini TERBUKA selepas kvkv selesai (≥1 bintang)",
      !catCardsHit[1].classList.contains("locked"));

    click(document.getElementById("btnResultMenu"));
    log("Seksyen 'Sijil Saya' masih tersembunyi (blm ada sijil dikeluarkan)",
      document.getElementById("certMenuSection").style.display === "none");
    click(document.querySelector('.mode-card[data-mode="hit"]'));
    catCardsHit = document.querySelectorAll("#categoryGrid .category-card");

    // ---------------- Sambung main HIT kvk (letter mode, 1 suku kata) ----------------
    click(catCardsHit[1]);
    log("Skrin game HIT aktif (kvk)", screenActive("screen-game-hit"));
    log("Mod huruf digunakan utk kategori 1-suku-kata kvk",
      document.getElementById("hitLetterMode").style.display !== "none");

    const hitAnswered = await playFullHitRound();
    log("HIT kvk: round selesai 10 soalan", hitAnswered === 10, hitAnswered);
    log("Skrin keputusan aktif selepas HIT", screenActive("screen-result"));
    log("Butang Bonus Baca Ayat disembunyikan utk mod HIT",
      document.getElementById("btnResultSentence").style.display === "none");

    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Progress kvk hit direkod 3 bintang", profiles[0].progress.hit.kvk.stars === 3, JSON.stringify(profiles[0].progress.hit.kvk));

    // ---------------- Matikan Kunci Peringkat, uji lompat terus ke kvkvkv ----------------
    click(document.getElementById("btnResultMenu"));
    click(document.getElementById("btnSettings"));
    const lockToggle = document.getElementById("lockToggle");
    log("Lock toggle default ON", lockToggle.checked === true);
    lockToggle.checked = false;
    lockToggle.dispatchEvent(new window.Event("change", { bubbles: true }));
    click(document.getElementById("btnSettingsBack"));

    click(document.querySelector('.mode-card[data-mode="hit"]'));
    const catCardsHit2 = document.querySelectorAll("#categoryGrid .category-card");
    log("Selepas toggle off, kvkvkv (index 4) TIDAK berkunci walaupun belum dimainkan",
      !catCardsHit2[4].classList.contains("locked"));
    click(catCardsHit2[4]);
    log("Skrin game HIT aktif (kvkvkv, lompat terus)", screenActive("screen-game-hit"));
    let sawSyllableMode = false;
    let i2 = 0;
    while (screenActive("screen-game-hit") && i2 < 12) {
      if (document.getElementById("hitSyllableMode").style.display !== "none") sawSyllableMode = true;
      await solveOneHitQuestion();
      i2++;
    }
    log("HIT kvkvkv: sekurang2nya 1 soalan guna mod susun suku kata", sawSyllableMode);
    log("HIT kvkvkv: round selesai", i2 === 10, i2);

    // hidupkan balik utk baki ujian (supaya tak jejaskan sebarang andaian lain)
    click(document.getElementById("btnResultMenu"));
    click(document.getElementById("btnSettings"));
    document.getElementById("lockToggle").checked = true;
    document.getElementById("lockToggle").dispatchEvent(new window.Event("change", { bubbles: true }));
    click(document.getElementById("btnSettingsBack"));

    click(document.getElementById("btnSettings"));
    log("Skrin tetapan aktif", screenActive("screen-settings"));
    const soundToggle = document.getElementById("soundToggle");
    log("Toggle bunyi default ON", soundToggle.checked === true);
    soundToggle.checked = false;
    soundToggle.dispatchEvent(new window.Event("change", { bubbles: true }));
    log("AudioEngine muted selepas toggle off", AudioEngine.isMuted() === true);

    document.getElementById("driveFolderInput").value = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567";
    document.getElementById("schoolNameInput").value = "SK Tualang Pokok Sena";
    document.getElementById("programNameInput").value = "Projek Rintis Sinar Kenanga";
    document.getElementById("districtBannerInput").value = "Peringkat Daerah Kota Setar";

    // format emel tak sah - patut ditolak, TAK simpan
    document.getElementById("teacherEmailInput").value = "bukan-emel-sah";
    click(document.getElementById("btnCertSettingsSave"));
    log("Emel format tak sah ditolak (toast amaran, tak simpan)", SyncEngine.getTeacherEmail() === "",
      "getTeacherEmail=" + JSON.stringify(SyncEngine.getTeacherEmail()));
    log("Medan LAIN (drive/sekolah/dll) TAK sempat simpan jua (validation berhenti awal)",
      SyncEngine.getDriveFolderLink() === "");

    // betulkan emel, cuba simpan semula - kali ni semua patut berjaya
    document.getElementById("teacherEmailInput").value = "cikgu@sekolah.edu.my";
    click(document.getElementById("btnCertSettingsSave"));
    log("Link Drive folder disimpan", SyncEngine.getDriveFolderLink().indexOf("1AbCdEfGhIjKlMnOpQrStUvWxYz1234567") !== -1);
    log("Emel guru disimpan (format sah)", SyncEngine.getTeacherEmail() === "cikgu@sekolah.edu.my");
    log("Nama sekolah disimpan", SyncEngine.getSchoolName() === "SK Tualang Pokok Sena");
    log("Nama program disimpan", SyncEngine.getProgramName() === "Projek Rintis Sinar Kenanga");
    log("Teks pita peringkat disimpan", SyncEngine.getDistrictBanner() === "Peringkat Daerah Kota Setar");
    log("Status konfigurasi sijil kemaskini (bukan kosong)",
      document.getElementById("certConfigStatus").textContent.length > 0);

    // --- Upload logo (simulasi File + FileReader, jsdom sokong ni sepenuhnya) ---
    const logoFile = new window.File(["fake-png-bytes"], "logo.png", { type: "image/png" });
    Object.defineProperty(document.getElementById("logoFile_left"), "files", { value: [logoFile], configurable: true });
    document.getElementById("logoFile_left").dispatchEvent(new window.Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 30)); // FileReader async - beri masa siap baca
    log("Logo 'left' berjaya disimpan (data-URI bermula dgn data:)",
      SyncEngine.getLogo("left").indexOf("data:") === 0, SyncEngine.getLogo("left").slice(0, 30));
    log("Preview logo 'left' kelihatan selepas upload",
      document.getElementById("logoPreview_left").style.display !== "none");
    log("Butang buang logo 'left' kelihatan selepas upload",
      document.getElementById("btnLogoRemove_left").style.display !== "none");
    log("Slot logo 'center' TAK terjejas oleh upload 'left'", SyncEngine.getLogo("center") === "");

    click(document.getElementById("btnLogoRemove_left"));
    log("Logo 'left' dibuang selepas tekan Buang", SyncEngine.getLogo("left") === "");
    log("Preview logo 'left' tersembunyi semula selepas dibuang",
      document.getElementById("logoPreview_left").style.display === "none");

    window.confirm = function () { return true; };
    click(document.getElementById("btnResetProgress"));
    log("Kembali ke menu selepas reset", screenActive("screen-menu"));
    log("Jumlah bintang menu = 0 selepas reset", document.getElementById("menuStars").textContent === "0",
      document.getElementById("menuStars").textContent);

    click(document.getElementById("btnSettings"));
    click(document.getElementById("btnSwitchProfile"));
    log("Skrin pilih profil aktif", screenActive("screen-profile"));
    log("Senarai profil ada 1 profil Aiman", document.querySelectorAll("#profileList .profile-item").length === 1,
      document.querySelectorAll("#profileList .profile-item").length);

    click(document.getElementById("btnNewProfile"));
    log("Butang kembali kelihatan bila sudah ada profil sedia ada",
      document.getElementById("btnBackToProfiles").style.display !== "none");
    document.getElementById("nameInput").value = "Balqis";
    click(document.getElementById("btnStartProfile"));
    log("Profil kedua Balqis berjaya dicipta & masuk menu", screenActive("screen-menu") &&
      document.getElementById("menuName").textContent === "Balqis");

    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("2 profil kini tersimpan", profiles.length === 2, profiles.length);
    log("Profil baharu Balqis progress kosong (tak warisi Aiman)",
      profiles[1].progress.his.kvkv.stars === 0, JSON.stringify(profiles[1].progress.his.kvkv));

    click(document.getElementById("btnSwitchProfile"));
    click(document.getElementById("btnNewProfile"));
    document.getElementById("nameInput").value = "   ";
    click(document.getElementById("btnStartProfile"));
    log("Nama kosong ditolak (kekal di skrin onboarding)", screenActive("screen-onboarding"));
    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Tiada profil baharu dicipta drpd nama kosong", profiles.length === 2, profiles.length);

    // ---------------- Ciri BAHARU: Padam Akaun (Delete Account) ----------------
    click(document.getElementById("btnBackToProfiles"));
    log("Kembali ke skrin profil (2 profil: Aiman, Balqis)", screenActive("screen-profile"));
    let profileRows = document.querySelectorAll("#profileList .profile-item-row");
    log("2 baris profil dipaparkan (dgn butang padam)", profileRows.length === 2, profileRows.length);

    // batal padam - window.confirm pulang false, profil KEKAL
    window.confirm = function () { return false; };
    let delBtns = document.querySelectorAll("#profileList .profile-delete-btn");
    click(delBtns[1]); // Balqis
    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Batal padam (confirm=false): profil KEKAL 2", profiles.length === 2, profiles.length);

    // padam betul-betul guna delete icon (bukan profil aktif semasa)
    window.confirm = function () { return true; };
    delBtns = document.querySelectorAll("#profileList .profile-delete-btn");
    click(delBtns[1]); // Balqis
    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Padam Balqis drpd senarai (guna delete icon list) - Aiman kekal",
      profiles.length === 1 && profiles[0].name === "Aiman", JSON.stringify(profiles.map(p => p.name)));
    log("Kekal di skrin profil selepas padam (bukan profil aktif)", screenActive("screen-profile"));

    // masuk semula sbg Aiman utk uji padam akaun SENDIRI dari Settings
    click(document.querySelectorAll("#profileList .profile-item")[0]);
    log("Masuk sbg Aiman", screenActive("screen-menu") && document.getElementById("menuName").textContent === "Aiman");

    click(document.getElementById("btnSettings"));
    click(document.getElementById("btnDeleteAccount"));
    log("Selepas padam akaun sendiri (Settings), kembali ke skrin profil", screenActive("screen-profile"));
    profiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    log("Tiada profil tinggal selepas Aiman padam akaun sendiri", profiles.length === 0, profiles.length);
    log("Senarai profil papar mesej 'belum ada profil'",
      document.getElementById("profileList").textContent.indexOf("Belum ada profil") !== -1);

    // ============================================================================
    // Ciri BAHARU: Sijil perlu KESEMUA kategori (bukan cuma 1) - ujian penuh
    // ============================================================================
    // Sync masuk word-bank MINI (2 kategori, 2 patah perkataan setiap satu) khas
    // utk uji syarat "lulus SEMUA kategori" dgn pantas (elak main 86 soalan
    // sebenar). Ini turut sekali buktikan syarat tu ikut CATEGORY_ORDER SEMASA
    // (bkn hardcode "9") - tepat spt yg diminta.
    const MINI_PAYLOAD = {
      categoryOrder: ["mini1", "mini2"],
      wordBank: {
        mini1: {
          label: "Mini Satu", pattern: "a+b", color: "#123456",
          words: [{ word: "ab", syllables: ["a", "b"], emoji: "1️⃣" }, { word: "cd", syllables: ["c", "d"], emoji: "2️⃣" }],
          sentences: []
        },
        mini2: {
          label: "Mini Dua", pattern: "e+f", color: "#654321",
          words: [{ word: "ef", syllables: ["e", "f"], emoji: "3️⃣" }, { word: "gh", syllables: ["g", "h"], emoji: "4️⃣" }],
          sentences: []
        }
      }
    };
    window.fetch = async () => ({ ok: true, json: async () => MINI_PAYLOAD });

    click(document.getElementById("btnNewProfile"));
    document.getElementById("nameInput").value = "Cempaka";
    click(document.getElementById("btnStartProfile"));
    log("Profil baharu 'Cempaka' dicipta utk ujian sijil-penuh", screenActive("screen-menu"));

    click(document.getElementById("btnSettings"));
    document.getElementById("syncUrlInput").value = "https://example.test/mini-wordbank";
    click(document.getElementById("btnSyncNow"));
    await new Promise(r => setTimeout(r, 50));
    log("Sync word-bank MINI (2 kategori) berjaya", CATEGORY_ORDER.length === 2 && CATEGORY_ORDER[0] === "mini1", CATEGORY_ORDER.join(","));
    click(document.getElementById("btnSettingsBack"));

    // --- HIS: selesaikan kategori 1/2 - sijil BLM patut keluar ---
    click(document.querySelector('.mode-card[data-mode="his"]'));
    let miniCards = document.querySelectorAll("#categoryGrid .category-card");
    log("2 kad kategori mini dipaparkan", miniCards.length === 2, miniCards.length);
    click(miniCards[0]);
    let miniAnswered = await playFullHisRound();
    log("HIS mini1: round selesai (2 soalan)", miniAnswered === 2, miniAnswered);
    log("Sijil HIS BLM keluar (baru 1/2 kategori)", document.getElementById("resultCertBanner").style.display === "none");

    let cempakaProfiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    let cempaka = cempakaProfiles.find(p => p.name === "Cempaka");
    log("certificates.his masih null (1/2 kategori)", cempaka.certificates.his === null);

    // --- HIS: selesaikan kategori 2/2 - sijil PATUT keluar sekarang ---
    click(document.getElementById("btnResultOtherCategory"));
    miniCards = document.querySelectorAll("#categoryGrid .category-card");
    click(miniCards[1]);
    miniAnswered = await playFullHisRound();
    log("HIS mini2: round selesai (2 soalan)", miniAnswered === 2, miniAnswered);
    log("Sijil HIS KINI keluar (2/2 kategori lengkap)", document.getElementById("resultCertBanner").style.display !== "none");
    log("Teks banner sebut HIS", document.getElementById("resultCertBannerText").textContent.indexOf("HIS") !== -1,
      document.getElementById("resultCertBannerText").textContent);

    cempakaProfiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    cempaka = cempakaProfiles.find(p => p.name === "Cempaka");
    log("certificates.his kini diisi selepas SEMUA kategori lengkap", !!cempaka.certificates.his, JSON.stringify(cempaka.certificates));
    const hisEarnedAt = cempaka.certificates.his.earnedAt;

    click(document.getElementById("btnResultMenu"));
    log("Seksyen Sijil Saya kini terpapar", document.getElementById("certMenuSection").style.display !== "none");
    log("Butang Sijil HIS kelihatan, HIT tersembunyi (blm dapat HIT lagi)",
      document.getElementById("btnMenuCertHis").style.display !== "none" &&
      document.getElementById("btnMenuCertHit").style.display === "none");

    // --- HIT: sama - 1/2 dulu (blm cukup), kemudian 2/2 (cukup) ---
    click(document.querySelector('.mode-card[data-mode="hit"]'));
    miniCards = document.querySelectorAll("#categoryGrid .category-card");
    click(miniCards[0]);
    log("Skrin game HIT aktif", screenActive("screen-game-hit"));
    miniAnswered = await playFullHitRound();
    log("HIT mini1: round selesai", miniAnswered === 2, miniAnswered);
    log("Sijil HIT BLM keluar (baru 1/2 kategori)", document.getElementById("resultCertBanner").style.display === "none");

    click(document.getElementById("btnResultOtherCategory"));
    miniCards = document.querySelectorAll("#categoryGrid .category-card");
    click(miniCards[1]);
    miniAnswered = await playFullHitRound();
    log("HIT mini2: round selesai", miniAnswered === 2, miniAnswered);
    log("Sijil HIT KINI keluar (2/2 kategori lengkap)", document.getElementById("resultCertBanner").style.display !== "none");

    cempakaProfiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    cempaka = cempakaProfiles.find(p => p.name === "Cempaka");
    log("certificates.hit kini diisi", !!cempaka.certificates.hit, JSON.stringify(cempaka.certificates));
    log("Sijil HIS tak terjejas oleh pencapaian HIT (earnedAt kekal sama)", cempaka.certificates.his.earnedAt === hisEarnedAt);

    click(document.getElementById("btnResultMenu"));
    log("Kedua-dua butang Sijil kelihatan selepas dua-dua mod lengkap",
      document.getElementById("btnMenuCertHis").style.display !== "none" &&
      document.getElementById("btnMenuCertHit").style.display !== "none");

    // --- main semula kategori yg SAMA (dah lengkap) - sijil TAK patut re-trigger ---
    click(document.querySelector('.mode-card[data-mode="his"]'));
    miniCards = document.querySelectorAll("#categoryGrid .category-card");
    click(miniCards[0]);
    await playFullHisRound();
    log("Main semula kategori yg dah lengkap: banner sijil TAK muncul lagi",
      document.getElementById("resultCertBanner").style.display === "none");
    cempakaProfiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    cempaka = cempakaProfiles.find(p => p.name === "Cempaka");
    log("earnedAt sijil HIS tak berubah selepas main semula (bkn re-issue)", cempaka.certificates.his.earnedAt === hisEarnedAt);

    // --- reset progress TAK patut revoke sijil yg dah sah diperoleh ---
    click(document.getElementById("btnResultMenu"));
    click(document.getElementById("btnSettings"));
    window.confirm = function () { return true; };
    click(document.getElementById("btnResetProgress"));
    cempakaProfiles = JSON.parse(window.localStorage.getItem("btc.profiles"));
    cempaka = cempakaProfiles.find(p => p.name === "Cempaka");
    log("Sijil HIS & HIT TAK direvoke oleh Set Semula Kemajuan (achievement kekal)",
      !!cempaka.certificates.his && !!cempaka.certificates.hit, JSON.stringify(cempaka.certificates));

    // bersihkan - pulih ke word-bank asal (9 kategori) supaya konsisten
    SyncEngine.resetToDefault();
    log("Word-bank dipulih ke asal (9 kategori) selepas ujian mini", CATEGORY_ORDER.length === 9, CATEGORY_ORDER.length);

    console.log("\n=== SELESAI: " + (failCount === 0 ? "SEMUA UJIAN LULUS" : failCount + " UJIAN GAGAL") + " ===");
    process.exitCode = failCount === 0 ? 0 : 1;
  } catch (err) {
    console.error("TEST THREW ERROR:", err);
    process.exitCode = 1;
  }
})();
