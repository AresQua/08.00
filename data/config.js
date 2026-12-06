// Konfigurasi global. Semua angka keseimbangan ada di sini, bukan di engine.
window.GAME = window.GAME || {};

GAME.config = {
  judulSementara: "08.00",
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
  barangBisaTerlupa: ["id", "powerbank", "lightstick", "kartuTransport"],

  // Aturan prolog malam (V1.1 — The Night Before).
  prolog: {
    menitMulaiMalam: 1350,        // 22:30
    menitPerAttempt: 30,          // +30 menit per attempt sah selesai
    menitPerHari: 1440,           // modulo jam 24 jam
    tundaSkipDetik: 15,           // 15 detik layar aktif sebelum tautan skip muncul
    maksAttempt: 5,               // maksimum 5 attempt sah selesai total
    urutanStage: ["Normal", "Hard", "Extreme"],
    ambangClear: 50,              // >= 50% dianggap clear stage
    ambangAkurasi: {
      sedang: 50,                 // rendah < 50, sedang >= 50 dan < 85
      tinggi: 85                  // tinggi >= 85 (tanpa pembulatan)
    },
    menitBangunDasar: {
      skip: 330,                  // 05:30 (Before the Sunrise)
      rendah: 390,                // 06:30
      sedang: 420,                // 07:00
      tinggiSatuAttempt: 420,     // 07:00 (tinggi dengan 1 attempt)
      tinggiBanyakAttempt: 472    // 07:52 (tinggi dengan >= 2 attempt)
    },
    penaltiRetryMenit: 15,        // +15 menit per retry sah selesai
    penaltiExtremeMenit: 10,      // +10 menit jika Extreme selesai
    menitBangunMaks: 510,         // clamp 08:30
    minAttemptLupaAlarm: 2,       // lupa alarm jika kategori tinggi && attempt >= 2
    menitBatasBeforeEveryone: 450 // 07:30, batas masuk secret ending before_everyone
  },

  // Konstanta rhythm game & renderer Canvas 2D (V1.1, dipakai mulai M13).
  rhythm: {
    audioSrc: "aset/rhythm/one-more-night.mp3",
    jumlahLane: 4,
    tombolLane: ["KeyD", "KeyF", "KeyJ", "KeyK"],
    windowMs: {
      perfect: 45,
      good: 100
    },
    skor: {
      perfect: 1000,
      good: 500,
      miss: 0
    },
    bobotAkurasi: {
      perfect: 1,
      good: 0.5,
      miss: 0
    },
    bobotGhost: 0.25,             // penalti ghost tap pada denominator akurasi (usulan V1.1.1)
    missGraceMs: 50,              // tunda finalisasi miss 50 ms tanpa memperluas window ±45/±100 ms
    countdownDetik: 3,
    countdownLangkahMs: 1000,
    timeoutBufferingMs: 8000,
    ambangRank: [
      { id: "S", min: 95 },
      { id: "A", min: 85 },
      { id: "B", min: 70 },
      { id: "C", min: 50 },
      { id: "D", min: 0 }
    ],
    offsetDefaultMs: 0,           // positif memajukan waktu baca terhadap clock audio
    dprMaks: 2,
    judulLagu: "One More Night",
    approachDefaultMs: 1100,      // default 1100 ms; 550 ms hanya preset cepat
    approachMinMs: 500,
    approachMaksMs: 1800,
    approachStepMs: 50,
    approachPresetCepatMs: 550,
    offsetMinMs: -200,
    offsetMaksMs: 200,
    offsetStepMs: 5,
    kalibrasiPemanasanTap: 4,
    kalibrasiMinTap: 12,
    // Rentang geser receptor terpusat di config agar mudah diperluas bila playtest fisik memerlukan > ±12 px.
    shiftReceptorPx: {
      atas: -12,
      standar: 0,
      bawah: 12
    },
    tombolTerlarang: ["Escape", "Tab", "Enter", "Space"],
    preferensiVersi: 1,
    preferensiDefault: {
      approachMs: 1100,
      posisiReceptor: "standar",  // atas | standar | bawah
      offsetMs: 0,
      volumeMusik: 100,           // 0..100
      volumeHit: 0,               // 0..100 (default Off)
      efekVisual: "low",          // off | low | full
      tampilEarlyLate: true,
      getaran: false,
      lebarDesktop: "standar",    // standar (390) | lebar (520) khusus rhythm
      tombolLane: ["KeyD", "KeyF", "KeyJ", "KeyK"]
    }
  }
};
