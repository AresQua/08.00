# HANDOFF.md  ESerah-terima antar sesi

## Status terakhir

- **M18 (V1.1.1 — Rhythm UI & Game Feel)** selesai dan lulus seluruh permanent regression tests (`node tools/cek-rhythm-ui.js`, `node tools/cek-rhythm-core.js`) serta kedua checker lama (`node tools/cek-data.js` 0 peringatan, `node tools/cek-chart-draft.js` 0 kesalahan struktur), plus verifikasi visual Chromium (7 tangkapan layar, 0 error console).
- Receptor dan zona sentuh DOM kini terpadu di atas geometri bersama `RhythmRenderer.hitungGeometriPlayfield` (`<= 1 CSS px` terhadap garis judgment Canvas 2D), dengan preset posisi receptor (`Atas -12 px`, `Standar 0 px`, `Bawah +12 px`) yang terpusat di `data/config.js` agar mudah diperluas pasca playtest fisik.
- Visual playfield diperbarui ke identitas navy + note rounded turquoise (`#39C5BB`) / pink (`#FF8FB8`) dengan highlight atas, konektor chord horizontal, progress bar lagu `3 px`, identitas `"One More Night"`, combo besar non-blocking, judgment fade `~450 ms` + Early/Late opsional, serta fixed-size object pool untuk efek hit (tanpa `shadowBlur`). Tidak ada penalti retry atau jam bangun di HUD rhythm.
- Dialog **Pengaturan & Kalibrasi** (`js/ui-pengaturan.js`) tersedia tanpa syarat unlock Encore (dari Menu Utama, Ready/Pause Rhythm, dan Encore Mode), mencakup Approach Time (`500–1800 ms`, default `1100 ms`, preset cepat `550 ms` + preview non-ranked), Posisi Receptor, Timing Offset (`-200..+200 ms` + wizard kalibrasi median `4` pemanasan + `12` tap), Volume Musik, Hit Sound opsional (default `0`), Efek Visual (`Off`/`Low`/`Full`), Early/Late, Getaran opsional, Lebar Desktop (`390`/`520 px`), Remap Keyboard 4 tombol unik, dan Reset Default. Timer Hidden Skip `15` detik berhenti selama Pengaturan/Kalibrasi terbuka.
- Preferensi disimpan secara kompatibel mundur di `js/penyimpanan.js` (`preferensiVersi: 1`). Versi menu tetap `V1.1`. Menunggu review & persetujuan pemilik sebelum melanjutkan ke **M19**.

## Keputusan yang sudah final

- Tiga fase pagi berurutan: rumah, perjalanan, dan gerbang dome; didahului prolog malam 22:30 pada V1.1. Setiap fase memiliki berkas skin JS dan CSS sendiri.
- Arsitektur tampilan V1.1 memakai hybrid **HTML DOM/CSS + Canvas 2D**: story/menu/hasil/dialog/status bar HP (jam diegetic) dan HUD/kontrol aksesibel rhythm menggunakan DOM/CSS, sedangkan playfield rhythm (M13) wajib memakai satu Canvas 2D dengan judgment murni terpisah dari renderer dan adapter audio/input.
- Soundtrack final lokal `aset/rhythm/one-more-night.mp3` (151.200 s) dan tiga draft chart di `data/rhythm-charts.js` dipakai sebagai titik awal M13 (tidak memakai aset 28 detik atau chart lama).
- UI ala aplikasi HP memakai tema dan tata letak berbeda per fase.
- Masuk setelah 08:00 dan sampai 08:15 menghasilkan `telat_menyesal` jika tiket dan ID valid.
- Hujan diundi sekali. Kejadian lain diundi saat aksi terkait dijalankan. Ramalan cuaca memakai peluang dari konfigurasi.
- HTML, CSS, dan JavaScript biasa melalui `file://` tanpa `fetch()` lokal, CDN, npm, framework, WebGL, WebGPU, atau WASM.

## Uji M0

Klik dua kali `index.html`. Bingkai HP menampilkan pukul 07:00, baterai 12%, area skin, dan HUD. Bingkai berukuran 390ÁE44 pada layar yang cukup besar dan mengecil mengikuti viewport. Buka console untuk memeriksa error. Pada M3, Chrome headless berhasil memuat halaman lewat file lokal dan memeriksa status awal, CSS bingkai, dan console.

## Uji M1

Tempel ke console setelah membuka `index.html`.

```js
(() => {
  const { Engine, Ending } = GAME;
  const state = Engine.baru(8);
  const aksi = [
    "cas_powerbank", "mandi_kilat", "baju_merch", "sarapan_roti",
    "baca_email", "screenshot_tiket", "packing_rapi", "berangkat",
    ...(state.cuaca.hujan ? ["beli_jas_hujan"] : []),
    "moda_ojol", "antre_digital", "cek_tas", "pakai_powerbank",
    "tunjukkan_tiket_id", "masuk_ruangan"
  ];

  for (const id of aksi) {
    const hasil = Engine.jalankan(id);
    if (!hasil.ok) throw new Error(id + "  E" + hasil.alasan);
  }

  console.assert(state.akhir === "sempurna" && state.menit === 473);
  console.log(state.akhir, state.menit, Ending.ringkasan(state).umpanBalik);
})();
```

Hasil yang teruji ialah `sempurna` pada menit 473 (07:53). Seed 8 menghasilkan hujan dan ojol lancar. Untuk menguji seed URL, buka `index.html?seed=8` dan panggil `GAME.Engine.baru()`. Node VM juga memverifikasi pengulangan seed, aksi sekali dan eksklusif, cas penuh dan pembatalannya, perpindahan fase, jalan buntu, serta keenam ID ending.

## Uji M2

Buka `index.html` dan jalankan dua baris ini di console.

```js
GAME.Simulasi.periksaData();
GAME.Simulasi.jalankan(2000, 8);
```

Pemeriksa mencetak `OK` tanpa peringatan. Simulasi menampilkan jumlah dan persentase untuk keenam ending. Dengan seed 8, hasil uji ialah 57 ditolak, 1.082 gerbang tutup, 721 telat menyesal, 2 drama, 40 aman, dan 98 sempurna. Hasilnya terulang dengan seed yang sama. Pemeriksa juga teruji menandai ID ganda, referensi aksi yang hilang, dan fase tanpa penutup.

Pemeriksa Node (`node tools/cek-data.js`) memakai pemeriksa yang sama dan tetap mencetak hitungan durasi jalur uji. Simulasi memilih secara merata dari aksi yang tersedia pada tiap giliran dan memakai seed berurutan untuk tiap permainan. Jika seed awal dihilangkan, simulasi memakai aturan seed URL yang sama dengan engine. Pemanggilan simulasi menyisakan permainan terakhir sebagai state aktif engine, jadi jalankan dari console sebelum memulai permainan yang ingin dipertahankan.

## Uji M3

1. Buka `index.html`. Periksa jam 07:00, baterai 12%, sisa 60 menit, dan tiga nilai meter.
2. Pilih **Buka Rutinitas**, lalu buka **Tas**. Kartu identitas berstatus **Tersebar**. Tutup laci.
3. Pilih **Mandi kilat**. Jam berubah ke 07:05, kerapian ke 7/10, dan **Mandi normal** terkunci. Kartu mandi menampilkan durasi tanpa angka efek kerapian.
4. Pilih **Baca email panitia**. Teks aturan tas muncul sementara sebagai toast. Pilih **Simpan tiket offline (screenshot)** untuk melihat baterai turun ke 11%.
5. Pilih **Kemas tas dengan rapi**. Kartu identitas di Tas berubah ke **Dibawa** dan aksi berangkat terbuka. Pilih **Kunci pintu dan berangkat**. Router melepas daftar Rumah dan menampilkan judul **Perjalanan** pada 07:14.

Chrome headless lewat `file://` lulus tanpa error console. Uji juga memeriksa alasan aksi terkunci dan kartu ojol yang menampilkan durasi dan harga, dengan efek baterai disembunyikan.

## Uji M4

1. Buka `index.html`. Layar kunci menampilkan pukul 07:00 dan notifikasi Alarm, Teman, Panitia Konser, serta Cuaca. Notifikasi Cuaca menampilkan peluang dari konfigurasi.
2. Klik notifikasi **Panitia Konser**. Jam layar kunci bergerak ke 07:02, toast aturan tas muncul, dan notifikasi tersebut tidak bisa menjalankan aksi lagi.
3. Pilih **Buka Rutinitas**. Periksa lima grup aksi dan empat barang di checklist. Aksi baca email dan simpan tiket tetap tersedia melalui kartu sesuai statusnya.
4. Pilih **Colok powerbank ke charger**, lalu **Mandi kilat**. Cincin menunjukkan 50% dan aksi mandi dicoret. Pilih **Pakai kaos merch** dan **Roti dan teh hangat**. Cincin mencapai 100%.
5. Buka **Layar kunci** untuk melihat jam 07:14. Kembali ke Rutinitas dan pilih **Kemas tas dengan rapi**. Keempat barang berubah ke **Dibawa**. Pilih **Kunci pintu dan berangkat** untuk masuk ke Perjalanan.
6. Untuk menguji pembatalan cas, muat ulang halaman dan langsung kemas tas setelah langkah Colok powerbank dan Mandi kilat. Indikator kembali ke 0% dan menyatakan pengisian dihentikan sebelum penuh.

Kedua alur lulus di Chrome headless lewat `file://` tanpa error console.

## Uji M5

1. Buka `index.html?seed=8`, pilih **Buka Rutinitas**, **Kemas tas dengan rapi**, lalu **Kunci pintu dan berangkat**. Ringkasan menunjukkan **Fase 1 selesai** pada 07:05.
2. Pilih **Lanjut ke Perjalanan**. Peta memperlihatkan rute Rumah ke Dome, banner cuaca dan lalu lintas, serta efek hujan.
3. **Naik KRL lalu jalan kaki** terkunci sampai pemain memilih **Isi saldo kartu transport**. Kartu ojol menampilkan estimasi 20 menit dan harga Rp35.000.
4. Pilih **Beli jas hujan di minimarket**, lalu **Pesan ojek online**. Penanda bergerak menuju Dome dan permainan berpindah ke Gerbang.
5. Ulangi dengan `?seed=1` untuk menguji kondisi tanpa hujan. Isi saldo lalu pilih KRL untuk mencapai Gerbang melalui moda lain.

Kedua alur lulus di Chrome headless lewat `file://` tanpa error console. Alur KRL juga diuji dengan preferensi kurangi animasi.

## Uji M6

1. Buka `index.html?seed=8` dan mainkan jalur Uji M1 melalui kartu aksi. Setelah memilih ojol, pilih **Lanjut ke Gerbang** pada ringkasan fase.
2. Dompet menunjukkan **HP mati**. Setelah memilih **Antre di jalur digital**, meter antrean penuh dan tahapan pindah ke **Cek tas**. Jika email panitia dibaca, daftar barang terlarang tampil.
3. Pilih **Pemeriksaan tas oleh petugas**, **Colok HP ke powerbank**, lalu **Tunjukkan tiket dan kartu identitas**. QR muncul dengan status **Siap offline** dan tahapan maju ke **Masuk**.
4. Pilih **Masuk ke ruangan konser**. Jalur M1 menampilkan judul ending **Tepat Waktu, Tepat Segalanya** pada 07:53.
5. Ulangi dengan packing rapi dan ojol tanpa membaca email atau menyimpan tiket. Pilih antre reguler, cek tas, dan pakai powerbank. Dompet menunjukkan sinyal lemah sampai aksi **Coba buka tiket lewat internet** berhasil. Daftar barang terlarang tetap tersembunyi.

Alur tiket offline dan online lulus di Chrome headless lewat `file://` tanpa error console.

## Uji M7

1. Buka `index.html?seed=8` dan ikuti jalur Uji M1 melalui kartu aksi. Setelah masuk, periksa judul dan cerita ending, jam masuk 07:53, status keenam barang, ketiga meter, dan umpan balik.
2. Pilih **Ulangi seed ini**. Layar kembali ke Rumah pada 07:00. Jalankan `GAME.Engine.state().seed` di console untuk memastikan nilainya tetap 8. Ulangi aksi yang sama untuk memperoleh hasil yang sama.
3. Selesaikan permainan lagi lalu pilih **Main lagi**. Jam kembali ke 07:00 dan seed berbeda meski URL masih memuat `?seed=8`.
4. Untuk menguji kegagalan karena waktu, isi banyak aksi di Rumah dan pilih moda yang lambat. Ending gagal menampilkan **Jam akhir** dan status barang saat permainan berhenti.

Keenam ending dicapai melalui kartu aksi dan diverifikasi di Chrome headless lewat `file://` tanpa error console. Perbandingan mencakup teks cerita, tambahan kondisional, jam, barang, meter, umpan balik, dan perilaku kedua tombol.

## Uji M8

1. Buka `index.html?seed=8` dengan profil browser baru dan pilih **Koleksi Ending**. Keenam slot awal menampilkan siluet dan **???**.
2. Mainkan jalur Uji M1 melalui kartu aksi. Buka koleksi lagi. Judul **Tepat Waktu, Tepat Segalanya** terbuka dan lima slot lain masih tersembunyi.
3. Muat ulang halaman. Koleksi tetap tersimpan dan permainan dimulai dari Rumah pukul 07:00.
4. Setelah main ulang, periksa `GAME.Penyimpanan.baca().seedTerakhir` di console. Nilainya sama dengan `GAME.Engine.state().seed`.

Chrome headless lewat `file://` lulus tanpa error console, termasuk saat akses penyimpanan ditolak. Seed dicatat setiap kali permainan dimulai. Muat ulang mengikuti aturan seed URL yang sudah ada. Koleksi dan seed adalah satu-satunya isi penyimpanan.

## Uji M9

- Di console jalankan `GAME.Simulasi.jalankan(5000, 8)`. Dengan pemilihan aksi acak, gerbang tutup turun dari 55,32% ke 51,60% dan tepat waktu (sempurna, aman, drama) naik dari 6,36% ke 7,16%. Telat menyesal naik dari 36,32% ke 39,20%. Strategi pemain berbeda dari pemilihan acak. Batas masuk, peluang hujan, dan durasi aksi tetap sama.
- Jalankan `node tools/cek-data.js`. Hasil uji ialah 37 aksi, 0 peringatan, jalur 53 menit, dan slack 7 menit. Jalur Uji M1 melalui UI pada seed 8 tetap berakhir sempurna pada 07:53.
- Pakai Tab dan Enter untuk menelusuri tombol. Fokus tampak pada latar terang dan gelap. Setelah aksi terkunci karena sudah dipilih, fokus berpindah ke aksi tersedia berikutnya. Tutup dialog dan periksa fokus kembali ke tombol pembuka.
- Uji Chrome dan Edge headless lewat `file://` lulus tanpa error console game. Uji mencakup bingkai berlebar 390 px, fokus, kontras tombol utama, ukuran target minimal 44ÁE4, alur tiga fase, dan dialog koleksi.
- Pemilik mengonfirmasi uji HP fisik selesai. Model perangkat dan peramban tidak disebutkan.

## Uji M10

Buka `index.html?seed=8`, pilih **Buka Rutinitas**, colok powerbank, lalu mandi. Periksa perubahan HUD dan cincin cas. Baca email untuk melihat toast, buka Tas atau Koleksi Ending, lalu lanjutkan ke Dome dan ending. Ulangi dengan preferensi kurangi animasi aktif.

Kedua mode lulus di Chrome headless lewat `file://` tanpa error console. Jalur seed 8 tetap menghasilkan `sempurna` pukul 07:53. Pengujian animasi pada HP fisik belum dilakukan.

## Uji M11

Buka `index.html?seed=8`. Layar kunci menampilkan pembuka dari data Rumah. Buka **Rutinitas**, pilih **Lain-lain**, lalu periksa gulir dan fokus judul. Buka **Tas** atau **Koleksi Ending** lalu tutup dengan tombol atau Escape. Panel keluar sebelum menghilang.

Setelah berangkat, ketuk titik **Rumah** dan **Dome** di peta untuk membuka detail. Jam tidak berubah saat detail dibuka dan ditutup. Di Gerbang, ketuk tahapan untuk menggulir ke bagian terkait.

Chrome headless lewat `file://` lulus dalam mode normal dan kurangi animasi. Kedua mode mencapai `sempurna` pukul 07:53. Uji memeriksa permintaan gulir halus, fokus, animasi penutupan, dan kedua titik peta. Uji sentuh untuk perubahan ini belum dilakukan.

## Uji indikator sinyal

Buka `index.html?seed=10`, kemas tas dengan rapi, berangkat, dan pilih ojol. Di Gerbang, antre reguler, periksa tas, lalu pakai powerbank. Coba buka tiket online dua kali. Percobaan pertama tetap nol batang dan percobaan kedua mengisi satu batang. Tiket offline tidak mengubah indikator. Alur lulus di Chrome headless tanpa error console.

## Uji hint durasi

Buka Rutinitas. Kartu aksi awalnya menyembunyikan durasi. Tekan **Hint** dan tunggu 10 detik. Durasi hilang dan tombol menjadi **Hint habis**. Di Perjalanan dan Gerbang, jatah baru tersedia saat kartu aksi ditampilkan. Harga tidak ikut disembunyikan. Main ulang mengembalikan jatah semua fase. Langkah ini lulus di Chrome headless lewat file lokal.

## Uji M12

Pengujian M12 dijalankan dengan Node.js `v26.13.1` (Node VM memuat seluruh skrip inti dan data sesuai urutan `index.html`) serta kedua skrip pemeriksa di `tools/`:

1. `node tools/cek-data.js`: `OK`, `jumlah aksi: 37 | peringatan: 0`, jalur sempurna `53 menit -> selesai 7:53`, jalur semua bagus `64 menit`. Pemeriksa `GAME.Simulasi.periksaData()` kini juga memvalidasi blok `config.prolog` dan `config.rhythm`.
2. `node tools/cek-chart-draft.js`: `Normal: 358 note, 0 chord, valid`, `Hard: 657 note, 0 chord, valid`, `Extreme: 972 note, 32 chord, valid`, `0 kesalahan struktur. Belum playtest.`
3. **Seluruh 10 contoh tabel `BALANCING.md` + idempotensi `Prolog.selesaikan`:**
   - Secret skip ↁE`330` (`05:30`), alarm aktif, jam malam `1350` (`22:30`).
   - Normal 35% ↁE`390` (`06:30`), alarm aktif.
   - Normal 70% ↁE`420` (`07:00`), alarm aktif.
   - Normal 100% ↁE`420` (`07:00`), alarm aktif.
   - Normal 35% + retry 40% ↁE`405` (`06:45`), alarm aktif.
   - Normal 90% + retry 90% ↁE`487` (`08:07`), alarm lupa.
   - Normal 70% + Hard 70% ↁE`420` (`07:00`), alarm aktif.
   - Normal 90% + Hard 90% ↁE`472` (`07:52`), alarm lupa.
   - Normal 90% + Hard 90% + Extreme 90% ↁE`482` (`08:02`), alarm lupa.
   - Extreme dicapai dengan best 90% + 2 retry ↁE`510` (`08:30`, clamp dari `512` / `08:32`), alarm lupa.
4. **Batas akurasi 50% dan 85% tanpa pembulatan:** `49.99` (`rendah`, gagal clear, Lanjut ditolak, `06:30`), `50` (`sedang`, clear, `07:00`), `84.99` pada 2 attempt (`sedang`, `07:00`, alarm aktif), `85` pada 1 attempt (`tinggi`, `07:00`, alarm aktif) vs 2 attempt (`tinggi`, `07:52`, alarm lupa), serta Extreme selesai `<50%` (`extremeSelesai: true`, `extremeClear: false`, `+10` menit).
5. **Jam malam modulo 1440 (`0..5` attempt):** `1350 (22:30)`, `1380 (23:00)`, `1410 (23:30)`, `0 (00:00)`, `30 (00:30)`, `60 (01:00)`; `<0` dan `>5` melempar `RangeError`.
6. **Limit 5 attempt, skip 14.9/15 detik, abort teknis, dan validasi ketat:** `pilihSkip` pada `14.9` detik ditolak dan pada `15` detik diterima; skip setelah Play ditolak; attempt ke-6, lompat stage, mulai bukan `Normal`, retry attempt 1, retry beda stage, Lanjut setelah gagal `<50%`, Lanjut dari `Extreme`, dan input kosong/invalid ditolak. Abort teknis sebelum 1 hasil sah jatuh ke fallback `07:00` (`420`, alarm aktif, bukan secret `05:30`); abort teknis sesudah hasil sah memakai hasil sah terdahulu.
7. **Integrasi `Engine.baru(seed, hasilProlog)` & batas `08:15` (`495`):**
   - Input invalid melempar error tanpa merusak state aktif sebelumnya.
   - Bangun `08:30` (`510 > 495`): `state.akhir === "gerbang_tutup"`, `Engine.daftarAksi()` kosong, `Engine.jalankan()` ditolak, `state.log[0].jenis === "prolog"`, dan meter/baterai/item awal tidak berubah.
   - Bangun `08:07` (`487 <= 495`) dan simulasi tepat `08:15` (`495`): `state.akhir === null`, aksi pagi tersedia; aksi pertama pada `495` memajukan waktu `> 495` dan memicu `gerbang_tutup` sesuai aturan lama.
8. **Regresi baseline V1.0 & urutan skrip `index.html`:**
   - `Engine.baru(8)` (tanpa opsi) + jalur uji M1 ↁE`sempurna` pada menit `473` (`07:53`), `state.prolog === null`, `state.log` tidak berisi entri prolog.
   - Keenam ending lama (`ditolak`, `gerbang_tutup`, `telat_menyesal`, `drama`, `aman`, `sempurna`) seluruhnya lulus verifikasi deterministik.
   - `GAME.Simulasi.jalankan(2000, 8)` lulus (2000/2000 run selesai tanpa error: 47 ditolak, 1.023 gerbang tutup, 786 telat menyesal, 0 drama, 48 aman, 96 sempurna).
   - Urutan dan sintaks seluruh 18 skrip di `index.html` valid (`js/prolog.js` dimuat sebelum `js/engine.js`, `data/rhythm-charts.js` belum dihubungkan, label `V1.0` utuh).
9. **Catatan keterbatasan uji browser pada sesi M12:** Percobaan menjalankan `chrome.exe --headless=new --dump-dom` dari PowerShell di sandbox sesi ini keluar tanpa menghasilkan output DOM/console (0 baris), sehingga verifikasi pembukaan `index.html` melalui protokol `file://` di browser nyata belum terukur otomatis pada sesi ini dan perlu diperiksa dengan membuka `index.html` langsung di browser. Uji console cepat di browser: jalankan `GAME.Prolog.selesaikan({ skip: true })` (`menitBangun === 330`), `GAME.Engine.baru(8)` (baseline `420`), dan `GAME.Simulasi.periksaData()` (`OK`).

## Uji M13

Cara playtest manual (baik lewat klik dua kali `file://` maupun server HTTP lokal):
1. Buka `index.html?rhythm=Normal` (atau `?rhythm=Hard`, `?rhythm=Extreme`).
2. Gunakan kontrol **Offset** (`-10` / `0` / `+10` ms) dan pemilih **Segmen** (`0:00`, `0:45`, `1:30`, `2:10`) untuk meninjau sinkronisasi not awal, tengah, dan akhir.
3. Tekan **Mulai Lagu**, tunggu countdown `3-2-1`, mainkan dengan tombol `D`/`F`/`J`/`K` atau ketuk 4 pad sentuh di bawah (uji chord 2 lane di `Extreme`).
4. Uji **Jeda** (atau pindah tab/jendela) lalu **Lanjutkan** (kembali dengan countdown dari posisi audio terakhir), **Ulang Teknis**, dan **Keluar**.
5. Buka `index.html` tanpa parameter `?rhythm=` untuk memastikan menu `V1.0` dan permainan 3 fase V1.0 tetap utuh.

Hasil pengujian aktual terotomasi (Node.js `v26.13.1`):
1. `node tools/cek-chart-draft.js`: `Normal: 358 note, 0 chord, valid`, `Hard: 657 note, 0 chord, valid`, `Extreme: 972 note, 32 chord, valid`, `0 kesalahan struktur. Belum playtest.`
2. `node tools/cek-data.js`: `OK`, `jumlah aksi: 37 | peringatan: 0`, jalur sempurna `53 menit -> selesai 7:53`.
3. **Checker chart runtime (`RhythmEngine.periksaChart`)**: lulus pada ketiga chart draft (`Normal 358`, `Hard 657`, `Extreme 972 / 32 chord`) dan menolak chart tidak terurut, duplikat, atau `> 2` note simultan.
4. **Batas window & akurasi**: `-45`/`+45 ms` ↁE`perfect` (`1000`), `-46`/`+100 ms` ↁE`good` (`500`), `-101 ms` tidak kena, `+101 ms` ↁEauto-miss (`0`, combo reset), 1 note = 1 judgment, akurasi `(P + 0.5*G)/N*100` terverifikasi tepat.
5. **Chord 2 lane & kalibrasi offset**: chord dua lane pada timestamp sama dinilai independen; offset `+20 ms` menggeser pembacaan efektif tanpa mengubah `timeMs` chart asli.
6. **FPS-independence & frame gap 100 E50 ms (`RENDERER_ARCHITECTURE.md`)**: simulasi input identik pada clock audio untuk seluruh `972` note `Extreme` pada `30 Hz`, `60 Hz`, `120 Hz`, dan frame gap tidak teratur `100 E50 ms` menghasilkan hasil 100% identik (`skor: 694500`, `akurasi: 71.45%`).
7. **Renderer Canvas 2D**: DPR `3` di-clamp ke `2` (`780ÁE240` untuk CSS `390ÁE20`), resize ke mobile sempit `320ÁE00` DPR `1.5` (`480ÁE50`, `lebarLane: 80`), koordinat `hitungYNote(5000, 5000) === garisJudgmentY`, culling jendela terlihat hanya memproses `8/972` note pada `t=50000 ms`, `reducedMotion: true` aman, dan Canvas tanpa konteks 2D mengembalikan fallback `{ ok: false }`.
8. **Adapter input & audio**: `D/F/J/K` ke lane `0..3`, `event.repeat` diabaikan, multitouch `pointerId` independen, `pointercancel` melepas lane tanpa memicu judgment atau memengaruhi pointer lain, `visibilitychange`/`blur` melepas seluruh lane & memicu jeda fokus, `lepas()` membersihkan semua listener; `HTMLAudioElement` memakai `src` relatif `aset/rhythm/one-more-night.mp3` tanpa `fetch()`, menangani `play()` reject, `stalled`/`playing`, `ended`, dan `hancurkan()`.
9. **Regresi V1.0 & M12**: `Engine.baru(8)` tetap menghasilkan `sempurna` pada menit `473` (`07:53`), seluruh 10 contoh `BALANCING.md` dan keenam ending lama lulus, `Simulasi.periksaData()` mencetak `OK` (termasuk validasi `rhythmCharts`), 0 penggunaan `fetch()` di seluruh 23 skrip `index.html`, dan label `V1.0` tetap utuh.
10. **Catatan keterbatasan (jujur):** Belum ada playtest audio/sentuh oleh manusia pada perangkat nyata maupun pengukuran FPS/hardware latency perangkat fisik; draft chart sengaja tidak dimodifikasi secara spekulatif dan tetap berstatus `draft-unplaytested`.

## Uji M14

Cara uji manual lewat `file://` (`index.html`):
1. Tekan **Mulai** ↁElayar malam `22:30` pada status bar HP, HUD pagi tersembunyi, hanya tombol **Play** yang tampil.
2. Tunggu 15 detik layar aktif (uji juga pindah tab di detik ke-10 agar timer berhenti dan berlanjut saat kembali) ↁEtautan **"Tidur saja..."** muncul tenang tanpa notifikasi atau perubahan fokus, jam tetap `22:30`. Pilih **"Tidur saja..."** ↁEtransisi tidur ↁElayar kunci Rumah bertema subuh `05:30` (*Before the Sunrise*, alarm aktif).
3. Muat ulang dan tekan **Mulai** ↁE**Play** ↁEselesaikan `Normal`. Periksa status bar HP naik ke `23:00`, kartu hasil hanya menampilkan skor/akurasi/combo/P-G-M + dialog natural tanpa jam cerita/penalti, serta tombol **Berhenti** / **Retry** / **Lanjut (Hard)** sesuai hasil.
4. Uji **Main lagi** dan **Ulangi seed ini** dari layar ending ↁEkeduanya kembali ke prolog `22:30` dengan seed baru / seed sama.

Hasil pengujian aktual terotomasi (Node.js `v26.13.1`):
1. `node tools/cek-data.js`: `OK`, `37` aksi, `0` peringatan, jalur sempurna `53 menit -> selesai 7:53`.
2. `node tools/cek-chart-draft.js`: `0 kesalahan struktur. Belum playtest.`
3. **Timer Hidden Skip (`PrologSkin.buatTimerSkip`)**: belum terpicu pada `14.9` detik aktif, berhenti selama `30` detik saat `document.hidden = true`, terpicu tepat sekali pada `15.0` detik layar aktif, tidak terpicu ganda saat toggle tab ulang, dan `batal()` membersihkan timeout serta listener `visibilitychange`.
4. **Zero-leak dialog hasil**: seluruh variasi `PrologSkin.dialogHasil` lulus pengecekan bebas kata penalti, alarm, bangun, tidur, risiko, konser, menit, dan jam cerita.
5. **Narasi bangun & alarm aktual (`Prolog.narasiPagi`)**: terverifikasi untuk *Before the Sunrise* (`05:30`, `eksklusifSubuh: true`), fallback teknis (`07:00`), rendah + retry (`06:45`, mundur `15 menit`), tinggi lupa alarm (`07:52`, `"Tidak ada alarm terpasang."`), dan lewat batas masuk `08:15` (`08:30`, `Engine.baru` langsung `gerbang_tutup` dengan `0` aksi pagi). Tidak ada rumus internal yang bocor.
6. **Regresi M13 & integritas `index.html`**: seluruh acceptance tests M13 lulus, 24 skrip di `index.html` valid sintaks, `0` penggunaan `fetch()`, `skin-prolog.css` & `skin-prolog.js` terhubung berurutan, dan label versi `V1.0` tetap utuh.
7. **Catatan keterbatasan (jujur):** Uji interaktif penuh pada perangkat mobile/browser fisik belum dilakukan dalam sesi ini.

## Uji M15

Hasil pengujian aktual terotomasi (Node.js `v26.13.1`):
1. `node tools/cek-data.js`: `OK`, `37` aksi, `0` peringatan, jalur sempurna `53 menit -> selesai 7:53`.
2. `node tools/cek-chart-draft.js`: `0 kesalahan struktur. Belum playtest.`
3. **Secret ending `before_everyone`**:
   - Jalur kelayakan: secret skip (`05:30`) + jalur sempurna tiba pukul `06:23` (`383 <= 450`, slack `67` menit) ↁE`before_everyone`.
   - Batas `07:30` (`450`) ↁE`before_everyone`; `07:31` (`451`) ↁEjatuh ke `sempurna`.
   - Ada 1 masalah (`kerapian <= 3`) meski `<= 07:30` ↁEjatuh ke `aman`.
   - Non-skip (`Normal 35%`, bangun `06:30`, masuk `07:23`) ↁE`sempurna` (bukan `before_everyone`).
   - Tiket/ID tidak valid ↁEtetap `ditolak`.
   - Teks menyebut `soundcheck` dan tidak menjanjikan akses `backstage`.
4. **Secret ending `just_one_more`**:
   - 5 attempt sah + 2 retry bangun `08:30` (`510 > 495`) ↁE`Engine.baru` langsung `just_one_more`.
   - 5 attempt sah akurasi rendah (bangun `07:30`) lalu melewati `08:15` saat aksi pagi ↁE`just_one_more`.
   - 5 attempt + `>= 1` retry namun tiket/ID tidak valid ↁEtetap `ditolak` (tidak diganti `just_one_more`).
   - 3 attempt (bukan 5) atau baseline V1.0 yang lewat `08:15` ↁEtetap `gerbang_tutup`.
5. **Penyimpanan kompatibel, Encore unlock, & `localStorage` ditolak**:
   - Data V1.0 lama `{ ending: ["sempurna", "aman"], seedTerakhir: 42 }` tanpa `encoreTerbuka` dimuat utuh dengan `encoreTerbuka: false`.
   - Extreme selesai `< 50%` (`49.99%`) tidak membuka Encore; Extreme clear `>= 50%` membuka `encoreTerbuka: true` dan persisten setelah dimuat ulang.
   - Saat `localStorage` melempar `SecurityError`, tidak ada error dan koleksi + status Encore tetap berfungsi di memori.
6. **Isolasi Encore Mode & koleksi tidak membocorkan secret**:
   - Tombol `.menu-encore` bertanda `hidden` di `index.html` sebelum terbuka; ending rahasia (`rahasia: true`) tampil sebagai `"???"` tanpa judul/syarat sebelum ditemukan.
   - Menjalankan sesi rhythm di Encore tidak mengubah `Engine.state()`, `seedTerakhir`, maupun daftar `ending`.
   - Regresi baseline V1.0 (`Engine.baru(8)` sempurna menit `473`) dan seluruh acceptance tests M13 lulus.

## Uji M16

Hasil pengujian aktual terotomasi (Node.js `v26.13.1`):
1. `node tools/cek-data.js`: `OK`, `37` aksi, `0` peringatan, jalur sempurna `53 menit -> selesai 7:53`, jalur semua bagus `64 menit`.
2. `node tools/cek-chart-draft.js`: `Normal: 358 note (0 chord)`, `Hard: 657 note (0 chord)`, `Extreme: 972 note (32 chord)`, `0 kesalahan struktur. Belum playtest.`
3. **Uji kelayakan jalur tercepat dari `07:52` (`472`):**
   - Jalur tercepat mutlak (tanpa macet/kejadian buruk): `screenshot_tiket` (2m) + `packing_asal` (1m) + `berangkat` (1m) + `moda_ojol` (20m) + `antre_digital` (4m) + `cek_tas` (3m) + `pakai_powerbank` (1m) + `tunjukkan_tiket_id` (1m) + `masuk_ruangan` (1m) = **34 menit**.
   - Dari bangun `07:52` (`472`), jalur tercepat mutlak tiba pukul `08:26` (`506 > 495`), sehingga bangun `07:52`, `08:02`, `08:07`, dan `08:30` memang tidak terselamatkan terhadap batas gerbang `08:15` (sesuai catatan `BALANCING.md`, bukan bug). Durasi baseline V1.0 tidak diubah.
4. **Simulasi deterministik 2000 run per cabang (`seed = 8`, pilihan aksi acak merata; diverifikasi 2ÁEberturut-turut 100% identik):**
   - **Baseline V1.0 (`07:00`)** & **Normal 70% (`07:00`)** (identik 100%): `ditolak` 47 (2,4%), `gerbang_tutup` 1.023 (51,1%), `telat_menyesal` 786 (39,3%), `aman` 48 (2,4%), `sempurna` 96 (4,8%).
   - **Secret Skip (`05:30`)**: `before_everyone` 1.550 (77,5%), `aman` 369 (18,4%), `ditolak` 76 (3,8%), `drama` 3 (0,1%), `sempurna` 2 (0,1%).
   - **Normal 35% (`06:30`)**: `sempurna` 1.347 (67,3%), `aman` 333 (16,6%), `telat_menyesal` 209 (10,4%), `ditolak` 77 (3,9%), `gerbang_tutup` 33 (1,6%), `drama` 1 (0,1%).
   - **Normal 35% + Retry 40% (`06:45`)**: `telat_menyesal` 731 (36,5%), `sempurna` 691 (34,5%), `gerbang_tutup` 286 (14,3%), `aman` 211 (10,6%), `ditolak` 77 (3,9%), `drama` 4 (0,2%).
   - **Normal 70% + Hard 70% + Extreme 70% (`07:10`)**: `gerbang_tutup` 1.655 (82,8%), `telat_menyesal` 317 (15,8%), `ditolak` 23 (1,1%), `sempurna` 3 (0,1%), `aman` 2 (0,1%).
   - **Normal 90% + Hard 90% (`07:52`, lupa alarm)**: `gerbang_tutup` 2.000 (100,0%).
   - **Normal 90% + Hard 90% + Extreme 90% (`08:02`)**: `gerbang_tutup` 2.000 (100,0%).
   - **Normal 90% + Retry 90% (`08:07`)**: `gerbang_tutup` 2.000 (100,0%).
   - **Extreme best 90% + 2 retry (`08:30` clamp)**: `just_one_more` 2.000 (100,0%).
5. **Regresi penuh**: seluruh 8 ending (`ditolak`, `gerbang_tutup`, `telat_menyesal`, `drama`, `aman`, `sempurna`, `before_everyone`, `just_one_more`), acceptance tests M13 (FPS-independence 30/60/120 Hz & frame gap 100 E50 ms, DPR/resize, pointercancel, audio adapter), dan M15 (Encore persistensi/isolasi) lulus tanpa error.
6. **Yang BELUM diuji pada sesi ini (jujur, tidak diklaim lulus):**
   - Playtest musikal manusia terhadap 3 draft chart (`Normal`, `Hard`, `Extreme`  Estatus masih `draft-unplaytested`).
   - Uji browser desktop & HP fisik nyata lewat `file://` dan HTTP(S) (audio playback aktual, sentuh multitouch, resize/orientasi, `prefers-reduced-motion`, reload, tab hide/show, console).
   - Benchmark FPS renderer Canvas 2D nyata pada perangkat fisik (perangkat, browser, viewport/DPR, durasi pengukuran, median/p95 frame interval bagian terpadat Extreme, definisi dropped frames).
   - Verifikasi hak publikasi/distribusi soundtrack `aset/rhythm/one-more-night.mp3` (blocker publikasi).

## Uji M17

Seluruh uji M17 tersimpan permanen di `tools/cek-rhythm-core.js` dan dijalankan bersama kedua checker lama (Node.js `v26.13.1`):
1. `node tools/cek-rhythm-core.js` — seluruh 7 grup lulus (`SEMUA ACCEPTANCE TESTS M17 LULUS.`):
   - **PASS 1:** `akurasiLive === null` saat denominator `0`, 20/358 Normal → live `100%` / final `5.58659...%`, Full Perfect `100%` (`S`, `FC: true`), Full Perfect + 2 ghost `99.8605...%` (`S`, `FC: false`, combo putus), no input `0%` (`D`), Good-only 0 ghost `50%` (`C`, `clear: true`, `FC: true`), `P + G + M === N`.
   - **PASS 2 (Abandoned Accuracy):** 20 Perfect di awal Normal (live `100%`) lalu `batalkanLagu` → `akurasiAkhir = 20/358*100 = 5.58659...%` (`clear: false`, `FC: false`), resolusi prolog memakai denominator penuh (`kategori: rendah`, bangun `06:30`, bukan `07:00`); 20 Perfect + 4 ghost → `20/359*100`; attempt 1 `90%` + attempt 2 abandoned 20 Perfect → `bestAccuracy` tetap `90%`.
   - **PASS 3 (Retry Accounting & Recovery Teknis):** voluntary restart mencatat attempt 1 `abandoned` (+30 menit) + attempt 2 `retry: true` (+30 menit, `retryCount: 1`, penalti retry `+15` menit); voluntary quit tanpa mengulang tidak menambah `retryCount`; abandoned `>= 50%` tidak bisa Lanjut; abandoned Extreme tidak menambah `+10` menit dan tidak membuka Encore; batas 5 attempt menolak attempt ke-6; menu Pause di `skin-rhythm.js` terverifikasi tidak memiliki `"Ulang Teknis"` gratis.
   - **PASS 4 (Timestamp & Miss Grace `50 ms`):** batas inklusif `±45/±100 ms`, tie-break ke note lebih awal, chord 2 lane independen; pada `waktuLaguMs = timeMs + 130` (dalam grace `150 ms`), timestamp `+45` → Perfect, `+100` → Good, `+101` → bukan Good (grace tidak memperluas window); delay di luar grace (`waktuLaguMs = 4250`) tidak melakukan rollback miss dan menaikkan `terlambatGrace`; 0 ghost & 0 judgment pada seluruh 8 state non-playing dan pre-roll `-500 ms`; pre-roll `-300 ms` tetap mengembalikan note terlihat di renderer; offset `±100` tidak memutasi chart.
   - **PASS 5 (Anti-Spam & FPS-Independence):** spam 4 lane tiap `65 ms` menghasilkan `< 50%` final accuracy pada Normal, Hard, dan Extreme; pola cepat sah Extreme tanpa cooldown → `100%` Perfect; simulasi 30/60/120 Hz + frame gap `100–250 ms` pada Extreme 972 note 100% identik.
   - **PASS 6 (Input Dedup & Audio Lifecycle):** dedup `0 → 1` mengabaikan tahanan ganda keyboard + pointer di lane sama; retrigger pasca-release bekerja; generation token mengabaikan stale promise/event sesi lama tanpa side effect (mencakup 5 skenario overlap generasi: resolve B lalu stale A, resolve stale C lalu D, reject stale E sesudah F aktif, resolve/reject stale `preUnlockDariGesture` sesudah playback aktif tanpa mutasi `audio.muted`, serta stale DOM `playing`/`waiting`/`ended` & stale buffering timeout sesudah `jeda()`); pre-unlock muted memulihkan `muted = false`; `stalled` tidak membekukan saat aktif; `waiting` membekukan + timeout memicu `buffering_timeout`; normalisasi timestamp monotonic & fallback aman; 20× siklus `buatAudio`/`hancurkan` menyisakan 0 listener.
   - **PASS 7 (Legacy & Regresi V1.0):** 10 contoh `BALANCING.md` (payload legacy tanpa `outcome`) menghasilkan jam bangun & alarm 100% identik; `Engine.baru(8)` jalur sempurna → `sempurna` menit `473` (`07:53`); `Simulasi.periksaData()` `OK`; 0 `fetch()` lokal di seluruh 24 skrip `index.html`.
2. `node tools/cek-data.js`: `OK`, `37` aksi, `0` peringatan, jalur sempurna `53 menit -> selesai 7:53`.
3. `node tools/cek-chart-draft.js`: `Normal: 358 note (0 chord)`, `Hard: 657 note (0 chord)`, `Extreme: 972 note (32 chord)`, `0 kesalahan struktur. Belum playtest.`
4. **Keterbatasan jujur (belum diuji di sesi ini):** Uji audio browser nyata (`file://` Windows, Android Chrome, iOS Safari) dan playtest fisik langsung pada pre-roll countdown & buffering nyata belum dilakukan oleh agen; seluruh uji lifecycle audio pada M17 menggunakan mock `Audio` deterministik di Node VM.

## Uji M18

Seluruh uji terotomasi M18 tersimpan permanen di `tools/cek-rhythm-ui.js` dan dijalankan bersama regression suite M17 serta kedua checker lama (Node.js `v26.13.1`):
1. `node tools/cek-rhythm-ui.js` — seluruh 6 grup lulus (`SEMUA ACCEPTANCE TESTS M18 LULUS.`):
   - **PASS 1 (Shared Geometry 7 Viewport × 3 Posisi Receptor = 21/21):** selisih pusat receptor DOM vs garis judgment Canvas `<= 1 CSS px` pada `320×568`, `360×640`, `375×667`, `390×844`, `412×915`, `667×375`, dan `1280×800`, serta seluruh pad sentuh `>= 44×44 CSS px`.
   - **PASS 2 (Scroll Speed Independence):** mengubah `approachMs` (`500`, `550` preset cepat, `1100` default, `1800`) hanya mengubah koordinat Y visual note dan tidak mengubah `timeMs` chart, window judgment `±45/±100 ms`, skor, maupun akurasi.
   - **PASS 3 (Timing Offset ± & Kalibrasi Median):** arah positif (`+40 ms`) dan negatif (`-40 ms`) bekerja sesuai konvensi `waktuEfektifMs = songTimeMs + offsetMs`; `hitungOffsetKalibrasi` membuang `4` tap pemanasan, membutuhkan minimal `12` tap terukur, memakai median tahan outlier, dan melakukan clamp ke `-200..+200 ms`.
   - **PASS 4 (Preferensi, Migrasi Legacy, & Remap):** data penyimpanan V1.0/M15 lama bermigrasi mulus tanpa menghapus `ending`/`seedTerakhir`/`encoreTerbuka`; nilai di luar batas di-clamp; remap menolak duplikat & tombol terlarang (`Escape`, `Tab`, `Enter`, `Space`, dll.); aman saat `localStorage` ditolak (`SecurityError`).
   - **PASS 5 (Hidden Skip Pause & Non-Ranked Isolation):** `PrologSkin.buatTimerSkip` menjeda hitungan `15` detik selama `PengaturanUI` terbuka (`setJedaEksternal(true)`) lalu melanjutkannya setelah ditutup; preview & kalibrasi tidak memicu commit attempt/cerita/Encore.
   - **PASS 6 (Integritas Skrip & Regresi):** seluruh 25 skrip `index.html` valid sintaks, `0` penggunaan `fetch()`, label versi menu tetap `V1.1`.
2. `node tools/cek-rhythm-core.js` — seluruh 7 grup lulus (`SEMUA ACCEPTANCE TESTS M17 LULUS.`).
3. `node tools/cek-data.js` — `OK`, `37` aksi, `0` peringatan, jalur sempurna `53 menit -> selesai 7:53`.
4. `node tools/cek-chart-draft.js` — `Normal: 358 note (0 chord)`, `Hard: 657 note (0 chord)`, `Extreme: 972 note (32 chord)`, `0 kesalahan struktur. Belum playtest.`
5. **Verifikasi visual aktual di Chromium (`http://127.0.0.1:4173`, `0` error console):**
   - 7 tangkapan layar diverifikasi: Ready (`390×844`), Gameplay (`390×844`), Settings (`390×844`), Pause (`390×844`, tanpa `Ulang Teknis`), Result (`390×844`), layar sempit (`320×568`, pad `75×77 px`, `0` overflow), dan landscape (`667×375`, bingkai rhythm melebar hingga `640 px`, pad `155×64 px`, overlay dapat di-scroll).
6. **Keterbatasan jujur (belum diuji di sesi ini, dicatat untuk QA M21):**
   - Kenyamanan genggaman dua ibu jari di ponsel fisik, kecukupan rentang preset receptor `±12 px`, serta benchmark FPS nyata pada perangkat kelas bawah belum diuji secara fisik.
   - Pengujian stale DOM audio event ketika generasi playback baru sudah aktif serta audio browser nyata lintas perangkat (`file://` Windows, Android Chrome, iOS Safari) dicatat ke daftar QA **M21**.

## Masalah terbuka

- Koleksi berbasis penyimpanan browser. Jika akses ditolak, koleksi hanya tersedia selama halaman terbuka.
- Hak distribusi/publikasi soundtrack `aset/rhythm/one-more-night.mp3` (lagu AI generatif pemilik) belum diverifikasi  Emenjadi blocker publikasi sebelum rilis publik V1.1.
- Draft beatmap `data/rhythm-charts.js` berstatus `draft-unplaytested`; belum divalidasi secara musikal maupun playtest perangkat nyata (dikerjakan di M13–M16).
- Verifikasi buka `index.html` via `file://` di browser nyata setelah penambahan `<script src="js/prolog.js">` belum terukur otomatis di sesi M12 karena Chrome headless CLI tidak mengeluarkan output di sandbox.

## Asumsi dan catatan teknis

- Penomoran milestone V1.1 di `TASKS.md` dimulai dari `M12` hingga `M16` sesuai `update/V1.1/TASKS.md` (berbeda dari pesan commit poles V1.0 pasca-M11 yang sebelumnya sempat memakai label `M12`–`M21` di riwayat Git).
- `GAME.Prolog` menyediakan API murni: `buatSesi()`, `opsiBerikut(sesi)`, `catatAttempt(sesi, entri)`, `pilihSkip(sesi, opsi)`, `jamMalam(jumlahAttempt)`, `kategoriAkurasi(akurasi)`, `validasi(masukan)`, dan `selesaikan(masukan)`.
- `GAME.Engine.baru(seed, hasilProlog)` selalu menghitung ulang hasil resolusi melalui `GAME.Prolog.selesaikan(hasilProlog)` dari daftar `attempt` / `skip` / `abortTeknis` agar nilai `menitBangun` dan `alarmAktif` tidak dapat dimanipulasi oleh caller UI. Memanggil `Engine.baru(seed)` tanpa argumen kedua tetap identik dengan baseline V1.0 (`menit: 420`, `prolog: null`).
- Pada `config.rhythm.offsetDefaultMs` (default `0`), konvensi tanda yang didokumentasikan di `SPEC.md` adalah nilai positif memajukan waktu pembacaan terhadap clock audio (`waktuEfektifMs = songTimeMs + offsetMs`).
- Strategi staging Git per milestone: M12 hanya men-stage 9 file perubahan M12 (`AGENTS.md`, `SPEC.md`, `TASKS.md`, `HANDOFF.md`, `data/config.js`, `js/prolog.js`, `js/engine.js`, `js/simulasi.js`, `index.html`). File untracked paket V1.1 untuk M13 (`aset/rhythm/one-more-night.mp3`, `data/rhythm-charts.js`, `tools/cek-chart-draft.js`) direncanakan di-stage pada M13; folder referensi `update/V1.1/` dipertahankan utuh hingga keputusan rilis/pengarsipan pada M16.
- Seed dari URL berlaku saat halaman dimuat. Tombol **Main lagi** memilih seed baru tanpa membaca URL. Saat gagal masuk, layar menampilkan jam berakhirnya permainan.
- QR adalah ilustrasi tiket dalam game. Antrean selesai dalam satu aksi engine, sehingga meter berpindah langsung dari kosong ke penuh. Daftar larangan diambil dari kalimat pertama email panitia.
- Ringkasan berangkat ditutup lewat tombol lanjut. Penanda bergerak sebelum engine menjalankan aksi moda. Jeda visual ini tidak dihitung sebagai waktu permainan dan dilewati jika preferensi kurangi animasi aktif.
- Pemain membuka dan bisa kembali ke layar kunci secara manual. Berpindah layar tidak memajukan jam. Notifikasi yang memiliki tautan menjalankan aksi sesuai data.
- Cas dimulai setelah aksi colok selesai. Packing membatalkan cas yang masih berjalan saat aksi packing dimulai, sesuai petunjuk tentang powerbank yang dicabut sebelum penuh.
- Efek yang memaksa ending mendapat prioritas. Pada aksi masuk, kelengkapan tiket dan ID dievaluasi sebelum batas jam sesuai urutan ending di SPEC. Pada aksi lain, batas jam diperiksa sebelum fase berikutnya atau jalan buntu.
- `GAME.Engine.daftarAksi()` mengembalikan entri `{ aksi, tersedia, alasan }`. `GAME.Engine.jalankan(id)` mengembalikan `{ ok, state, peristiwa }` ketika berhasil dan `{ ok, alasan, state }` ketika terkunci. `GAME.Engine.state()` membaca state aktif. ID ending tersimpan di `state.akhir`.
- Daftarkan skin dengan `GAME.Skin.daftar(id, skin)`. Router memanggil `mount(container, { onAksi })`, `render(state, fase, tampilan)`, dan `unmount()`. Skin dapat memakai `GAME.UI.kartuAksi(entri, onAksi)`.
- Status bar menampilkan empat batang di Rumah dan tiga di Perjalanan sebagai indikator visual. Di Dome, indikator memakai hasil cari sinyal dari engine: nol sebelum berhasil, satu setelah tiket online terbuka. Saat baterai nol, indikator dicoret.
- Penyetelan M9 mengurangi peluang macet ojol, macet mobil, kereta telat, dan antre panjang serta menaikkan peluang sinyal dome. Durasi tetap mengikuti data aksi.

## Berikutnya

- **M19 — Musical Chart Refinement (V1.1.1)** (menunggu review M18 & persetujuan pemilik sebelum mulai).

## Ide/pertanyaan

- Menjelang M16, perlu konfirmasi pemilik apakah folder referensi `update/V1.1/` (termasuk `master-timing.json`) ikut di-track di Git atau dikeluarkan dari paket rilis publik.
