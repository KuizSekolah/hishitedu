# BacaTulis Ceria — HIS & HIT

PWA (Progressive Web App) untuk berlatih **membaca** (HIS — Hafal Ingat Sebut)
dan **menulis/mengeja** (HIT — Hafal Ingat Tulis) suku kata Bahasa Melayu,
disesuaikan daripada modul HIS & HIT SK Tualang Pokok Sena. Dibina untuk
murid pemulihan/LINUS tahap awal, sesuai untuk desktop dan mobile.

## Apa yang ada dalam app ni

**HIS · Sebut & Padan** — perkataan dipaparkan sebagai kad suku kata
berwarna (cth. `na` + `si`). Tekan 🔊 untuk dengar sebutan suku-kata demi
suku-kata (Na... Si... Nasi), kemudian padankan dengan gambar yang betul
daripada 4 pilihan. Ada bonus "Baca Ayat" selepas setiap round.

**HIT · Eja & Tulis** — diberi gambar, murid sama ada (a) menyusun cip
suku kata mengikut urutan yang betul, atau (b) memilih huruf yang hilang
untuk melengkapkan ejaan. Kedua-dua mekanik silih berganti secara rawak.

Kedua-dua permainan merangkumi **9 kategori corak suku kata** ikut modul asal:
KV+KV, KVK, V+KV, V+KVK, KV+KV+KV, KVK+KV, KV+KVK, KVK+KVK, dan Suku Kata
Tertutup 'NG' — jumlah 86 patah perkataan (data lalai/bundled).

Ciri lain: profil pelbagai murid (kongsi 1 peranti), bintang & kemajuan per
kategori, **kunci peringkat (level lock)**, **sync data luar via Google
Sheets**, bunyi kesan (betul/salah/menang) dan suara TTS — semua bunyi
dijana terus dalam pelayar (tiada fail audio luar, jadi kekal ringan &
offline-first).

## 🔒 Kunci Peringkat (Level Lock)

Secara lalai, murid **kena selesaikan kategori semasa (dapat ≥1 bintang)
dahulu** sebelum kategori seterusnya terbuka — berasingan ikut mod (progress
HIS dan HIT dikira berasingan; selesaikan KV+KV dlm HIS tak buka KVK dlm HIT,
kedua-dua mod ada tangga sendiri).

Nak matikan (bagi guru yg nak murid tertentu terus ke kategori tertentu
tanpa grind dari awal): **Tetapan → 🔒 Kunci Peringkat → OFF**. Semua
kategori terbuka serta-merta. Boleh hidupkan balik bila-bila masa.

## 🗑️ Padam Akaun (Delete Account)

Tiada akaun/server sebenar dlm app ni — "akaun" = profil tempatan
(localStorage) pada peranti tersebut. Dua cara padam:

- **Tetapan → ⚠️ Zon Bahaya → 🗑️ Padam Akaun Ini** — padam profil yang
  SEDANG aktif, terus pulang ke skrin pilih profil.
- **Skrin pilih profil → ikon 🗑️ sebelah mana-mana profil** — padam
  profil TERTENTU tanpa perlu masuk ke dalamnya dulu (senang kalau guru
  nak cleanup beberapa profil lama sekaligus).

Kedua-dua cara minta pengesahan (confirm) dahulu, dan tindakan **KEKAL**
— semua kemajuan/bintang profil itu hilang serta-merta dari peranti.
Profil lain langsung tidak terjejas. Kalau ada markah profil itu yang
masih dlm giliran (belum sempat sync ke Google Sheet), rekod tu turut
dibuang (tak akan terhantar lepas profil dah tiada).

## 🔗 Konfigurasi Kandungan Guna Google Sheets (Admin)

App ni **BUKAN statik** — kau boleh sambungkan Google Sheet sbg sumber
soalan/perkataan, supaya kemaskini kandungan (tambah perkataan, tukar
kategori, dll) berlaku SERTA-MERTA pada semua peranti murid, tanpa perlu
sentuh kod atau deploy semula app.

**Kenapa Google Sheets + Apps Script** (berbanding Firebase/Supabase/dll):
cikgu dah biasa guna Sheets, 100% percuma, tiada server nak jaga, dan Apps
Script boleh publish jadi JSON API dgn 5 minit klik — tak perlu faham
konsep backend/database sekalipun.

### Langkah 1 — Cipta Google Sheet & import data starter

1. Pergi ke [sheets.google.com](https://sheets.google.com) → Blank
   spreadsheet. Namakan cth. "BacaTulis Ceria - Data".
2. Untuk setiap 3 fail dalam folder `google-apps-script/` yang disertakan
   (`categories.csv`, `words.csv`, `sentences.csv`):
   - **File → Import → Upload** → pilih fail csv tersebut
   - Import location: **"Insert new sheet"**
   - Import
3. Selepas 3 kali import, kau akan ada 3 tab. **Namakan semula tab** kepada
   tepat: `Categories`, `Words`, `Sentences` (klik-kanan tab → Rename).
   (Case tak kisah sangat — skrip cari case-insensitive — tapi elok ikut
   nama ni supaya senang rujuk.)
4. Data starter ni **sama persis** dengan 86 perkataan yg dah ada dlm app,
   jadi kau boleh terus edit/tambah dari sini tanpa mula dari kosong.

**Format lajur** (kalau nak tambah baris baharu secara manual):

| Sheet | Lajur | Contoh |
|---|---|---|
| Categories | `key, label, pattern, color` | `kvkv, KV + KV, ba + ca, #F6A821` |
| Words | `category, word, syllables, emoji` | `kvkv, nasi, na-si, 🍚` |
| Sentences | `category, sentence` | `kvkv, Ini nasi bapa.` |

Nota penting:
- Lajur **`syllables`** dipisah tanda **sengkang `-`** (cth. `cer-min` utk
  "cermin"). Ejaan penuh (tanpa `-`) MESTI padan bila digabung.
- `key` dalam Categories tu **id ringkas** (huruf kecil, tiada ruang) — ini
  yang menghubungkan Words/Sentences ke kategori yang betul.
- **Susunan baris dlm Categories = susunan paparan** dalam app (baris
  paling atas = kategori pertama/termudah).
- Nak tambah kategori ke-10, ke-11 dst? Just tambah baris baharu dalam
  Categories + Words — app terus terima, tak terhad kepada 9 asal.

### Langkah 2 — Publish sebagai Apps Script Web App

1. Dalam Google Sheet tu: **Extensions → Apps Script**.
2. Padam kod contoh (`function myFunction(){}`) yang ada.
3. Buka fail `google-apps-script/Code.gs` (disertakan dlm package ni),
   copy SEMUA kandungannya, paste ke editor Apps Script.
4. Save (ikon disket / Ctrl+S). Namakan projek cth. "BacaTulis Ceria API".
5. **Deploy → New deployment**:
   - Klik ikon gear ⚙️ sebelah "Select type" → pilih **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone** *(wajib — bukan "Anyone with Google
     account", sebab app fetch tanpa login)*
   - **Deploy**
6. Google akan minta kebenaran (Authorize access) — klik **Advanced** →
   **Go to [nama projek] (unsafe)** → Allow. Ni normal untuk skrip yang
   kau tulis/miliki sendiri, bukan amaran keselamatan sebenar.
7. Salin **Web app URL** yang diberi (bentuk:
   `https://script.google.com/macros/s/AKfycb.../exec`).

### Langkah 3 — Sambungkan dalam app

1. Buka BacaTulis Ceria → **⚙️ Tetapan** → tatal ke "🔗 Segerak Data (Admin)".
2. Tampal URL tadi dalam ruangan **URL Apps Script**.
3. Tekan **🔄 Simpan & Sync Sekarang**.
4. Kalau berjaya: status tukar jadi "✅ Terakhir disegerakkan: [tarikh]".
   Kalau gagal: mesej ralat jelas dipaparkan (cth. "helaian tidak
   dijumpai", atau ejaan suku kata tak padan) — betulkan dalam Sheet,
   tekan Sync semula.

Lepas ni, **setiap kali kau edit data dalam Sheet, cuma perlu buka semula
app / tekan "Sync Sekarang"** — TAKYAH deploy semula Apps Script. Deploy
semula (Deploy → Manage deployments → Edit → New version) hanya perlu
kalau kau ubah **kod** `Code.gs` itu sendiri.

**Offline-safe:** data yang berjaya disync di-cache dalam peranti — jadi
walaupun murid main offline, app guna versi terkini yang pernah disync
(bukan reset ke data asal). Kalau nak kembali guna data bundled asal &
putuskan sync, tekan **↩️ Reset ke Data Asal** dalam skrin yang sama.

### Troubleshooting sync

- **"Sync gagal" dgn ralat CORS/network** dlm console pelayar: pastikan
  deployment access ialah **Anyone** (bukan terhad), dan URL berakhir
  dgn `/exec` (bukan `/dev`).
- **"Helaian tidak dijumpai"**: semak nama tab betul-betul `Categories`
  dan `Words` (Sentences opsyenal).
- **"Suku kata tak sepadan"**: semak lajur `syllables` — mesti sengkang
  `-` antara suku kata, dan bila digabung mesti sama ejaan dgn lajur
  `word`.
- Data lama masih papar lepas edit Sheet? Tekan **Sync Sekarang** manual
  sekali (app tak auto-refresh sepanjang sesi bermain, hanya semasa app
  dibuka/reload atau butang Sync ditekan).

## 📊 Rekod Markah ke Google Sheet (Guru Pantau Prestasi)

Arah **sebaliknya** drpd konfigurasi kandungan di atas: setiap kali murid
selesai satu round (HIS atau HIT), markah dia **auto-dihantar** ke Sheet
yang sama — supaya guru boleh pantau prestasi semua murid di satu tempat,
sentiasa terkini.

**Guna URL Apps Script yang SAMA** yang kau dah sambungkan tadi (Langkah 3
di atas) — tak perlu Sheet/skrip berasingan. Cuma pastikan `Code.gs` yang
kau paste tu ialah **versi terkini** (ada fungsi `doPost`) — kalau kau
setup Apps Script sebelum ciri ni wujud, kau perlu **kemaskini kod**:

1. Extensions → Apps Script (dlm Sheet yg sama)
2. Padam kod lama, paste **semula** kandungan penuh `Code.gs` terkini
   (dari folder `google-apps-script/` dlm package ni)
3. **Deploy → Manage deployments** → klik pensel (Edit) pada deployment
   sedia ada → Version: **New version** → Deploy
   (URL kekal SAMA, jadi tak perlu ubah apa-apa dlm app)

Selepas tu, setiap round yang murid selesaikan akan cipta 1 baris baharu
dalam helaian **"ScoreLog"** (dicipta automatik oleh skrip bila markah
pertama diterima) — kolum: Timestamp, Nama Murid, ID Profil, Mod,
Kategori, Label Kategori, Betul, Jumlah Soalan, Peratus, Bintang, Jumlah
Bintang Keseluruhan.

**Bonus:** helaian **"Summary"** turut dicipta automatik sekali, dengan
formula QUERY yang live-kira ringkasan setiap murid (jumlah bintang
semasa, bilangan percubaan, purata peratus, kemaskini terakhir) — jadi
guru terus nampak overview tanpa perlu scroll raw log atau buat pivot
table sendiri.

**Reliable walaupun wifi sekolah tak stabil:** kalau peranti offline masa
round selesai, markah disimpan dulu dalam giliran (queue) tempatan pada
peranti tu, dan **auto cuba hantar semula** bila app dibuka semula atau
peranti online balik — tiada markah hilang senyap-senyap. Boleh tengok
status ("X rekod dalam giliran") dan paksa hantar manual di **Tetapan →
📊 Rekod Markah ke Google Sheet**.

### Nota privasi — dua lapisan akses yang berlainan

Ini penting supaya kau faham apa yang terdedah kepada siapa:

- **URL Apps Script** (`/exec`) — akses "Anyone" bermakna **sesiapa yang
  ada URL ni boleh TRIGGER skrip** (baca kandungan, atau hantar markah)
  tanpa perlu log masuk. Ini WAJIB supaya app (yang murid guna tanpa
  akaun Google) boleh fetch/post terus.
- **Google Sheet sebenar** (tempat data/markah tersimpan) — **TIDAK**
  auto-terdedah kepada sesiapa yang ada URL Apps Script tu. Perkongsian
  Sheet dikawal berasingan melalui butang **Share** dalam Sheets seperti
  biasa (guru kau kena share secara eksplisit kepada rakan guru lain
  yang perlu tengok markah — defaultnya private, hanya kau/pencipta
  boleh lihat).

Ringkasnya: jangan risau URL Apps Script bocor bermakna nama/markah murid
terus boleh dibaca sesiapa — mereka perlu akses Sheet itu sendiri (yang
kau kawal) untuk BACA data, URL exec cuma benarkan app TULIS/BACA melalui
skrip, bukan buka terus fail Sheet.

## 🏆 Sijil Automatik (PDF ke Google Drive &amp; Emel Guru)

Murid dapat **1 sijil (PDF) bila lulus (≥1 bintang) SEMUA kategori** yg
sedang wujud dlm mod HIS (tamat modul penuh), dan **1 lagi sijil
berasingan** bila lulus semua kategori dlm HIT — sekali sahaja per mod
per murid (bukan berulang bila main semula selepas itu). Syarat "semua
kategori" ni sentiasa merujuk kepada bilangan kategori yg **sedang
aktif** (ikut CATEGORY_ORDER semasa) — kalau admin tambah/kurang
kategori via sync Google Sheets, syarat kelulusan ikut turut serta (cth.
tambah kategori ke-10 → murid perlu lulus 10, bukan 9).

Reka bentuk sijil berformat sijil rasmi: sempadan navy+emas, 3 slot
logo, tajuk "SIJIL PENGIKTIRAFAN", nama program &amp; pita peringkat yg
boleh disesuaikan, nama murid, nama sekolah, lencana modul (HIS/HIT),
tarikh, ruang tandatangan, dan pingat emas hiasan.

**Sijil SENTIASA boleh dijana & dimuat turun (PDF) terus di peranti
murid, tanpa perlu apa-apa disambungkan.** Hantar ke Google Drive
dan/atau emel guru ialah lapisan TAMBAHAN, bukan keperluan asas — &
kedua-duanya **independent**, guru boleh pilih nak Drive sahaja, emel
sahaja, atau dua-dua sekali:

- Tiada **URL Apps Script** dikonfigur → sijil tetap dijana & dimuat
  turun tempatan sepenuhnya, tiada percubaan rangkaian langsung dibuat.
- URL ada tapi **Drive DAN emel dua-dua kosong** → sama macam atas,
  tempatan sahaja.
- URL + **sekurang-kurangnya SATU** drpd (folder Drive / emel guru)
  diisi → sijil (PDF) auto-dihantar ke destinasi yg dikonfigur, + 1
  baris log dicipta dlm helaian **"Sijil"** (nama murid, jenis sijil,
  link fail Drive jika ada, emel dihantar ke jika ada).

### Setup (guna URL Apps Script yang SAMA + beberapa field baharu)

1. Pastikan `Code.gs` kau versi TERKINI (ada fungsi
   `handleCertificateUpload` yg sokong emel) — kalau setup sebelum ciri
   ni wujud, kemaskini macam dlm bahagian "Rekod Markah" di atas (paste
   semula kod, Deploy versi baharu).
2. **Kebenaran (authorization) tambahan**: sebab skrip kini boleh
   hantar emel bagi pihak kau (`MailApp`), Google akan minta kau
   luluskan skop kebenaran BAHARU semasa deploy versi terkini — ni
   normal, klik **Advanced → Go to [nama projek] (unsafe) → Allow**
   sekali lagi macam pemasangan pertama dulu.
3. (Opsyenal) Dalam Google Drive, cipta/pilih 1 folder utk simpan sijil
   murid, salin URL folder tu
   (`https://drive.google.com/drive/folders/xxxxx`).
4. Dalam app → **Tetapan → 🏆 Sijil Automatik**:
   - Tampal link folder Drive di **"Link Folder Google Drive"**
     (opsyenal)
   - Isi **"Emel Guru"** kalau nak sijil terus dilampir & dihantar ke
     inbox (opsyenal — boleh isi salah satu je drpd Drive/emel, atau
     dua-dua)
   - Isi **Nama Sekolah / Nama Program / Teks Pita Peringkat**
     (semuanya opsyenal — papar pada sijil kalau diisi)
   - **Upload logo** (maks 3, maks 1MB setiap satu) — slot Kiri/
     Tengah/Kanan padan susunan header sijil
5. **Simpan Tetapan Sijil**.

Helaian **"Sijil"** dicipta automatik dlm Sheet yg sama bila sijil
pertama berjaya dihantar — tak perlu buat sendiri. Emel yg dihantar
turut melampirkan PDF terus, jadi guru tak perlu buka Drive langsung
kalau tu je yg diperlukan.

**Had Google (MailApp quota):** akaun Google biasa dihadkan ~100 emel/
hari, akaun Google Workspace sekolah biasanya lebih tinggi (~1500/
hari) — lebih dari cukup utk kegunaan sijil harian biasa.

**Reliable macam ciri lain:** kalau hantar (Drive/emel) gagal, murid/
guru boleh tekan **"Cuba Simpan ke Drive Semula"** di skrin sijil
bila-bila masa — sijil dilukis semula (deterministik, drpd nama +
tarikh + mod yg sama) dan dicuba hantar sekali lagi. App turut cuba
semula secara senyap di latar setiap kali profil tu buka menu utama,
selagi belum berjaya sepenuhnya. *(Nota: kalau Drive dah berjaya tapi
emel gagal, percubaan semula akan cipta salinan fail Drive KEDUA —
padam salinan berlebihan tu secara manual dlm Drive kalau berlaku.)*

**Nota reka bentuk sijil:** dijana terus guna HTML Canvas + [jsPDF](https://github.com/parallax/jsPDF)
(divendor tempatan di `js/vendor/jspdf.umd.min.js`, MIT license — tiada
CDN, kekal offline). Kalau nak ubah reka letak/teks/warna sijil, edit
fungsi `drawCertificate()` dlm `js/certificate.js`.

## Cara jalankan (percubaan pantas)

Service worker & ciri "Pasang Aplikasi" **tidak akan berfungsi** jika anda
buka `index.html` terus dengan klik dua kali (protokol `file://`). Pelayar
mewajibkan `http://localhost` atau `https://` untuk service worker. Guna
salah satu cara ini:

```bash
# Pilihan 1 - guna Python (biasanya dah terpasang)
cd bacatulis-ceria
python3 -m http.server 8000
# buka http://localhost:8000 di pelayar

# Pilihan 2 - guna Node (perlukan npx)
cd bacatulis-ceria
npx serve .
```

Tanpa langkah ini, app tetap **boleh dimainkan sepenuhnya** (semua logik
permainan, suara, localStorage, sync berfungsi) — cuma ciri "Pasang ke
skrin utama" dan cache offline tak aktif.

## Untuk pasang sebagai PWA sebenar (installable + offline)

Muat naik keseluruhan folder ke mana-mana hosting statik percuma:

- **Netlify Drop** — heret folder ke app.netlify.com/drop
- **GitHub Pages** — push ke repo, aktifkan Pages pada branch tersebut
- **Vercel** — `vercel deploy` dalam folder ini

Selepas itu buka URL tersebut di telefon/desktop — butang "Pasang Aplikasi"
akan muncul (Chrome/Edge/Android). Di iPhone/Safari, guna Share → "Add to
Home Screen".

## Struktur fail

```
bacatulis-ceria/
├── index.html              # semua skrin (profil, menu, game HIS, game HIT, tetapan)
├── manifest.json            # metadata PWA (nama, ikon, warna tema)
├── sw.js                     # service worker - cache offline
├── css/style.css             # reka bentuk (tema "buku latihan sekolah")
├── js/
│   ├── words.js              # bank 86 perkataan + 9 kategori + ayat bonus (default/fallback)
│   ├── sync.js                 # enjin sync data luar + rekod markah + sijil ke Drive/emel
│   ├── audio.js                 # enjin TTS suku-kata & kesan bunyi
│   ├── vendor/jspdf.umd.min.js    # jsPDF divendor tempatan (MIT license, offline-safe)
│   ├── certificate.js             # enjin lukis sijil (Canvas) + eksport PDF
│   └── app.js                       # logik aplikasi (navigasi, skor, gamifikasi, lock)
├── icons/                     # ikon PWA (192/512/maskable)
├── google-apps-script/
│   ├── Code.gs                 # skrip backend (paste ke Apps Script)
│   ├── categories.csv           # data starter - import ke Google Sheets
│   ├── words.csv                 # data starter - import ke Google Sheets
│   └── sentences.csv              # data starter - import ke Google Sheets
└── test/                       # automated test (jsdom) - npm test
```

## Tambah atau ubah perkataan (tanpa Google Sheets)

Kalau tak nak guna sync sama sekali, boleh edit terus `js/words.js`.
Setiap perkataan ialah:

```js
{ word: "nasi", syllables: ["na", "si"], emoji: "🍚" }
```

`syllables.join("")` MESTI sama dengan `word` (digunakan utk semak jawapan
mod "susun suku kata"). Emoji cuma bantuan visual — murid sudah kenal
makna sebenar perkataan itu daripada pengajaran guru di kelas, jadi emoji
tak perlu 100% tepat secara harfiah (cth. `telaga` guna 🪣 sbg kaitan, bukan
gambar perigi sebenar).

## Nota & had teknikal

- **Suara TTS** bergantung pada enjin sebutan yang tersedia pada
  peranti/pelayar pengguna. App cuba cari suara `ms-MY` dahulu, jatuh ke
  `id-ID` (Bahasa Indonesia, paling hampir), kemudian `en`, atau suara
  lalai pelayar. Kebanyakan telefon Android ada suara Indonesia terbina
  dalam; desktop Chrome kadang perlukan internet utk suara awan berkualiti
  tinggi. Sebutan suku kata terpencil (cth. "na" sahaja) mungkin tidak
  100% tepat bergantung pada enjin — ini had teknologi TTS semasa, bukan
  ralat aplikasi.
- Semua progress murid (profil, bintang, tetapan) disimpan dalam
  **localStorage** peranti tersebut sahaja — tiada server/database utk
  progress. Kandungan soalan pula (jika disync) diambil dari Sheet kau.
- Sync ialah **satu hala** (Sheet → App). App tidak menulis balik ke
  Sheet — edit kandungan hanya dari Google Sheets, bukan dari dalam app.
- Sync guna akses **"Anyone"** (baca sahaja, tiada login) — sesiapa yg ada
  URL boleh BACA data Sheet kau (bukan tulis/edit). Jangan letak apa-apa
  sensitif dalam Sheet tu, cuma senarai perkataan/ayat.
- Diuji dgn automated test (jsdom + Node) merangkumi keseluruhan aliran
  main kedua-dua permainan, ciri kunci peringkat, dan enjin sync (fetch
  dimock) — 3 fail dlm `test/`. Jalankan semula selepas buat perubahan:

```bash
npm install
npm test
```

## Changelog

- **v1.4.0** — Redesign penuh sijil (border navy+emas, 3 slot logo
  upload, nama program/pita peringkat boleh disesuaikan), tukar format
  ke PDF (guna jsPDF divendor tempatan), tambah hantar sijil terus ke
  emel guru (independent drpd Drive — guna salah satu atau dua-dua).
- **v1.3.0** — Tambah sijil pencapaian automatik (1 per mod HIS/HIT),
  dijana terus di peranti (Canvas/PNG, tiada rangkaian diperlukan), dgn
  simpan pilihan ke Google Drive guru + log helaian "Sijil".
- **v1.2.0** — Tambah padam akaun (delete account, 2 tempat), dan rekod
  markah automatik ke Google Sheet (App → Sheet, dgn giliran offline +
  auto-jana helaian Summary utk guru pantau prestasi).
- **v1.1.0** — Tambah kunci peringkat (level lock, boleh toggle) dan
  sync data luar via Google Sheets/Apps Script.
- **v1.0.0** — Versi awal: HIS + HIT, 9 kategori, 86 perkataan, profil
  pelbagai murid, gamifikasi asas.
