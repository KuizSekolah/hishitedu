/**
 * BacaTulis Ceria — Word Bank
 * Disusun berdasarkan kategori suku kata modul HIS (Hafal Ingat Sebut)
 * dan HIT (Hafal Ingat Tulis) — SK Tualang Pokok Sena.
 *
 * Setiap kategori ada:
 *  - label: nama kategori (dipaparkan pada skrin)
 *  - pattern: corak suku kata (untuk papar kecil)
 *  - color: warna tema kategori
 *  - words: senarai objek { word, syllables[], emoji }
 *  - sentences: ayat pendek untuk sesi "Baca Ayat" (bonus HIS)
 */

const WORD_BANK = {
  kvkv: {
    label: "KV + KV",
    pattern: "ba + ca",
    color: "#F6A821",
    words: [
      { word: "nasi", syllables: ["na", "si"], emoji: "🍚" },
      { word: "mata", syllables: ["ma", "ta"], emoji: "👁️" },
      { word: "jala", syllables: ["ja", "la"], emoji: "🥅" },
      { word: "raga", syllables: ["ra", "ga"], emoji: "🧺" },
      { word: "bapa", syllables: ["ba", "pa"], emoji: "👨" },
      { word: "kaki", syllables: ["ka", "ki"], emoji: "🦵" },
      { word: "bata", syllables: ["ba", "ta"], emoji: "🧱" },
      { word: "jari", syllables: ["ja", "ri"], emoji: "👆" },
      { word: "raja", syllables: ["ra", "ja"], emoji: "🤴" },
      { word: "tali", syllables: ["ta", "li"], emoji: "🪢" }
    ],
    sentences: ["Ini nasi bapa.", "Raja pakai tali.", "Bapa cari raga."]
  },

  kvk: {
    label: "KVK",
    pattern: "bot",
    color: "#2A9DB8",
    words: [
      { word: "bot", syllables: ["bot"], emoji: "🚤" },
      { word: "pin", syllables: ["pin"], emoji: "📌" },
      { word: "cat", syllables: ["cat"], emoji: "🎨" },
      { word: "van", syllables: ["van"], emoji: "🚐" },
      { word: "kek", syllables: ["kek"], emoji: "🎂" },
      { word: "tin", syllables: ["tin"], emoji: "🥫" },
      { word: "beg", syllables: ["beg"], emoji: "🎒" },
      { word: "jam", syllables: ["jam"], emoji: "⌚" },
      { word: "bom", syllables: ["bom"], emoji: "💣" },
      { word: "mop", syllables: ["mop"], emoji: "🧹" }
    ],
    sentences: ["Ini bot bapa.", "Beg itu ada pin.", "Cat dalam tin."]
  },

  vkv: {
    label: "V + KV",
    pattern: "i + bu",
    color: "#4CAF7D",
    words: [
      { word: "ibu", syllables: ["i", "bu"], emoji: "👩" },
      { word: "api", syllables: ["a", "pi"], emoji: "🔥" },
      { word: "ubi", syllables: ["u", "bi"], emoji: "🍠" },
      { word: "aki", syllables: ["a", "ki"], emoji: "🔋" },
      { word: "emu", syllables: ["e", "mu"], emoji: "🦤" },
      { word: "eja", syllables: ["e", "ja"], emoji: "✍️" }
    ],
    sentences: ["Ibu bakar api.", "Ibu makan ubi.", "Aki ada di kereta."]
  },

  vkvk: {
    label: "V + KVK",
    pattern: "a + dik",
    color: "#E85D75",
    words: [
      { word: "ubat", syllables: ["u", "bat"], emoji: "💊" },
      { word: "adik", syllables: ["a", "dik"], emoji: "👶" },
      { word: "awan", syllables: ["a", "wan"], emoji: "☁️" },
      { word: "ulat", syllables: ["u", "lat"], emoji: "🐛" },
      { word: "otak", syllables: ["o", "tak"], emoji: "🧠" },
      { word: "emas", syllables: ["e", "mas"], emoji: "🪙" },
      { word: "ayam", syllables: ["a", "yam"], emoji: "🐔" },
      { word: "itik", syllables: ["i", "tik"], emoji: "🦆" },
      { word: "epal", syllables: ["e", "pal"], emoji: "🍎" },
      { word: "otot", syllables: ["o", "tot"], emoji: "💪" }
    ],
    sentences: ["Adik makan epal.", "Ayam kejar itik.", "Ubat itu untuk otot."]
  },

  kvkvkv: {
    label: "KV+KV+KV",
    pattern: "ke + re + ta",
    color: "#9B5DE5",
    words: [
      { word: "kereta", syllables: ["ke", "re", "ta"], emoji: "🚗" },
      { word: "pijama", syllables: ["pi", "ja", "ma"], emoji: "😴" },
      { word: "kerusi", syllables: ["ke", "ru", "si"], emoji: "🪑" },
      { word: "celana", syllables: ["ce", "la", "na"], emoji: "👖" },
      { word: "boneka", syllables: ["bo", "ne", "ka"], emoji: "🧸" },
      { word: "gorila", syllables: ["go", "ri", "la"], emoji: "🦍" },
      { word: "kurita", syllables: ["ku", "ri", "ta"], emoji: "🐙" },
      { word: "telaga", syllables: ["te", "la", "ga"], emoji: "🪣" },
      { word: "kelapa", syllables: ["ke", "la", "pa"], emoji: "🥥" },
      { word: "tomato", syllables: ["to", "ma", "to"], emoji: "🍅" }
    ],
    sentences: ["Kerusi itu ada boneka.", "Gorila suka tomato.", "Kelapa itu di kereta."]
  },

  kvkkv: {
    label: "KVK + KV",
    pattern: "cam + ca",
    color: "#F26430",
    words: [
      { word: "camca", syllables: ["cam", "ca"], emoji: "🥄" },
      { word: "bendi", syllables: ["ben", "di"], emoji: "🫛" },
      { word: "timba", syllables: ["tim", "ba"], emoji: "🪣" },
      { word: "lembu", syllables: ["lem", "bu"], emoji: "🐄" },
      { word: "jambu", syllables: ["jam", "bu"], emoji: "🍐" },
      { word: "bomba", syllables: ["bom", "ba"], emoji: "🚒" },
      { word: "kunci", syllables: ["kun", "ci"], emoji: "🔑" },
      { word: "garpu", syllables: ["gar", "pu"], emoji: "🍴" },
      { word: "lampu", syllables: ["lam", "pu"], emoji: "💡" },
      { word: "mandi", syllables: ["man", "di"], emoji: "🛁" }
    ],
    sentences: ["Lembu minum di timba.", "Kunci itu di dalam beg.", "Bomba guna lampu."]
  },

  kvkvk: {
    label: "KV + KVK",
    pattern: "le + bah",
    color: "#00A896",
    words: [
      { word: "lebah", syllables: ["le", "bah"], emoji: "🐝" },
      { word: "kubis", syllables: ["ku", "bis"], emoji: "🥬" },
      { word: "gajah", syllables: ["ga", "jah"], emoji: "🐘" },
      { word: "hujan", syllables: ["hu", "jan"], emoji: "🌧️" },
      { word: "kapak", syllables: ["ka", "pak"], emoji: "🪓" },
      { word: "kapal", syllables: ["ka", "pal"], emoji: "🚢" },
      { word: "siput", syllables: ["si", "put"], emoji: "🐌" },
      { word: "katak", syllables: ["ka", "tak"], emoji: "🐸" },
      { word: "katil", syllables: ["ka", "til"], emoji: "🛏️" },
      { word: "cerek", syllables: ["ce", "rek"], emoji: "🫖" }
    ],
    sentences: ["Gajah suka hujan.", "Lebah hinggap di bunga.", "Kapal itu besar."]
  },

  kvkkvk: {
    label: "KVK + KVK",
    pattern: "cer + min",
    color: "#5B6ABF",
    words: [
      { word: "cermin", syllables: ["cer", "min"], emoji: "🪞" },
      { word: "kaktus", syllables: ["kak", "tus"], emoji: "🌵" },
      { word: "kertas", syllables: ["ker", "tas"], emoji: "📄" },
      { word: "coklat", syllables: ["cok", "lat"], emoji: "🍫" },
      { word: "tanduk", syllables: ["tan", "duk"], emoji: "🐐" },
      { word: "pensel", syllables: ["pen", "sel"], emoji: "✏️" },
      { word: "bantal", syllables: ["ban", "tal"], emoji: "🛏️" },
      { word: "cincin", syllables: ["cin", "cin"], emoji: "💍" },
      { word: "biskut", syllables: ["bis", "kut"], emoji: "🍪" },
      { word: "sampan", syllables: ["sam", "pan"], emoji: "⛵" }
    ],
    sentences: ["Cermin itu cantik.", "Kaktus ada di tingkap.", "Coklat itu manis."]
  },

  ng: {
    label: "Suku Kata Tertutup 'NG'",
    pattern: "bu + rung",
    color: "#D6A419",
    words: [
      { word: "lesung", syllables: ["le", "sung"], emoji: "🥣" },
      { word: "butang", syllables: ["bu", "tang"], emoji: "🔘" },
      { word: "payung", syllables: ["pa", "yung"], emoji: "☂️" },
      { word: "kucing", syllables: ["ku", "cing"], emoji: "🐱" },
      { word: "kerang", syllables: ["ke", "rang"], emoji: "🐚" },
      { word: "burung", syllables: ["bu", "rung"], emoji: "🐦" },
      { word: "hidung", syllables: ["hi", "dung"], emoji: "👃" },
      { word: "tulang", syllables: ["tu", "lang"], emoji: "🦴" },
      { word: "pisang", syllables: ["pi", "sang"], emoji: "🍌" },
      { word: "kilang", syllables: ["ki", "lang"], emoji: "🏭" }
    ],
    sentences: ["Kucing suka ikan.", "Burung itu di pokok.", "Adik makan pisang."]
  }
};

// Urutan paparan kategori (dari mudah ke sukar, ikut turutan modul)
const CATEGORY_ORDER = [
  "kvkv", "kvk", "vkv", "vkvk",
  "kvkvkv", "kvkkv", "kvkvk", "kvkkvk", "ng"
];

/**
 * Salinan "asal" (deep copy) diambil SEBELUM apa-apa mutation berlaku.
 * WORD_BANK & CATEGORY_ORDER di atas boleh ditulis-ganti semasa runtime oleh
 * SyncEngine (lihat js/sync.js) apabila admin sambungkan sumber data luar
 * (cth. Google Sheets). DEFAULT_* ni kekal sebagai bahan sandaran (fallback)
 * — digunakan bila offline/belum sync, atau bila admin tekan "Reset ke Asal".
 */
const DEFAULT_WORD_BANK = JSON.parse(JSON.stringify(WORD_BANK));
const DEFAULT_CATEGORY_ORDER = CATEGORY_ORDER.slice();

if (typeof window !== "undefined") {
  window.WORD_BANK = WORD_BANK;
  window.CATEGORY_ORDER = CATEGORY_ORDER;
  window.DEFAULT_WORD_BANK = DEFAULT_WORD_BANK;
  window.DEFAULT_CATEGORY_ORDER = DEFAULT_CATEGORY_ORDER;
}
if (typeof module !== "undefined") {
  module.exports = { WORD_BANK, CATEGORY_ORDER, DEFAULT_WORD_BANK, DEFAULT_CATEGORY_ORDER };
}
