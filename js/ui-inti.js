(function () {
  "use strict";

  function tampilkanStatusAwal() {
    const { menitMulai, hp } = GAME.config;
    const waktu = [Math.floor(menitMulai / 60), menitMulai % 60]
      .map((bagian) => String(bagian).padStart(2, "0"))
      .join(":");
    const jam = document.querySelector(".status-bar time");
    jam.dateTime = waktu;
    jam.textContent = waktu;
    document.querySelector(".status-bar span").textContent = "Sinyal · Baterai " + hp.bateraiAwal + "%";
  }

  GAME.UI = { tampilkanStatusAwal };
})();
