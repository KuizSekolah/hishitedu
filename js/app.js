/**
 * BacaTulis Ceria — App Logic
 * Vanilla JS, tiada rangka kerja luar — supaya PWA ini kekal ringan &amp; boleh
 * berfungsi sepenuhnya secara offline selepas dimuatkan sekali.
 */
(() => {
  "use strict";

  /* ============================== Storan ============================== */
  const LS_PROFILES = "btc.profiles";
  const LS_CURRENT = "btc.currentProfileId";
  const LS_SETTINGS = "btc.settings";

  function loadProfiles() {
    try { return JSON.parse(localStorage.getItem(LS_PROFILES)) || []; }
    catch { return []; }
  }
  function saveProfiles(list) {
    try { localStorage.setItem(LS_PROFILES, JSON.stringify(list)); } catch {}
  }
  function loadSettings() {
    try { return Object.assign({ sound: true, sequentialLock: true }, JSON.parse(localStorage.getItem(LS_SETTINGS)) || {}); }
    catch { return { sound: true, sequentialLock: true }; }
  }
  function saveSettings(s) {
    try { localStorage.setItem(LS_SETTINGS, JSON.stringify(s)); } catch {}
  }

  let profiles = loadProfiles();
  let settings = loadSettings();
  let currentProfileId = localStorage.getItem(LS_CURRENT) || null;

  function getCurrentProfile() {
    return profiles.find(p => p.id === currentProfileId) || null;
  }
  function persistCurrentProfile() {
    saveProfiles(profiles);
  }
  function emptyProgress() {
    const p = { his: {}, hit: {} };
    CATEGORY_ORDER.forEach(k => { p.his[k] = { stars: 0, best: 0 }; p.hit[k] = { stars: 0, best: 0 }; });
    return p;
  }
  /**
   * Isi masuk (backfill) sebarang kategori yang belum ada dlm progress
   * profil ini. Perlu selepas sync data luar tukar/tambah kategori, supaya
   * profil sedia ada (dicipta sebelum kategori itu wujud) tak pincang.
   */
  function ensureCategoryProgress(profile) {
    let changed = false;
    ["his", "hit"].forEach(mode => {
      if (!profile.progress[mode]) { profile.progress[mode] = {}; changed = true; }
      CATEGORY_ORDER.forEach(k => {
        if (!profile.progress[mode][k]) { profile.progress[mode][k] = { stars: 0, best: 0 }; changed = true; }
      });
    });
    if (!profile.certificates) { profile.certificates = { his: null, hit: null }; changed = true; }
    if (changed) persistCurrentProfile();
    return profile;
  }

  /**
   * Semak & keluarkan sijil (SEKALI SAHAJA per mod per murid) — layak
   * sebaik sahaja murid lulus (≥1 bintang) MANA-MANA SATU kategori dlm
   * mod tersebut (sama ambang dgn syarat buka kategori seterusnya).
   * Pulangkan `mode` jika BARU SAHAJA diperoleh pd panggilan ni (utk papar
   * meraikan di skrin keputusan), atau null jika tiada apa2 baharu.
   */
  /**
   * Semak & keluarkan sijil (SEKALI SAHAJA per mod per murid) — layak
   * hanya bila murid dah lulus (≥1 bintang) SEMUA kategori yg SEDANG
   * wujud dlm CATEGORY_ORDER utk mod tersebut (bukan cuma 1 kategori).
   * Sengaja guna CATEGORY_ORDER semasa (bukan angka tetap spt "9") supaya
   * kalau admin tambah/kurang kategori via sync Google Sheets, syarat
   * kelulusan turut sesuaikan diri secara automatik. Pulangkan `mode`
   * jika BARU SAHAJA diperoleh pd panggilan ni (utk papar meraikan di
   * skrin keputusan), atau null jika tiada apa2 baharu / belum lengkap.
   */
  function checkAndIssueCertificate(profile, mode) {
    ensureCategoryProgress(profile);
    if (profile.certificates[mode]) return null; // dah pernah dapat - tak keluar lagi
    const hasCompletedAll = CATEGORY_ORDER.every(k => (profile.progress[mode][k]?.stars || 0) >= 1);
    if (!hasCompletedAll) return null;
    profile.certificates[mode] = { earnedAt: new Date().toISOString(), cloudDone: false, driveFileUrl: null, emailSentTo: null };
    persistCurrentProfile();
    return mode;
  }
  function totalStars(profile) {
    let t = 0;
    ["his", "hit"].forEach(mode => {
      CATEGORY_ORDER.forEach(k => { t += (profile.progress[mode][k]?.stars || 0); });
    });
    return t;
  }
  /**
   * Kategori pertama (index 0) sentiasa terbuka. Selebihnya perlukan
   * sekurang-kurangnya 1 bintang pd kategori SEBELUMNYA (dlm mod yg sama)
   * — hanya bila tetapan "Kunci Peringkat" dihidupkan.
   */
  function isCategoryUnlocked(mode, index, profile) {
    if (!settings.sequentialLock) return true;
    if (index === 0) return true;
    const prevKey = CATEGORY_ORDER[index - 1];
    const prevProg = profile.progress[mode][prevKey];
    return !!(prevProg && prevProg.stars >= 1);
  }

  AudioEngine.setMuted(!settings.sound);

  /* ============================ Navigasi skrin ============================ */
  function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    window.scrollTo(0, 0);
  }

  /* ============================== Util umum ============================== */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function sample(arr, n) { return shuffle(arr).slice(0, n); }
  function starsFromPercent(pct) {
    if (pct >= 90) return 3;
    if (pct >= 70) return 2;
    if (pct >= 50) return 1;
    return 0;
  }
  const AVATARS = ["🧒", "👦", "👧", "🦸", "🦸‍♀️", "🧑‍🚀", "👑", "🐯"];
  const LETTER_POOL = "abcdefghijklmnopqrstuvwxyz".split("");

  function fireConfetti(count = 60) {
    const layer = document.getElementById("confetti-layer");
    const colors = ["#F6A821", "#2A9DB8", "#4CAF7D", "#E85D75", "#9B5DE5"];
    for (let i = 0; i < count; i++) {
      const el = document.createElement("div");
      el.className = "confetti-piece";
      el.style.left = Math.random() * 100 + "vw";
      el.style.background = colors[i % colors.length];
      el.style.animationDuration = 2 + Math.random() * 1.5 + "s";
      el.style.transform = `rotate(${Math.random() * 360}deg)`;
      layer.appendChild(el);
      setTimeout(() => el.remove(), 3600);
    }
  }

  let toastTimer = null;
  function showToast(msg, duration = 2200) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), duration);
  }

  /* ============================ Skrin: Profil ============================ */
  const profileListEl = document.getElementById("profileList");

  function renderProfileList() {
    profileListEl.innerHTML = "";
    if (!profiles.length) {
      const p = document.createElement("p");
      p.className = "muted center-text";
      p.textContent = "Belum ada profil lagi. Buat satu untuk mula!";
      profileListEl.appendChild(p);
      return;
    }
    profiles.forEach(pr => {
      const row = document.createElement("div");
      row.className = "profile-item-row";

      const btn = document.createElement("button");
      btn.className = "profile-item";
      const av = document.createElement("span");
      av.className = "avatar";
      av.textContent = pr.avatar;
      const wrap = document.createElement("span");
      wrap.style.display = "flex";
      wrap.style.flexDirection = "column";
      const nameEl = document.createElement("span");
      nameEl.textContent = pr.name;
      const metaEl = document.createElement("span");
      metaEl.className = "meta";
      metaEl.textContent = `⭐ ${totalStars(pr)} bintang`;
      wrap.appendChild(nameEl);
      wrap.appendChild(metaEl);
      btn.appendChild(av);
      btn.appendChild(wrap);
      btn.addEventListener("click", () => selectProfile(pr.id));

      const delBtn = document.createElement("button");
      delBtn.className = "profile-delete-btn";
      delBtn.textContent = "🗑️";
      delBtn.setAttribute("aria-label", `Padam profil ${pr.name}`);
      delBtn.addEventListener("click", evt => {
        evt.stopPropagation();
        confirmAndDeleteProfile(pr.id, { rerenderList: true });
      });

      row.appendChild(btn);
      row.appendChild(delBtn);
      profileListEl.appendChild(row);
    });
  }

  /**
   * Padam satu profil (akaun) serta-merta - buang drpd senarai, buang
   * sebarang markah dlm giliran sync yg belum terhantar utk profil ni, dan
   * kosongkan currentProfileId kalau profil yg dipadam ialah yg sedang aktif.
   */
  function deleteProfile(id) {
    const idx = profiles.findIndex(pr => pr.id === id);
    if (idx === -1) return false;
    profiles.splice(idx, 1);
    saveProfiles(profiles);
    if (SyncEngine.purgeScoreQueueForProfile) SyncEngine.purgeScoreQueueForProfile(id);
    if (currentProfileId === id) {
      currentProfileId = null;
      try { localStorage.removeItem(LS_CURRENT); } catch {}
    }
    return true;
  }

  function confirmAndDeleteProfile(id, { rerenderList = false } = {}) {
    const pr = profiles.find(x => x.id === id);
    if (!pr) return;
    const ok = window.confirm(
      `Padam akaun "${pr.name}" serta SEMUA kemajuan & bintang? Tindakan ini KEKAL dan tidak boleh diundur.`
    );
    if (!ok) return;
    deleteProfile(id);
    if (rerenderList) renderProfileList();
  }

  function selectProfile(id) {
    currentProfileId = id;
    localStorage.setItem(LS_CURRENT, id);
    goToMenu();
  }

  document.getElementById("btnNewProfile").addEventListener("click", () => {
    document.getElementById("btnBackToProfiles").style.display = profiles.length ? "" : "none";
    selectedAvatar = AVATARS[0];
    renderAvatarGrid();
    document.getElementById("nameInput").value = "";
    showScreen("screen-onboarding");
  });

  /* =========================== Skrin: Onboarding =========================== */
  let selectedAvatar = AVATARS[0];
  const avatarGridEl = document.getElementById("avatarGrid");
  function renderAvatarGrid() {
    avatarGridEl.innerHTML = "";
    AVATARS.forEach(a => {
      const b = document.createElement("button");
      b.className = "avatar-option" + (a === selectedAvatar ? " selected" : "");
      b.textContent = a;
      b.addEventListener("click", () => {
        selectedAvatar = a;
        avatarGridEl.querySelectorAll(".avatar-option").forEach(x => x.classList.remove("selected"));
        b.classList.add("selected");
        AudioEngine.playTap();
      });
      avatarGridEl.appendChild(b);
    });
  }

  document.getElementById("btnBackToProfiles").addEventListener("click", () => {
    renderProfileList();
    showScreen("screen-profile");
  });

  document.getElementById("btnStartProfile").addEventListener("click", () => {
    const name = document.getElementById("nameInput").value.trim().slice(0, 20);
    if (!name) {
      const input = document.getElementById("nameInput");
      input.style.borderColor = "#E85D75";
      input.placeholder = "Sila masukkan nama dahulu!";
      input.focus();
      return;
    }
    const id = "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const profile = { id, name, avatar: selectedAvatar, progress: emptyProgress(), certificates: { his: null, hit: null }, createdAt: Date.now() };
    profiles.push(profile);
    saveProfiles(profiles);
    selectProfile(id);
  });

  /* ============================= Skrin: Menu ============================= */
  function goToMenu() {
    const p = getCurrentProfile();
    if (!p) { renderProfileList(); showScreen("screen-profile"); return; }
    ensureCategoryProgress(p);
    document.getElementById("menuAvatar").textContent = p.avatar;
    document.getElementById("menuName").textContent = p.name;
    document.getElementById("menuStars").textContent = totalStars(p);
    const messages = [
      `Selamat kembali, ${p.name}! Nak main apa hari ini?`,
      "Sedia untuk berlatih membaca dan menulis?",
      "Setiap percubaan buat kamu makin hebat!"
    ];
    document.getElementById("menuMascotMsg").textContent = messages[Math.floor(Math.random() * messages.length)];
    renderCertMenuSection(p);
    retryPendingCertUploads(p);
    showScreen("screen-menu");
  }

  document.querySelectorAll(".mode-card").forEach(card => {
    card.addEventListener("click", () => {
      AudioEngine.playTap();
      openLevelSelect(card.dataset.mode);
    });
  });

  document.getElementById("btnSettings").addEventListener("click", () => {
    document.getElementById("soundToggle").checked = settings.sound;
    document.getElementById("lockToggle").checked = settings.sequentialLock;
    document.getElementById("syncUrlInput").value = SyncEngine.getUrl();
    document.getElementById("driveFolderInput").value = SyncEngine.getDriveFolderLink();
    document.getElementById("teacherEmailInput").value = SyncEngine.getTeacherEmail();
    document.getElementById("schoolNameInput").value = SyncEngine.getSchoolName();
    document.getElementById("programNameInput").value = SyncEngine.getProgramName();
    document.getElementById("districtBannerInput").value = SyncEngine.getDistrictBanner();
    refreshLogoPreviews();
    refreshSyncStatus();
    refreshScoreSyncStatus();
    refreshCertConfigStatus();
    showScreen("screen-settings");
  });

  function refreshSyncStatus() {
    const meta = SyncEngine.getMeta();
    const statusEl = document.getElementById("syncStatus");
    if (meta.lastError) {
      statusEl.textContent = "⚠️ Ralat sync: " + meta.lastError;
      statusEl.style.color = "#C6415A";
    } else if (meta.lastSyncedAt) {
      const d = new Date(meta.lastSyncedAt);
      statusEl.textContent = "✅ Terakhir disegerakkan: " + d.toLocaleString("ms-MY");
      statusEl.style.color = "";
    } else {
      statusEl.textContent = "Belum disegerakkan. Guna data asal (bundled).";
      statusEl.style.color = "";
    }
  }

  function refreshScoreSyncStatus() {
    const meta = SyncEngine.getScoreMeta();
    const pending = SyncEngine.getScoreQueueLength();
    const statusEl = document.getElementById("scoreSyncStatus");
    const lines = [];
    if (meta.lastScoreSyncAt) {
      const d = new Date(meta.lastScoreSyncAt);
      lines.push(`✅ Terakhir dihantar: ${d.toLocaleString("ms-MY")} (${meta.lastScoreSyncCount || 0} rekod)`);
    } else {
      lines.push("Belum ada markah dihantar.");
    }
    if (pending > 0) {
      lines.push(`⏳ ${pending} rekod dlm giliran (belum berjaya dihantar).`);
    }
    if (meta.lastScoreSyncError) {
      lines.push("⚠️ Ralat terakhir: " + meta.lastScoreSyncError);
    }
    statusEl.textContent = lines.join(" ");
    statusEl.style.color = meta.lastScoreSyncError && pending > 0 ? "#C6415A" : "";
  }

  function refreshCertConfigStatus() {
    const statusEl = document.getElementById("certConfigStatus");
    const hasUrl = !!SyncEngine.getUrl();
    const hasDrive = !!SyncEngine.getDriveFolderLink();
    const hasEmail = !!SyncEngine.getTeacherEmail();
    if (!hasUrl && !hasDrive && !hasEmail) {
      statusEl.textContent = "📱 Belum disambung — sijil akan dijana & dimuat turun terus di peranti sahaja.";
      statusEl.style.color = "";
    } else if (!hasUrl) {
      statusEl.textContent = "⚠️ Isi URL Apps Script di atas dahulu supaya Drive/emel boleh berfungsi.";
      statusEl.style.color = "#C6415A";
    } else if (!hasDrive && !hasEmail) {
      statusEl.textContent = "⚠️ URL ada tapi tiada folder Drive / emel diisi — sijil kekal tempatan sahaja.";
      statusEl.style.color = "#C6415A";
    } else {
      const dest = [];
      if (hasDrive) dest.push("Google Drive");
      if (hasEmail) dest.push("emel guru");
      statusEl.textContent = "✅ Sijil akan auto-hantar ke " + dest.join(" & ") + ".";
      statusEl.style.color = "";
    }
  }

  function refreshLogoPreviews() {
    ["left", "center", "right"].forEach(slot => {
      const uri = SyncEngine.getLogo(slot);
      const img = document.getElementById("logoPreview_" + slot);
      const removeBtn = document.getElementById("btnLogoRemove_" + slot);
      if (uri) {
        img.src = uri;
        img.style.display = "";
        removeBtn.style.display = "";
      } else {
        img.style.display = "none";
        removeBtn.style.display = "none";
      }
    });
  }

  function wireLogoUpload(slot) {
    document.getElementById("logoFile_" + slot).addEventListener("change", e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 1024 * 1024) {
        showToast("⚠️ Fail logo terlalu besar (maks 1MB). Guna imej lebih kecil.");
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        SyncEngine.setLogo(slot, reader.result);
        refreshLogoPreviews();
        showToast("✅ Logo disimpan.");
      };
      reader.onerror = () => showToast("⚠️ Gagal baca fail logo tu.");
      reader.readAsDataURL(file);
      e.target.value = "";
    });
    document.getElementById("btnLogoRemove_" + slot).addEventListener("click", () => {
      SyncEngine.setLogo(slot, "");
      refreshLogoPreviews();
    });
  }
  wireLogoUpload("left");
  wireLogoUpload("center");
  wireLogoUpload("right");

  /* ========================= Skrin: Pilih Kategori ========================= */
  let currentMode = "his"; // 'his' | 'hit'
  const categoryGridEl = document.getElementById("categoryGrid");

  function openLevelSelect(mode) {
    currentMode = mode;
    document.getElementById("levelsTitle").textContent = mode === "his" ? "HIS · Sebut & Padan" : "HIT · Eja & Tulis";
    document.getElementById("levelsHint").textContent = mode === "his"
      ? "Dengar suku kata, padankan dengan gambar yang betul"
      : "Susun suku kata atau lengkapkan ejaan perkataan";
    renderCategoryGrid();
    showScreen("screen-levels");
  }

  function renderCategoryGrid() {
    const p = getCurrentProfile();
    ensureCategoryProgress(p);
    categoryGridEl.innerHTML = "";
    let suggestKey = null;
    for (const k of CATEGORY_ORDER) {
      if (!p.progress[currentMode][k] || p.progress[currentMode][k].stars === 0) { suggestKey = k; break; }
    }
    CATEGORY_ORDER.forEach((key, idx) => {
      const cat = WORD_BANK[key];
      const prog = p.progress[currentMode][key] || { stars: 0 };
      const unlocked = isCategoryUnlocked(currentMode, idx, p);
      const btn = document.createElement("button");
      btn.className = "category-card" + (unlocked ? "" : " locked");
      btn.style.background = cat.color;
      const starsTxt = "⭐".repeat(prog.stars) + "☆".repeat(3 - prog.stars);
      btn.innerHTML = `
        ${unlocked ? "" : '<span class="cat-lock-badge">🔒</span>'}
        <div>
          <div class="cat-pattern">${cat.label}</div>
          <div class="cat-example">cth: ${cat.pattern}</div>
        </div>
        <div class="cat-stars">${unlocked ? starsTxt + (key === suggestKey ? " 🌟 mula sini" : "") : "Berkunci"}</div>
      `;
      if (unlocked) {
        btn.addEventListener("click", () => {
          AudioEngine.playTap();
          if (currentMode === "his") startHisRound(key); else startHitRound(key);
        });
      } else {
        btn.addEventListener("click", () => {
          AudioEngine.playWrong();
          const prevLabel = WORD_BANK[CATEGORY_ORDER[idx - 1]].label;
          showToast(`🔒 Selesaikan "${prevLabel}" dahulu (≥1 bintang) utk buka ni!`);
          btn.style.animation = "shake 0.4s ease";
          setTimeout(() => { btn.style.animation = ""; }, 450);
        });
      }
      categoryGridEl.appendChild(btn);
    });
  }

  document.getElementById("btnLevelsBack").addEventListener("click", goToMenu);

  /* =============================================================
     GAME 1 — HIS: Sebut & Padan (dengar suku kata, padan gambar)
     ============================================================= */
  let hisSession = null;

  function startHisRound(categoryKey) {
    const cat = WORD_BANK[categoryKey];
    const count = Math.min(10, cat.words.length);
    hisSession = {
      categoryKey,
      questions: sample(cat.words, count),
      index: 0,
      correctFirstTry: 0
    };
    document.getElementById("hisCatLabel").textContent = cat.label;
    showScreen("screen-game-his");
    renderHisQuestion();
  }

  function renderHisQuestion() {
    const cat = WORD_BANK[hisSession.categoryKey];
    const q = hisSession.questions[hisSession.index];
    const total = hisSession.questions.length;
    document.getElementById("hisProgressLabel").textContent = `Soalan ${hisSession.index + 1}/${total}`;
    document.getElementById("hisProgressFill").style.width = Math.round((hisSession.index / total) * 100) + "%";
    document.getElementById("hisFeedback").textContent = "";
    document.getElementById("hisFeedback").className = "feedback-banner";
    document.getElementById("hisMascotMsg").textContent = "Dengar baik-baik, lepas tu pilih gambar yang betul!";
    hisAttemptFailed = false;

    // Papar suku kata
    const row = document.getElementById("hisSyllableRow");
    row.innerHTML = "";
    q.syllables.forEach(s => {
      const tile = document.createElement("span");
      tile.className = "syl-tile";
      tile.textContent = s;
      row.appendChild(tile);
    });

    // Bina pilihan gambar (1 betul + 3 pengganggu dari kategori sama)
    const others = cat.words.filter(w => w.word !== q.word);
    const distractors = sample(others, Math.min(3, others.length));
    const options = shuffle([q, ...distractors]);
    const grid = document.getElementById("hisOptionGrid");
    grid.innerHTML = "";
    hisAnswered = false;
    options.forEach(opt => {
      const card = document.createElement("button");
      card.className = "option-card";
      card.textContent = opt.emoji;
      card.setAttribute("aria-label", opt.word);
      card.addEventListener("click", () => handleHisAnswer(card, opt, q));
      grid.appendChild(card);
    });

    // Auto-main sebutan sedikit selepas render
    setTimeout(() => AudioEngine.speakSyllables(q.syllables, q.word), 400);
  }

  let hisAnswered = false;
  let hisAttemptFailed = false;
  document.getElementById("hisSpeakerBtn").addEventListener("click", () => {
    const q = hisSession.questions[hisSession.index];
    AudioEngine.speakSyllables(q.syllables, q.word);
  });

  function handleHisAnswer(cardEl, opt, correctWord) {
    if (hisAnswered) return;
    const isCorrect = opt.word === correctWord.word;
    const grid = document.getElementById("hisOptionGrid");
    const feedback = document.getElementById("hisFeedback");

    if (isCorrect) {
      hisAnswered = true;
      grid.querySelectorAll(".option-card").forEach(c => c.classList.add("disabled"));
      cardEl.classList.add("correct");
      AudioEngine.playCorrect();
      if (!hisAttemptFailed) hisSession.correctFirstTry++;
      feedback.textContent = "Betul! Hebat! 🎉";
      feedback.className = "feedback-banner correct";
      document.getElementById("hisMascotMsg").textContent = pick(["Bagus!", "Tepat sekali!", "Kamu memang bijak!"]);
      setTimeout(nextHisQuestion, 1100);
    } else {
      hisAttemptFailed = true;
      AudioEngine.playWrong();
      cardEl.classList.add("wrong");
      cardEl.classList.add("disabled");
      feedback.textContent = "Cuba lagi, dengar sekali lagi ya.";
      feedback.className = "feedback-banner wrong";
      const q = hisSession.questions[hisSession.index];
      AudioEngine.speakSyllables(q.syllables, q.word);
    }
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function nextHisQuestion() {
    hisSession.index++;
    if (hisSession.index >= hisSession.questions.length) {
      finishRound("his", hisSession.categoryKey, hisSession.correctFirstTry, hisSession.questions.length);
    } else {
      renderHisQuestion();
    }
  }

  document.getElementById("btnHisExit").addEventListener("click", () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    openLevelSelect("his");
  });

  /* ------------------------- Bonus: Baca Ayat (HIS) ------------------------- */
  let sentenceSession = null;

  function startSentenceBonus(categoryKey) {
    const cat = WORD_BANK[categoryKey];
    sentenceSession = { categoryKey, index: 0, sentences: cat.sentences };
    showScreen("screen-sentence");
    renderSentence();
  }

  function renderSentence() {
    const s = sentenceSession.sentences[sentenceSession.index];
    document.getElementById("sentenceProgressLabel").textContent =
      `Ayat ${sentenceSession.index + 1}/${sentenceSession.sentences.length}`;
    const textEl = document.getElementById("sentenceText");
    textEl.innerHTML = "";
    s.split(" ").forEach(word => {
      const span = document.createElement("span");
      span.className = "syl-inline";
      span.textContent = word + " ";
      textEl.appendChild(span);
    });
    setTimeout(() => AudioEngine.speakText(s), 350);
  }

  document.getElementById("sentenceSpeakerBtn").addEventListener("click", () => {
    AudioEngine.speakText(sentenceSession.sentences[sentenceSession.index]);
  });

  document.getElementById("btnSentenceNext").addEventListener("click", () => {
    sentenceSession.index++;
    if (sentenceSession.index >= sentenceSession.sentences.length) {
      openLevelSelect(currentMode === "hit" ? "hit" : "his");
    } else {
      renderSentence();
    }
  });

  document.getElementById("btnSentenceExit").addEventListener("click", () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    openLevelSelect("his");
  });

  /* =============================================================
     GAME 2 — HIT: Eja & Tulis (susun suku kata / isi huruf hilang)
     ============================================================= */
  let hitSession = null;

  function startHitRound(categoryKey) {
    const cat = WORD_BANK[categoryKey];
    const count = Math.min(10, cat.words.length);
    hitSession = {
      categoryKey,
      questions: sample(cat.words, count),
      index: 0,
      correctFirstTry: 0
    };
    document.getElementById("hitCatLabel").textContent = cat.label;
    showScreen("screen-game-hit");
    renderHitQuestion();
  }

  function renderHitQuestion() {
    const q = hitSession.questions[hitSession.index];
    const total = hitSession.questions.length;
    document.getElementById("hitProgressLabel").textContent = `Soalan ${hitSession.index + 1}/${total}`;
    document.getElementById("hitProgressFill").style.width = Math.round((hitSession.index / total) * 100) + "%";
    document.getElementById("hitFeedback").textContent = "";
    document.getElementById("hitFeedback").className = "feedback-banner";
    document.getElementById("hitEmoji").textContent = q.emoji;
    document.getElementById("hitMascotMsg").textContent = "Lihat gambar ni, ejakan perkataannya!";

    hitAttemptFailed = false;

    // Pilih mod secara rawak: jika perkataan cuma 1 suku kata, guna mod huruf sahaja
    const useSyllableMode = q.syllables.length > 1 && Math.random() < 0.6;
    document.getElementById("hitSyllableMode").style.display = useSyllableMode ? "" : "none";
    document.getElementById("hitLetterMode").style.display = useSyllableMode ? "none" : "";

    if (useSyllableMode) renderHitSyllableMode(q);
    else renderHitLetterMode(q);
  }

  let hitAttemptFailed = false;

  // ---- Mod A: Susun Suku Kata ----
  let hitSlots = []; // { syllable, filled: bool }
  let hitChips = [];

  function renderHitSyllableMode(q) {
    const slotsEl = document.getElementById("hitAnswerSlots");
    const bankEl = document.getElementById("hitChipBank");
    slotsEl.innerHTML = "";
    bankEl.innerHTML = "";

    hitSlots = q.syllables.map(() => ({ filled: null }));
    hitChips = shuffle(q.syllables.map((s, i) => ({ id: i, text: s, used: false })));

    q.syllables.forEach((_, i) => {
      const slot = document.createElement("div");
      slot.className = "slot";
      slot.dataset.index = i;
      slot.addEventListener("click", () => onSlotClick(i, q));
      slotsEl.appendChild(slot);
    });

    hitChips.forEach(chip => {
      const b = document.createElement("button");
      b.className = "chip";
      b.textContent = chip.text;
      b.dataset.id = chip.id;
      b.addEventListener("click", () => onChipClick(chip.id, q));
      bankEl.appendChild(b);
    });
  }

  function onChipClick(chipId, q) {
    const chip = hitChips.find(c => c.id === chipId);
    if (!chip || chip.used) return;
    const emptyIdx = hitSlots.findIndex(s => s.filled === null);
    if (emptyIdx === -1) return;
    hitSlots[emptyIdx].filled = chip;
    chip.used = true;
    AudioEngine.playTap();
    redrawHitSyllableUI(q);
    if (hitSlots.every(s => s.filled !== null)) checkHitSyllableAnswer(q);
  }

  function onSlotClick(idx, q) {
    const slot = hitSlots[idx];
    if (!slot.filled) return;
    slot.filled.used = false;
    slot.filled = null;
    AudioEngine.playTap();
    redrawHitSyllableUI(q);
  }

  function redrawHitSyllableUI(q) {
    const slotsEl = document.getElementById("hitAnswerSlots");
    const bankEl = document.getElementById("hitChipBank");
    [...slotsEl.children].forEach((slotEl, i) => {
      const s = hitSlots[i];
      slotEl.textContent = s.filled ? s.filled.text : "";
      slotEl.classList.toggle("filled", !!s.filled);
    });
    [...bankEl.children].forEach(chipEl => {
      const chip = hitChips.find(c => c.id === Number(chipEl.dataset.id));
      chipEl.classList.toggle("used", chip.used);
    });
  }

  function checkHitSyllableAnswer(q) {
    const assembled = hitSlots.map(s => s.filled.text);
    const correct = JSON.stringify(assembled) === JSON.stringify(q.syllables);
    const feedback = document.getElementById("hitFeedback");
    if (correct) {
      AudioEngine.playCorrect();
      feedback.textContent = "Betul! Ejaan tepat! 🎉";
      feedback.className = "feedback-banner correct";
      document.getElementById("hitMascotMsg").textContent = pick(["Hebat!", "Bagus punya ejaan!", "Kamu pandai eja!"]);
      if (!hitAttemptFailed) hitSession.correctFirstTry++;
      AudioEngine.speakSyllables(q.syllables, q.word);
      setTimeout(nextHitQuestion, 1300);
    } else {
      hitAttemptFailed = true;
      AudioEngine.playWrong();
      feedback.textContent = "Belum tepat, cuba susun semula.";
      feedback.className = "feedback-banner wrong";
      const slotsEl = document.getElementById("hitAnswerSlots");
      slotsEl.style.animation = "shake 0.4s ease";
      setTimeout(() => {
        slotsEl.style.animation = "";
        hitSlots.forEach(s => { if (s.filled) s.filled.used = false; s.filled = null; });
        redrawHitSyllableUI(q);
      }, 650);
    }
  }

  // ---- Mod B: Isi Huruf Hilang ----
  let hitBlankIndex = 0;

  function renderHitLetterMode(q) {
    hitBlankIndex = Math.floor(Math.random() * q.word.length);
    const correctLetter = q.word[hitBlankIndex];
    const display = document.getElementById("hitWordDisplay");
    display.innerHTML = "";
    q.word.split("").forEach((ch, i) => {
      const span = document.createElement("span");
      if (i === hitBlankIndex) {
        span.className = "blank";
        span.textContent = "_";
      } else {
        span.textContent = ch;
      }
      display.appendChild(span);
    });

    const distractorPool = LETTER_POOL.filter(l => l !== correctLetter);
    const letters = shuffle([correctLetter, ...sample(distractorPool, 3)]);
    const grid = document.getElementById("hitLetterGrid");
    grid.innerHTML = "";
    letters.forEach(letter => {
      const b = document.createElement("button");
      b.className = "letter-btn";
      b.textContent = letter;
      b.addEventListener("click", () => handleLetterChoice(b, letter, correctLetter, q));
      grid.appendChild(b);
    });
  }

  function handleLetterChoice(btnEl, letter, correctLetter, q) {
    const feedback = document.getElementById("hitFeedback");
    if (letter === correctLetter) {
      btnEl.classList.add("correct");
      document.querySelectorAll("#hitLetterGrid .letter-btn").forEach(b => b.disabled = true);
      const blankSpan = document.querySelectorAll("#hitWordDisplay span")[hitBlankIndex];
      blankSpan.textContent = correctLetter;
      blankSpan.className = "";
      AudioEngine.playCorrect();
      feedback.textContent = "Betul! Ejaan tepat! 🎉";
      feedback.className = "feedback-banner correct";
      document.getElementById("hitMascotMsg").textContent = pick(["Hebat!", "Bagus punya ejaan!", "Kamu pandai eja!"]);
      if (!hitAttemptFailed) hitSession.correctFirstTry++;
      AudioEngine.speakSyllables(q.syllables, q.word);
      setTimeout(nextHitQuestion, 1300);
    } else {
      hitAttemptFailed = true;
      btnEl.classList.add("wrong");
      btnEl.disabled = true;
      AudioEngine.playWrong();
      feedback.textContent = "Bukan itu, cuba huruf lain.";
      feedback.className = "feedback-banner wrong";
    }
  }

  document.getElementById("hitSpeakerBtn").addEventListener("click", () => {
    const q = hitSession.questions[hitSession.index];
    AudioEngine.speakSyllables(q.syllables, q.word);
  });

  function nextHitQuestion() {
    hitSession.index++;
    if (hitSession.index >= hitSession.questions.length) {
      finishRound("hit", hitSession.categoryKey, hitSession.correctFirstTry, hitSession.questions.length);
    } else {
      renderHitQuestion();
    }
  }

  document.getElementById("btnHitExit").addEventListener("click", () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    openLevelSelect("hit");
  });

  /* ============================ Skrin: Keputusan ============================ */
  let lastResultMode = "his";
  let lastResultCategory = null;

  function finishRound(mode, categoryKey, correct, total) {
    lastResultMode = mode;
    lastResultCategory = categoryKey;
    const pct = Math.round((correct / total) * 100);
    const stars = starsFromPercent(pct);

    const p = getCurrentProfile();
    const existing = p.progress[mode][categoryKey] || { stars: 0, best: 0 };
    p.progress[mode][categoryKey] = {
      stars: Math.max(existing.stars, stars),
      best: Math.max(existing.best, correct)
    };
    persistCurrentProfile();

    const newlyEarnedCert = checkAndIssueCertificate(p, mode);

    SyncEngine.queueScore({
      timestamp: new Date().toISOString(),
      studentName: p.name,
      profileId: p.id,
      mode: mode,
      category: categoryKey,
      categoryLabel: WORD_BANK[categoryKey] ? WORD_BANK[categoryKey].label : categoryKey,
      correct: correct,
      total: total,
      percent: pct,
      stars: stars,
      totalStarsAllTime: totalStars(p)
    });

    document.getElementById("resultTitle").textContent =
      stars === 3 ? "Cemerlang!" : stars === 2 ? "Bagus!" : stars >= 1 ? "Boleh Tahan!" : "Jangan Risau!";
    document.getElementById("resultMascot").textContent = stars >= 2 ? "🦉🎉" : "🦉";
    const starsWrap = document.getElementById("resultStars");
    starsWrap.innerHTML = "";
    for (let i = 0; i < 3; i++) {
      const s = document.createElement("span");
      s.className = "star" + (i < stars ? " earned" : "");
      s.textContent = "⭐";
      starsWrap.appendChild(s);
    }
    document.querySelector("#resultScore span").textContent = `${correct}/${total} (${pct}%)`;
    document.getElementById("resultMsg").textContent = stars >= 2
      ? "Kamu sudah menguasai corak suku kata ini!"
      : stars === 1
        ? "Sudah okay, cuba sekali lagi untuk dapat lagi bintang!"
        : "Jangan risau, mari cuba lagi sikit demi sikit.";

    document.getElementById("btnResultSentence").style.display = mode === "his" ? "" : "none";

    const certBanner = document.getElementById("resultCertBanner");
    if (newlyEarnedCert) {
      certBanner.style.display = "";
      document.getElementById("resultCertBannerText").textContent =
        `🎉 Kamu baru dapat Sijil ${newlyEarnedCert.toUpperCase()}!`;
      certBanner.dataset.certMode = newlyEarnedCert;
    } else {
      certBanner.style.display = "none";
    }

    showScreen("screen-result");
    if (stars >= 1) { AudioEngine.playLevelComplete(); fireConfetti(stars === 3 ? 90 : 50); }
    if (newlyEarnedCert) setTimeout(() => fireConfetti(70), 400);
  }

  document.getElementById("btnResultReplay").addEventListener("click", () => {
    if (lastResultMode === "his") startHisRound(lastResultCategory); else startHitRound(lastResultCategory);
  });
  document.getElementById("btnResultSentence").addEventListener("click", () => startSentenceBonus(lastResultCategory));
  document.getElementById("btnResultOtherCategory").addEventListener("click", () => openLevelSelect(lastResultMode));
  document.getElementById("btnResultMenu").addEventListener("click", goToMenu);
  document.getElementById("resultCertBanner").addEventListener("click", () => {
    const mode = document.getElementById("resultCertBanner").dataset.certMode;
    if (mode) openCertificateScreen(mode);
  });

  /* ============================== Skrin: Sijil ============================== */
  let currentCertCanvas = null;
  let currentCertMode = null;

  function renderCertMenuSection(p) {
    const section = document.getElementById("certMenuSection");
    const hasHis = !!(p.certificates && p.certificates.his);
    const hasHit = !!(p.certificates && p.certificates.hit);
    if (!hasHis && !hasHit) { section.style.display = "none"; return; }
    section.style.display = "";
    document.getElementById("btnMenuCertHis").style.display = hasHis ? "" : "none";
    document.getElementById("btnMenuCertHit").style.display = hasHit ? "" : "none";
  }

  function buildCertData(p, mode, cert) {
    return {
      studentName: p.name,
      certType: mode,
      schoolName: SyncEngine.getSchoolName(),
      programName: SyncEngine.getProgramName(),
      districtBanner: SyncEngine.getDistrictBanner(),
      dateStr: new Date(cert.earnedAt).toLocaleDateString("ms-MY"),
      logoLeft: SyncEngine.getLogo("left"),
      logoCenter: SyncEngine.getLogo("center"),
      logoRight: SyncEngine.getLogo("right")
    };
  }

  async function openCertificateScreen(mode) {
    const p = getCurrentProfile();
    const cert = p.certificates && p.certificates[mode];
    if (!cert) return;

    document.getElementById("certScreenTitle").textContent = "Sijil " + CertificateEngine.certLabel(mode).split(" — ")[0];
    document.getElementById("certCanvasContainer").innerHTML = '<p class="muted center-text">⏳ Menjana sijil...</p>';
    showScreen("screen-certificate");

    const canvas = await CertificateEngine.renderCertificate(buildCertData(p, mode, cert));
    if (!canvas) {
      showToast("Maaf, pelayar ini tak sokong penjanaan sijil.");
      goToMenu();
      return;
    }

    currentCertCanvas = canvas;
    currentCertMode = mode;

    const container = document.getElementById("certCanvasContainer");
    container.innerHTML = "";
    canvas.style.width = "100%";
    canvas.style.borderRadius = "12px";
    canvas.style.boxShadow = "var(--shadow-card)";
    container.appendChild(canvas);

    refreshCertCloudStatus(cert);

    if (!cert.cloudDone && SyncEngine.isCertCloudConfigured()) {
      refreshCertCloudStatus(cert, null, true);
      attemptCertUpload(p, mode, canvas);
    }
  }

  function refreshCertCloudStatus(cert, errorMsg, uploading) {
    const statusEl = document.getElementById("certCloudStatus");
    const retryBtn = document.getElementById("btnCertRetryUpload");
    if (cert && cert.cloudDone) {
      const parts = [];
      if (cert.driveFileUrl) parts.push("Drive guru");
      if (cert.emailSentTo) parts.push("emel (" + cert.emailSentTo + ")");
      statusEl.textContent = "☁️ Sijil ini sudah dihantar ke " + (parts.join(" & ") || "guru") + ".";
      statusEl.style.color = "";
      retryBtn.style.display = "none";
    } else if (uploading) {
      statusEl.textContent = "☁️ Sedang cuba hantar ke guru...";
      statusEl.style.color = "";
      retryBtn.style.display = "none";
    } else if (errorMsg) {
      statusEl.textContent = "⚠️ Gagal hantar: " + errorMsg;
      statusEl.style.color = "#C6415A";
      retryBtn.style.display = "";
    } else if (!SyncEngine.isCertCloudConfigured()) {
      statusEl.textContent = "📱 Sijil disimpan di peranti ini sahaja (guru belum sambungkan Drive/emel).";
      statusEl.style.color = "";
      retryBtn.style.display = "none";
    } else {
      statusEl.textContent = "";
      retryBtn.style.display = "none";
    }
  }

  async function attemptCertUpload(profile, mode, canvas) {
    const pdfBase64 = CertificateEngine.pdfToBase64(canvas);
    const result = await SyncEngine.sendCertificateToCloud({
      studentName: profile.name, profileId: profile.id, certType: mode, pdfBase64
    });
    if (result.ok) {
      profile.certificates[mode].cloudDone = true;
      profile.certificates[mode].driveFileUrl = result.driveSaved ? (result.fileUrl || null) : null;
      profile.certificates[mode].emailSentTo = result.emailSent ? SyncEngine.getTeacherEmail() : null;
      persistCurrentProfile();
      if (currentCertMode === mode) refreshCertCloudStatus(profile.certificates[mode]);
    } else if (result.reason !== "not-configured" && currentCertMode === mode) {
      refreshCertCloudStatus(profile.certificates[mode], result.error);
    }
    return result;
  }

  /** Cuba semula (senyap, latar) sebarang sijil yg dah layak tapi belum
   *  berjaya dihantar ke guru - dipanggil setiap kali landing di menu. */
  function retryPendingCertUploads(p) {
    if (!SyncEngine.isCertCloudConfigured() || !p.certificates) return;
    ["his", "hit"].forEach(async mode => {
      const cert = p.certificates[mode];
      if (cert && !cert.cloudDone) {
        const canvas = await CertificateEngine.renderCertificate(buildCertData(p, mode, cert));
        if (canvas) attemptCertUpload(p, mode, canvas);
      }
    });
  }

  document.getElementById("btnCertDownload").addEventListener("click", () => {
    if (!currentCertCanvas || !currentCertMode) return;
    const p = getCurrentProfile();
    CertificateEngine.downloadPdf(currentCertCanvas, `Sijil_${currentCertMode.toUpperCase()}_${p.name}.pdf`);
    showToast("📥 Sijil (PDF) dimuat turun!");
  });

  document.getElementById("btnCertRetryUpload").addEventListener("click", () => {
    const p = getCurrentProfile();
    if (!currentCertCanvas || !currentCertMode) return;
    refreshCertCloudStatus(null, null, true);
    attemptCertUpload(p, currentCertMode, currentCertCanvas);
  });

  document.getElementById("btnCertBack").addEventListener("click", () => {
    currentCertCanvas = null;
    currentCertMode = null;
    goToMenu();
  });

  document.getElementById("btnMenuCertHis").addEventListener("click", () => openCertificateScreen("his"));
  document.getElementById("btnMenuCertHit").addEventListener("click", () => openCertificateScreen("hit"));

  /* ============================= Skrin: Tetapan ============================= */
  document.getElementById("btnSettingsBack").addEventListener("click", goToMenu);
  document.getElementById("soundToggle").addEventListener("change", e => {
    settings.sound = e.target.checked;
    saveSettings(settings);
    AudioEngine.setMuted(!settings.sound);
  });
  document.getElementById("lockToggle").addEventListener("change", e => {
    settings.sequentialLock = e.target.checked;
    saveSettings(settings);
    showToast(settings.sequentialLock ? "🔒 Kunci peringkat dihidupkan" : "🔓 Kunci peringkat dimatikan — semua kategori terbuka");
  });
  document.getElementById("btnSwitchProfile").addEventListener("click", () => {
    renderProfileList();
    showScreen("screen-profile");
  });
  document.getElementById("btnResetProgress").addEventListener("click", () => {
    const p = getCurrentProfile();
    if (!p) return;
    const ok = window.confirm(`Set semula semua kemajuan & bintang untuk ${p.name}? Tindakan ini tidak boleh diundur.`);
    if (ok) {
      p.progress = emptyProgress();
      persistCurrentProfile();
      goToMenu();
    }
  });

  document.getElementById("btnDeleteAccount").addEventListener("click", () => {
    const p = getCurrentProfile();
    if (!p) return;
    confirmAndDeleteProfile(p.id);
    if (!getCurrentProfile()) {
      renderProfileList();
      showScreen("screen-profile");
    }
  });

  document.getElementById("btnSyncNow").addEventListener("click", async () => {
    const url = document.getElementById("syncUrlInput").value.trim();
    const btn = document.getElementById("btnSyncNow");
    const statusEl = document.getElementById("syncStatus");
    btn.disabled = true;
    const originalLabel = btn.textContent;
    btn.textContent = "⏳ Menyegerakkan...";
    statusEl.textContent = "Menyambung ke sumber data...";
    statusEl.style.color = "";
    const result = await SyncEngine.manualSync(url);
    btn.disabled = false;
    btn.textContent = originalLabel;
    refreshSyncStatus();
    if (result.ok) {
      // kategori/perkataan mungkin berubah - pastikan semua profil sedia ada
      // ada entri progress utk kategori baharu, supaya tak crash bila dipapar
      profiles.forEach(pr => ensureCategoryProgress(pr));
      showToast("✅ Data berjaya disegerakkan!");
    } else {
      showToast("⚠️ Sync gagal — " + result.error);
    }
  });

  document.getElementById("btnSyncReset").addEventListener("click", () => {
    const ok = window.confirm("Kembalikan senarai perkataan/kategori kepada data ASAL (bundled) dan putuskan sambungan sync (termasuk sambungan Drive & emel utk sijil)? Kemajuan bintang murid TIDAK akan hilang.");
    if (!ok) return;
    SyncEngine.resetToDefault();
    document.getElementById("syncUrlInput").value = "";
    document.getElementById("driveFolderInput").value = "";
    document.getElementById("teacherEmailInput").value = "";
    refreshSyncStatus();
    refreshCertConfigStatus();
    profiles.forEach(pr => ensureCategoryProgress(pr));
    showToast("↩️ Data asal dipulihkan.");
  });

  document.getElementById("btnScoreSyncNow").addEventListener("click", async () => {
    const btn = document.getElementById("btnScoreSyncNow");
    const pending = SyncEngine.getScoreQueueLength();
    if (pending === 0) { showToast("Tiada markah dlm giliran — semua dah terkini."); return; }
    btn.disabled = true;
    const originalLabel = btn.textContent;
    btn.textContent = "⏳ Menghantar...";
    const result = await SyncEngine.flushScoreQueue();
    btn.disabled = false;
    btn.textContent = originalLabel;
    refreshScoreSyncStatus();
    if (result.ok) showToast(`✅ ${result.sent} markah berjaya dihantar!`);
    else showToast("⚠️ Hantar markah gagal — " + (result.error || result.reason));
  });

  document.getElementById("btnCertSettingsSave").addEventListener("click", () => {
    const emailVal = document.getElementById("teacherEmailInput").value.trim();
    if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      showToast("⚠️ Format emel tak sah — semak semula.");
      return;
    }
    SyncEngine.setDriveFolderLink(document.getElementById("driveFolderInput").value.trim());
    SyncEngine.setTeacherEmail(emailVal);
    SyncEngine.setSchoolName(document.getElementById("schoolNameInput").value.trim());
    SyncEngine.setProgramName(document.getElementById("programNameInput").value.trim());
    SyncEngine.setDistrictBanner(document.getElementById("districtBannerInput").value.trim());
    refreshCertConfigStatus();
    showToast("✅ Tetapan sijil disimpan.");
  });

  /* ============================ Pasang PWA (A2HS) ============================ */
  let deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.getElementById("installBanner").classList.add("show");
  });
  document.getElementById("btnInstall").addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById("installBanner").classList.remove("show");
  });
  window.addEventListener("appinstalled", () => {
    document.getElementById("installBanner").classList.remove("show");
  });

  /* ============================ Service worker ============================ */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => { /* gagal senyap - app tetap jalan online */ });
    });
  }

  /* ================================= Init ================================= */
  function init() {
    SyncEngine.initialLoad(); // cache (jika ada) diguna serta-merta; fetch rangkaian jalan di latar
    SyncEngine.flushScoreQueue(); // cuba hantar sebarang markah yg tertangguh drpd sesi lepas
    window.addEventListener("online", () => SyncEngine.flushScoreQueue());
    if (getCurrentProfile()) {
      goToMenu();
    } else {
      renderProfileList();
      showScreen("screen-profile");
    }
  }
  init();
})();
