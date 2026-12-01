(function () {
  "use strict";

  const tahapan = [["antre", "Antre"], ["tas", "Cek tas"], ["tiket", "Tiket & ID"], ["masuk", "Masuk"]];
  const bagianAksi = {
    antre: ["antre_reguler", "antre_digital"],
    tas: ["habiskan_minuman", "titip_botol", "buang_botol", "cek_tas"],
    tiket: ["pakai_powerbank", "pinjam_charger", "cari_sinyal", "tunjukkan_tiket_id"],
    masuk: ["masuk_ruangan"],
    lain: ["ke_toilet", "beli_merch"]
  };
  let layar, onAksi;

  function mount(container, handlers) {
    onAksi = handlers.onAksi;
    layar = document.createElement("div");
    layar.className = "skin-gerbang";
    layar.innerHTML = `
      <section class="gerbang-ringkasan">
        <h1>Fase 2 selesai</h1>
        <p></p>
        <button type="button" class="gerbang-lanjut">Lanjut ke Gerbang</button>
      </section>
      <div class="gerbang-isi" hidden>
        <header><h1 tabindex="-1"></h1><p class="gerbang-intro"></p></header>
        <section class="gerbang-dompet" aria-label="Dompet tiket">
          <div class="gerbang-qr">
            <svg viewBox="0 0 25 25" aria-hidden="true">
              <rect width="25" height="25" rx="2" fill="#fff"/>
              <path fill="#10292b" d="M2 2h7v7H2zm14 0h7v7h-7zM2 16h7v7H2zM11 2h2v3h-2zm2 4h2v3h-2zM4 11h4v2H4zm5 2h3v3H9zm4-3h3v2h-3zm4 2h6v2h-6zm-4 4h2v5h-2zm3-1h3v3h-3zm5 1h2v7h-2zm-4 4h2v3h-2zM10 21h2v2h-2z"/>
              <path fill="#fff" d="M3 3h5v5H3zm14 0h5v5h-5zM3 17h5v5H3z"/>
              <path fill="#10292b" d="M4 4h3v3H4zm14 0h3v3h-3zM4 18h3v3H4z"/>
            </svg>
          </div>
          <div><h2>Dompet tiket</h2><p class="gerbang-status-tiket" role="status"></p></div>
        </section>
        <ol class="gerbang-stepper" aria-label="Tahapan masuk"></ol>
        <section class="gerbang-panel"><h2>Antre</h2>
          <label for="gerbang-meter-antre">Progres antrean</label>
          <progress id="gerbang-meter-antre" max="1"></progress>
          <p class="gerbang-status-antre"></p>
          <div data-bagian="antre"></div>
        </section>
        <section class="gerbang-panel"><h2>Pemeriksaan tas</h2>
          <div class="gerbang-aturan" hidden><h3>Barang terlarang</h3><ul></ul></div>
          <div data-bagian="tas"></div>
        </section>
        <section class="gerbang-panel"><h2>Tiket &amp; ID</h2><div data-bagian="tiket"></div></section>
        <section class="gerbang-panel"><h2>Masuk</h2><div data-bagian="masuk"></div></section>
        <section class="gerbang-panel"><h2>Di sekitar gerbang</h2><div data-bagian="lain"></div></section>
        <section class="gerbang-chat"><h2>Grup Teman</h2><ul></ul></section>
      </div>`;
    const aturan = GAME.fase.rumah.aksi.find(({ id }) => id === "baca_email").efek.teks;
    const barangTerlarang = aturan.split(".")[0].split(": ")[1].split(", ");
    for (const barang of barangTerlarang) {
      const baris = document.createElement("li");
      baris.textContent = barang;
      layar.querySelector(".gerbang-aturan ul").append(baris);
    }
    const lanjut = layar.querySelector(".gerbang-lanjut");
    lanjut.addEventListener("click", () => {
      const ringkasan = layar.querySelector(".gerbang-ringkasan");
      GAME.UI.tutupHalus(ringkasan, () => {
        layar.querySelector(".gerbang-ringkasan").remove();
        layar.querySelector(".gerbang-isi").hidden = false;
        container.scrollTop = 0;
        layar.querySelector(".gerbang-isi h1").focus();
      });
    });
    container.append(layar);
    lanjut.focus({ preventScroll: true });
  }

  function renderTiket(state) {
    const dayaCukup = state.hpBaterai >= GAME.config.hp.bateraiMinimalBukaTiket;
    const siap = state.flag.tiketOffline || state.flag.tiketTampil;
    const teks = !dayaCukup
      ? (state.hpBaterai === 0 ? "Tidak bisa dimuat · HP mati" : "Tidak bisa dimuat · Baterai rendah")
      : state.flag.tiketOffline ? "Siap offline"
      : state.flag.tiketTampil ? "Siap ditampilkan"
      : "Tidak bisa dimuat · Sinyal lemah";
    layar.querySelector(".gerbang-qr svg").style.visibility = dayaCukup && siap ? "visible" : "hidden";
    const status = layar.querySelector(".gerbang-status-tiket");
    if (status.textContent !== teks) status.textContent = teks;
  }

  function renderTahapan(state) {
    const selesai = [state.flag.sudahAntre, state.selesai.includes("cek_tas"),
      state.selesai.includes("tunjukkan_tiket_id"), state.selesai.includes("masuk_ruangan")];
    const kini = selesai.findIndex((nilai) => !nilai);
    const daftar = layar.querySelector(".gerbang-stepper");
    daftar.replaceChildren();
    tahapan.forEach(([bagian, teks], indeks) => {
      const langkah = document.createElement("li");
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.textContent = teks;
      tombol.addEventListener("click", () => {
        const judul = layar.querySelector('[data-bagian="' + bagian + '"]').parentElement.querySelector("h2");
        judul.tabIndex = -1;
        judul.focus({ preventScroll: true });
        GAME.UI.gulir(judul);
      });
      langkah.append(tombol);
      if (selesai[indeks]) {
        langkah.classList.add("tahap-selesai");
        langkah.setAttribute("aria-label", teks + " selesai");
      }
      if (indeks === kini) langkah.setAttribute("aria-current", "step");
      daftar.append(langkah);
    });
    layar.querySelector("progress").value = state.flag.sudahAntre ? 1 : 0;
    layar.querySelector(".gerbang-status-antre").textContent = state.flag.sudahAntre ? "Antrean selesai" : "Belum antre";
  }

  function render(state, fase, tampilan) {
    const ringkasan = layar.querySelector(".gerbang-ringkasan p");
    if (ringkasan) ringkasan.textContent = "Pukul " + GAME.UI.formatJam(state.menit) + ".";
    layar.querySelector(".gerbang-isi h1").textContent = fase.nama;
    layar.querySelector(".gerbang-intro").textContent = fase.intro.judul;
    const chat = layar.querySelector(".gerbang-chat ul");
    if (!chat.children.length) {
      for (const { teks } of fase.notifAwal) {
        const pesan = document.createElement("li");
        pesan.textContent = teks;
        chat.append(pesan);
      }
    }

    renderTiket(state);
    renderTahapan(state);
    layar.querySelector(".gerbang-aturan").hidden = !state.flag.aturanTasDiketahui;

    const fokus = document.activeElement?.dataset.aksi;
    const entri = new Map(tampilan.map((pilihan) => [pilihan.aksi.id, pilihan]));
    for (const [bagian, ids] of Object.entries(bagianAksi)) {
      const wadah = layar.querySelector('[data-bagian="' + bagian + '"]');
      wadah.replaceChildren();
      for (const id of ids) {
        const pilihan = entri.get(id);
        if (!pilihan || (pilihan.aksi.grup === "botol" && !pilihan.tersedia)) continue;
        const kartu = GAME.UI.kartuAksi(pilihan, onAksi);
        kartu.querySelector("button").dataset.aksi = id;
        wadah.append(kartu);
      }
    }
    GAME.UI.pulihkanFokus(layar, fokus, layar.querySelector(".gerbang-isi h1"));
  }

  function unmount() {
    layar.remove();
    layar = onAksi = undefined;
  }

  GAME.Skin.daftar("gerbang", { mount, render, unmount });
})();
