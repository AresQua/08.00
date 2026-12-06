(function () {
  "use strict";

  const app = document.querySelector("#app");
  GAME.UI.mulai(app);

  // Mode uji/playtest rhythm mandiri M13 via ?rhythm=Normal|Hard|Extreme (tidak mengubah alur V1.0).
  const param = new URLSearchParams(window.location.search);
  const stageUji = param.get("rhythm");
  if (stageUji && GAME.RhythmSkin && GAME.config.prolog.urutanStage.includes(stageUji)) {
    const menu = app.querySelector(".menu-depan");
    const status = app.querySelector(".status-bar");
    const area = app.querySelector(".area-skin");
    const hud = app.querySelector(".hud");

    menu.hidden = true;
    hud.hidden = true;
    status.hidden = false;
    area.hidden = false;

    const jam = status.querySelector("time");
    if (jam) {
      jam.textContent = GAME.UI.formatJam(GAME.config.prolog.menitMulaiMalam);
      jam.dateTime = jam.textContent;
    }
    const baterai = status.querySelector(".baterai");
    if (baterai) baterai.textContent = GAME.config.hp.bateraiAwal + "%";

    GAME.RhythmSkin.mount(area, {
      stage: stageUji,
      modeDev: true,
      onKeluarTeknis: () => {
        GAME.RhythmSkin.unmount();
        area.hidden = true;
        status.hidden = true;
        menu.hidden = false;
      }
    });
  }
})();
