// Konfigurasi global. Semua angka keseimbangan ada di sini, bukan di engine.
window.GAME = window.GAME || {};

GAME.config = {
  judulSementara: "Jam 8 Tepat",
  menitMulai: 420,        // 07:00
  menitKonser: 480,       // 08:00
  menitBatasMasuk: 495,   // 08:15, gerbang tutup total
  urutanFase: ["rumah", "perjalanan", "gerbang"],

  meter: {
    kerapian: { label: "Kerapian", awal: 5, min: 0, maks: 10 },
    stamina:  { label: "Stamina",  awal: 5, min: 0, maks: 10 },
    uang:     { label: "Uang",     awal: 100000, min: 0 }
  },

  hp: { bateraiAwal: 12, bateraiMinimalBukaTiket: 5, bateraiMaks: 100 },
  powerbankMenitCas: 10,

  // Peluang 0..1. Hujan dilempar sekali di awal game.
  peluang: {
    hujan: 0.6,
    macetOjol: 0.15,
    macetMobil: 0.28,
    keretaTelat: 0.18,
    antreanPanjang: 0.22,
    sinyalDome: 0.72,
    lightstickRusakKrl: 0.6,
    lupaBarangPackingAsal: 0.25
  },

  // Menit tambahan jika kejadian terjadi.
  tambahanMenit: {
    macetOjol: 5,
    macetMobil: 12,
    keretaTelat: 8,
    antreanPanjang: 4,
    staminaRendahAntre: 2,
    bongkarTas: 3
  },

  ambang: { kerapianRendah: 3, staminaRendah: 2 },

  // Barang yang bisa terlupa saat packing asal.
  barangBisaTerlupa: ["id", "powerbank", "lightstick", "kartuTransport"]
};
