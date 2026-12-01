// Fase 3: Gerbang dome. Skema aksi: lihat SPEC.md bagian 6.
window.GAME = window.GAME || {};
GAME.fase = GAME.fase || {};

GAME.fase.gerbang = {
  id: "gerbang",
  nama: "Gerbang Dome",
  skin: "gerbang",
  intro: {
    judul: "Dome sudah di depan mata.",
    teks: "Antrean mengular, lampu-lampu berpendar, dan kamu bisa mendengar sorak dari dalam. Dua jalur masuk, satu pemeriksaan tas, satu pemeriksaan tiket."
  },
  notifAwal: [
    { dari: "Grup Teman", teks: "Ada jalur reguler dan jalur digital. Sinyal di sini lemot banget!" }
  ],
  aksi: [
    // ---- Antre (eksklusif: antre) ----
    {
      id: "antre_reguler", grup: "antre", ikon: "antre", eksklusif: "antre",
      label: "Antre di jalur reguler",
      durasi: 8, efekTerlihat: ["durasi"],
      efek: { flag: { sudahAntre: true } },
      efekBersyarat: [
        { jika: { meterLte: { stamina: 2 } }, efek: { menitTambahanDari: "staminaRendahAntre" }, teks: "Kakimu lemas, antrean terasa jauh lebih lama." }
      ],
      lemparan: [
        { id: "antre_panjang", peluangDari: "antreanPanjang",
          jikaKena: { menitTambahanDari: "antreanPanjang" },
          teksKena: "Ada rombongan besar di depanmu. Antrean tersendat.",
          teksLuput: "Antrean bergerak cukup lancar." }
      ]
    },
    {
      id: "antre_digital", grup: "antre", ikon: "antre", eksklusif: "antre",
      label: "Antre di jalur digital",
      deskripsi: "Khusus tiket yang sudah tersimpan offline.",
      durasi: 4, efekTerlihat: ["durasi"],
      syarat: { flag: { tiketOffline: true } },
      alasanTerkunci: "Jalur ini hanya untuk tiket yang sudah tersimpan offline di HP.",
      efek: { flag: { sudahAntre: true } },
      efekBersyarat: [
        { jika: { meterLte: { stamina: 2 } }, efek: { menitTambahanDari: "staminaRendahAntre" }, teks: "Kakimu lemas, antrean terasa jauh lebih lama." }
      ]
    },

    // ---- Daya HP (grup daya) ----
    {
      id: "pakai_powerbank", grup: "daya", ikon: "powerbank",
      label: "Colok HP ke powerbank",
      durasi: 1, sekali: true, efekTerlihat: ["durasi"],
      syarat: { item: { powerbank: "dibawa" }, hpBateraiLte: 4 },
      alasanTerkunci: "HP-mu masih cukup daya, atau powerbank tidak ada di tas.",
      efek: {},
      efekBersyarat: [
        { jika: { flag: { powerbankPenuh: true } }, efek: { hpBaterai: 40 }, teks: "Powerbank penuh. HP-mu hidup lagi." },
        { jika: { flag: { powerbankPenuh: false } }, efek: { hpBaterai: 10 }, teks: "Powerbank-mu ternyata hanya terisi sedikit, tapi cukup untuk membuka tiket." }
      ]
    },
    {
      id: "pinjam_charger", grup: "daya", ikon: "charger",
      label: "Pinjam charger di booth bantuan",
      durasi: 6, sekali: true, efekTerlihat: ["durasi", "uang"],
      syarat: { hpBateraiLte: 4, uangMin: 10000, belum: ["pakai_powerbank"] },
      alasanTerkunci: "HP-mu masih cukup daya, uangmu kurang, atau kamu sudah memakai powerbank.",
      efek: { uang: -10000, hpBaterai: 15 }
    },

    // ---- Botol terlarang (hanya muncul jika aturan sudah dibaca) ----
    {
      id: "habiskan_minuman", grup: "botol", ikon: "minum", eksklusif: "botol",
      label: "Habiskan minuman sekarang",
      durasi: 2, sekali: true, efekTerlihat: ["durasi"],
      syarat: { flag: { aturanTasDiketahui: true, botolBesar: true } },
      alasanTerkunci: "Tidak ada botol terlarang di tasmu.",
      efek: { stamina: 1, flag: { botolBesar: false } }
    },
    {
      id: "titip_botol", grup: "botol", ikon: "loker", eksklusif: "botol",
      label: "Titip botol di loker",
      durasi: 4, sekali: true, efekTerlihat: ["durasi"],
      syarat: { flag: { aturanTasDiketahui: true, botolBesar: true } },
      alasanTerkunci: "Tidak ada botol terlarang di tasmu.",
      efek: { flag: { botolBesar: false } }
    },
    {
      id: "buang_botol", grup: "botol", ikon: "tong", eksklusif: "botol",
      label: "Buang botol ke tempat sampah",
      durasi: 0, sekali: true, efekTerlihat: ["durasi"],
      syarat: { flag: { aturanTasDiketahui: true, botolBesar: true } },
      alasanTerkunci: "Tidak ada botol terlarang di tasmu.",
      efek: { stamina: -1, flag: { botolBesar: false } }
    },

    // ---- Pemeriksaan ----
    {
      id: "cek_tas", grup: "periksa", ikon: "tas",
      label: "Pemeriksaan tas oleh petugas",
      durasi: 3, sekali: true, efekTerlihat: ["durasi"],
      syarat: { sudahSalahSatu: ["antre_reguler", "antre_digital"] },
      alasanTerkunci: "Antre dulu.",
      efek: {},
      efekBersyarat: [
        { jika: { flag: { botolBesar: true } },
          efek: { menitTambahanDari: "bongkarTas", stamina: -1, flag: { botolBesar: false } },
          teks: "Petugas menemukan botol 600 ml. Botol disita dan kamu diminta membongkar seluruh isi tas." }
      ]
    },
    {
      id: "cari_sinyal", grup: "periksa", ikon: "sinyal",
      label: "Coba buka tiket lewat internet",
      deskripsi: "Tiketmu belum tersimpan offline.",
      durasi: 4, sekali: false, efekTerlihat: ["durasi"],
      syarat: { sudah: ["cek_tas"], flag: { tiketOffline: false, tiketTampil: false }, hpBateraiGte: 5 },
      alasanTerkunci: "Tiketmu sudah bisa ditampilkan, atau daya HP belum cukup.",
      efek: {},
      lemparan: [
        { id: "sinyal_dome", peluangDari: "sinyalDome",
          jikaKena: { flag: { tiketTampil: true } },
          teksKena: "Satu garis sinyal muncul dan tiketmu akhirnya terbuka.",
          teksLuput: "Layar hanya berputar-putar. Sinyal belum juga datang." }
      ]
    },
    {
      id: "tunjukkan_tiket_id", grup: "periksa", ikon: "tiket",
      label: "Tunjukkan tiket dan kartu identitas",
      durasi: 1, sekali: true, efekTerlihat: ["durasi"],
      syarat: { sudah: ["cek_tas"], flagSalahSatu: ["tiketOffline", "tiketTampil"], hpBateraiGte: 5 },
      alasanTerkunci: "Tiket belum bisa ditampilkan, atau daya HP belum cukup.",
      efek: {},
      efekBersyarat: [
        { jika: { item: { id: ["ketinggalan", "tersebar"] } },
          efek: { akhir: "ditolak" },
          teks: "Petugas meminta kartu identitas. Kamu merogoh tas berkali-kali. Tidak ada." }
      ]
    },

    // ---- Opsional ----
    {
      id: "ke_toilet", grup: "lain", ikon: "toilet",
      label: "Rapikan diri di toilet",
      durasi: 3, sekali: true, efekTerlihat: ["durasi"],
      efek: { kerapian: 1 }
    },
    {
      id: "beli_merch", grup: "lain", ikon: "merch",
      label: "Mampir ke stan merchandise",
      deskripsi: "Hanya sebentar. Katanya.",
      durasi: 5, sekali: true, efekTerlihat: ["durasi", "uang"],
      syarat: { uangMin: 50000 }, alasanTerkunci: "Uangmu tidak cukup.",
      petunjuk: "Menggoda, tapi waktu tetap berjalan.",
      efek: { uang: -50000, flag: { punyaMerch: true } }
    },

    // ---- Penutup game ----
    {
      id: "masuk_ruangan", grup: "periksa", ikon: "pintu", penutupGame: true,
      label: "Masuk ke ruangan konser",
      durasi: 1, sekali: true, efekTerlihat: ["durasi"],
      syarat: { sudah: ["tunjukkan_tiket_id"] },
      alasanTerkunci: "Tunjukkan tiket dan kartu identitas dulu.",
      efek: {}
    }
  ]
};
