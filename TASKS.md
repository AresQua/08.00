# TASKS.md  EDaftar kerja (urut, satu per sesi)

Centang `[x]` setelah selesai dan teruji. Jangan loncat milestone.

## M0  EKerangka
- [x] `index.html` memuat semua `<script>` dan CSS sesuai urutan di SPEC.md bagian 9 (file yang belum ada boleh stub kosong).
- [x] Bingkai HP 390x844 di tengah layar, status bar, area skin, HUD kosong.
- [x] `css/gaya-dasar.css` dan `css/gaya-hud.css` dengan variabel CSS dasar.
- **Selesai jika:** klik dua kali `index.html` menampilkan bingkai HP tanpa error di console.

## M1  EEngine (tanpa tampilan)
- [x] `js/rng.js`: RNG ber-seed, `?seed=N` didukung.
- [x] `js/kondisi.js`: evaluator semua kunci Kondisi (SPEC bagian 6).
- [x] `js/engine.js`: buat state awal, daftar aksi tersedia/terkunci, jalankan aksi (durasi, efek, efekBersyarat, lemparan, eksklusif, sekali), proses paralel dan pembatalannya, pindah fase, clamp meter, deteksi jalan buntu dan gerbang tutup.
- [x] `js/ending.js`: evaluasi ending dan ringkasan `umpanBalik`.
- **Selesai jika:** di console, `Engine.baru(seed)` lalu memainkan jalur sempurna lewat kode (`Engine.jalankan("mandi_kilat")`, dst.) menghasilkan ending `sempurna` pada menit 473 (07:53). Jalur uji: cas_powerbank, mandi_kilat, baju_merch, sarapan_roti, baca_email, screenshot_tiket, packing_rapi, berangkat, beli_jas_hujan (jika hujan), moda_ojol, antre_digital, cek_tas, pakai_powerbank, tunjukkan_tiket_id, masuk_ruangan. Tulis cara uji di HANDOFF.md.

## M2  EPemeriksa data
- [x] `js/simulasi.js`: skrip console yang memeriksa konsistensi `data/*.js` (id unik, semua id di `syarat`/`batalJikaSudah` ada, tiap fase punya aksi penutup) dan menjalankan N permainan acak, melaporkan distribusi ending.
- **Selesai jika:** `Simulasi.periksaData()` mencetak "OK" tanpa peringatan.

## M3  EBingkai UI + HUD
- [x] `js/ui-inti.js`: render status bar, HUD (sisa waktu, tiga meter), laci "Tas", sistem toast, antarmuka `Skin`, router skin per fase.
- [x] Kartu aksi generik (dipakai skin lewat fungsi bantu) mengikuti aturan SPEC 8.3.
- **Selesai jika:** skin darurat sementara bisa memainkan satu fase memakai kartu generik.

## M4  ESkin Rumah (Fase 1 bisa dimainkan penuh)
- [x] `js/skin/skin-rumah.js` + `css/skin-rumah.css` sesuai SPEC 8.2 (layar kunci, notifikasi, aplikasi Rutinitas, cincin progres powerbank, checklist tidak lengkap).
- **Selesai jika:** Fase 1 dari awal sampai `berangkat` bisa dimainkan dan tampilannya jelas berbeda dari fase lain.

## M5  ESkin Perjalanan
- [x] `js/skin/skin-perjalanan.js` + `css/skin-perjalanan.css` (peta SVG, bottom sheet moda, banner cuaca/lalu lintas, penanda bergerak, efek hujan).
- **Selesai jika:** Fase 2 bisa dimainkan dan transisi dari Fase 1 berjalan.

## M6  ESkin Gerbang
- [x] `js/skin/skin-gerbang.js` + `css/skin-gerbang.css` (dompet tiket + QR, stepper, grup chat, pemeriksaan tas).
- **Selesai jika:** Fase 3 bisa dimainkan sampai `masuk_ruangan` dan ending tampil.

## M7  ELayar ending dan ringkasan
- [x] Layar ending: judul, teks, jam masuk, status barang, meter, `umpanBalik`, tombol "Main lagi" (seed baru) dan "Ulangi seed ini".
- **Selesai jika:** keenam ending bisa dicapai dan tampil benar.

## M8  EPenyimpanan dan koleksi
- [x] `js/penyimpanan.js` (try/catch) dan layar "Koleksi Ending" (ending belum ditemukan tampil sebagai siluet "???").

## M9  EPenyetelan dan poles
- [x] Jalankan `Simulasi` ribuan kali: jalur sempurna 53 menit, slack ~7 menit; sesuaikan angka di `data/config.js` jika distribusi ending timpang (mis. hampir semua `telat`).
- [x] Aksesibilitas dasar: kontras, ukuran target sentuh >= 44px, navigasi keyboard.
- [x] Uji di layar HP sungguhan dan peramban berbeda.

## M10  EPoles animasi UI
- [x] Haluskan transisi layar, respons tombol, HUD, progres cas, dialog, toast, dan penanda rute. Hormati preferensi kurangi animasi.

## M11  EGulir, pembuka, dan eksplorasi
- [x] Gulir halus ke segmen, animasi tutup panel, pembuka cerita, serta titik peta yang bisa diperiksa.

## M12  EKontrak prolog dan engine (V1.1  EThe Night Before)
- [x] Sinkronkan `SPEC.md`, `AGENTS.md`, `TASKS.md` root (termasuk kontrak hybrid HTML DOM/CSS + Canvas 2D dari `RENDERER_ARCHITECTURE.md` dan kontrak draft chart dari `CHART_ANALYSIS.md`), `data/config.js`, modul resolusi murni `js/prolog.js`, dan integrasi state/log `Engine.baru(seed, hasilProlog)` tervalidasi sambil mempertahankan baseline V1.0.
- **Selesai jika:** semua 10 contoh `BALANCING.md`, batas akurasi 50/85% tanpa pembulatan, limit 5 attempt & aturan urutan, skip/abort teknis, batas gerbang 08:15, regresi seed 8 sempurna menit 473, keenam ending lama, dan `node tools/cek-data.js` (0 peringatan) lulus. Belum UI.

## M13  EAudio, analisis dan rhythm MVP
- [x] Gunakan soundtrack final (`aset/rhythm/one-more-night.mp3`) dan tiga draft chart JS klasik (`data/rhythm-charts.js`); validasi (`node tools/cek-chart-draft.js`) dan koreksi berdasarkan playtest (jangan membuat ulang tanpa alasan teknis terverifikasi), checker chart dan judgment murni (tanpa DOM/Canvas/audio/timer), skin rhythm terpisah dengan satu Canvas 2D untuk playfield + DOM/CSS untuk HUD/kontrol, adapter audio/input (`HTMLAudioElement` default lokal, Web Audio opsional bila kompatibel `file://`), clock audio otoritatif, keyboard (`D/F/J/K`) + touch (`pointerId`), lifecycle dan fallback teknis.
- [x] Penuhi seluruh acceptance tests `RENDERER_ARCHITECTURE.md`: mapping note pada 30/60/120 Hz atau simulasi timestamp setara, frame gap 100 E50 ms, FPS-independence pada clock audio identik, DPR/resize, chord & `pointercancel`, pause/resume, audio error, restart, keterbacaan 390ÁE44 & mobile sempit, `file://` dan HTTP(S), serta 0 error console. Jangan klaim BPM, latency, atau playtest perangkat nyata tanpa pengukuran; laporkan jika perangkat nyata tidak tersedia.

## M14  EProlog, hidden skip dan narasi pagi
- [x] Hubungkan Mulai/restart ke prolog, timer 15 detik layar terlihat aktif, pilihan Play/Skip ("Tidur saja..."), stage/retry/limit, jam diegetic HP (22:30 + 30 menit/attempt sah), hasil skor tanpa informasi waktu/penalti, narasi bangun, transisi `Engine.baru` sekali, HUD pagi dan notifikasi alarm aktual. Adegan pagi eksklusif *Before the Sunrise*. Perbarui teks hardcode 07:00 termasuk pembuka/hint/ringkasan.
- **Selesai jika:** uji 14.9/15 detik, tab hide, timer cleanup, tidak ada jam/penalti pada hasil, tampilan jam HP tiap attempt, semua contoh resolusi, batas gerbang, restart, koleksi lama, dan mobile/`file://` lulus.

## M15  ESecret dan Encore
- [x] Implementasikan secret ending `before_everyone` dan `just_one_more` sesuai prioritas `SPEC.md`; cek kelayakan jalur tanpa mengubah baseline diam-diam; Encore Mode terbuka setelah clear `Extreme` (>= 50%) di prolog, penyimpanan `js/penyimpanan.js` tetap kompatibel, mode bebas terisolasi tanpa mengubah seed/cerita/koleksi, menu kembali aman.
- **Selesai jika:** uji persistensi, `localStorage` ditolak, secret tidak bocor sebelum ditemukan, dan mode bebas tidak mengubah seed/ending lulus.

## M16  EBalancing, regresi, rilis
- [x] Simulasi deterministik per cabang (2000 run dengan seed sama), uji jalur tercepat dan ending rahasia, semua 6 ending lama secara keseluruhan, dan regresi terotomasi M12–M15 + V1.0 (`cek-data.js`, `cek-chart-draft.js`). Catatan jujur: uji interaktif perangkat fisik (desktop/mobile, audio, sentuh, resize, reduced motion, reload, tab hide, `file://`) dan benchmark renderer nyata belum dilakukan karena perangkat fisik tidak tersedia di lingkungan sesi.
- [x] Rilis V1.1: pemilik mengonfirmasi playtest dan izin publikasi soundtrack selesai (konfirmasi lisan, bukan pengukuran oleh agen; benchmark FPS tidak dilampirkan). Label menu dinaikkan ke `V1.1`. Folder `update/V1.1/` dibiarkan untracked.

## M17 — Rhythm Core Correction (V1.1.1 — Refinement)
- [x] Kontrak live/final accuracy (`N + 0.25X`), ghost tap, rank/FC presentasi, dan skema attempt `completed`/`abandoned` (kompatibel payload legacy; retry accounting tanpa double counting; recovery teknis hanya untuk error nyata).
- [x] Audio lifecycle state machine, generation token, event timestamp anchoring + miss finalization grace `50 ms` (tanpa memperluas window `±45/±100 ms`), input dedup `0→1`, pre-roll visual negatif, buffering/retry.
- [x] Permanent pure-Node regression suite `tools/cek-rhythm-core.js` dan verifikasi kedua checker lama (`cek-data.js`, `cek-chart-draft.js`).

## M18 — Rhythm UI & Game Feel (V1.1.1)
- [x] Handheld receptor alignment, responsive layout (7 viewport × 3 posisi receptor), preview settings, settings persistence (`js/penyimpanan.js`), dan keyboard remap.
- [x] Visual note/receptor/combo/judgment/hasil, song progress, audio volume, optional effect controls, dan aksesibilitas.

## M19 — Musical Chart Refinement (V1.1.1)
- [ ] Backup chart original, chart revisions, analysis section/onset/offset, editor/preview tooling jika layak.
- [ ] Draft musikal 3 difficulty, review per section, input 2-thumb dan keyboard; Encore gated Extreme clear asli, personal best per chart revision.

## M20 — Narrative & Secret Refinement (V1.1.1)
- [ ] Late route pure contract (*After the Last Note*), interactive chat/epilogue, location-aware endings; hidden skip layout stabil dan time-aware text.
- [ ] Soundcheck scene singkat pada *Before Everyone*; reaksi score/stage/last result; optional packing interaction terpisah setelah review.

## M21 — Quality Assurance & Release Candidate (V1.1.1)
- [ ] All regression suites (termasuk uji stale DOM audio event ketika generasi playback baru sudah aktif), desktop/mobile real device jika tersedia (audio browser nyata, kenyamanan handheld dua ibu jari, evaluasi rentang preset receptor ±12 px), `file://` + HTTPS, performance logs (p50/p95 + jank), manual chart test, release checklist.
- [ ] Verify soundtrack rights owner, review unresolved notes, update docs/version hanya dengan approval pemilik; jangan push.
