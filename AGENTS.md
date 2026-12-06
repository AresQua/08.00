# AGENTS.md — Aturan untuk Codex

Proyek: **08.00** (V1.1 — *The Night Before*) — game puzzle berbasis pilihan, tampilan ala aplikasi HP.
Prolog malam dimulai pukul 22:30 (rhythm game di HP karakter) yang menentukan jam bangun dan kondisi alarm di pagi hari; pemain lalu menjalani tiga fase pagi (baseline 07:00) dan harus masuk ruangan konser vocaloid sebelum 08:00, dengan rapi, pantas, dan perlengkapan lengkap.

## Wajib dibaca sebelum menulis kode
1. `SPEC.md` — aturan game, kontrak prolog/rhythm, arsitektur DOM + Canvas 2D, UI per fase, ending. **Sumber kebenaran.**
2. `data/*.js` — semua aksi, durasi, efek, ending, konfigurasi, dan chart rhythm. **Jangan mengarang aksi/angka baru di luar file ini.**
3. `TASKS.md` — kerjakan SATU task per sesi, urut dari atas.
4. `HANDOFF.md` — status terakhir. Baca di awal sesi, perbarui di akhir sesi.

## Aturan teknis (tidak boleh dilanggar)
- **HTML + CSS + JavaScript biasa.** Tanpa framework, tanpa bundler, tanpa CDN, tanpa npm, tanpa migrasi WebGL, WebGPU, atau WASM.
- **Jangan pakai ES module (`import`/`export`) dan jangan `fetch()` file lokal.** Game harus jalan hanya dengan klik dua kali `index.html` (protokol `file://`). Pakai `<script>` klasik dan namespace global `window.GAME`.
- Data game ada di `data/*.js` (bukan JSON runtime), termasuk `data/rhythm-charts.js`, supaya tetap bisa dimuat lewat `file://`.
- **Engine dan modul logika murni tidak boleh menyentuh DOM, Canvas, audio, atau timer browser.** `js/engine.js`, `js/rng.js`, `js/kondisi.js`, `js/ending.js`, `js/prolog.js`, dan (pada M13) modul judgment/state rhythm murni (`js/rhythm-engine.js`) hanya mengurus state dan aturan.
- **Arsitektur hybrid HTML DOM/CSS + Canvas 2D:**
  - Story, menu, layar hasil, dialog, status bar HP (jam diegetic), serta HUD/kontrol aksesibel rhythm memakai **HTML DOM/CSS** (HUD rhythm diperbarui saat nilai berubah, bukan setiap frame).
  - Playfield rhythm (lane, note, garis judgment, efek hit) wajib memakai **satu Canvas 2D** di dalam skin rhythm, dengan renderer Canvas dan adapter audio/input yang terpisah dari judgment/state murni.
  - Audio lokal default memakai `HTMLAudioElement` dengan `src` relatif (tanpa `fetch`). Web Audio API opsional hanya jika kompatibel `file://` tanpa mewajibkan `decodeAudioData`/`fetch` lokal. Clock audio adalah sumber waktu otoritatif; `requestAnimationFrame` hanya untuk render.
- **Satu skin = satu file JS + satu file CSS** per fase (termasuk skin prolog/rhythm). Jangan menggabungkan tampilan antar fase dalam satu template. Lihat bagian "UI custom per fase" di `SPEC.md`.
- Semua angka keseimbangan (peluang, durasi tambahan, ambang, aturan prolog, window rhythm) ada di `data/config.js`. Jangan hardcode di engine.
- Semua lemparan acak memakai `js/rng.js` (RNG ber-seed). Jangan pakai `Math.random()` langsung. Seed bisa dipaksa lewat `?seed=123` di URL untuk pengujian.
- Teks yang tampil ke pemain: **bahasa Indonesia**. Komentar kode: bahasa Indonesia, singkat.
- Tanpa aset berhak cipta. Dilarang memakai karakter, nama, logo, lirik, audio referensi, atau gambar dari franchise vocaloid mana pun. Semua visual orisinal (CSS/SVG/Canvas).
- Layout mobile-first: bingkai HP 390x844 di tengah layar desktop; harus bisa dipakai di layar HP sungguhan tanpa menonaktifkan zoom browser secara global.
- Penyimpanan lokal (`localStorage`) hanya lewat `js/penyimpanan.js`, dibungkus try/catch.

## Cara bekerja
- Jangan mengubah skema data tanpa memperbarui `SPEC.md` di commit/sesi yang sama.
- Setelah mengubah `data/*.js`, jalankan `node tools/cek-data.js` (jika Node tersedia) dan pastikan 0 peringatan. Setelah mengubah `data/rhythm-charts.js`, jalankan `node tools/cek-chart-draft.js` dan pastikan 0 kesalahan struktur.
- Jangan menambah fitur yang tidak ada di `TASKS.md`. Kalau ada ide, tulis di `HANDOFF.md` bagian "Ide/pertanyaan".
- Setelah selesai satu task: centang di `TASKS.md`, perbarui `HANDOFF.md`, jelaskan cara mengujinya dan hasil aktual. Jangan mengklaim playtest perangkat fisik atau benchmark tanpa bukti pengukuran nyata.
- Kalau spesifikasi ambigu, pilih opsi paling sederhana yang sesuai `SPEC.md` dan catat asumsinya di `HANDOFF.md`. Jangan berhenti untuk bertanya hal kecil.
- Jangan menghapus atau menulis ulang file yang sudah jadi tanpa alasan yang tercatat.

## Git
- Setelah satu task selesai DAN lolos pengujiannya, buat satu commit dengan pesan format: "M<nomor>: <ringkasan singkat>" (contoh: "M12: kontrak prolog, konfigurasi, dan integrasi engine").
- Jika folder ini belum repositori Git, jalankan `git init` dulu dan buat commit awal.
- Jangan commit kalau pengujian gagal atau ada error di console.
- Jangan `git push`, jangan `git reset --hard`, jangan force, dan jangan menghapus riwayat commit.
- Satu task = satu commit. Commit awal M0 dan M1 adalah pengecualian satu kali.
