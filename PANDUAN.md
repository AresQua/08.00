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
| `data/` | Isi game: aksi, item, ending, konfigurasi, dan draft chart rhythm (`rhythm-charts.js`) |
| `aset/` | Logo aplikasi dan soundtrack final rhythm (`aset/rhythm/one-more-night.mp3`) |
| `tools/cek-data.js` | Pemeriksa konsistensi data game (`node tools/cek-data.js`, opsional butuh Node.js) |
| `tools/cek-chart-draft.js` | Pemeriksa struktur draft chart dan hash SHA256 audio (`node tools/cek-chart-draft.js`) |
| `js/`, `css/`, `index.html` | Engine murni, modul prolog/rhythm (DOM + Canvas 2D), skin per fase, dan antarmuka |

## Langkah
1. Klik dua kali `index.html` untuk memainkan alur penuh lewat protokol `file://` (mulai dari prolog malam 22:30 hingga 3 fase pagi).
2. Untuk playtest atau kalibrasi offset/segmen chart rhythm secara langsung tanpa melalui cerita, buka `index.html?rhythm=Normal` (atau `Hard` / `Extreme`).
3. Untuk menguji seed deterministik tertentu, tambahkan `?seed=8` pada URL.
4. Untuk memeriksa konsistensi data dan chart setelah penyuntingan, jalankan `node tools/cek-data.js` dan `node tools/cek-chart-draft.js`.
5. Simpan versi dengan Git (commit) setiap satu milestone selesai dan teruji.

Sejauh yang kutahu, Codex membaca `AGENTS.md` di akar proyek secara otomatis. Tapi `PROMPT_MULAI.txt` tetap menyebutnya eksplisit supaya aman. Cek dokumentasi resmi Codex kalau ada perubahan.

## Kalau game terasa terlalu mudah/sulit
Ubah angka di `data/config.js` (peluang, durasi tambahan) atau durasi aksi di `data/fase-*.js`. Tidak perlu mengubah kode.

## Kalau Codex mulai melenceng
Tempel ulang `PROMPT_LANJUT.txt` dan minta ia membaca `SPEC.md` dan `HANDOFF.md` lagi dari awal.
