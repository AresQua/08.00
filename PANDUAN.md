# PANDUAN.md — Cara memakai paket ini

Untuk kamu (manusia), bukan untuk Codex.

## Isi paket
| File / folder | Fungsi |
|---|---|
| `AGENTS.md` | Aturan tetap untuk Codex |
| `SPEC.md` | Desain game lengkap (aturan, UI per fase, ending) |
| `TASKS.md` | Daftar kerja berurutan dengan kriteria selesai |
| `HANDOFF.md` | Catatan serah-terima antar sesi |
| `PROMPT_MULAI.txt` | Prompt untuk sesi pertama |
| `PROMPT_LANJUT.txt` | Prompt untuk sesi-sesi berikutnya |
| `data/` | Isi game: aksi, item, ending, konfigurasi (sudah terisi) |
| `tools/cek-data.js` | Pemeriksa konsistensi data (opsional, butuh Node.js) |
| `js/`, `css/`, `index.html` | Kosong/kerangka. Ini yang akan dibangun Codex |

## Langkah
1. Taruh seluruh isi paket ini dalam satu folder proyek, misalnya `E:\Rasyid\Game\jam-8-tepat`.
2. Buka folder itu di VS Code, lalu buka Codex di sana.
3. Sesi pertama: tempel isi `PROMPT_MULAI.txt`.
4. Setiap sesi berikutnya: tempel isi `PROMPT_LANJUT.txt`.
5. Tiap selesai satu task, uji dulu dengan klik dua kali `index.html`, baru lanjut.
6. Simpan versi dengan Git (commit) setiap satu task selesai, supaya mudah kembali kalau ada yang rusak.

Sejauh yang kutahu, Codex membaca `AGENTS.md` di akar proyek secara otomatis. Tapi `PROMPT_MULAI.txt` tetap menyebutnya eksplisit supaya aman. Cek dokumentasi resmi Codex kalau ada perubahan.

## Kalau game terasa terlalu mudah/sulit
Ubah angka di `data/config.js` (peluang, durasi tambahan) atau durasi aksi di `data/fase-*.js`. Tidak perlu mengubah kode.

## Kalau Codex mulai melenceng
Tempel ulang `PROMPT_LANJUT.txt` dan minta ia membaca `SPEC.md` dan `HANDOFF.md` lagi dari awal.
