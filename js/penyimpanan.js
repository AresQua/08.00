(function () {
  "use strict";

  const kunci = "jam-8-tepat.koleksi";
  const ditemukan = new Set();
  let seedTerakhir = null;
  let seedBelumTersimpan = false;
  let encoreTerbuka = false;

  function simpanKeStorage() {
    try {
      window.localStorage.setItem(kunci, JSON.stringify({
        ending: [...ditemukan],
        seedTerakhir,
        encoreTerbuka
      }));
      seedBelumTersimpan = false;
    } catch {
      // Permainan tetap berjalan jika penyimpanan ditolak.
    }
  }

  function muat() {
    try {
      const data = JSON.parse(window.localStorage.getItem(kunci));
      if (Array.isArray(data?.ending)) {
        for (const id of data.ending) {
          if (Object.hasOwn(GAME.ending, id)) ditemukan.add(id);
        }
      }
      if (!seedBelumTersimpan && Number.isInteger(data?.seedTerakhir) && data.seedTerakhir === (data.seedTerakhir >>> 0)) {
        seedTerakhir = data.seedTerakhir;
      }
      if (data?.encoreTerbuka === true) {
        encoreTerbuka = true;
      }
    } catch {
      // Koleksi dalam memori tetap tersedia.
    }
  }

  function rekam(state) {
    muat();
    seedTerakhir = state.seed;
    seedBelumTersimpan = true;
    if (Object.hasOwn(GAME.ending, state.akhir)) ditemukan.add(state.akhir);
    if (state.prolog?.extremeClear === true) encoreTerbuka = true;
    simpanKeStorage();
  }

  function bukaEncore() {
    muat();
    if (encoreTerbuka) return;
    encoreTerbuka = true;
    simpanKeStorage();
  }

  function baca() {
    muat();
    return { ending: [...ditemukan], seedTerakhir, encoreTerbuka };
  }

  GAME.Penyimpanan = { baca, rekam, bukaEncore };
})();
