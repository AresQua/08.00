(function () {
  "use strict";

  const syaratAksi = ["sudah", "sudahSalahSatu", "belum"];
  const kunciKondisi = new Set([
    ...syaratAksi, "flag", "flagSalahSatu", "item", "meterGte", "meterLte",
    "hpBateraiGte", "hpBateraiLte", "uangMin", "hujan", "menitLebihDari",
    "menitKurangDariAtauSama"
  ]);

  function periksaData() {
    const { config, fase, items, ending, endingAturan, endingTambahan, umpanBalik } = GAME;
    const peringatan = [];
    const idAksi = new Set();

    function periksaReferensi(ada, id, jenis, lokasi) {
      if (!ada) peringatan.push(lokasi + " — " + jenis + " tidak ditemukan: " + id);
    }

    const penutupTerakhir = config.urutanFase.at(-1);
    for (const id of new Set([...config.urutanFase, ...Object.keys(fase)])) {
      const data = fase[id];
      if (!data) {
        peringatan.push("Fase tidak ditemukan: " + id);
        continue;
      }
      if (!config.urutanFase.includes(id)) peringatan.push("Fase di luar urutan: " + id);
      const penutup = id === penutupTerakhir ? "penutupGame" : "penutupFase";
      if (!data.aksi.some((aksi) => aksi[penutup])) {
        peringatan.push(id + " — tidak memiliki aksi " + penutup);
      }
      for (const aksi of data.aksi) {
        if (idAksi.has(aksi.id)) peringatan.push(id + " — ID aksi ganda: " + aksi.id);
        idAksi.add(aksi.id);
      }
    }

    function periksaKondisi(kondisi = {}, lokasi) {
      for (const [kunci, nilai] of Object.entries(kondisi)) {
        if (!kunciKondisi.has(kunci)) {
          peringatan.push(lokasi + " — kunci kondisi tidak dikenal: " + kunci);
        }
        if (syaratAksi.includes(kunci)) {
          for (const id of nilai) periksaReferensi(idAksi.has(id), id, "aksi", lokasi + "." + kunci);
        }
        if (kunci === "item") {
          for (const id of Object.keys(nilai)) periksaReferensi(Object.hasOwn(items, id), id, "item", lokasi);
        }
        if (kunci === "meterGte" || kunci === "meterLte") {
          for (const id of Object.keys(nilai)) periksaReferensi(Object.hasOwn(config.meter, id), id, "meter", lokasi);
        }
      }
    }

    function periksaEfek(efek = {}, lokasi) {
      const { menitTambahanDari, akhir, item = {} } = efek;
      if (menitTambahanDari !== undefined) {
        periksaReferensi(Object.hasOwn(config.tambahanMenit, menitTambahanDari), menitTambahanDari, "tambahan menit", lokasi);
      }
      if (akhir !== undefined) periksaReferensi(Object.hasOwn(ending, akhir), akhir, "ending", lokasi);
      for (const id of Object.keys(item)) periksaReferensi(Object.hasOwn(items, id), id, "item", lokasi);
    }

    for (const [idFase, data] of Object.entries(fase)) {
      for (const { tautanAksi } of data.notifAwal ?? []) {
        if (tautanAksi !== undefined) periksaReferensi(idAksi.has(tautanAksi), tautanAksi, "aksi", idFase + ".notifAwal");
      }
      for (const aksi of data.aksi) {
        const lokasi = idFase + "/" + aksi.id;
        periksaKondisi(aksi.syarat, lokasi + ".syarat");
        periksaEfek(aksi.efek, lokasi);
        for (const { jika, efek } of aksi.efekBersyarat ?? []) {
          periksaKondisi(jika, lokasi + ".efekBersyarat");
          periksaEfek(efek, lokasi + ".efekBersyarat");
        }
        for (const lemparan of aksi.lemparan ?? []) {
          const asal = lokasi + "/" + lemparan.id;
          periksaReferensi(Object.hasOwn(config.peluang, lemparan.peluangDari), lemparan.peluangDari, "peluang", asal);
          periksaKondisi(lemparan.jika, asal);
          periksaEfek(lemparan.jikaKena, asal);
          periksaEfek(lemparan.jikaLuput, asal);
        }
        if (aksi.paralel) {
          periksaEfek(aksi.paralel.saatSelesai, lokasi + ".paralel");
          for (const id of aksi.paralel.batalJikaSudah ?? []) {
            periksaReferensi(idAksi.has(id), id, "aksi", lokasi + ".batalJikaSudah");
          }
        }
      }
    }

    for (const [nama, daftar] of Object.entries({ masalah: endingAturan.masalah, endingTambahan, umpanBalik })) {
      daftar.forEach(({ jika }, indeks) => periksaKondisi(jika, nama + "/" + indeks));
    }
    for (const [nama, daftar] of Object.entries({ checklistAwal: GAME.checklistAwal, barangBisaTerlupa: config.barangBisaTerlupa })) {
      for (const id of daftar) periksaReferensi(Object.hasOwn(items, id), id, "item", nama);
    }

    // Pemeriksaan konfigurasi prolog & rhythm V1.1.
    const prolog = config.prolog;
    if (!prolog) {
      peringatan.push("config.prolog tidak ditemukan.");
    } else {
      if (!Array.isArray(prolog.urutanStage) || prolog.urutanStage.length === 0) {
        peringatan.push("config.prolog.urutanStage harus array tidak kosong.");
      }
      if (!Number.isInteger(prolog.maksAttempt) || prolog.maksAttempt < 1) {
        peringatan.push("config.prolog.maksAttempt harus bilangan bulat positif.");
      }
      if (!Number.isFinite(prolog.tundaSkipDetik) || prolog.tundaSkipDetik <= 0) {
        peringatan.push("config.prolog.tundaSkipDetik harus > 0.");
      }
      if (!Number.isFinite(prolog.ambangClear) || prolog.ambangClear < 0 || prolog.ambangClear > 100) {
        peringatan.push("config.prolog.ambangClear harus dalam rentang 0..100.");
      }
      const { sedang, tinggi } = prolog.ambangAkurasi ?? {};
      if (!Number.isFinite(sedang) || !Number.isFinite(tinggi) || sedang < 0 || sedang >= tinggi || tinggi > 100) {
        peringatan.push("config.prolog.ambangAkurasi tidak valid.");
      }
      if (!Number.isInteger(prolog.menitBangunMaks) || prolog.menitBangunMaks < config.menitMulai) {
        peringatan.push("config.prolog.menitBangunMaks tidak valid.");
      }
      for (const [kunci, nilai] of Object.entries(prolog.menitBangunDasar ?? {})) {
        if (!Number.isInteger(nilai) || nilai < 0 || nilai > prolog.menitBangunMaks) {
          peringatan.push("config.prolog.menitBangunDasar." + kunci + " tidak valid.");
        }
      }
    }

    const rhythm = config.rhythm;
    if (!rhythm) {
      peringatan.push("config.rhythm tidak ditemukan.");
    } else {
      if (typeof rhythm.audioSrc !== "string" || !rhythm.audioSrc) {
        peringatan.push("config.rhythm.audioSrc harus string tidak kosong.");
      }
      if (!Number.isInteger(rhythm.jumlahLane) || rhythm.jumlahLane < 1) {
        peringatan.push("config.rhythm.jumlahLane harus bilangan bulat positif.");
      }
      if (!Array.isArray(rhythm.tombolLane) || rhythm.tombolLane.length !== rhythm.jumlahLane) {
        peringatan.push("config.rhythm.tombolLane harus sejajar dengan jumlahLane.");
      }
      const { perfect, good } = rhythm.windowMs ?? {};
      if (!Number.isFinite(perfect) || !Number.isFinite(good) || perfect <= 0 || perfect > good) {
        peringatan.push("config.rhythm.windowMs tidak valid.");
      }
      if (!Number.isFinite(rhythm.offsetDefaultMs)) {
        peringatan.push("config.rhythm.offsetDefaultMs harus angka finite.");
      }
      if (!Number.isFinite(rhythm.dprMaks) || rhythm.dprMaks < 1) {
        peringatan.push("config.rhythm.dprMaks harus >= 1.");
      }
      if (!Number.isFinite(rhythm.bobotGhost) || rhythm.bobotGhost < 0) {
        peringatan.push("config.rhythm.bobotGhost harus >= 0.");
      }
      if (!Number.isFinite(rhythm.missGraceMs) || rhythm.missGraceMs < 0) {
        peringatan.push("config.rhythm.missGraceMs harus >= 0.");
      }
      if (!Number.isFinite(rhythm.countdownLangkahMs) || rhythm.countdownLangkahMs <= 0) {
        peringatan.push("config.rhythm.countdownLangkahMs harus > 0.");
      }
      if (!Number.isFinite(rhythm.timeoutBufferingMs) || rhythm.timeoutBufferingMs <= 0) {
        peringatan.push("config.rhythm.timeoutBufferingMs harus > 0.");
      }
      if (!Array.isArray(rhythm.ambangRank) || rhythm.ambangRank.length === 0) {
        peringatan.push("config.rhythm.ambangRank harus array tidak kosong.");
      }
    }

    if (GAME.rhythmCharts && GAME.RhythmEngine) {
      const cekChart = GAME.RhythmEngine.periksaChart(GAME.rhythmCharts);
      if (!cekChart.ok) peringatan.push("rhythmCharts — " + cekChart.alasan);
    }

    if (peringatan.length === 0) console.log("OK");
    else peringatan.forEach((pesan) => console.warn(pesan));
    return { ok: peringatan.length === 0, peringatan };
  }

  function jalankan(jumlah, seed, hasilProlog) {
    if (!Number.isSafeInteger(jumlah) || jumlah < 1) {
      throw new RangeError("Jumlah permainan harus bilangan bulat positif.");
    }

    const { Engine, RNG, ending } = GAME;
    const seedAwal = RNG.pilihSeed(seed);
    const pilihan = RNG.buat(seedAwal);
    const hitungan = Object.fromEntries(Object.keys(ending).map((id) => [id, 0]));

    for (let i = 0; i < jumlah; i++) {
      const state = Engine.baru((seedAwal + i) >>> 0, hasilProlog);
      while (!state.akhir) {
        const tersedia = Engine.daftarAksi().filter((entri) => entri.tersedia);
        const entri = tersedia[Math.floor(pilihan.berikut() * tersedia.length)];
        if (!entri || !Engine.jalankan(entri.aksi.id).ok) {
          throw new Error("Simulasi berhenti tanpa ending pada seed " + state.seed);
        }
      }
      if (!Object.hasOwn(hitungan, state.akhir)) throw new Error("Ending tidak dikenal: " + state.akhir);
      hitungan[state.akhir]++;
    }

    const distribusi = Object.entries(hitungan).map(([id, total]) => ({
      ending: id,
      jumlah: total,
      persen: total / jumlah * 100
    }));
    console.table(distribusi);
    return { seed: seedAwal, jumlah, distribusi };
  }

  GAME.Simulasi = { periksaData, jalankan };
})();
