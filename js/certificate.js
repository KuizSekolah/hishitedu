/**
 * BacaTulis Ceria — Certificate Engine
 * ----------------------------------------------------------------
 * Jana sijil (PDF) terus dlm pelayar guna Canvas + jsPDF (vendored
 * tempatan di js/vendor/jspdf.umd.min.js — tiada CDN, kekal offline).
 * Simpan ke Google Drive (jika dikonfigur) ialah langkah TAMBAHAN
 * selepas ni, bukan keperluan asas — sijil sentiasa boleh dijana &
 * dimuat turun tempatan walaupun tiada apa-apa disambungkan.
 *
 * Reka bentuk sengaja memisahkan `drawCertificate(ctx, ...)` (fungsi
 * lukisan TULEN, terima context + imej-logo yg SUDAH dimuatkan sbg
 * parameter) drpd `renderCertificate(...)` (pembungkus ASYNC yg muatkan
 * logo & cipta elemen <canvas> sebenar) — supaya lukisan boleh diuji dgn
 * context & imej tiruan (mock) dlm Node.js tanpa perlu enjin Canvas/Image
 * sebenar (lihat test/certificate.test.js).
 * ----------------------------------------------------------------
 */

const CertificateEngine = (() => {
  const CERT_WIDTH = 1600;
  const CERT_HEIGHT = 1131; // nisbah A4 landskap (~1.414:1)

  const NAVY = "#0B2A4A";
  const NAVY_LIGHT = "#12406B";
  const GOLD = "#C9A227";
  const GOLD_LIGHT = "#E9CE6B";
  const INK = "#1F2937";
  const MUTED = "#6B7280";

  const THEME = {
    his: { icon: "📖", moduleLabel: "MODUL HIS", skillLabel: "PENGUASAAN MEMBACA" },
    hit: { icon: "✏️", moduleLabel: "MODUL HIT", skillLabel: "PENGUASAAN MENULIS" }
  };

  /** roundRect kompatibel merentas pelayar lama (elak bergantung kpd
   *  ctx.roundRect() asli yg blm disokong semua context/mock). */
  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function drawRibbon(ctx, cx, y, text, width) {
    const h = 56;
    const x = cx - width / 2;
    const tail = 24;
    ctx.fillStyle = NAVY;
    roundRectPath(ctx, x, y, width, h, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - tail, y + h / 2);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + width, y);
    ctx.lineTo(x + width + tail, y + h / 2);
    ctx.lineTo(x + width, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, cx, y + h / 2 + 9);
  }

  function drawSeal(ctx, cx, cy, r) {
    const teeth = 20;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a1 = (i / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
      ctx.lineTo(cx + Math.cos(a2) * (r * 0.86), cy + Math.sin(a2) * (r * 0.86));
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = GOLD_LIGHT;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.font = Math.round(r * 0.85) + "px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("★", cx, cy + r * 0.3);
    ctx.fillStyle = NAVY_LIGHT;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.45, cy + r * 0.7);
    ctx.lineTo(cx - r * 0.16, cy + r * 1.65);
    ctx.lineTo(cx, cy + r * 1.25);
    ctx.lineTo(cx + r * 0.16, cy + r * 1.65);
    ctx.lineTo(cx + r * 0.45, cy + r * 0.7);
    ctx.closePath();
    ctx.fill();
  }

  /** Lukis 1 logo (imej yg SUDAH dimuatkan) muat/tengah dlm 1 zon, kekal
   *  nisbah aspek asal (contain, bukan stretch). Senyap diabaikan jika
   *  imej tiada (slot logo kosong). */
  function drawLogo(ctx, img, cx, cy, maxW, maxH) {
    if (!img || !img.width || !img.height) return;
    const scale = Math.min(maxW / img.width, maxH / img.height, 1.6);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  }

  /**
   * Fungsi TULEN — lukis sijil ke atas sebarang context 2D-serasi
   * (CanvasRenderingContext2D sebenar, atau objek tiruan utk ujian).
   * `data`: {
   *   studentName, certType('his'|'hit'), schoolName, dateStr,
   *   programName, districtBanner,
   *   logoLeftImg, logoCenterImg, logoRightImg (imej SUDAH dimuatkan / null)
   * }
   */
  function drawCertificate(ctx, width, height, data) {
    const theme = THEME[data.certType] || THEME.his;
    const cx = width / 2;

    ctx.fillStyle = "#FFFDF6";
    ctx.fillRect(0, 0, width, height);

    // sempadan berlapis (navy luar + emas dalam)
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 16;
    ctx.strokeRect(30, 30, width - 60, height - 60);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 5;
    ctx.strokeRect(56, 56, width - 112, height - 112);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(70, 70, width - 140, height - 140);

    // baris logo (3 slot: kiri, tengah, kanan) - senyap kosong jika x diisi
    const logoY = 165;
    drawLogo(ctx, data.logoLeftImg, width * 0.18, logoY, 220, 150);
    drawLogo(ctx, data.logoCenterImg, cx, logoY, 220, 150);
    drawLogo(ctx, data.logoRightImg, width * 0.82, logoY, 220, 150);

    // tajuk
    ctx.fillStyle = NAVY;
    ctx.font = "bold 60px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("SIJIL PENGIKTIRAFAN", cx, 300);

    if (data.programName) {
      ctx.fillStyle = "#B8860B";
      ctx.font = "bold 32px sans-serif";
      ctx.fillText(data.programName, cx, 345);
    }

    // pita peringkat/banner (opsyenal)
    let afterBannerY = 400;
    if (data.districtBanner) {
      drawRibbon(ctx, cx, 380, data.districtBanner, 560);
      afterBannerY = 480;
    }

    ctx.fillStyle = MUTED;
    ctx.font = "italic 30px Georgia, serif";
    ctx.fillText("Dengan ini diperakukan bahawa:", cx, afterBannerY);

    ctx.fillStyle = NAVY;
    ctx.font = "bold 70px Georgia, serif";
    ctx.fillText(data.studentName || "-", cx, afterBannerY + 95);

    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 300, afterBannerY + 122);
    ctx.lineTo(cx + 300, afterBannerY + 122);
    ctx.stroke();

    if (data.schoolName) {
      ctx.fillStyle = INK;
      ctx.font = "28px sans-serif";
      ctx.fillText(data.schoolName, cx, afterBannerY + 165);
    }

    ctx.fillStyle = MUTED;
    ctx.font = "28px sans-serif";
    ctx.fillText("Telah berjaya menyempurnakan dan menguasai kemahiran asas melalui:", cx, afterBannerY + 225);

    // baris modul (SATU sahaja - ikut jenis sijil ni)
    const rowY = afterBannerY + 275;
    ctx.font = "54px sans-serif";
    ctx.fillText(theme.icon, cx - 260, rowY + 18);
    ctx.fillStyle = NAVY;
    ctx.font = "bold 34px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(theme.moduleLabel + " —", cx - 200, rowY + 10);

    const badgeText = theme.skillLabel;
    ctx.font = "bold 26px sans-serif";
    const badgeW = ctx.measureText(badgeText).width + 56;
    const badgeX = cx + 40;
    ctx.fillStyle = NAVY;
    roundRectPath(ctx, badgeX, rowY - 32, badgeW, 56, 12);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(badgeText, badgeX + badgeW / 2, rowY + 6);

    // tarikh
    ctx.fillStyle = MUTED;
    ctx.font = "26px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tarikh: " + (data.dateStr || ""), cx, height - 165);

    // garisan tandatangan
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + 60, height - 105);
    ctx.lineTo(cx + 460, height - 105);
    ctx.stroke();
    ctx.font = "24px sans-serif";
    ctx.fillText("Guru Kelas", cx + 260, height - 72);

    // pingat emas hiasan (sudut kiri bawah)
    drawSeal(ctx, 165, height - 190, 78);

    return true;
  }

  /** Muatkan 1 imej drpd data-URI, pulangkan null (bkn throw) kalau kosong
   *  / gagal / timeout - supaya slot logo yg x diisi/rosak senyap
   *  diabaikan drpd menggagalkan keseluruhan penjanaan sijil. */
  function loadImage(dataUri) {
    if (!dataUri) return Promise.resolve(null);
    return new Promise(resolve => {
      const img = new Image();
      let done = false;
      const finish = result => { if (!done) { done = true; resolve(result); } };
      img.onload = () => finish(img);
      img.onerror = () => finish(null);
      img.src = dataUri;
      setTimeout(() => finish(null), 3000); // pengaman - elak Promise tergantung
    });
  }

  /** Cipta elemen <canvas> sebenar, muatkan logo (jika ada), & lukis sijil. */
  async function renderCertificate(data) {
    const canvas = document.createElement("canvas");
    canvas.width = CERT_WIDTH;
    canvas.height = CERT_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null; // pelayar tak sokong Canvas 2D - amat jarang berlaku

    const [logoLeftImg, logoCenterImg, logoRightImg] = await Promise.all([
      loadImage(data.logoLeft), loadImage(data.logoCenter), loadImage(data.logoRight)
    ]);

    drawCertificate(ctx, CERT_WIDTH, CERT_HEIGHT, Object.assign({}, data, {
      logoLeftImg, logoCenterImg, logoRightImg
    }));
    return canvas;
  }

  function canvasToPdf(canvas) {
    const { jsPDF } = window.jspdf;
    const imgData = canvas.toDataURL("image/jpeg", 0.95);
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [canvas.width, canvas.height] });
    pdf.addImage(imgData, "JPEG", 0, 0, canvas.width, canvas.height);
    return pdf;
  }

  /** Muat turun terus sbg fail PDF (tiada rangkaian diperlukan). */
  function downloadPdf(canvas, filename) {
    const pdf = canvasToPdf(canvas);
    pdf.save(filename);
  }

  /** Pulangkan data base64 PDF mentah (tanpa prefix data-URL) utk dihantar ke Apps Script. */
  function pdfToBase64(canvas) {
    const pdf = canvasToPdf(canvas);
    const dataUri = pdf.output("datauristring");
    return dataUri.split(",")[1] || "";
  }

  function certLabel(certType) {
    const t = THEME[certType] || THEME.his;
    return t.moduleLabel + " — " + t.skillLabel;
  }

  return {
    drawCertificate, renderCertificate, loadImage,
    canvasToPdf, downloadPdf, pdfToBase64, certLabel,
    CERT_WIDTH, CERT_HEIGHT
  };
})();

if (typeof window !== "undefined") window.CertificateEngine = CertificateEngine;
if (typeof module !== "undefined") module.exports = { CertificateEngine };
