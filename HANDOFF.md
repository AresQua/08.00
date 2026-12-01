# HANDOFF.md — Serah-terima antar sesi

## Status terakhir

- M0–M9 selesai. Pemilik mengonfirmasi seluruh pengujian telah selesai.
- Peluang kejadian disetel di M9. Data aksi dan teks ending tetap memakai berkas asli. `node tools/cek-data.js` melaporkan 37 aksi dan 0 peringatan.

## Keputusan yang sudah final

- Tiga fase berurutan: rumah, perjalanan, dan gerbang dome. Setiap fase memiliki berkas skin JS dan CSS sendiri.
- UI ala aplikasi HP memakai tema dan tata letak berbeda per fase.
- Masuk setelah 08:00 dan sampai 08:15 menghasilkan `telat_menyesal` jika tiket dan ID valid.
- Hujan diundi sekali. Kejadian lain diundi saat aksi terkait dijalankan. Ramalan cuaca memakai peluang dari konfigurasi.
- HTML, CSS, dan JavaScript biasa melalui `file://`.

## Uji M0

Klik dua kali `index.html`. Bingkai HP menampilkan pukul 07:00, baterai 12%, area skin, dan HUD. Bingkai berukuran 390×844 pada layar yang cukup besar dan mengecil mengikuti viewport. Buka console untuk memeriksa error. Pada M3, Chrome headless berhasil memuat halaman lewat file lokal dan memeriksa status awal, CSS bingkai, dan console.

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
    if (!hasil.ok) throw new Error(id + " — " + hasil.alasan);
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
- Uji Chrome dan Edge headless lewat `file://` lulus tanpa error console game. Uji mencakup bingkai berlebar 390 px, fokus, kontras tombol utama, ukuran target minimal 44×44, alur tiga fase, dan dialog koleksi.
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

Buka Rutinitas. Kartu aksi awalnya menyembunyikan durasi. Tekan **Hint durasi** dan tunggu 10 detik. Durasi hilang dan tombol menjadi **Hint habis**. Di Perjalanan dan Gerbang, jatah baru tersedia saat kartu aksi ditampilkan. Harga tidak ikut disembunyikan. Main ulang mengembalikan jatah semua fase. Langkah ini lulus di Chrome headless lewat file lokal.

## Masalah terbuka

- Koleksi berbasis penyimpanan browser. Jika akses ditolak, koleksi hanya tersedia selama halaman terbuka.

## Asumsi dan catatan teknis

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

- Semua milestone awal selesai.

## Ide/pertanyaan

- Belum ada.
