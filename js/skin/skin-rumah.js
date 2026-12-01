(function () {
  "use strict";

  const grup = { badan: "Badan", pakaian: "Pakaian", perut: "Perut", tas: "Tas", lain: "Lain-lain" };
  let area, layar, kunci, rutinitas, jam, notif, daftar, checklist, cincin, statusCas;
  let buka, kembali, onAksi;

  function elemen(tag, kelas, teks) {
    const node = document.createElement(tag);
    if (kelas) node.className = kelas;
    if (teks) node.textContent = teks;
    return node;
  }

  function tombol(kelas, teks, klik) {
    const node = elemen("button", kelas, teks);
    node.type = "button";
    node.addEventListener("click", klik);
    return node;
  }

  function tampilkan(terkunci) {
    kunci.hidden = !terkunci;
    rutinitas.hidden = terkunci;
    area.scrollTop = 0;
    (terkunci ? buka : kembali).focus({ preventScroll: true });
  }

  function buatLayarKunci() {
    kunci = elemen("section", "rumah-kunci");
    jam = elemen("time", "rumah-jam");
    notif = elemen("ul", "rumah-notif");
    notif.setAttribute("aria-label", "Notifikasi");
    buka = tombol("rumah-buka", "Buka Rutinitas", () => tampilkan(false));
    kunci.append(jam, notif, buka);
  }

  function buatRutinitas() {
    rutinitas = elemen("section", "rumah-rutinitas");
    rutinitas.hidden = true;
    const header = elemen("header", "rumah-header");
    kembali = tombol("rumah-kembali", "Layar kunci", () => tampilkan(true));
    header.append(elemen("h1", null, "Rutinitas"), kembali);

    const panel = elemen("section", "rumah-persiapan");
    const cas = elemen("div", "rumah-cas");
    cincin = elemen("div", "rumah-cincin");
    cincin.setAttribute("role", "progressbar");
    cincin.setAttribute("aria-label", "Progres isi powerbank");
    statusCas = elemen("p", "rumah-status-cas");
    statusCas.setAttribute("aria-live", "polite");
    cas.append(cincin, statusCas);
    checklist = elemen("ul", "rumah-checklist");
    panel.append(cas, elemen("h2", null, "Checklist tas"), checklist);

    daftar = elemen("div", "rumah-daftar");
    rutinitas.append(header, panel, daftar);
  }

  function renderKunci(state, fase, tampilan) {
    const waktu = GAME.UI.formatJam(state.menit);
    if (jam.dateTime !== waktu) {
      jam.dateTime = waktu;
      jam.textContent = waktu;
      if (!kunci.hidden) {
        jam.classList.remove("jam-bergerak");
        void jam.offsetWidth;
        jam.classList.add("jam-bergerak");
      }
    }

    const fokus = document.activeElement?.dataset.aksi;
    notif.replaceChildren();
    const persen = new Intl.NumberFormat("id-ID", { style: "percent" }).format(GAME.config.peluang.hujan);
    for (const { dari, teks, tautanAksi } of fase.notifAwal) {
      const kartu = elemen("li", "rumah-notifikasi");
      const pesan = teks.replace("{hujanPersen}%", persen);
      const isi = [elemen("strong", null, dari), elemen("span", null, pesan)];
      if (tautanAksi) {
        const entri = tampilan.find(({ aksi }) => aksi.id === tautanAksi);
        const tautan = tombol("rumah-tautan", null, () => onAksi(tautanAksi));
        tautan.dataset.aksi = tautanAksi;
        tautan.disabled = !entri?.tersedia;
        tautan.append(...isi);
        kartu.append(tautan);
        notif.append(kartu);
        if (fokus === tautanAksi && !kunci.hidden) (tautan.disabled ? buka : tautan).focus({ preventScroll: true });
      } else {
        kartu.append(...isi);
        notif.append(kartu);
      }
    }
  }

  function renderPersiapan(state, tampilan) {
    const durasi = tampilan.find(({ aksi }) => aksi.paralel?.id === "cas_powerbank").aksi.paralel.durasi;
    const proses = state.paralel.find(({ id }) => id === "cas_powerbank");
    const persen = state.flag.powerbankPenuh
      ? 100
      : Math.round((durasi - (proses?.sisaMenit ?? durasi)) / durasi * 100);
    cincin.style.setProperty("--isi", persen + "%");
    cincin.setAttribute("aria-valuenow", persen);
    cincin.textContent = persen + "%";
    const teks = state.flag.powerbankPenuh ? "Powerbank penuh"
      : proses ? "Mengisi powerbank · " + proses.sisaMenit + " menit lagi"
      : state.flag.powerbankDicas ? "Pengisian dihentikan sebelum penuh"
      : "Powerbank belum dicas";
    if (statusCas.textContent !== teks) statusCas.textContent = teks;

    checklist.replaceChildren(...GAME.checklistAwal.map((id) => {
      const baris = elemen("li");
      const status = state.item[id];
      if (status === "dibawa") baris.classList.add("barang-dibawa");
      baris.append(elemen("span", null, GAME.items[id].nama), elemen("small", null, GAME.UI.labelStatus[status]));
      return baris;
    }));
  }

  function renderAksi(state, tampilan) {
    const fokus = daftar.contains(document.activeElement) ? document.activeElement?.dataset.aksi : undefined;
    let tombolBerikutnya;
    daftar.replaceChildren();
    for (const [id, label] of Object.entries(grup)) {
      const bagian = elemen("section", "rumah-grup");
      bagian.append(elemen("h2", null, label));
      for (const entri of tampilan.filter(({ aksi }) => aksi.grup === id)) {
        const kartu = GAME.UI.kartuAksi(entri, onAksi);
        const tombolAksi = kartu.querySelector(".tombol-aksi");
        tombolAksi.dataset.aksi = entri.aksi.id;
        if (entri.aksi.id === fokus) tombolBerikutnya = tombolAksi;
        if (state.selesai.includes(entri.aksi.id)) kartu.classList.add("aksi-selesai");
        bagian.append(kartu);
      }
      daftar.append(bagian);
    }
    if (fokus) {
      const aktif = [...daftar.querySelectorAll(".tombol-aksi")];
      const indeks = Math.max(aktif.indexOf(tombolBerikutnya), 0);
      const berikut = [...aktif.slice(indeks), ...aktif.slice(0, indeks)]
        .find((node) => !node.disabled);
      (berikut ?? kembali).focus({ preventScroll: true });
    }
  }

  GAME.Skin.daftar("rumah", {
    mount(container, handlers) {
      area = container;
      onAksi = handlers.onAksi;
      layar = elemen("div", "skin-rumah");
      buatLayarKunci();
      buatRutinitas();
      layar.append(kunci, rutinitas);
      area.append(layar);
    },
    render(state, fase, tampilan) {
      renderKunci(state, fase, tampilan);
      renderPersiapan(state, tampilan);
      renderAksi(state, tampilan);
    },
    unmount() {
      layar.remove();
      area = layar = kunci = rutinitas = jam = notif = daftar = checklist = cincin = statusCas = buka = kembali = onAksi = undefined;
    }
  });
})();
