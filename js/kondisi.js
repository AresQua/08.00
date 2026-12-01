(function () {
  "use strict";

  const pemeriksa = {
    sudah: (s, daftar) => daftar.every((id) => s.selesai.includes(id)),
    sudahSalahSatu: (s, daftar) => daftar.some((id) => s.selesai.includes(id)),
    belum: (s, daftar) => daftar.every((id) => !s.selesai.includes(id)),
    flag: (s, nilai) => Object.entries(nilai).every(([id, aktif]) => (s.flag[id] ?? false) === aktif),
    flagSalahSatu: (s, daftar) => daftar.some((id) => s.flag[id] === true),
    item: (s, nilai) => Object.entries(nilai).every(([id, status]) => [].concat(status).includes(s.item[id])),
    meterGte: (s, nilai) => Object.entries(nilai).every(([id, min]) => s.meter[id] >= min),
    meterLte: (s, nilai) => Object.entries(nilai).every(([id, maks]) => s.meter[id] <= maks),
    hpBateraiGte: (s, min) => s.hpBaterai >= min,
    hpBateraiLte: (s, maks) => s.hpBaterai <= maks,
    uangMin: (s, min) => s.meter.uang >= min,
    hujan: (s, aktif) => s.cuaca.hujan === aktif,
    menitLebihDari: (s, menit) => s.menit > menit,
    menitKurangDariAtauSama: (s, menit) => s.menit <= menit
  };

  function cocok(state, kondisi = {}) {
    return Object.entries(kondisi).every(([kunci, nilai]) =>
      Object.hasOwn(pemeriksa, kunci) && pemeriksa[kunci](state, nilai)
    );
  }

  GAME.Kondisi = { cocok };
})();
