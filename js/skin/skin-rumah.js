(function () {
  "use strict";

  let judul, daftar, onAksi;

  // Skin sementara untuk menguji bingkai dan kartu aksi.
  GAME.Skin.daftar("rumah", {
    mount(container, handlers) {
      onAksi = handlers.onAksi;
      judul = document.createElement("h1");
      judul.className = "judul-fase";
      daftar = document.createElement("div");
      daftar.className = "daftar-aksi";
      container.append(judul, daftar);
    },
    render(state, fase, tampilan) {
      judul.textContent = fase.nama;
      const tombol = [...daftar.querySelectorAll("button")];
      const fokus = tombol.indexOf(document.activeElement);
      daftar.replaceChildren(...tampilan.map((entri) => GAME.UI.kartuAksi(entri, onAksi)));
      if (fokus >= 0) {
        const baru = [...daftar.querySelectorAll("button")];
        const berikutnya = [...baru.slice(fokus), ...baru.slice(0, fokus)].find((node) => !node.disabled);
        berikutnya?.focus({ preventScroll: true });
      }
    },
    unmount() {
      judul.remove();
      daftar.remove();
      judul = daftar = onAksi = undefined;
    }
  });
})();
