# HANDOFF.md — Serah-terima antar sesi

## Status terakhir

- M0 dan M1 selesai diimplementasikan. Milestone berikutnya **M2**.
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

## Asumsi dan catatan teknis

- Cas dimulai setelah aksi colok selesai. Packing membatalkan cas yang masih berjalan saat aksi packing dimulai, sesuai petunjuk tentang powerbank yang dicabut sebelum penuh.
- Efek yang memaksa ending mendapat prioritas. Pada aksi masuk, kelengkapan tiket dan ID dievaluasi sebelum batas jam sesuai urutan ending di SPEC. Pada aksi lain, batas jam diperiksa sebelum fase berikutnya atau jalan buntu.
- `GAME.Engine.daftarAksi()` mengembalikan entri `{ aksi, tersedia, alasan }`. `GAME.Engine.jalankan(id)` mengembalikan `{ ok, state, peristiwa }` ketika berhasil dan `{ ok, alasan, state }` ketika terkunci. `GAME.Engine.state()` membaca state aktif. ID ending tersimpan di `state.akhir`.
- Angka keseimbangan masih angka awal. Penyetelan ada di M9.

## Berikutnya

- M2, pemeriksa data dan simulasi.

## Ide/pertanyaan

- Belum ada.
