(function () {
  "use strict";

  function pilihSeed(seed, pencarian = window.location?.search ?? "") {
    const teks = seed ?? new URLSearchParams(pencarian).get("seed");
    if (teks !== null && String(teks).trim() !== "" && Number.isSafeInteger(Number(teks))) {
      return Number(teks) >>> 0;
    }
    return Date.now() >>> 0;
  }

  function buat(seed) {
    let angka = seed >>> 0;

    // Mulberry32 menghasilkan angka pada rentang [0, 1).
    function berikut() {
      angka = (angka + 0x6D2B79F5) >>> 0;
      let hasil = Math.imul(angka ^ (angka >>> 15), angka | 1);
      hasil ^= hasil + Math.imul(hasil ^ (hasil >>> 7), hasil | 61);
      return ((hasil ^ (hasil >>> 14)) >>> 0) / 4294967296;
    }

    return { berikut, peluang: (nilai) => berikut() < nilai };
  }

  GAME.RNG = { buat, pilihSeed };
})();
