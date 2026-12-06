# SPEC.md — 08.00 (V1.1 — The Night Before)

## 1. Konsep singkat
Game puzzle berbasis pilihan dengan prolog rhythm game singkat pada malam sebelum konser. Pada prolog malam (mulai **22:30**), pemain membuka aplikasi rhythm game di HP karakter; keputusan bermain, mengulang, atau langsung tidur menentukan jam bangun pagi dan apakah alarm terpasang. Pada pagi hari (baseline **07:00**), konser vocaloid mulai **08:00**. Pemain harus menghemat waktu tapi tetap sampai **rapi, pantas, perlengkapan lengkap, tanpa barang tertinggal atau rusak**. Game selesai ketika pemain masuk ruangan konser (atau gagal/telat, lihat ending).

Genre: choice-driven management puzzle + prolog rhythm game. Presentasi: **antarmuka aplikasi HP**, dengan **tampilan berbeda di tiap fase**. Bukan visual novel murni.

## 2. Urutan fase (tetap)
0. **Prolog — The Night Before (Malam 22:30)** — aplikasi rhythm game di HP karakter sebelum tidur (V1.1, opsional untuk engine: `Engine.baru(seed)` tanpa opsi tetap memulai langsung di baseline pagi 07:00).
1. **Rumah** — persiapan pagi, mulai pada jam bangun hasil prolog (baseline 07:00).
2. **Perjalanan** — dari rumah ke dome.
3. **Gerbang dome** — antre, pemeriksaan, masuk.

Fase pagi pindah otomatis ketika aksi penutup fase dilakukan (`berangkat`, salah satu `moda_*`). Game berakhir saat `masuk_ruangan`, saat ending paksa (`efek.akhir`), atau saat jam melewati batas masuk.

## 3. Waktu
- **Waktu pagi** dalam **menit sejak 00:00**: baseline mulai `420` (07:00), konser `480` (08:00), batas masuk `495` (08:15). Lihat `data/config.js`. Durasi aksi lama dan batas 08:00 / 08:15 tidak diubah oleh V1.1.
- **Waktu malam (prolog)**: mulai `1350` (22:30). Setiap percobaan rhythm sah yang diselesaikan menambah `+30` menit (termasuk Retry sah). Tampilan jam pada status bar HP memakai `menitTotal % 1440` (`22:30`, `23:00`, `23:30`, `00:00`, `00:30`, `01:00`). Menunggu di layar pembuka tidak memajukan jam cerita.
- **Jam bangun hasil prolog**: berada pada rentang `330` (05:30) sampai clamp maksimum `510` (08:30), dihitung sekali saat resolusi prolog (lihat bagian 12).
- **Aturan bangun lewat 08:15**: jika `menit > menitBatasMasuk` (`> 495`) saat pagi dimulai, `Engine.baru(seed, hasilProlog)` langsung menetapkan `state.akhir = "gerbang_tutup"` (di M15 dievaluasi dengan prioritas secret ending bila memenuhi syarat `just_one_more`) sehingga aksi pagi tidak dapat dijalankan; UI M14 menampilkan narasi bangun terlebih dahulu sebelum layar ending. Bangun tepat `08:15` (`495`) tetap mengikuti aturan lama.
- Setiap aksi pagi punya `durasi` (menit) yang memajukan jam.
- **Aksi paralel:** aksi bisa memulai proses latar (`paralel`), misalnya mengisi powerbank. Proses berjalan selama jam maju oleh aksi lain, selesai otomatis, dan bisa batal (`batalJikaSudah`).
- Jalur sempurna baseline (tanpa kejadian acak) = 53 menit, selesai 07:53, slack sekitar 7 menit. Jalur "semua aksi bagus" = 64 menit, jadi tidak muat: pemain harus memilih. Angka final baseline disetel lewat simulasi (task M9).

## 4. State
```
state = {
  fase, menit,                       // fase aktif dan jam game
  meter: { kerapian, stamina, uang },
  hpBaterai,                         // 0-100
  item: { id: "tersebar"|"dibawa"|"ketinggalan"|"rusak"|"dititip" },
  flag: { nama: boolean },           // mis. rambutBasah, tiketOffline
  selesai: [id aksi yang sudah dilakukan],
  paralel: [{ id, sisaMenit, ... }],
  cuaca: { hujan: boolean },         // dilempar SEKALI di awal game
  prolog: HasilProlog | null,        // ringkasan resolusi prolog tervalidasi, atau null pada baseline
  seed, log: [peristiwa untuk ringkasan akhir],
  akhir: idEnding | null
}
```
- `Engine.baru(seed)` (tanpa argumen kedua, atau `null`/`undefined`): baseline V1.0 dengan `menit = 420` (07:00), `prolog = null`, `log = []`.
- `Engine.baru(seed, hasilProlog)`: memvalidasi dan menghitung ulang masukan melalui `GAME.Prolog.selesaikan(hasilProlog)` (melempar error bila tidak valid), menetapkan `state.menit = prolog.menitBangun`, menyimpan `state.prolog`, dan mencatat entri awal `{ id: "prolog", fase, menit, jenis: "prolog", ... }` pada `state.log`.
- Prolog **tidak mengubah** `hpBaterai`, `uang`, `kerapian`, `stamina`, atau status awal `item` (sesuai lingkup V1.1).
- **Kerapian** (0-10, awal 5) mencakup rapi dan pantas.
- **Stamina** (0-10, awal 5).
- **Uang** (awal Rp100.000, tidak boleh negatif; aksi berbayar terkunci jika uang kurang).
- **hpBaterai** (awal 12). Navigasi dan aplikasi menguras baterai. Tiket hanya bisa dibuka jika `hpBaterai >= 5`.

## 5. Item
`hp`, `tiket` (digital, di HP), `id` (kartu identitas), `powerbank`, `lightstick` (rapuh), `kartuTransport`. Definisi di `data/items.js`.
- `id` dan `tiket` **kritis**: tanpa keduanya, ending `ditolak`.
- Awalnya `id`, `powerbank`, `lightstick`, `kartuTransport` berstatus `tersebar` di rumah. Aksi packing memindahkannya ke `dibawa`.
- `packing_asal` (cepat): ada peluang satu barang (dari id, powerbank, lightstick, kartuTransport) menjadi `ketinggalan`, dan flag `packingAsal` aktif (lightstick jadi rentan rusak).

## 5b. Peluang acak (semua dari `data/config.js`)
- **Hujan**: dilempar sekali di awal game. Ramalan cuaca menampilkan peluang yang jujur (sama dengan `peluang.hujan`). Hujan yang terjadi tidak bisa diprediksi pasti: itu keberuntungan, dan itu disengaja.
- Macet ojol, macet mobil, kereta telat, antrean panjang, sinyal dome: dilempar saat aksi terkait dijalankan.
- Semua lemparan lewat `js/rng.js` ber-seed. `?seed=N` memaksa hasil yang sama untuk pengujian.

## 6. Skema aksi (lihat `data/fase-*.js`)
```js
{
  id, label, deskripsi, ikon,          // ikon = nama kunci, bukan emoji
  grup,                                // pengelompokan di UI
  eksklusif,                           // hanya satu aksi per nama eksklusif boleh dipilih
  durasi,                              // menit game
  sekali,                              // true: hanya boleh sekali (default true)
  syarat: Kondisi,                     // aksi tersedia jika terpenuhi
  alasanTerkunci,                      // teks jika syarat belum terpenuhi
  efekTerlihat: ["durasi","uang",...], // efek yang ditampilkan di kartu; sisanya tersembunyi sampai dijalankan
  petunjuk,                            // teks kecil yang membantu pemain menalar
  penutupFase,                         // true: setelah aksi ini fase berikutnya dimulai
  penutupGame,                         // true: setelah aksi ini game berakhir (evaluasi ending)
  efek: {
    kerapian, stamina, uang, hpBaterai, // delta angka
    flag: { nama: bool },
    item: { id: status },
    bungkus: "rapi"|"asal",            // khusus packing: rapi = semua item "tersebar" jadi "dibawa";
                                       // asal = sama, lalu peluang (config.peluang.lupaBarangPackingAsal)
                                       // satu dari config.barangBisaTerlupa jadi "ketinggalan"
    menitTambahan,                     // angka menit langsung
    menitTambahanDari: "kunci",        // menit dari config.tambahanMenit[kunci]
    teks,                              // teks hasil yang ditampilkan setelah aksi
    akhir: "idEnding"                  // memaksa ending
  },
  efekBersyarat: [{ jika: Kondisi, efek: {...}, teks }],
  lemparan: [{ id, peluangDari,        // kunci di config.peluang
               jika: Kondisi,          // opsional: lemparan hanya dilakukan jika terpenuhi
               jikaKena: {efek}, jikaLuput: {efek}, teksKena, teksLuput }],
  paralel: { id, durasi, saatSelesai: {efek}, batalJikaSudah: [idAksi] }
}
```

### Kondisi (dipakai di `syarat`, `jika`, ending)
`sudah:[id]` semua sudah dilakukan · `sudahSalahSatu:[id]` · `belum:[id]` · `flag:{nama:bool}` (undefined dianggap false) · `flagSalahSatu:[nama]` · `item:{id:status|[status]}` · `meterGte:{meter:n}` · `meterLte:{meter:n}` · `hpBateraiGte:n` · `hpBateraiLte:n` · `uangMin:n` · `hujan:bool` · `menitLebihDari:n` · `menitKurangDariAtauSama:n`

Aturan engine yang bukan data:
- Aksi dengan `eksklusif` yang sama: setelah satu dipilih, sisanya terkunci.
- Jika tidak ada aksi yang tersedia dan game belum selesai: ending `ditolak`.
- Jika `menit > menitBatasMasuk` setelah aksi apa pun (atau sejak awal pagi hasil prolog): ending `gerbang_tutup`.
- Efek angka selalu di-clamp ke batas meter di `config.js`.

## 7. Ending (`data/ending.js`)
Prioritas evaluasi baseline (V1.0):
1. `ditolak` — tiket tidak valid atau `id` tidak dibawa, atau jalan buntu.
2. `gerbang_tutup` — jam lewat 08:15.
3. `telat_menyesal` — masuk antara 08:01 dan 08:15. **Bukan kalah langsung.** Teksnya menggambarkan penyesalan: semua orang membicarakan lagu pembuka yang terlewat.
4. Tepat waktu (<= 08:00), dihitung dari jumlah "masalah" (daftar dan ambang ada di `GAME.endingAturan` dalam `data/ending.js`): lightstick rusak/ketinggalan, powerbank ketinggalan, kerapian <= 3, stamina <= 2.
   - 0 masalah: `sempurna`
   - 1-2: `aman`
   - >= 3: `drama`

Secret ending V1.1 (diimplementasikan di **M15**):
- **`before_everyone` (Before Everyone):** khusus jalur secret skip (`Before the Sunrise`), masuk `<= 07:30` (`450`) dengan tiket & ID valid dan nol masalah. Dievaluasi setelah validasi tiket/ID dan batas gerbang, dan sebelum `sempurna`. Narasi kesempatan menyaksikan soundcheck sebelum konser (tidak menjanjikan akses backstage). Bila gagal syarat, ending lama berlaku.
- **`just_one_more` (Just One More):** subtipe gagal yang hanya menggantikan `gerbang_tutup` (bukan `ditolak`) jika pemain menyelesaikan 5 percobaan sah pada prolog dengan `>= 1` retry dan benar-benar melewatkan akses karena gerbang tutup. Jangan memaksa ending ini hanya karena skor.

Teks tambahan kondisional ada di `GAME.endingTambahan`; umpan balik di `GAME.umpanBalik`.

Layar ending menampilkan: judul, teks cerita, jam masuk, status tiap barang, meter akhir, dan **ringkasan "yang bisa dicoba lain kali"** (dari `umpanBalik` di `data/ending.js`, tanpa membocorkan solusi penuh).

## 8. UI

### 8.1 Bingkai tetap (semua fase)
Bingkai HP berukuran 390x844 di tengah layar. Berisi, dari atas:
- **Status bar:** jam game, sinyal, baterai HP (angka sungguhan dari `hpBaterai`; saat prolog menampilkan jam malam diegetic 22:30+).
- **Area skin:** isi berubah tiap fase (8.2).
- **HUD:** sisa waktu menuju 08:00, tiga meter, tombol "Tas" (laci inventaris/checklist barang). Disembunyikan selama prolog malam.
- **Toast/notifikasi hasil aksi:** teks `teksKena`/`teksLuput`/`teks` muncul sebentar setelah aksi.

### 8.2 UI custom per fase (inti desain, jangan diseragamkan)
Tiap fase punya **tema visual, tata letak, dan komponen sendiri**. Antarmuka skin wajib sama:
```
Skin.mount(container, handlers)   // handlers.onAksi(idAksi)
Skin.render(state, fase, tampilan)// tampilan = daftar aksi tersedia/terkunci
Skin.unmount()
```

**Prolog — The Night Before (skin `prolog` / `rhythm`, M13–M14)**
- Tema: layar malam aplikasi rhythm game pada HP karakter.
- Arsitektur tampilan hybrid **HTML DOM/CSS + Canvas 2D** (lihat bagian 13): pembuka, menu, hasil skor, dialog, status bar HP (jam diegetic), dan HUD/kontrol aksesibel rhythm menggunakan HTML DOM/CSS; playfield rhythm wajib menggunakan satu Canvas 2D.
- **Diegetic UI:** Jam malam **hanya** tampil pada status bar HP fiktif (mulai `22:30`, bertambah `30` menit per lagu sah selesai termasuk Retry, tetap terbaca pada kartu hasil termasuk layar HP kecil, tanpa kedipan/warna peringatan, tanpa jam sistem komputer). Tidak boleh menampilkan jam cerita, waktu tersisa konser, penalti, label risiko, atau prediksi jam bangun di kartu skor, dialog hasil, toast, tooltip, HUD rhythm, tombol, atau countdown.

**Fase 1 — Rumah (skin `rumah`)**
- Tema: pagi hangat. Krem/peach, sudut membulat, bayangan lembut. Tipografi ramah.
- Struktur: **layar kunci** sebentar (alarm + tumpukan notifikasi: alarm, teman, panitia, cuaca), lalu aplikasi **"Rutinitas"**. Pada M14, layar kunci menampilkan jam bangun aktual, status alarm (aktif/lupa), serta narasi sebab dari hasil prolog (termasuk adegan eksklusif *Before the Sunrise* pada `05:30`).
- Aksi dikelompokkan dalam kartu per `grup` (Badan, Pakaian, Perut, Tas, Lain-lain) dengan gaya daftar tugas.
- Komponen khusus: **cincin progres powerbank** (proses paralel), checklist barang yang **sengaja tidak lengkap** (tidak mencantumkan "screenshot tiket" dan "baca email panitia").
- Animasi: jam di layar kunci bergerak saat waktu maju; kartu aksi yang selesai "dicoret".

**Fase 2 — Perjalanan (skin `perjalanan`)**
- Tema: aplikasi peta dan ojol. Biru-hijau sejuk, kontras bersih.
- Struktur: **peta gaya sederhana (SVG)** dengan titik rumah dan dome, rute berupa garis; **bottom sheet** berisi kartu moda (ojol, mobil online, KRL) dengan ETA, harga, dan ikon; banner **cuaca** dan **lalu lintas** di atas.
- Aksi persiapan (jas hujan, minum, top-up) tampil sebagai "mampir" kecil di atas daftar moda.
- Komponen khusus: **penanda posisi bergerak** di sepanjang rute saat moda dijalankan; layar hujan (efek CSS) jika hujan sedang terjadi.

**Fase 3 — Gerbang dome (skin `gerbang`)**
- Tema: venue malam futuristik. Latar gelap, aksen teal dan magenta, nuansa hologram, tipografi bersih. Orisinal, tanpa aset franchise.
- Struktur: **dompet tiket** dengan kartu QR sebagai pusat; **stepper** (Antre > Cek tas > Tiket & ID > Masuk); panel **grup chat teman** di bawah.
- Komponen khusus: kartu QR yang bisa berstatus "tidak bisa dimuat" (sinyal buruk / HP mati) vs "siap offline"; meter antrean; layar pemeriksaan tas dengan daftar barang terlarang jika aturan sudah dibaca.

**Transisi antar fase:** layar ringkasan singkat ("Fase 1 selesai. Pukul 07:23.") dengan animasi pergantian tema, lalu intro fase berikutnya.

### 8.3 Kartu aksi
Durasi kartu tersembunyi secara default. Tombol **Hint** menampilkan durasi selama 10 detik waktu nyata, sekali per fase dalam satu permainan. Jika fase berganti atau permainan berakhir lebih dulu, durasi langsung disembunyikan. Efek lain hanya tampil jika ada di `efekTerlihat`; sisanya tersembunyi dan terungkap setelah dijalankan. `petunjuk` tampil sebagai teks kecil/tombol "i". Aksi terkunci tampil redup dengan `alasanTerkunci`.

## 9. Struktur file
```
index.html
AGENTS.md  SPEC.md  TASKS.md  HANDOFF.md  PANDUAN.md
PROMPT_MULAI.txt  PROMPT_LANJUT.txt
aset/
  logo-08.png
  rhythm/one-more-night.mp3          (soundtrack final V1.1, dihubungkan M13)
data/
  config.js  items.js  fase-rumah.js  fase-perjalanan.js  fase-gerbang.js  ending.js
  rhythm-charts.js                   (draft chart V1.1, dihubungkan ke index.html di M13)
tools/
  cek-data.js                        (pemeriksa data game: node tools/cek-data.js)
  cek-chart-draft.js                 (pemeriksa struktur chart & hash audio: node tools/cek-chart-draft.js)
  cek-rhythm-core.js                 (regression suite M17 rhythm core: node tools/cek-rhythm-core.js)
  cek-rhythm-ui.js                   (regression suite M18 UI, geometri, settings: node tools/cek-rhythm-ui.js)
js/
  rng.js  kondisi.js  prolog.js  engine.js  ending.js
  rhythm-engine.js  rhythm-renderer.js  rhythm-adapter.js
  penyimpanan.js  ui-pengaturan.js  ui-inti.js  app.js  simulasi.js
js/skin/
  skin-rumah.js  skin-perjalanan.js  skin-gerbang.js  skin-rhythm.js  skin-prolog.js
css/
  gaya-dasar.css  gaya-hud.css  skin-rumah.css  skin-perjalanan.css  skin-gerbang.css  skin-rhythm.css  skin-prolog.css
```
Urutan `<script>` di `index.html` (M18): `data/*` (termasuk `data/rhythm-charts.js`) lalu `rng`, `kondisi`, `prolog`, `engine`, `ending`, `rhythm-engine`, `rhythm-renderer`, `rhythm-adapter`, `simulasi`, `penyimpanan`, `ui-pengaturan`, `ui-inti`, `skin/*` (`skin-rumah`, `skin-perjalanan`, `skin-gerbang`, `skin-rhythm`, `skin-prolog`), `app`.

## 10. Penyimpanan
`js/penyimpanan.js` menyimpan: ending yang sudah ditemukan (untuk layar "Koleksi Ending") dan seed terakhir. Tidak menyimpan progres di tengah permainan (game pendek).
Pada **M15**, penyimpanan diperluas secara kompatibel ke belakang untuk mencatat status pembukaan **Encore Mode** (terbuka setelah clear `Extreme` `>= 50%` pada prolog). Secret ending yang belum ditemukan tidak membocorkan judul atau syarat di Koleksi Ending. Encore Mode bebas memilih chart tersedia tanpa memengaruhi cerita, seed, atau koleksi ending.
Pada **M18**, penyimpanan diperluas secara kompatibel ke belakang dengan blok `preferensi` berversi (`preferensiVersi: 1`, divalidasi & di-clamp terhadap `data/config.js`) untuk menyimpan pengaturan pemain rhythm: `approachMs` (default `1100`, rentang `500..1800`, preset cepat `550`), `posisiReceptor` (`atas`/`standar`/`bawah`), `offsetMs` (`-200..+200`), `volumeMusik` (`0..1`), `volumeHit` (`0..1`, default `0`), `efekVisual` (`off`/`low`/`full`), `tampilkanEarlyLate`, `getaran` (opsional), `lebarDesktop` (`390`/`520`), dan `tombolLane` (4 kode tombol fisik unik). Jika penyimpanan ditolak, preferensi tetap berfungsi di memori sesi.

## 11. Di luar cakupan (sengaja)
Animasi karakter, Live2D, MV, multiplayer, cloud save, konten konser penuh, alarm manual, drag/drop, eksplorasi kamar penuh, WebGL/WebGPU/WASM, pembelian dalam game. (Audio lokal untuk prolog rhythm game termasuk cakupan V1.1.)

## 12. Kontrak Prolog & Resolusi Deterministik (`js/prolog.js`, `data/config.js`)

### 12.1 Pembukaan & Hidden Skip
- Menu utama **Mulai** membuka layar malam `22:30` dengan tombol **Play** dominan. Tidak ada tombol Skip di awal.
- Setelah `15` detik waktu nyata layar aktif terlihat tanpa menekan Play, muncul tautan kecil **"Tidur saja..."** di samping/bawah tanpa notifikasi, suara, countdown, label secret, atau perubahan fokus otomatis.
- Hanya waktu layar terlihat yang dihitung: timer berhenti saat tab tersembunyi (`visibilitychange`) atau saat overlay **Pengaturan / Kalibrasi** (`GAME.PengaturanUI`) terbuka, dibersihkan saat keluar, dan tidak terpicu ganda. Menunggu tidak memajukan jam cerita.
- Menekan Play membatalkan jalur skip secara permanen dalam sesi tersebut. Memilih tidur hanya sah sebelum percobaan pertama, membuka jalur rahasia *Before the Sunrise* (`05:30`, alarm aktif).

### 12.2 Sumber Kebenaran & Validasi Sesi
- Sumber kebenaran adalah daftar attempt sah selesai/ditinggalkan: `attempt: [{ stage, accuracy, retry, outcome }]`, ditambah flag `skip` dan `abortTeknis`.
- Field `outcome` bernilai `"completed"` atau `"abandoned"`. Payload legacy tanpa `outcome` diperlakukan sebagai `"completed"`.
- Urutan stage tetap: `["Normal", "Hard", "Extreme"]`.
- Maksimum `5` percobaan sah total (`config.prolog.maksAttempt`, mencakup `completed` dan `abandoned`). Percobaan gagal teknis nyata (media error / play reject / Canvas 2D gagal / buffering timeout) tidak dihitung dan tidak menghapus hasil terdahulu.
- Aturan transisi:
  - Attempt 1 wajib `stage === "Normal"` dan `retry === false`.
  - Attempt berikutnya dengan `retry === true` wajib memakai `stage` yang sama dengan attempt sebelumnya.
  - Attempt berikutnya dengan `retry === false` (Lanjut) wajib memiliki attempt sebelumnya yang `outcome === "completed"` dan clear (`accuracy >= 50`), lalu naik tepat `+1` tingkat stage (`Normal → Hard`, `Hard → Extreme`). Tidak ada Lanjut dari `Extreme` dan tidak bisa lompat stage.
  - Attempt dengan `outcome === "abandoned"` (quit/restart sukarela setelah musik mulai): memakai **final accuracy** ber-denominator penuh (`N + 0.25*X`), **tidak pernah** clear/Lanjut/membuka Encore meski partial `>= 50%`, tetap menambah `+30` menit jam malam cerita, partial final accuracy tetap masuk `akurasiTerbaik`, dan **tidak** memicu penalti Extreme `+10` menit. Restart sukarela dari Pause mencatat attempt berjalan sebagai `abandoned` lalu memulai attempt baru di stage sama dengan `retry: true` (menambah `retryCount` selama belum batas 5); keluar sukarela tanpa mengulang mencatat `abandoned` tanpa menambah `retryCount`. Batal sebelum musik mulai tidak menghabiskan attempt.
  - Nilai `accuracy` wajib angka finite `0..100`.
  - Invariant: `totalAttempt === stageTertinggiNomor + retryCount` (`Normal = 1`, `Hard = 2`, `Extreme = 3`).
- `skip: true` hanya sah jika `attempt.length === 0` (dan pada sesi interaktif `detikAktif >= 15`).
- `abortTeknis: true` sebelum 1 hasil sah → fallback baseline pagi `07:00` (`420`), alarm aktif (bukan secret `05:30`). Jika sudah ada `>= 1` hasil sah, resolusi memakai hasil sah terdahulu.
- Input kosong (`attempt.length === 0`, `skip: false`, `abortTeknis: false`) atau melanggar aturan urutan ditolak oleh `GAME.Prolog.validasi` / `GAME.Prolog.selesaikan`.

### 12.3 Rumus Resolusi (Semua Konstanta di `data/config.js`)
- `akurasiTerbaik = max(attempt.accuracy)` — **tidak dibulatkan** sebelum penentuan kategori (selalu memakai `akurasiAkhir`, tidak pernah `akurasiLive`).
- Kategori akurasi:
  - `rendah`: `< 50`
  - `sedang`: `>= 50` dan `< 85`
  - `tinggi`: `>= 85`
- Clear stage: `outcome === "completed" && accuracy >= 50`.
- Jam bangun dasar:
  - Secret skip: `330` (`05:30`)
  - Kategori `rendah`: `390` (`06:30`)
  - Kategori `sedang`: `420` (`07:00`)
  - Kategori `tinggi` dengan `totalAttempt === 1`: `420` (`07:00`)
  - Kategori `tinggi` dengan `totalAttempt >= 2`: `472` (`07:52`)
- Alarm: aktif (`true`) pada semua jalur **kecuali** kategori `tinggi` dengan `totalAttempt >= 2` (`false`, lupa memasang alarm).
- Penalti (dihitung sekali saat resolusi, tidak pernah ditampilkan sebelum pagi):
  - `+15` menit per `retry` sah selesai/ditinggalkan.
  - `+10` menit jika `Extreme` telah diselesaikan (`attempt.some(a => a.stage === "Extreme" && (a.outcome ?? "completed") === "completed")`).
  - Clamp maksimum: `510` (`08:30`).

| Jalur | Jam bangun | Alarm |
|---|---|---|
| Secret skip | 05:30 (330) | aktif |
| Normal 35%, berhenti | 06:30 (390) | aktif |
| Normal 70%, berhenti | 07:00 (420) | aktif |
| Normal 100%, berhenti | 07:00 (420) | aktif |
| Normal 35%, retry 40%, berhenti | 06:45 (405) | aktif |
| Normal 90%, retry 90%, berhenti | 08:07 (487) | lupa |
| Normal 70%, Hard 70%, berhenti | 07:00 (420) | aktif |
| Normal 90%, Hard 90%, berhenti | 07:52 (472) | lupa |
| Normal 90%, Hard 90%, Extreme 90% | 08:02 (482) | lupa |
| Extreme dicapai dengan best 90%, 2 retry | 08:30 (510, clamp dari 08:32) | lupa |

## 13. Kontrak Rhythm Game, Draft Chart, & Arsitektur Hybrid DOM + Canvas 2D (M13+)

### 13.1 Aset & Kontrak Draft Chart (`data/rhythm-charts.js`)
- Soundtrack final lokal: `aset/rhythm/one-more-night.mp3` (durasi container `151.200 s`, PCM decoded `151168 ms`, stereo 48 kHz, SHA256 `2adfc2050a5f38b2763e0d4ece7d042594d489863006b95b29e117e2f9635c6b`). Hak distribusi/publikasi harus dipastikan pemilik sebelum rilis publik.
- Skrip klasik `data/rhythm-charts.js` mendefinisikan `GAME.rhythmCharts = { meta, charts }`:
  - `meta.schemaVersion === 1`, `meta.lanes === 4`, `meta.audio`, `meta.sha256`, `meta.durationMs`, `meta.status` (saat ini `"draft-unplaytested"`).
  - `charts.Normal`, `charts.Hard`, `charts.Extreme`: array `{ timeMs: integer, lane: integer 0..3 }`, terurut menaik oleh `timeMs` lalu `lane`.
  - Setiap note diberi indeks identitas stabil oleh rhythm engine saat memuat chart.
  - Chord = dua note bertimestamp sama (maksimal satu lane sisi kiri `0..1` dan satu sisi kanan `2..3`), dinilai independen.
  - Semua `timeMs` absolut relatif awal audio (bukan countdown) dan tidak di-rescale memakai BPM. Durasi decoded di `meta` adalah batas sementara; runtime memeriksa durasi audio aktual.
  - `update/V1.1/master-timing.json` hanya untuk analisis/editor offline, bukan data runtime dan tidak boleh di-`fetch` saat `file://`.
  - Draft chart digunakan sebagai titik awal M13 (jangan membuat ulang otomatis tanpa alasan teknis terverifikasi); validasi struktural memakai `node tools/cek-chart-draft.js` dan revisi dilakukan berdasarkan playtest.

### 13.2 Aturan Judgment Murni (V1.1.1 — M17)
- 4 lane: `0..3` dipetakan ke keyboard `D` / `F` / `J` / `K` (`KeyD`, `KeyF`, `KeyJ`, `KeyK`) dan input sentuh multitouch.
- Window judgment inklusif (dari `data/config.js`): Perfect `|selisih| <= 45 ms`, Good `|selisih| <= 100 ms`, Miss melewati `100 ms`. Tie-breaking memilih note dengan `timeMs` lebih awal.
- **Miss finalization grace (`missGraceMs = 50 ms`):** hanya menunda finalisasi Miss (`note.timeMs + 100 + 50`), **tidak memperluas** window Perfect `±45 ms` maupun Good `±100 ms`. Event terlambat diproses tetap dinilai berdasarkan timestamp input aktualnya; tidak ada rollback setelah miss dikomit; event di luar grace dicatat di `terlambatGrace`.
- Skor: Perfect `1000`, Good `500`, Miss `0`; ghost tap tidak menambah skor dan memutus combo (`combo = 0`), tanpa menciptakan miss palsu (`P + G + M === N` pada akhir lagu).
- **Ghost tap (`X`):** input baru transisi `0 → 1` saat state `bermain` aktif (audio berjalan) dalam rentang `[firstNote - goodWindow, lastNote + goodWindow]` yang tidak mengenai target lane. Tidak dihitung saat `siap`, `loading`, `countdown` (pre-roll), `paused`, `buffering`, `error`/`recovery`, `finished`, `disposed`, intro/outro di luar rentang, `key repeat`, tahanan multi-device di lane sama, `pointercancel`, `blur`, atau `release`.
- **Akurasi Live vs Final (`bobotGhost = 0.25`):**
  - **Live accuracy (tampilan HUD saja, tidak dipakai untuk cerita):** `(P + 0.5 * G) / (P + G + M + 0.25 * X) * 100`, bernilai `null` (tampil `"—"`) sebelum denominator `> 0`.
  - **Final accuracy (sumber kebenaran clear, prolog, dan Encore):** `(P + 0.5 * G) / (N + 0.25 * X) * 100` dengan seluruh note belum dinilai dihitung sebagai Miss hanya saat lagu selesai (`completed`) atau berhenti sukarela (`abandoned`).
- **Rank & Full Combo (presentasi saja):** `S >= 95%`, `A >= 85%`, `B >= 70%`, `C >= 50%`, `D < 50%`; `fullCombo = (outcome === "completed" && miss === 0 && ghost === 0 && P + G === N)`. Keduanya tidak mengubah syarat clear, percabangan cerita, atau syarat unlock Encore (tetap wajib `completed` clear `Extreme`).
- Satu note hanya mendapat satu judgment; abaikan `key repeat`; chord dua lane dinilai independen.

### 13.3 Pemisahan Modul Hybrid HTML DOM/CSS + Canvas 2D
- **Judgment/state murni** (`js/rhythm-engine.js`): tidak menyentuh Canvas, DOM, audio, atau timer browser. Menentukan judgment, ghost, combo, skor, live/final accuracy, rank, fullCombo, dan status selesai/abandoned secara deterministik.
- **Adapter audio & input** (`js/rhythm-adapter.js`):
  - State machine eksplisit (`siap → loading → countdown → playing ↔ paused/buffering → finished/error/disposed`) dengan **generation token** untuk setiap promise, timeout, RAF, dan event callback agar stale event sesi lama diabaikan total.
  - Default `file://`: `HTMLAudioElement` dengan `src` relatif `aset/rhythm/one-more-night.mp3` (tanpa `fetch`). Mulai hanya dari gesture pemain (pre-unlock muted saat mulai countdown + fallback eksplisit bila autoplay ditolak); `waiting` membekukan input/judgment dengan timeout recoverable (`timeoutBufferingMs = 8000`); `stalled` tidak membekukan bila clock media masih maju.
  - Normalisasi `event.timeStamp` ke monotonic `performance.now()` dengan anchor `(mediaTimeMs, monotonicTimeMs)` pada playback aktif (divalidasi per sesi/seek/pause/rate, fallback terkendali ke clock media aktual bila timestamp invalid).
  - Kalibrasi offset audio/input terpisah dari timestamp chart; konvensi tanda terdokumentasi (`waktuEfektifMs = songTimeMs + offsetMs`, default `offsetDefaultMs = 0`, nilai positif memajukan waktu pembacaan terhadap clock audio).
  - Input pointer dengan `pointerId` independen, dedup transisi `0 → 1` per lane (mencegah ghost ganda multi-device saat lane masih ditahan), tangani `pointercancel`, multitouch, keyboard repeat, dan `blur`; batasi `touch-action` hanya pada area bermain (tanpa menonaktifkan zoom global).
- **Renderer Canvas 2D** (`js/rhythm-renderer.js`):
  - Satu `<canvas>` 2D untuk playfield (lane, note rounded turquoise `#39C5BB` / pink `#FF8FB8` dengan highlight atas, konektor chord horizontal, garis judgment, efek hit berbasis fixed-size object pool tanpa `shadowBlur`); hanya menerima snapshot state dan waktu audio, termasuk waktu visual negatif selama pre-roll countdown `3-2-1` (`1000 ms`/angka) agar note pertama masuk mulus tanpa teleport.
  - Geometri playfield dan posisi receptor terpadu dihitung oleh fungsi murni bersama `hitungGeometriPlayfield(lebar, tinggi, posisiReceptor)` (preset `atas -12 px`, `standar 0 px`, `bawah +12 px` terpusat di `data/config.js` dan dapat diperluas pasca playtest fisik) agar target sentuh DOM dan garis judgment Canvas 2D selalu sejajar (`<= 1 CSS px`).
  - `requestAnimationFrame` hanya untuk render; posisi note dihitung dari `(timeMs - songTimeMs)` dengan `approachMs` visual yang dapat diatur pemain (`500..1800 ms`, default `1100 ms`) tanpa mengubah timing chart atau window judgment, agar independen terhadap FPS dan tahan frame gap.
  - Ukuran CSS mengikuti container; backing buffer mengikuti `devicePixelRatio` (dibatasi `config.rhythm.dprMaks = 2`), transform koordinat konsisten saat resize/orientasi tanpa mengubah ukuran CSS.
  - Render hanya note dalam jendela terlihat + margin memakai indeks rentang pada chart terurut; satu RAF aktif per sesi; cache geometri/warna; mode `prefers-reduced-motion` dan pengaturan `efekVisual` (`off`/`low`/`full`) hanya mengurangi efek kosmetik.
- **DOM HUD, Pengaturan & Lifecycle** (`js/skin/skin-rhythm.js`, `js/skin/skin-prolog.js`, `js/ui-pengaturan.js`):
  - Header menampilkan identitas soundtrack (`"One More Night"`), stage, tombol `Atur`/`Jeda`, dan progress bar lagu (`3 px`). Skor, combo non-blocking, judgment fade (`~450 ms`) + Early/Late opsional, live accuracy (`"—"` saat awal), dan kontrol aksesibel berada di HTML DOM/CSS dan hanya diperbarui saat nilainya berubah (bukan setiap frame).
  - Dialog **Pengaturan & Kalibrasi** (`GAME.PengaturanUI`) dapat diakses tanpa syarat unlock Encore dari Menu Utama, layar Ready/Pause Rhythm, dan Encore Mode; menyediakan preview scroll speed & posisi receptor non-ranked serta wizard kalibrasi offset median (`4` pemanasan + `12` tap) yang tidak mengonsumsi attempt, tidak memengaruhi cerita, skor ranked, maupun unlock Encore.
  - Mode rhythm mendukung safe area, layar sempit, dan landscape (`<= 640 px`) serta lebar desktop opsional (`390 px`/`520 px`) tanpa mengubah bingkai cerita `390×844`; perubahan orientasi saat bermain memicu jeda otomatis.
  - Saat audio tidak maju (`paused`/`buffering`), chart tidak maju dan input/ghost dibekukan. Pause otomatis saat tab tersembunyi atau fokus hilang; resume dari posisi audio benar dengan countdown. Hasil dikomit tepat satu kali; tombol anti-double-action.
  - Recovery teknis gratis hanya terbuka pada error teknis nyata (Canvas 2D gagal / media error / play reject / buffering timeout), bukan dari menu Pause biasa.
  - Bersihkan seluruh RAF, listener keyboard/pointer, audio, dan timer pada setiap exit, restart, maupun Encore Mode.
