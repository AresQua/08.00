# AGENTS.md — Aturan untuk Codex

Proyek: **Jam 8 Tepat** (judul sementara) — game puzzle berbasis pilihan, tampilan ala aplikasi HP.
Pemain bangun 07:00 dan harus masuk ruangan konser vocaloid sebelum 08:00, dengan rapi, pantas, dan perlengkapan lengkap.

## Wajib dibaca sebelum menulis kode
1. `SPEC.md` — aturan game, UI per fase, ending. **Sumber kebenaran.**
2. `data/*.js` — semua aksi, durasi, efek, ending. **Jangan mengarang aksi/angka baru di luar file ini.**
3. `TASKS.md` — kerjakan SATU task per sesi, urut dari atas.
4. `HANDOFF.md` — status terakhir. Baca di awal sesi, perbarui di akhir sesi.

## Aturan teknis (tidak boleh dilanggar)
- **HTML + CSS + JavaScript biasa.** Tanpa framework, tanpa bundler, tanpa CDN, tanpa npm.
- **Jangan pakai ES module (`import`/`export`) dan jangan `fetch()` file lokal.** Game harus jalan hanya dengan klik dua kali `index.html` (protokol `file://`). Pakai `<script>` klasik dan namespace global `window.GAME`.
- Data game ada di `data/*.js` (bukan JSON) supaya tetap bisa dimuat lewat `file://`.
- **Engine tidak boleh menyentuh DOM.** `js/engine.js`, `js/rng.js`, `js/kondisi.js`, `js/ending.js` hanya mengurus state dan aturan. Semua tampilan ada di `js/skin/` dan `js/ui-inti.js`.
- **Satu skin = satu file JS + satu file CSS** per fase. Jangan menggabungkan tampilan antar fase dalam satu template. Lihat bagian "UI custom per fase" di `SPEC.md`.
- Semua angka keseimbangan (peluang, durasi tambahan, ambang) ada di `data/config.js`. Jangan hardcode di engine.
- Semua lemparan acak memakai `js/rng.js` (RNG ber-seed). Jangan pakai `Math.random()` langsung. Seed bisa dipaksa lewat `?seed=123` di URL untuk pengujian.
- Teks yang tampil ke pemain: **bahasa Indonesia**. Komentar kode: bahasa Indonesia, singkat.
- Tanpa aset berhak cipta. Dilarang memakai karakter, nama, logo, atau gambar dari franchise vocaloid mana pun. Semua visual orisinal (CSS/SVG).
- Layout mobile-first: bingkai HP 390x844 di tengah layar desktop; harus bisa dipakai di layar HP sungguhan.
- Penyimpanan lokal (`localStorage`) hanya lewat `js/penyimpanan.js`, dibungkus try/catch.

## Cara bekerja
- Jangan mengubah skema data tanpa memperbarui `SPEC.md` di commit/sesi yang sama.
- Setelah mengubah `data/*.js`, jalankan `node tools/cek-data.js` (jika Node tersedia) dan pastikan 0 peringatan.
- Jangan menambah fitur yang tidak ada di `TASKS.md`. Kalau ada ide, tulis di `HANDOFF.md` bagian "Ide/pertanyaan".
- Setelah selesai satu task: centang di `TASKS.md`, perbarui `HANDOFF.md`, jelaskan cara mengujinya.
- Kalau spesifikasi ambigu, pilih opsi paling sederhana yang sesuai `SPEC.md` dan catat asumsinya di `HANDOFF.md`. Jangan berhenti untuk bertanya hal kecil.
- Jangan menghapus atau menulis ulang file yang sudah jadi tanpa alasan yang tercatat.

## Git
- Setelah satu task selesai DAN lolos pengujiannya, buat satu commit dengan pesan format: "M<nomor>: <ringkasan singkat>" (contoh: "M2: pemeriksa data dan simulasi").
- Jika folder ini belum repositori Git, jalankan `git init` dulu dan buat commit awal.
- Jangan commit kalau pengujian gagal atau ada error di console.
- Jangan `git push`, jangan `git reset --hard`, jangan force, dan jangan menghapus riwayat commit.
- Satu task = satu commit. Commit awal M0 dan M1 adalah pengecualian satu kali.