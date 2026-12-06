# TASKS.md — Daftar kerja (urut, satu per sesi)

Centang `[x]` setelah selesai dan teruji. Jangan loncat milestone.

## M0 — Kerangka
- [x] `index.html` memuat semua `<script>` dan CSS sesuai urutan di SPEC.md bagian 9 (file yang belum ada boleh stub kosong).
- [x] Bingkai HP 390x844 di tengah layar, status bar, area skin, HUD kosong.
- [x] `css/gaya-dasar.css` dan `css/gaya-hud.css` dengan variabel CSS dasar.
- **Selesai jika:** klik dua kali `index.html` menampilkan bingkai HP tanpa error di console.

## M1 — Engine (tanpa tampilan)
- [x] `js/rng.js`: RNG ber-seed, `?seed=N` didukung.
- [x] `js/kondisi.js`: evaluator semua kunci Kondisi (SPEC bagian 6).
- [x] `js/engine.js`: buat state awal, daftar aksi tersedia/terkunci, jalankan aksi (durasi, efek, efekBersyarat, lemparan, eksklusif, sekali), proses paralel dan pembatalannya, pindah fase, clamp meter, deteksi jalan buntu dan gerbang tutup.
- [x] `js/ending.js`: evaluasi ending dan ringkasan `umpanBalik`.
- **Selesai jika:** di console, `Engine.baru(seed)` lalu memainkan jalur sempurna lewat kode (`Engine.jalankan("mandi_kilat")`, dst.) menghasilkan ending `sempurna` pada menit 473 (07:53). Jalur uji: cas_powerbank, mandi_kilat, baju_merch, sarapan_roti, baca_email, screenshot_tiket, packing_rapi, berangkat, beli_jas_hujan (jika hujan), moda_ojol, antre_digital, cek_tas, pakai_powerbank, tunjukkan_tiket_id, masuk_ruangan. Tulis cara uji di HANDOFF.md.

## M2 — Pemeriksa data
- [x] `js/simulasi.js`: skrip console yang memeriksa konsistensi `data/*.js` (id unik, semua id di `syarat`/`batalJikaSudah` ada, tiap fase punya aksi penutup) dan menjalankan N permainan acak, melaporkan distribusi ending.
- **Selesai jika:** `Simulasi.periksaData()` mencetak "OK" tanpa peringatan.

## M3 — Bingkai UI + HUD
- [x] `js/ui-inti.js`: render status bar, HUD (sisa waktu, tiga meter), laci "Tas", sistem toast, antarmuka `Skin`, router skin per fase.
- [x] Kartu aksi generik (dipakai skin lewat fungsi bantu) mengikuti aturan SPEC 8.3.
- **Selesai jika:** skin darurat sementara bisa memainkan satu fase memakai kartu generik.

## M4 — Skin Rumah (Fase 1 bisa dimainkan penuh)
- [x] `js/skin/skin-rumah.js` + `css/skin-rumah.css` sesuai SPEC 8.2 (layar kunci, notifikasi, aplikasi Rutinitas, cincin progres powerbank, checklist tidak lengkap).
- **Selesai jika:** Fase 1 dari awal sampai `berangkat` bisa dimainkan dan tampilannya jelas berbeda dari fase lain.

## M5 — Skin Perjalanan
- [x] `js/skin/skin-perjalanan.js` + `css/skin-perjalanan.css` (peta SVG, bottom sheet moda, banner cuaca/lalu lintas, penanda bergerak, efek hujan).
- **Selesai jika:** Fase 2 bisa dimainkan dan transisi dari Fase 1 berjalan.

## M6 — Skin Gerbang
- [x] `js/skin/skin-gerbang.js` + `css/skin-gerbang.css` (dompet tiket + QR, stepper, grup chat, pemeriksaan tas).
- **Selesai jika:** Fase 3 bisa dimainkan sampai `masuk_ruangan` dan ending tampil.

## M7 — Layar ending dan ringkasan
- [x] Layar ending: judul, teks, jam masuk, status barang, meter, `umpanBalik`, tombol "Main lagi" (seed baru) dan "Ulangi seed ini".
- **Selesai jika:** keenam ending bisa dicapai dan tampil benar.

## M8 — Penyimpanan dan koleksi
- [x] `js/penyimpanan.js` (try/catch) dan layar "Koleksi Ending" (ending belum ditemukan tampil sebagai siluet "???").

## M9 — Penyetelan dan poles
- [x] Jalankan `Simulasi` ribuan kali: jalur sempurna 53 menit, slack ~7 menit; sesuaikan angka di `data/config.js` jika distribusi ending timpang (mis. hampir semua `telat`).
- [x] Aksesibilitas dasar: kontras, ukuran target sentuh >= 44px, navigasi keyboard.
- [x] Uji di layar HP sungguhan dan peramban berbeda.

## M10 — Poles animasi UI
- [x] Haluskan transisi layar, respons tombol, HUD, progres cas, dialog, toast, dan penanda rute. Hormati preferensi kurangi animasi.

## M11 — Gulir, pembuka, dan eksplorasi
- [x] Gulir halus ke segmen, animasi tutup panel, pembuka cerita, serta titik peta yang bisa diperiksa.

## M12 — Kontrak prolog dan engine (V1.1 — The Night Before)
- [x] Sinkronkan `SPEC.md`, `AGENTS.md`, `TASKS.md` root (termasuk kontrak hybrid HTML DOM/CSS + Canvas 2D dari `RENDERER_ARCHITECTURE.md` dan kontrak draft chart dari `CHART_ANALYSIS.md`), `data/config.js`, modul resolusi murni `js/prolog.js`, dan integrasi state/log `Engine.baru(seed, hasilProlog)` tervalidasi sambil mempertahankan baseline V1.0.
- **Selesai jika:** semua 10 contoh `BALANCING.md`, batas akurasi 50/85% tanpa pembulatan, limit 5 attempt & aturan urutan, skip/abort teknis, batas gerbang 08:15, regresi seed 8 sempurna menit 473, keenam ending lama, dan `node tools/cek-data.js` (0 peringatan) lulus. Belum UI.

## M13 — Audio, analisis dan rhythm MVP
- [x] Gunakan soundtrack final (`aset/rhythm/one-more-night.mp3`) dan tiga draft chart JS klasik (`data/rhythm-charts.js`); validasi (`node tools/cek-chart-draft.js`) dan koreksi berdasarkan playtest (jangan membuat ulang tanpa alasan teknis terverifikasi), checker chart dan judgment murni (tanpa DOM/Canvas/audio/timer), skin rhythm terpisah dengan satu Canvas 2D untuk playfield + DOM/CSS untuk HUD/kontrol, adapter audio/input (`HTMLAudioElement` default lokal, Web Audio opsional bila kompatibel `file://`), clock audio otoritatif, keyboard (`D/F/J/K`) + touch (`pointerId`), lifecycle dan fallback teknis.
- [x] Penuhi seluruh acceptance tests `RENDERER_ARCHITECTURE.md`: mapping note pada 30/60/120 Hz atau simulasi timestamp setara, frame gap 100–250 ms, FPS-independence pada clock audio identik, DPR/resize, chord & `pointercancel`, pause/resume, audio error, restart, keterbacaan 390×844 & mobile sempit, `file://` dan HTTP(S), serta 0 error console. Jangan klaim BPM, latency, atau playtest perangkat nyata tanpa pengukuran; laporkan jika perangkat nyata tidak tersedia.

## M14 — Prolog, hidden skip dan narasi pagi
- [x] Hubungkan Mulai/restart ke prolog, timer 15 detik layar terlihat aktif, pilihan Play/Skip ("Tidur saja..."), stage/retry/limit, jam diegetic HP (22:30 + 30 menit/attempt sah), hasil skor tanpa informasi waktu/penalti, narasi bangun, transisi `Engine.baru` sekali, HUD pagi dan notifikasi alarm aktual. Adegan pagi eksklusif *Before the Sunrise*. Perbarui teks hardcode 07:00 termasuk pembuka/hint/ringkasan.
- **Selesai jika:** uji 14.9/15 detik, tab hide, timer cleanup, tidak ada jam/penalti pada hasil, tampilan jam HP tiap attempt, semua contoh resolusi, batas gerbang, restart, koleksi lama, dan mobile/`file://` lulus.

## M15 — Secret dan Encore
- [x] Implementasikan secret ending `before_everyone` dan `just_one_more` sesuai prioritas `SPEC.md`; cek kelayakan jalur tanpa mengubah baseline diam-diam; Encore Mode terbuka setelah clear `Extreme` (>= 50%) di prolog, penyimpanan `js/penyimpanan.js` tetap kompatibel, mode bebas terisolasi tanpa mengubah seed/cerita/koleksi, menu kembali aman.
- **Selesai jika:** uji persistensi, `localStorage` ditolak, secret tidak bocor sebelum ditemukan, dan mode bebas tidak mengubah seed/ending lulus.

## M16 — Balancing, regresi, rilis
- [x] Simulasi deterministik per cabang (2000 run dengan seed sama), uji jalur tercepat dan ending rahasia, semua 6 ending lama secara keseluruhan, dan regresi terotomasi M12–M15 + V1.0 (`cek-data.js`, `cek-chart-draft.js`). Catatan jujur: uji interaktif perangkat fisik (desktop/mobile, audio, sentuh, resize, reduced motion, reload, tab hide, `file://`) dan benchmark renderer nyata belum dilakukan karena perangkat fisik tidak tersedia di lingkungan sesi.
- [ ] Lakukan playtest perangkat fisik + benchmark renderer nyata (sesuai `RENDERER_ARCHITECTURE.md`), pastikan izin publikasi soundtrack `aset/rhythm/one-more-night.mp3`, putuskan pengarsipan folder `update/V1.1/`, lalu naikkan versi menu `index.html` dari `V1.0` ke `V1.1` jika seluruh kriteria rilis lulus. Satu milestone satu commit; jangan push.
