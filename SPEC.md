# SPEC.md — Jam 8 Tepat (judul sementara)

## 1. Konsep singkat
Game puzzle berbasis pilihan. Pemain bangun **07:00**, konser vocaloid mulai **08:00**. Pemain harus menghemat waktu tapi tetap sampai **rapi, pantas, perlengkapan lengkap, tanpa barang tertinggal atau rusak**. Game selesai ketika pemain masuk ruangan konser (atau gagal/telat, lihat ending).

Genre: choice-driven management puzzle. Presentasi: **antarmuka aplikasi HP**, dengan **tampilan berbeda di tiap fase**. Bukan visual novel murni.

## 2. Tiga fase (urutan tetap)
1. **Rumah** — persiapan, 07:00 dan seterusnya.
2. **Perjalanan** — dari rumah ke dome.
3. **Gerbang dome** — antre, pemeriksaan, masuk.

Fase pindah otomatis ketika aksi penutup fase dilakukan (`berangkat`, salah satu `moda_*`). Game berakhir saat `masuk_ruangan`, saat ending paksa (`efek.akhir`), atau saat jam melewati batas masuk.

## 3. Waktu
- Jam game dalam **menit sejak 00:00**. Mulai 420 (07:00). Konser 480 (08:00). Batas masuk 495 (08:15). Lihat `data/config.js`.
- Setiap aksi punya `durasi` (menit) yang memajukan jam.
- **Aksi paralel:** aksi bisa memulai proses latar (`paralel`), misalnya mengisi powerbank. Proses berjalan selama jam maju oleh aksi lain, selesai otomatis, dan bisa batal (`batalJikaSudah`).
- Jalur sempurna (tanpa kejadian acak) = 53 menit, selesai 07:53, slack sekitar 7 menit. Jalur "semua aksi bagus" = 64 menit, jadi tidak muat: pemain harus memilih. Angka final disetel lewat simulasi (task M9).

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
  seed, log: [peristiwa untuk ringkasan akhir]
}
```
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
- Jika `menit > menitBatasMasuk` setelah aksi apa pun: ending `gerbang_tutup`.
- Efek angka selalu di-clamp ke batas meter di `config.js`.

## 7. Ending (`data/ending.js`)
Prioritas evaluasi:
1. `ditolak` — tiket tidak valid atau `id` tidak dibawa, atau jalan buntu.
2. `gerbang_tutup` — jam lewat 08:15.
3. `telat_menyesal` — masuk antara 08:01 dan 08:15. **Bukan kalah langsung.** Teksnya menggambarkan penyesalan: semua orang membicarakan lagu pembuka yang terlewat.
4. Tepat waktu (<= 08:00), dihitung dari jumlah "masalah" (daftar dan ambang ada di `GAME.endingAturan` dalam `data/ending.js`): lightstick rusak/ketinggalan, powerbank ketinggalan, kerapian <= 3, stamina <= 2.
   - 0 masalah: `sempurna`
   - 1-2: `aman`
   - >= 3: `drama`

Teks tambahan kondisional ada di `GAME.endingTambahan`; umpan balik di `GAME.umpanBalik`.

Layar ending menampilkan: judul, teks cerita, jam masuk, status tiap barang, meter akhir, dan **ringkasan "yang bisa dicoba lain kali"** (dari `umpanBalik` di `data/ending.js`, tanpa membocorkan solusi penuh).

## 8. UI

### 8.1 Bingkai tetap (semua fase)
Bingkai HP berukuran 390x844 di tengah layar. Berisi, dari atas:
- **Status bar:** jam game, sinyal, baterai HP (angka sungguhan dari `hpBaterai`).
- **Area skin:** isi berubah tiap fase (8.2).
- **HUD:** sisa waktu menuju 08:00, tiga meter, tombol "Tas" (laci inventaris/checklist barang).
- **Toast/notifikasi hasil aksi:** teks `teksKena`/`teksLuput`/`teks` muncul sebentar setelah aksi.

### 8.2 UI custom per fase (inti desain, jangan diseragamkan)
Tiap fase punya **tema visual, tata letak, dan komponen sendiri**. Antarmuka skin wajib sama:
```
Skin.mount(container, handlers)   // handlers.onAksi(idAksi)
Skin.render(state, fase, tampilan)// tampilan = daftar aksi tersedia/terkunci
Skin.unmount()
```

**Fase 1 — Rumah (skin `rumah`)**
- Tema: pagi hangat. Krem/peach, sudut membulat, bayangan lembut. Tipografi ramah.
- Struktur: **layar kunci** sebentar (alarm + tumpukan notifikasi: alarm, teman, panitia, cuaca), lalu aplikasi **"Rutinitas"**.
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
Durasi kartu tersembunyi secara default. Tombol **Hint durasi** menampilkan durasi selama 10 detik waktu nyata, sekali per fase dalam satu permainan. Jika fase berganti atau permainan berakhir lebih dulu, durasi langsung disembunyikan. Efek lain hanya tampil jika ada di `efekTerlihat`; sisanya tersembunyi dan terungkap setelah dijalankan. `petunjuk` tampil sebagai teks kecil/tombol "i". Aksi terkunci tampil redup dengan `alasanTerkunci`.

## 9. Struktur file
```
index.html
AGENTS.md  SPEC.md  TASKS.md  HANDOFF.md  PANDUAN.md
PROMPT_MULAI.txt  PROMPT_LANJUT.txt
data/   config.js  items.js  fase-rumah.js  fase-perjalanan.js  fase-gerbang.js  ending.js   (sudah terisi)
tools/  cek-data.js   (opsional, butuh Node.js: node tools/cek-data.js)
js/     rng.js  kondisi.js  engine.js  ending.js  penyimpanan.js  ui-inti.js  app.js  simulasi.js
js/skin/ skin-rumah.js  skin-perjalanan.js  skin-gerbang.js
css/    gaya-dasar.css  gaya-hud.css  skin-rumah.css  skin-perjalanan.css  skin-gerbang.css
```
Urutan `<script>` di `index.html`: data/* lalu rng, kondisi, engine, ending, penyimpanan, ui-inti, skin/*, app.

## 10. Penyimpanan
`js/penyimpanan.js` menyimpan: ending yang sudah ditemukan (untuk layar "Koleksi Ending") dan seed terakhir. Tidak menyimpan progres di tengah permainan (game pendek).

## 11. Di luar cakupan (sengaja)
Suara/musik, animasi karakter, multiplayer, konten konser, pembelian dalam game.
