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
