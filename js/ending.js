(function () {
  "use strict";

  function evaluasi(state) {
    const { config, endingAturan, Kondisi } = GAME;
    const barangKurang = Object.entries(GAME.items).some(([id, item]) =>
      item.kritis && state.item[id] !== "dibawa"
    );
    const tiketBisaDibuka = (state.flag.tiketOffline || state.flag.tiketTampil)
      && state.hpBaterai >= config.hp.bateraiMinimalBukaTiket;

    if (barangKurang || !tiketBisaDibuka) return "ditolak";
    if (state.menit > config.menitBatasMasuk) return "gerbang_tutup";
    if (state.menit > config.menitKonser) return "telat_menyesal";

    const jumlah = endingAturan.masalah.filter(({ jika }) => Kondisi.cocok(state, jika)).length;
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

  GAME.Ending = { evaluasi, ringkasan };
})();
