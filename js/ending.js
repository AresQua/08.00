(function () {
  "use strict";

  function idGerbangTutup(state) {
    const p = state?.prolog;
    const maksAttempt = GAME.config.prolog?.maksAttempt ?? 5;
    if (p && p.totalAttempt === maksAttempt && p.retryCount >= 1) {
      return "just_one_more";
    }
    return "gerbang_tutup";
  }

  function evaluasi(state) {
    const { config, endingAturan, Kondisi } = GAME;
    const barangKurang = Object.entries(GAME.items).some(([id, item]) =>
      item.kritis && state.item[id] !== "dibawa"
    );
    const tiketBisaDibuka = (state.flag.tiketOffline || state.flag.tiketTampil)
      && state.hpBaterai >= config.hp.bateraiMinimalBukaTiket;

    // Prioritas 1: ditolak (tiket/ID tidak valid) — tidak pernah diganti oleh just_one_more.
    if (barangKurang || !tiketBisaDibuka) return "ditolak";
    // Prioritas 2: gerbang tutup (> 08:15), termasuk subtipe rahasia just_one_more.
    if (state.menit > config.menitBatasMasuk) return idGerbangTutup(state);
    // Prioritas 3: telat menyesal (08:01..08:15).
    if (state.menit > config.menitKonser) return "telat_menyesal";

    const jumlah = endingAturan.masalah.filter(({ jika }) => Kondisi.cocok(state, jika)).length;
    // Prioritas 4a: secret ending before_everyone (khusus skip, <= 07:30, 0 masalah).
    const batasBeforeEveryone = config.prolog?.menitBatasBeforeEveryone ?? 450;
    if (
      state.prolog?.skip === true &&
      state.menit <= batasBeforeEveryone &&
      jumlah <= endingAturan.ambang.sempurna
    ) {
      return "before_everyone";
    }

    if (jumlah <= endingAturan.ambang.sempurna) return "sempurna";
    if (jumlah <= endingAturan.ambang.aman) return "aman";
    return "drama";
  }

  function ringkasan(state, id = state.akhir ?? evaluasi(state)) {
    const ending = GAME.ending[id];
    const teksCocok = (daftar) => daftar
      .filter(({ jika }) => GAME.Kondisi.cocok(state, jika))
      .map(({ teks }) => teks);

    return {
      ...ending,
      tambahan: ending.tipe === "gagal" ? [] : teksCocok(GAME.endingTambahan),
      umpanBalik: teksCocok(GAME.umpanBalik)
    };
  }

  GAME.Ending = { evaluasi, ringkasan, idGerbangTutup };
})();
