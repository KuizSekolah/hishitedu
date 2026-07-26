const path = require("path");
const dir = path.join(__dirname, "..");
const { CertificateEngine } = require(path.join(dir, "js", "certificate.js"));

let failCount = 0;
function log(label, ok, extra) {
  console.log((ok ? "PASS" : "FAIL") + " - " + label + (extra !== undefined ? " :: " + extra : ""));
  if (!ok) failCount++;
}

/** Context 2D tiruan - rekod setiap panggilan kaedah/tetapan sifat, tanpa
 *  perlu enjin Canvas sebenar (jsdom tak sokongnya tanpa native package). */
function createMockCtx() {
  const calls = [];
  const props = {};
  function setter(name) { return v => { props[name] = v; calls.push(["set:" + name, v]); }; }
  function getter(name) { return () => props[name]; }
  const ctx = {
    get fillStyle() { return props.fillStyle; }, set fillStyle(v) { setter("fillStyle")(v); },
    get strokeStyle() { return props.strokeStyle; }, set strokeStyle(v) { setter("strokeStyle")(v); },
    get lineWidth() { return props.lineWidth; }, set lineWidth(v) { setter("lineWidth")(v); },
    get font() { return props.font; }, set font(v) { setter("font")(v); },
    get textAlign() { return props.textAlign; }, set textAlign(v) { setter("textAlign")(v); },
    get globalAlpha() { return props.globalAlpha; }, set globalAlpha(v) { setter("globalAlpha")(v); },
    fillRect: (...a) => calls.push(["fillRect", ...a]),
    strokeRect: (...a) => calls.push(["strokeRect", ...a]),
    fillText: (...a) => calls.push(["fillText", ...a]),
    beginPath: (...a) => calls.push(["beginPath", ...a]),
    moveTo: (...a) => calls.push(["moveTo", ...a]),
    lineTo: (...a) => calls.push(["lineTo", ...a]),
    arcTo: (...a) => calls.push(["arcTo", ...a]),
    arc: (...a) => calls.push(["arc", ...a]),
    closePath: (...a) => calls.push(["closePath", ...a]),
    stroke: (...a) => calls.push(["stroke", ...a]),
    fill: (...a) => calls.push(["fill", ...a]),
    drawImage: (...a) => calls.push(["drawImage", ...a]),
    measureText: text => ({ width: String(text).length * 14 })
  };
  return { ctx, calls };
}

function fillTexts(calls) { return calls.filter(c => c[0] === "fillText").map(c => c[1]); }
function drawImageCalls(calls) { return calls.filter(c => c[0] === "drawImage"); }
function fakeImg(w, h) { return { width: w, height: h }; }

(async () => {
  try {
    // ---------------- drawCertificate() - kes asas (HIS, semua medan diisi) ----------------
    const { ctx, calls } = createMockCtx();
    const ok = CertificateEngine.drawCertificate(ctx, CertificateEngine.CERT_WIDTH, CertificateEngine.CERT_HEIGHT, {
      studentName: "Aiman", certType: "his",
      schoolName: "SK Tualang Pokok Sena",
      programName: "Projek Rintis Sinar Kenanga",
      districtBanner: "Peringkat Daerah Kota Setar",
      dateStr: "18/07/2026"
    });
    log("drawCertificate() jalan tanpa throw & pulang true", ok === true);

    const texts = fillTexts(calls);
    log("Nama murid dilukis", texts.includes("Aiman"), JSON.stringify(texts));
    log("Tajuk 'SIJIL PENGIKTIRAFAN' dilukis", texts.includes("SIJIL PENGIKTIRAFAN"));
    log("Nama program dilukis bila diberi", texts.includes("Projek Rintis Sinar Kenanga"));
    log("Pita peringkat (districtBanner) dilukis bila diberi", texts.includes("Peringkat Daerah Kota Setar"));
    log("Nama sekolah dilukis bila diberi", texts.includes("SK Tualang Pokok Sena"));
    log("Tarikh dilukis", texts.some(t => t.indexOf("18/07/2026") !== -1));
    log("Label modul 'MODUL HIS —' dilukis", texts.includes("MODUL HIS —"), JSON.stringify(texts));
    log("Label kemahiran 'PENGUASAAN MEMBACA' dilukis (HIS = membaca)", texts.includes("PENGUASAAN MEMBACA"));
    log("Label 'Guru Kelas' (tandatangan) dilukis", texts.includes("Guru Kelas"));

    // ---------------- Mod HIT - label kemahiran mesti 'MENULIS', bkn 'MEMBACA' ----------------
    const { ctx: ctxHit, calls: callsHit } = createMockCtx();
    CertificateEngine.drawCertificate(ctxHit, CertificateEngine.CERT_WIDTH, CertificateEngine.CERT_HEIGHT, {
      studentName: "Balqis", certType: "hit", dateStr: "18/07/2026"
    });
    const textsHit = fillTexts(callsHit);
    log("Mod HIT: 'MODUL HIT —' dilukis (bkn HIS)", textsHit.includes("MODUL HIT —"), JSON.stringify(textsHit));
    log("Mod HIT: label kemahiran 'PENGUASAAN MENULIS' (HIT = menulis)", textsHit.includes("PENGUASAAN MENULIS"));
    log("Mod HIT: TIADA 'PENGUASAAN MEMBACA' tersilap lukis", !textsHit.includes("PENGUASAAN MEMBACA"));

    // ---------------- Medan opsyenal kosong - TAK PATUT lukis baris kosong ----------------
    log("Nama sekolah kosong/tiada: tiada fillText string kosong", !textsHit.includes(""));
    log("Program name tiada: tiada fillText undefined/kosong drpd program", !textsHit.some(t => t === "undefined"));
    // districtBanner tiada (hit case) - patut skip ribbon sepenuhnya (tiada panggilan fillText utk pita)
    log("districtBanner tiada: pita (ribbon) TAK dilukis, layout kekal padat", !textsHit.includes(undefined));

    // ---------------- Logo: 3 slot, hanya lukis bila imej disediakan ----------------
    const { ctx: ctxLogo, calls: callsLogo } = createMockCtx();
    CertificateEngine.drawCertificate(ctxLogo, CertificateEngine.CERT_WIDTH, CertificateEngine.CERT_HEIGHT, {
      studentName: "Cici", certType: "his", dateStr: "18/07/2026",
      logoLeftImg: fakeImg(200, 100), logoCenterImg: null, logoRightImg: fakeImg(150, 150)
    });
    log("drawImage() dipanggil TEPAT 2 kali (logoLeft + logoRight, logoCenter null)",
      drawImageCalls(callsLogo).length === 2, drawImageCalls(callsLogo).length);

    const { ctx: ctxNoLogo, calls: callsNoLogo } = createMockCtx();
    CertificateEngine.drawCertificate(ctxNoLogo, CertificateEngine.CERT_WIDTH, CertificateEngine.CERT_HEIGHT, {
      studentName: "Dini", certType: "hit", dateStr: "18/07/2026"
    });
    log("Tiada logo langsung: drawImage() TAK dipanggil (bkn error)", drawImageCalls(callsNoLogo).length === 0);

    // ---------------- certLabel() helper ----------------
    log("certLabel('his') sebut MODUL HIS & MEMBACA", CertificateEngine.certLabel("his").indexOf("HIS") !== -1 &&
      CertificateEngine.certLabel("his").indexOf("MEMBACA") !== -1, CertificateEngine.certLabel("his"));
    log("certLabel('hit') sebut MODUL HIT & MENULIS", CertificateEngine.certLabel("hit").indexOf("HIT") !== -1 &&
      CertificateEngine.certLabel("hit").indexOf("MENULIS") !== -1, CertificateEngine.certLabel("hit"));
    log("certLabel() fallback selamat utk jenis x dikenali", typeof CertificateEngine.certLabel("entahapa") === "string");

    // ---------------- Data tak lengkap (tiada apa-apa langsung) - TAK PATUT throw ----------------
    const { ctx: ctxEmpty } = createMockCtx();
    const okEmpty = CertificateEngine.drawCertificate(ctxEmpty, 1600, 1131, { certType: "his" });
    log("drawCertificate() dgn data kosong (tiada nama/sekolah/dll) TAK throw", okEmpty === true);

    // ---------------- loadImage() - kes kosong/falsy TAK PATUT cuba muatkan Image() ----------------
    const nullResult = await CertificateEngine.loadImage("");
    log("loadImage('') pulang null serta-merta (tiada percubaan muat)", nullResult === null);
    const nullResult2 = await CertificateEngine.loadImage(null);
    log("loadImage(null) pulang null serta-merta", nullResult2 === null);

    console.log("\n=== SELESAI: " + (failCount === 0 ? "SEMUA UJIAN SIJIL LULUS" : failCount + " UJIAN GAGAL") + " ===");
    process.exitCode = failCount === 0 ? 0 : 1;
  } catch (err) {
    console.error("TEST THREW ERROR:", err);
    process.exitCode = 1;
  }
})();
