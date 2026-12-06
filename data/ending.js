// Ending, aturan "masalah", teks tambahan, dan umpan balik. Prioritas evaluasi: lihat SPEC.md bagian 7.
window.GAME = window.GAME || {};

GAME.ending = {
  ditolak: {
    id: "ditolak", tipe: "gagal",
    judul: "Ditolak di Gerbang",
    teks: "Petugas menggeleng pelan. Tanpa tiket yang bisa ditampilkan atau tanpa tanda pengenal, tidak ada yang bisa dilakukan. Dari balik barikade kamu melihat orang-orang melangkah masuk dengan wajah berseri. Sorak pertama terdengar dari dalam, dan kamu hanya bisa berdiri di sini, memandangi layar HP yang tidak menolong apa-apa."
  },
  gerbang_tutup: {
    id: "gerbang_tutup", tipe: "gagal",
    judul: "Dari Balik Pagar",
    teks: "Gerbang sudah ditutup ketika kamu tiba. Dari luar, suara musik terdengar samar-samar, tertahan dinding tebal dome. Beberapa penonton yang keluar sebentar untuk menghirup udara bercerita dengan mata berbinar tentang lagu pembuka tadi, bahwa semua orang berdiri dan sebagian menangis. Kamu tersenyum sopan sambil menggigit bibir. Seandainya tadi kamu bangun lebih cepat, atau berani melewatkan satu hal kecil."
  },
  telat_menyesal: {
    id: "telat_menyesal", tipe: "telat",
    judul: "Lagu Pembuka yang Tak Terkejar",
    teks: "Kamu masuk ketika lampu sudah meredup dan pertunjukan sudah berjalan. Penonton di sekitarmu masih menyeka mata, saling berbisik. \"Tadi lagu pembukanya bagus banget, aku sampai merinding.\" \"Aku nggak nyangka bakal sebagus itu.\" Kamu hanya sempat menangkap gema terakhirnya. Kamu sampai di sini, tapi bagian yang paling ingin kamu saksikan sudah lewat, dan kamu menyesal telah meremehkan beberapa menit itu."
  },
  drama: {
    id: "drama", tipe: "berhasil",
    judul: "Masuk dengan Sisa-sisa Tenaga",
    teks: "Tepat waktu. Itu yang penting, walaupun penampilanmu berantakan dan ada beberapa hal yang tidak sesuai rencana. Napasmu masih tersengal ketika lampu mulai meredup. Orang di sebelahmu tersenyum. Kamu membalasnya. Kamu di sini, dan itu sudah cukup untuk malam ini."
  },
  aman: {
    id: "aman", tipe: "berhasil",
    judul: "Hampir Mulus",
    teks: "Kamu duduk beberapa menit sebelum lampu meredup. Ada satu atau dua hal yang tidak sempurna, tapi tidak ada yang mengganggu. Ketika musik pembuka mengalun, kamu menarik napas panjang dan menyadari perjuanganmu pagi ini sepadan."
  },
  sempurna: {
    id: "sempurna", tipe: "berhasil",
    judul: "Tepat Waktu, Tepat Segalanya",
    teks: "Rapi, segar, lengkap, dan masih punya waktu untuk menarik napas. Ketika lampu meredup dan lagu pembuka mengalun, tidak ada satu pun yang tertinggal di rumah maupun di jalan. Kamu mengangkat lightstick-mu, dan semuanya terasa benar."
  },
  before_everyone: {
    id: "before_everyone", tipe: "berhasil", rahasia: true,
    judul: "Before Everyone",
    teks: "Kamu tiba di dalam dome jauh sebelum keramaian memenuhi lorong. Kursi-kursi masih lengang, udara dingin terasa tenang, dan dari balik panggung terdengar alunan singkat soundcheck yang menggema pelan di ruang kosong. Keputusanmu untuk tidur lebih awal tadi malam memberimu pagi yang jarang bisa dinikmati siapa pun — rapi, lengkap, dan sempat menyaksikan venue bersiap sebelum konser dimulai."
  },
  just_one_more: {
    id: "just_one_more", tipe: "gagal", rahasia: true,
    judul: "Just One More",
    teks: "Gerbang sudah tertutup rapat ketika semuanya akhirnya terlambat. Di kepalamu masih terngiang satu kalimat yang terus kamu ulang tadi malam: satu lagu lagi. Kamu mengejar skor yang lebih tinggi sampai lupa bahwa panggung yang paling ingin kamu tonton ada di sini, pagi ini. Dari luar dinding dome, gema musik pembuka terdengar samar — sebuah pengingat tentang ambisi kecil yang mengalahkan rencana besar."
  }
};

// Ending berhasil dihitung dari jumlah "masalah". Ambang: sempurna = 0, aman <= ambang.aman, selebihnya drama.
GAME.endingAturan = {
  ambang: { sempurna: 0, aman: 2 },
  masalah: [
    { id: "lightstick", jika: { item: { lightstick: ["rusak", "ketinggalan"] } } },
    { id: "powerbank",  jika: { item: { powerbank: ["ketinggalan"] } } },
    { id: "kerapian",   jika: { meterLte: { kerapian: 3 } } },
    { id: "stamina",    jika: { meterLte: { stamina: 2 } } }
  ]
};

// Teks tambahan untuk ending bertipe "berhasil" atau "telat".
GAME.endingTambahan = [
  { jika: { flag: { punyaMerch: true } }, teks: "Di tanganmu ada merchandise yang baru dibeli, kenang-kenangan malam ini." },
  { jika: { item: { lightstick: "rusak" } }, teks: "Lightstick-mu mati, jadi kamu hanya bisa menepuk tangan mengikuti irama." }
];

// Umpan balik di layar ending. Tidak membocorkan solusi penuh, hanya mengarahkan.
GAME.umpanBalik = [
  { jika: { flag: { aturanTasDiketahui: false } }, teks: "Ada informasi dari panitia yang tidak sempat kamu baca. Mungkin ada gunanya." },
  { jika: { flag: { tiketOffline: false } }, teks: "Tiketmu bergantung pada sinyal. Di keramaian, itu bisa jadi masalah." },
  { jika: { flag: { packingAsal: true } }, teks: "Mengemas tas dengan cepat punya harga." },
  { jika: { flag: { rambutBasah: true } }, teks: "Penampilan tidak hanya soal pakaian." },
  { jika: { flag: { powerbankPenuh: false } }, teks: "Powerbank-mu tidak sempat terisi penuh." },
  { jika: { uangMin: 50000 }, teks: "Uangmu masih banyak tersisa. Adakah cara menukar uang dengan waktu?" },
  { jika: { menitLebihDari: 480 }, teks: "Beberapa menit terakhir terasa menentukan. Adakah aksi yang bisa dilewati?" }
];
