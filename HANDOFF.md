# HANDOFF.md — Serah-terima antar sesi

## Status terakhir

- M0–M2 selesai diimplementasikan. Milestone berikutnya **M3**.
- Data aksi, konfigurasi, dan teks ending tetap memakai berkas asli. `node tools/cek-data.js` melaporkan 37 aksi dan 0 peringatan.

## Keputusan yang sudah final

- Tiga fase berurutan: rumah, perjalanan, dan gerbang dome. Setiap fase memiliki berkas skin JS dan CSS sendiri.
- UI ala aplikasi HP memakai tema dan tata letak berbeda per fase.
- Masuk setelah 08:00 dan sampai 08:15 menghasilkan `telat_menyesal` jika tiket dan ID valid.
- Hujan diundi sekali. Kejadian lain diundi saat aksi terkait dijalankan. Ramalan cuaca memakai peluang dari konfigurasi.
- HTML, CSS, dan JavaScript biasa melalui `file://`.

## Uji M0

Klik dua kali `index.html`. Bingkai HP menampilkan pukul 07:00, baterai 12%, area skin, dan HUD kosong. Bingkai berukuran 390×844 pada layar yang cukup besar dan mengecil mengikuti viewport. Buka console untuk memeriksa error. Pemuatan skrip sesuai urutan HTML dan status awal teruji lewat Node VM dengan DOM tiruan. Chrome headless di lingkungan ini mengalami masalah proses GPU, jadi tampilan langsung dan console browser masih perlu dicek manual.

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

## Masalah terbuka

- Pemeriksaan visual langsung M0 masih terbuka. M2 diuji dengan memuat skrip HTML dan memeriksa keluaran console melalui Node VM.

## Asumsi dan catatan teknis

- Cas dimulai setelah aksi colok selesai. Packing membatalkan cas yang masih berjalan saat aksi packing dimulai, sesuai petunjuk tentang powerbank yang dicabut sebelum penuh.
- Efek yang memaksa ending mendapat prioritas. Pada aksi masuk, kelengkapan tiket dan ID dievaluasi sebelum batas jam sesuai urutan ending di SPEC. Pada aksi lain, batas jam diperiksa sebelum fase berikutnya atau jalan buntu.
- `GAME.Engine.daftarAksi()` mengembalikan entri `{ aksi, tersedia, alasan }`. `GAME.Engine.jalankan(id)` mengembalikan `{ ok, state, peristiwa }` ketika berhasil dan `{ ok, alasan, state }` ketika terkunci. `GAME.Engine.state()` membaca state aktif. ID ending tersimpan di `state.akhir`.
- Angka keseimbangan masih angka awal. Penyetelan ada di M9.

## Berikutnya

- M3, bingkai UI dan HUD.

## Ide/pertanyaan

- Belum ada.
