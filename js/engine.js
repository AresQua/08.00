(function () {
  "use strict";

  const { config, Kondisi } = GAME;
  let state;
  let rng;

  function baru(seed, hasilProlog) {
    let prolog = null;
    if (hasilProlog !== undefined && hasilProlog !== null) {
      if (!GAME.Prolog) throw new Error("Modul GAME.Prolog belum dimuat.");
      prolog = GAME.Prolog.selesaikan(hasilProlog);
    }

    seed = GAME.RNG.pilihSeed(seed);
    rng = GAME.RNG.buat(seed);
    state = {
      fase: config.urutanFase[0],
      menit: prolog ? prolog.menitBangun : config.menitMulai,
      meter: Object.fromEntries(Object.entries(config.meter).map(([id, meter]) => [id, meter.awal])),
      hpBaterai: config.hp.bateraiAwal,
      item: Object.fromEntries(Object.entries(GAME.items).map(([id, item]) => [id, item.awal])),
      flag: {},
      selesai: [],
      paralel: [],
      cuaca: { hujan: rng.peluang(config.peluang.hujan) },
      prolog,
      seed,
      log: [],
      akhir: null
    };

    if (prolog) {
      catat("prolog", undefined, {
        jenis: "prolog",
        jalur: prolog.jalur,
        skip: prolog.skip,
        fallback: prolog.fallback,
        totalAttempt: prolog.totalAttempt,
        retryCount: prolog.retryCount,
        stageTertinggi: prolog.stageTertinggi,
        akurasiTerbaik: prolog.akurasiTerbaik,
        kategoriAkurasi: prolog.kategoriAkurasi,
        alarmAktif: prolog.alarmAktif,
        menitMalamAkhir: prolog.menitMalamAkhir,
        menitBangun: prolog.menitBangun
      });
    }

    // Bangun lewat batas masuk (08:15) langsung gerbang_tutup (atau just_one_more); 08:15 tepat ikut aturan lama.
    if (state.menit > config.menitBatasMasuk) {
      state.akhir = GAME.Ending?.idGerbangTutup ? GAME.Ending.idGerbangTutup(state) : "gerbang_tutup";
    } else {
      periksaJalanBuntu();
    }
    return state;
  }

  function daftarAksi() {
    if (!state || state.akhir) return [];
    const daftar = GAME.fase[state.fase].aksi;
    const grupTerpilih = new Set(daftar
      .filter((aksi) => aksi.eksklusif && state.selesai.includes(aksi.id))
      .map((aksi) => aksi.eksklusif));

    return daftar.map((aksi) => {
      let alasan = "";
      if (aksi.sekali !== false && state.selesai.includes(aksi.id)) {
        alasan = "Aksi ini sudah dilakukan.";
      } else if (grupTerpilih.has(aksi.eksklusif) && !state.selesai.includes(aksi.id)) {
        alasan = "Pilihan lain di kelompok ini sudah dilakukan.";
      } else if (!Kondisi.cocok(state, aksi.syarat) || state.meter.uang < -(aksi.efek?.uang ?? 0)) {
        alasan = aksi.alasanTerkunci || "Syarat aksi belum terpenuhi.";
      }
      return { aksi, tersedia: alasan === "", alasan };
    });
  }

  function periksaJalanBuntu() {
    if (!daftarAksi().some(({ tersedia }) => tersedia)) state.akhir = "ditolak";
  }

  function bungkus(cara) {
    const tersebar = Object.keys(state.item).filter((id) => state.item[id] === "tersebar");
    for (const id of tersebar) state.item[id] = "dibawa";

    if (cara === "asal") {
      const calon = config.barangBisaTerlupa.filter((id) => tersebar.includes(id));
      if (calon.length && rng.peluang(config.peluang.lupaBarangPackingAsal)) {
        const id = calon[Math.floor(rng.berikut() * calon.length)];
        state.item[id] = "ketinggalan";
      }
    }
  }

  function catat(id, teks, detail = {}) {
    state.log.push({ id, fase: state.fase, menit: state.menit, ...detail, teks });
  }

  function maju(menit) {
    while (state.paralel.length) {
      const langkah = Math.min(menit, ...state.paralel.map((proses) => proses.sisaMenit));
      state.menit += langkah;
      menit -= langkah;
      for (const proses of state.paralel) proses.sisaMenit -= langkah;

      const selesai = state.paralel.filter((proses) => proses.sisaMenit === 0);
      state.paralel = state.paralel.filter((proses) => proses.sisaMenit > 0);
      for (const proses of selesai) {
        terapkan(proses.id, proses.saatSelesai);
        catat(proses.id, undefined, { jenis: "paralel_selesai" });
      }
      if (menit === 0) return;
    }
    state.menit += menit;
  }

  function terapkan(id, efek = {}) {
    for (const [meter, { min, maks }] of Object.entries(config.meter)) {
      const nilai = state.meter[meter] + (efek[meter] ?? 0);
      state.meter[meter] = Math.max(min, Math.min(maks ?? Infinity, nilai));
    }
    state.hpBaterai = Math.max(0, Math.min(config.hp.bateraiMaks, state.hpBaterai + (efek.hpBaterai ?? 0)));
    Object.assign(state.flag, efek.flag);
    Object.assign(state.item, efek.item);
    if (efek.bungkus) bungkus(efek.bungkus);

    const tambahan = (efek.menitTambahan ?? 0) + (config.tambahanMenit[efek.menitTambahanDari] ?? 0);
    if (tambahan) maju(tambahan);
    if (efek.teks) catat(id, efek.teks);
    if (efek.akhir) state.akhir = efek.akhir;
  }

  function jalankan(id) {
    const pilihan = daftarAksi().find(({ aksi }) => aksi.id === id);
    if (!pilihan?.tersedia) return { ok: false, alasan: pilihan?.alasan || "Aksi tidak tersedia.", state };

    const { aksi } = pilihan;
    const awalLog = state.log.length;

    // Barang yang dikemas langsung dicabut dari charger.
    state.paralel = state.paralel.filter((proses) => {
      if (!proses.batalJikaSudah?.includes(id)) return true;
      catat(proses.id, undefined, { jenis: "paralel_batal" });
      return false;
    });

    maju(aksi.durasi);
    if (!state.selesai.includes(id)) state.selesai.push(id);
    catat(id, undefined, { jenis: "aksi" });
    terapkan(id, aksi.efek);

    for (const { jika, efek, teks } of aksi.efekBersyarat ?? []) {
      if (state.akhir) break;
      if (!Kondisi.cocok(state, jika)) continue;
      terapkan(id, efek);
      if (teks) catat(id, teks);
    }

    for (const lemparan of aksi.lemparan ?? []) {
      if (state.akhir) break;
      if (!Kondisi.cocok(state, lemparan.jika)) continue;
      const kena = rng.peluang(config.peluang[lemparan.peluangDari]);
      terapkan(id, kena ? lemparan.jikaKena : lemparan.jikaLuput);
      catat(id, kena ? lemparan.teksKena : lemparan.teksLuput, { lemparan: lemparan.id, kena });
    }

    const proses = aksi.paralel;
    if (!state.akhir && proses && !proses.batalJikaSudah?.some((id) => state.selesai.includes(id))) {
      state.paralel.push({ ...proses, sisaMenit: proses.durasi });
      if (proses.durasi === 0) maju(0);
    }

    if (!state.akhir) {
      if (aksi.penutupGame) {
        state.akhir = GAME.Ending.evaluasi(state);
      } else if (state.menit > config.menitBatasMasuk) {
        state.akhir = GAME.Ending?.idGerbangTutup ? GAME.Ending.idGerbangTutup(state) : "gerbang_tutup";
      } else {
        if (aksi.penutupFase) {
          state.fase = config.urutanFase[config.urutanFase.indexOf(state.fase) + 1];
        }
        periksaJalanBuntu();
      }
    }

    return { ok: true, state, peristiwa: state.log.slice(awalLog) };
  }

  GAME.Engine = { baru, daftarAksi, jalankan, state: () => state };
})();
