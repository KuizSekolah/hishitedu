/**
 * BacaTulis Ceria — Audio Engine
 * - Text-to-speech sebutan suku kata (guna Web Speech API)
 * - Kesan bunyi (betul / salah / menang) guna Web Audio API (tiada fail luar,
 *   supaya berfungsi offline sepenuhnya selepas app di-cache oleh service worker)
 */

const AudioEngine = (() => {
  let muted = false;
  let voicesCache = [];
  let audioCtx = null;

  function ensureCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  // --- Suara TTS: cuba cari suara Bahasa Melayu / Indonesia dahulu ---
  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    voicesCache = window.speechSynthesis.getVoices();
  }
  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }

  function pickVoice() {
    if (!voicesCache.length) refreshVoices();
    return (
      voicesCache.find(v => v.lang && v.lang.toLowerCase().startsWith("ms")) ||
      voicesCache.find(v => v.lang && v.lang.toLowerCase().startsWith("id")) ||
      voicesCache.find(v => v.lang && v.lang.toLowerCase().startsWith("en")) ||
      voicesCache[0] ||
      null
    );
  }

  function hasSpeech() {
    return "speechSynthesis" in window;
  }

  function speakOne(text, { rate = 0.85, pitch = 1.05 } = {}) {
    return new Promise(resolve => {
      if (muted || !hasSpeech() || !text) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      const v = pickVoice();
      if (v) {
        u.voice = v;
        u.lang = v.lang;
      } else {
        u.lang = "ms-MY";
      }
      u.rate = rate;
      u.pitch = pitch;
      u.onend = resolve;
      u.onerror = resolve;
      window.speechSynthesis.speak(u);
    });
  }

  /**
   * Sebut suku kata satu-satu, kemudian sebut perkataan penuh.
   * Contoh: syllables=["na","si"], word="nasi" => "na" ... "si" ... "nasi"
   */
  async function speakSyllables(syllables, word) {
    if (muted || !hasSpeech()) return;
    window.speechSynthesis.cancel();
    for (const syl of syllables) {
      await speakOne(syl, { rate: 0.7, pitch: 1.15 });
      await wait(120);
    }
    await wait(150);
    await speakOne(word, { rate: 0.85, pitch: 1.05 });
  }

  async function speakText(text) {
    if (muted || !hasSpeech()) return;
    window.speechSynthesis.cancel();
    await speakOne(text, { rate: 0.82, pitch: 1.0 });
  }

  function wait(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  // --- Kesan bunyi (oscillator, tiada fail luar) ---
  function tone(freq, startTime, duration, type = "sine", gainPeak = 0.18) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playCorrect() {
    if (muted) return;
    const ctx = ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(523.25, t, 0.12, "sine"); // C5
    tone(659.25, t + 0.1, 0.16, "sine"); // E5
    tone(783.99, t + 0.2, 0.22, "sine"); // G5
  }

  function playWrong() {
    if (muted) return;
    const ctx = ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(200, t, 0.18, "sawtooth", 0.12);
    tone(150, t + 0.12, 0.22, "sawtooth", 0.12);
  }

  function playTap() {
    if (muted) return;
    const ctx = ensureCtx();
    if (!ctx) return;
    tone(880, ctx.currentTime, 0.05, "square", 0.05);
  }

  function playLevelComplete() {
    if (muted) return;
    const ctx = ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(f, t + i * 0.14, 0.28, "triangle", 0.16);
    });
  }

  function setMuted(v) {
    muted = v;
    if (v && hasSpeech()) window.speechSynthesis.cancel();
  }

  function isMuted() {
    return muted;
  }

  return {
    speakSyllables,
    speakText,
    playCorrect,
    playWrong,
    playTap,
    playLevelComplete,
    setMuted,
    isMuted,
    hasSpeech
  };
})();

if (typeof window !== "undefined") {
  window.AudioEngine = AudioEngine;
}
