// Fase 2: Perjalanan. Skema aksi: lihat SPEC.md bagian 6.
window.GAME = window.GAME || {};
GAME.fase = GAME.fase || {};

GAME.fase.perjalanan = {
  id: "perjalanan",
  nama: "Perjalanan",
  skin: "perjalanan",
  intro: {
    judul: "Pintu terkunci. Dome ada di seberang kota.",
    teks: "Jam terus berjalan. Ada beberapa cara menuju dome, dan tidak ada yang gratis: ada yang mahal, ada yang melelahkan, ada yang boros baterai."
  },
  notifAwal: [
    { dari: "Cuaca",        teks: "Peluang hujan {hujanPersen}% sepanjang perjalanan." },
    { dari: "Info Lalin",   teks: "Ruas jalan utama menuju dome terpantau padat." },
    { dari: "Teman",        teks: "Antrean di sini sudah lumayan panjang!" }
  ],
  aksi: [
    // ---- Mampir sebelum jalan (grup mampir) ----
    {
      id: "beli_jas_hujan", grup: "mampir", ikon: "jas",
      label: "Beli jas hujan di minimarket",
      durasi: 2, sekali: true, efekTerlihat: ["durasi", "uang"],
      syarat: { uangMin: 15000 }, alasanTerkunci: "Uangmu tidak cukup.",
      petunjuk: "Bermanfaat kalau hujan benar-benar turun.",
      efek: { uang: -15000, flag: { punyaJasHujan: true } }
    },
    {
      id: "beli_minum_kecil", grup: "mampir", ikon: "minum", eksklusif: "minum",
      label: "Beli air mineral 330 ml",
      durasi: 4, efekTerlihat: ["durasi", "uang"],
      syarat: { uangMin: 7000 }, alasanTerkunci: "Uangmu tidak cukup.",
      efek: { uang: -7000, stamina: 1 }
    },
    {
      id: "beli_minum_besar", grup: "mampir", ikon: "minum", eksklusif: "minum",
      label: "Beli minuman isotonik 600 ml",
      durasi: 4, efekTerlihat: ["durasi", "uang"],
      syarat: { uangMin: 12000 }, alasanTerkunci: "Uangmu tidak cukup.",
      efek: { uang: -12000, stamina: 2, flag: { botolBesar: true } }
    },
    {
      id: "topup_kartu", grup: "mampir", ikon: "kartu",
      label: "Isi saldo kartu transport",
      durasi: 3, sekali: true, efekTerlihat: ["durasi", "uang"],
      syarat: { item: { kartuTransport: "dibawa" }, uangMin: 10000 },
      alasanTerkunci: "Kartu transportmu tidak ada di tas, atau uangmu tidak cukup.",
      efek: { uang: -10000, flag: { saldoKartu: true } }
    },
    {
      id: "beli_tiket_krl", grup: "mampir", ikon: "tiket",
      label: "Beli tiket KRL sekali jalan",
      durasi: 5, sekali: true, efekTerlihat: ["durasi", "uang"],
      syarat: { item: { kartuTransport: ["ketinggalan", "tersebar"] }, uangMin: 8000 },
      alasanTerkunci: "Kamu membawa kartu transport, jadi cukup isi saldo saja.",
      efek: { uang: -8000, flag: { tiketKrl: true } }
    },

    // ---- Moda (eksklusif: moda, menutup fase) ----
    {
      id: "moda_ojol", grup: "moda", ikon: "ojol", eksklusif: "moda", penutupFase: true,
      label: "Pesan ojek online",
      deskripsi: "Cepat, lincah di jalan padat.",
      durasi: 20, efekTerlihat: ["durasi", "uang"],
      syarat: { uangMin: 35000 }, alasanTerkunci: "Uangmu tidak cukup.",
      petunjuk: "Cepat, tapi helm dan angin tidak ramah pada penampilan. Navigasi menguras baterai HP.",
      efek: { uang: -35000, kerapian: -1, hpBaterai: -12 },
      efekBersyarat: [
        { jika: { flag: { rambutBasah: true } }, efek: { kerapian: -2 }, teks: "Rambut basahmu kusut tertiup angin di balik helm." },
        { jika: { hujan: true, flag: { punyaJasHujan: false } }, efek: { kerapian: -2 }, teks: "Hujan menerpa dan kamu tidak punya pelindung." },
        { jika: { hujan: true, flag: { punyaJasHujan: false, packingAsal: true }, item: { lightstick: "dibawa" } },
          efek: { item: { lightstick: "rusak" } },
          teks: "Air hujan masuk lewat resleting tas yang tidak tertutup rapat. Lightstick-mu mati total." }
      ],
      lemparan: [
        { id: "macet_ojol", peluangDari: "macetOjol",
          jikaKena: { menitTambahanDari: "macetOjol" },
          teksKena: "Jalan padat merayap, motor ikut tersangkut.",
          teksLuput: "Ojol menyelip lincah di antara mobil." }
      ]
    },
    {
      id: "moda_mobil", grup: "moda", ikon: "mobil", eksklusif: "moda", penutupFase: true,
      label: "Pesan mobil online",
      deskripsi: "Nyaman, tapi mahal dan rawan macet.",
      durasi: 28, efekTerlihat: ["durasi", "uang"],
      syarat: { uangMin: 70000 }, alasanTerkunci: "Uangmu tidak cukup.",
      petunjuk: "Penampilanmu aman, tapi lalu lintas bukan urusanmu yang atur.",
      efek: { uang: -70000, hpBaterai: -8 },
      efekBersyarat: [
        { jika: { hujan: true, flag: { punyaJasHujan: false } }, efek: { kerapian: -1 }, teks: "Hujan membasahimu saat berlari dari mobil ke dome." }
      ],
      lemparan: [
        { id: "macet_mobil", peluangDari: "macetMobil",
          jikaKena: { menitTambahanDari: "macetMobil" },
          teksKena: "Macet panjang di ruas utama. Mobil nyaris tidak bergerak.",
          teksLuput: "Jalanan ternyata lancar." }
      ]
    },
    {
      id: "moda_krl", grup: "moda", ikon: "kereta", eksklusif: "moda", penutupFase: true,
      label: "Naik KRL lalu jalan kaki",
      deskripsi: "Murah, tapi lama dan melelahkan.",
      durasi: 35, efekTerlihat: ["durasi"],
      syarat: { flagSalahSatu: ["saldoKartu", "tiketKrl"] },
      alasanTerkunci: "Kamu belum punya saldo kartu atau tiket KRL.",
      petunjuk: "Hemat uang. Gerbong bisa penuh sesak, dan jalan kaki di akhir cukup jauh.",
      efek: { stamina: -2, hpBaterai: -6 },
      efekBersyarat: [
        { jika: { hujan: true, flag: { punyaJasHujan: false } }, efek: { kerapian: -2, stamina: -1 }, teks: "Hujan mengguyur saat kamu berjalan dari stasiun." }
      ],
      lemparan: [
        { id: "kereta_telat", peluangDari: "keretaTelat",
          jikaKena: { menitTambahanDari: "keretaTelat" },
          teksKena: "Kereta tertahan di antara stasiun.",
          teksLuput: "Kereta datang tepat waktu." },
        { id: "lightstick_remuk", peluangDari: "lightstickRusakKrl",
          jika: { flag: { packingAsal: true }, item: { lightstick: "dibawa" } },
          jikaKena: { item: { lightstick: "rusak" } },
          teksKena: "Gerbong penuh sesak. Tasmu terhimpit dan terdengar bunyi retak dari dalam.",
          teksLuput: "Tasmu terhimpit, tapi untungnya isinya selamat." }
      ]
    }
  ]
};
