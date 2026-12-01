// Fase 1: Rumah. Skema aksi: lihat SPEC.md bagian 6.
window.GAME = window.GAME || {};
GAME.fase = GAME.fase || {};

GAME.fase.rumah = {
  id: "rumah",
  nama: "Rumah",
  skin: "rumah",
  intro: {
    judul: "Alarm kedua sudah lewat.",
    teks: "Konser mulai jam 08:00. Kamu baru melek, dan semua barang masih berserakan. Satu jam. Mulai dari mana?"
  },
  notifAwal: [
    { dari: "Alarm",          teks: "07:00. Bangun! (sudah snooze 2 kali)" },
    { dari: "Teman",          teks: "Aku udah jalan ya. Sampai ketemu di dalam!" },
    { dari: "Panitia Konser", teks: "Info penting untuk penonton. Mohon dibaca sebelum berangkat.", tautanAksi: "baca_email" },
    { dari: "Cuaca",          teks: "Peluang hujan {hujanPersen}% pagi ini." }
  ],
  aksi: [
    // ---- Persiapan ----
    {
      id: "cas_powerbank", grup: "tas", ikon: "powerbank",
      label: "Colok powerbank ke charger",
      deskripsi: "Biarkan terisi sementara kamu mengerjakan hal lain.",
      durasi: 1, sekali: true,
      efekTerlihat: ["durasi"],
      petunjuk: "Butuh sekitar 10 menit sampai penuh. Kalau dicabut dan dimasukkan ke tas sebelum penuh, isinya tidak sampai penuh.",
      efek: { flag: { powerbankDicas: true } },
      paralel: {
        id: "cas_powerbank", durasi: 10,
        saatSelesai: { flag: { powerbankPenuh: true } },
        batalJikaSudah: ["packing_rapi", "packing_asal"]
      }
    },

    // ---- Badan (eksklusif: mandi) ----
    {
      id: "mandi_kilat", grup: "badan", ikon: "mandi", eksklusif: "mandi",
      label: "Mandi kilat",
      deskripsi: "Cepat. Rambut belum sempat dikeringkan.",
      durasi: 5, efekTerlihat: ["durasi"],
      petunjuk: "Hemat waktu, tapi rambut masih basah.",
      efek: { kerapian: 2, flag: { rambutBasah: true } }
    },
    {
      id: "mandi_normal", grup: "badan", ikon: "mandi", eksklusif: "mandi",
      label: "Mandi normal",
      deskripsi: "Mandi tenang, rambut kering.",
      durasi: 10, efekTerlihat: ["durasi"],
      petunjuk: "Lebih lama, tapi segar dan rambut sudah kering.",
      efek: { kerapian: 3, stamina: 1 }
    },
    {
      id: "cuci_muka", grup: "badan", ikon: "mandi", eksklusif: "mandi",
      label: "Cuci muka saja",
      deskripsi: "Yang penting wajah segar.",
      durasi: 1, efekTerlihat: ["durasi"],
      petunjuk: "Nyaris tanpa waktu. Penampilanmu akan terasa kurang.",
      efek: { kerapian: -1 }
    },
    {
      id: "keringkan_rambut", grup: "badan", ikon: "pengering",
      label: "Keringkan rambut",
      deskripsi: "Pakai hair dryer sebentar.",
      durasi: 4, sekali: true,
      syarat: { sudah: ["mandi_kilat"] },
      alasanTerkunci: "Kamu belum mandi kilat, jadi rambutmu belum basah.",
      efekTerlihat: ["durasi"],
      efek: { kerapian: 1, flag: { rambutBasah: false } }
    },

    // ---- Pakaian (eksklusif: baju) ----
    {
      id: "baju_merch", grup: "pakaian", ikon: "baju", eksklusif: "baju",
      label: "Pakai kaos merch",
      deskripsi: "Sudah ada di lemari, tinggal ganti.",
      durasi: 3, efekTerlihat: ["durasi"],
      efek: { kerapian: 1 }
    },
    {
      id: "baju_kemeja", grup: "pakaian", ikon: "baju", eksklusif: "baju",
      label: "Setrika kemeja lalu pakai",
      deskripsi: "Terlihat jauh lebih rapi.",
      durasi: 9, efekTerlihat: ["durasi"],
      petunjuk: "Hasilnya rapi, tapi menyita waktu.",
      efek: { kerapian: 3 }
    },

    // ---- Perut (eksklusif: sarapan) ----
    {
      id: "sarapan_skip", grup: "perut", ikon: "makan", eksklusif: "sarapan",
      label: "Lewatkan sarapan",
      durasi: 0, efekTerlihat: ["durasi"],
      petunjuk: "Konser itu berdiri berjam-jam.",
      efek: { stamina: -2 }
    },
    {
      id: "sarapan_roti", grup: "perut", ikon: "makan", eksklusif: "sarapan",
      label: "Roti dan teh hangat",
      durasi: 3, efekTerlihat: ["durasi"],
      efek: { stamina: 1 }
    },
    {
      id: "sarapan_nasi", grup: "perut", ikon: "makan", eksklusif: "sarapan",
      label: "Makan nasi hangat",
      durasi: 10, efekTerlihat: ["durasi"],
      efek: { stamina: 3 }
    },

    // ---- Tas dan persiapan dokumen ----
    {
      id: "baca_email", grup: "lain", ikon: "email",
      label: "Baca email panitia",
      deskripsi: "Info penting untuk penonton.",
      durasi: 2, sekali: true, efekTerlihat: ["durasi"],
      efek: {
        flag: { aturanTasDiketahui: true },
        teks: "Barang dilarang di dalam dome: botol minum di atas 500 ml, tripod, kamera profesional. Tersedia jalur masuk digital untuk tiket yang sudah tersimpan offline. Sinyal di area dome sering buruk."
      }
    },
    {
      id: "screenshot_tiket", grup: "lain", ikon: "tiket",
      label: "Simpan tiket offline (screenshot)",
      durasi: 2, sekali: true,
      syarat: { item: { hp: "dibawa" } },
      efekTerlihat: ["durasi"],
      efek: { flag: { tiketOffline: true }, hpBaterai: -1 }
    },
    {
      id: "dengar_lagu", grup: "lain", ikon: "musik",
      label: "Dengarkan satu lagu favorit dulu",
      deskripsi: "Biar semangat. Cuma satu lagu.",
      durasi: 4, sekali: true, efekTerlihat: ["durasi"],
      petunjuk: "Menyenangkan, tapi waktu terus berjalan.",
      efek: { stamina: 1, hpBaterai: -1 }
    },

    // ---- Packing (eksklusif: packing) ----
    {
      id: "packing_rapi", grup: "tas", ikon: "tas", eksklusif: "packing",
      label: "Kemas tas dengan rapi",
      deskripsi: "Semua barang dimasukkan dengan teliti.",
      durasi: 4, efekTerlihat: ["durasi"],
      efek: { bungkus: "rapi" }
    },
    {
      id: "packing_asal", grup: "tas", ikon: "tas", eksklusif: "packing",
      label: "Masukkan semuanya asal-asalan",
      deskripsi: "Cepat. Semoga tidak ada yang kelupaan.",
      durasi: 1, efekTerlihat: ["durasi"],
      petunjuk: "Cepat, tapi ada risiko barang terlewat atau saling menekan di dalam tas.",
      efek: { bungkus: "asal", flag: { packingAsal: true } }
    },

    // ---- Penutup fase ----
    {
      id: "berangkat", grup: "tas", ikon: "pintu", penutupFase: true,
      label: "Kunci pintu dan berangkat",
      durasi: 1, sekali: true,
      syarat: { sudahSalahSatu: ["packing_rapi", "packing_asal"] },
      alasanTerkunci: "Kemas tas dulu.",
      efekTerlihat: ["durasi"],
      efek: {}
    }
  ]
};
