(function () {
  "use strict";

  const ikon = {
    ojol: '<circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/><path d="M5 17l4-7h5l5 7h-7l-2-5m6-5h3v3h-3"/>',
    mobil: '<path d="M4 11l2-5h12l2 5m-16 0h16v7H4zm2 7v2m12-2v2M7 14h2m6 0h2"/>',
    kereta: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M8 18l-2 3m10-3 2 3m-9-6h1m4 0h1"/>'
  };
  let area, layar, isi, ringkasan, judul, pengantar, cuaca, lalin, peta, gerak, status, mampir, moda;
  let onAksi, timer;

  function elemen(tag, kelas, teks) {
    const node = document.createElement(tag);
    if (kelas) node.className = kelas;
    if (teks) node.textContent = teks;
    return node;
  }

  function buatPeta() {
    peta = elemen("div", "perjalanan-peta");
    peta.innerHTML = `
      <svg viewBox="0 0 360 180" role="img" aria-label="Peta skematis dari Rumah ke Dome">
        <rect width="360" height="180" fill="#def0ea"/>
        <path d="M260 -12C242 31 270 66 306 76S352 109 364 158"
          fill="none" stroke="#b5e0e9" stroke-width="30"/>
        <path d="M-8 64H150L222 -8M0 150H164L235 79H360M87 -8V165M151 43L319 173M312 0V59"
          fill="none" stroke="#f7fffc" stroke-width="12"/>
        <path d="M18 16h48v30H18zm91 57h38v19h-38zm106 50h56v31h-56z"
          fill="#c5e5d6"/>
        <path id="rute-perjalanan" d="M45 122H113Q135 122 148 106L172 76Q184 60 206 60H291"
          fill="none" stroke="#087c74" stroke-width="6" stroke-linecap="round"/>
        <circle cx="291" cy="60" r="8" fill="#fbfffc" stroke="#087c74" stroke-width="3"/>
        <text x="45" y="150" text-anchor="middle">Rumah</text>
        <text x="291" y="42" text-anchor="middle">Dome</text>
        <circle r="9" fill="#185fbc" stroke="white" stroke-width="3">
          <animateMotion begin="indefinite" dur="0.8s" fill="freeze"
            calcMode="spline" keyPoints="0;1" keyTimes="0;1" keySplines="0.4 0 0.25 1">
            <mpath href="#rute-perjalanan"/>
          </animateMotion>
        </circle>
        <circle class="perjalanan-titik-awal" cx="45" cy="122" r="9" fill="#185fbc" stroke="white" stroke-width="3"/>
      </svg>`;
    gerak = peta.querySelector("animateMotion");
    const penanda = gerak.parentElement;
    penanda.classList.add("perjalanan-penanda");
    penanda.setAttribute("visibility", "hidden");
    peta.append(elemen("div", "perjalanan-hujan"));
    const titik = [
      ["rumah", "Rumah", GAME.fase.perjalanan.intro.judul],
      ["dome", "Dome", GAME.fase.gerbang.intro.teks]
    ];
    for (const [id, nama, teks] of titik) {
      const tombol = elemen("button", "perjalanan-titik titik-" + id);
      tombol.type = "button";
      tombol.setAttribute("aria-label", "Lihat " + nama);
      tombol.setAttribute("aria-haspopup", "dialog");
      tombol.title = "Lihat " + nama;
      tombol.addEventListener("click", () => GAME.UI.bukaDetail(nama, teks));
      peta.append(tombol);
    }
  }

  function buatRingkasan() {
    ringkasan = elemen("section", "perjalanan-ringkasan");
    const tombol = elemen("button", "perjalanan-lanjut", "Lanjut ke Perjalanan");
    tombol.type = "button";
    tombol.addEventListener("click", () => {
      GAME.UI.tutupHalus(ringkasan, () => {
        ringkasan.remove();
        isi.hidden = false;
        area.scrollTop = 0;
        judul.focus();
      });
    });
    ringkasan.append(elemen("h1", null, "Fase 1 selesai"), elemen("p"), tombol);
  }

  function mount(container, handlers) {
    area = container;
    onAksi = handlers.onAksi;
    layar = elemen("div", "skin-perjalanan");
    buatRingkasan();
    isi = elemen("div", "perjalanan-isi");
    isi.hidden = true;
    const kepala = elemen("header", "perjalanan-kepala");
    judul = elemen("h1");
    judul.tabIndex = -1;
    pengantar = elemen("p");
    cuaca = elemen("p", "perjalanan-banner");
    lalin = elemen("p", "perjalanan-banner");
    kepala.append(judul, pengantar, cuaca, lalin);
    buatPeta();

    status = elemen("p", "perjalanan-status");
    status.setAttribute("role", "status");
    const panel = elemen("section", "perjalanan-panel");
    mampir = elemen("div", "perjalanan-mampir");
    moda = elemen("div", "perjalanan-moda");
    panel.append(elemen("h2", null, "Mampir dulu"), mampir, elemen("h2", null, "Pilih moda"), moda);
    isi.append(kepala, peta, status, panel);
    layar.append(ringkasan, isi);
    area.append(layar);
    ringkasan.querySelector("button").focus({ preventScroll: true });
  }

  function mulaiModa(id) {
    if (timer !== undefined) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onAksi(id);
      return;
    }
    for (const tombol of isi.querySelectorAll("button")) tombol.disabled = true;
    status.textContent = "Menuju Dome…";
    GAME.UI.gulir(peta);
    gerak.parentElement.removeAttribute("visibility");
    peta.querySelector(".perjalanan-titik-awal").setAttribute("visibility", "hidden");
    gerak.beginElement();
    timer = setTimeout(() => onAksi(id), gerak.getSimpleDuration() * 1000);
  }

  function render(state, fase, tampilan) {
    ringkasan.querySelector("p").textContent = "Pukul " + GAME.UI.formatJam(state.menit) + ".";
    judul.textContent = fase.nama;
    pengantar.textContent = fase.intro.judul;
    const [infoCuaca, infoLalin] = fase.notifAwal;
    const peluang = new Intl.NumberFormat("id-ID", { style: "percent" }).format(GAME.config.peluang.hujan);
    cuaca.textContent = (state.cuaca.hujan ? "Hujan. " : "Tidak hujan. ") +
      infoCuaca.teks.replace("{hujanPersen}%", peluang);
    lalin.textContent = infoLalin.teks;
    peta.classList.toggle("sedang-hujan", state.cuaca.hujan);
    const fokus = document.activeElement?.dataset.aksi;
    mampir.replaceChildren();
    moda.replaceChildren();

    for (const entri of tampilan) {
      const { aksi } = entri;
      const utama = aksi.grup === "moda";
      const kartu = GAME.UI.kartuAksi(entri, utama ? mulaiModa : onAksi);
      const tombol = kartu.querySelector("button");
      tombol.dataset.aksi = aksi.id;
      if (utama) {
        const gambar = elemen("span", "perjalanan-ikon");
        gambar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ikon[aksi.ikon] ?? "") + '</svg>';
        tombol.prepend(gambar);
        const rincian = kartu.querySelector(".rincian-aksi");
        rincian.textContent = "Estimasi " + rincian.textContent;
      }
      (utama ? moda : mampir).append(kartu);
    }

    GAME.UI.pulihkanFokus(isi, fokus, judul);
  }

  function unmount() {
    clearTimeout(timer);
    timer = undefined;
    layar.remove();
    area = layar = isi = ringkasan = judul = pengantar = cuaca = lalin = peta = gerak = status = mampir = moda = onAksi = undefined;
  }

  GAME.Skin.daftar("perjalanan", { mount, render, unmount });
})();
