# Aturan deterministik (usulan balancing V1.1)
Waktu malam mulai 1350 (22:30); tiap attempt sah selesai +30 menit; tampilkan modulo 1440. Total attempt = highestStage + retryCount jika semua stage dimulai dan selesai berurutan; simpan daftar hasil per attempt (stage, accuracy, retry) sebagai sumber kebenaran dan validasi urutan. Jangan hitung ulang dari input UI yang dapat inkonsisten. Best accuracy adalah maksimum semua hasil selesai, tidak dibulatkan untuk kategori (rendah <50, sedang >=50 dan <85, tinggi >=85). Clear stage >=50. Skip rahasia hanya sebelum attempt pertama, setelah 15 detik.
Jam bangun dasar: skip 330 (05:30); rendah 390 (06:30); sedang 420 (07:00); tinggi dengan satu attempt 420; tinggi dengan >=2 attempt 472 (07:52). Alarm aktif kecuali kategori tinggi dan >=2 attempt. Tambahkan 15 menit per retry dan 10 menit jika Extreme telah selesai, clamp maksimum 510 (08:30). Penalti dihitung sekali pada resolusi, bukan per render; jam malam adalah ilustrasi durasi cerita, bukan persamaan tidur fisik. Untuk alarm aktif, narasi retry menjelaskan tertidur lagi/terlambat merespons alarm. Batas 5 attempt sah; teknis abort tidak menambah atau menghapus hasil terdahulu. Jika keluar teknis sebelum satu hasil sah, fallback pagi baseline 07:00, bukan secret 05:30; jika sudah ada hasil, resolusi memakai hasil sah terdahulu. Tidak ada skip setelah Play.

| Jalur | Jam bangun | Alarm |
|---|---|---|
| Secret skip | 05:30 | aktif |
| Normal 35%, berhenti | 06:30 | aktif |
| Normal 70%, berhenti | 07:00 | aktif |
| Normal 100%, berhenti | 07:00 | aktif |
| Normal 35%, retry 40%, berhenti | 06:45 | aktif |
| Normal 90%, retry 90%, berhenti | 08:07 | lupa |
| Normal 70%, Hard 70%, berhenti | 07:00 | aktif |
| Normal 90%, Hard 90%, berhenti | 07:52 | lupa |
| Normal 90%, Hard 90%, Extreme 90% | 08:02 | lupa |
| Extreme dicapai dengan best 90%, 2 retry | 08:30 (clamp dari 08:32) | lupa |

Catatan: contoh sebelumnya 08:32 adalah sebelum clamp. Gunakan 08:30 secara konsisten. Karena aturan gerbang tutup 08:15, beberapa jalur tidak bisa diselamatkan; bukan bug. Uji distribusi tiap jalur, termasuk apakah pemain 07:52 dapat masuk dengan jalur tercepat; jangan menjanjikan jalur yang tidak feasible. Jika perlu balancing, catat perubahan dan alasan, jangan mengubah secara diam-diam. Semua konstanta di data/config.js.
