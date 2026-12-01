(function () {
  "use strict";

  const { config, Engine } = GAME;
  const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
  const labelStatus = {
    tersebar: "Tersebar", dibawa: "Dibawa", ketinggalan: "Ketinggalan", rusak: "Rusak", dititip: "Dititip"
  };
  const skins = Object.create(null);
  let area, jam, sinyal, baterai, sisa, meter, tas, isiTas, toast;
  let skinAktif, faseAktif, timerToast;

  function elemen(tag, teks, kelas) {
    const node = document.createElement(tag);
    if (teks !== undefined) node.textContent = teks;
    if (kelas) node.className = kelas;
    return node;
  }

  function formatJam(menit) {
    return [Math.floor(menit / 60), menit % 60]
      .map((bagian) => String(bagian).padStart(2, "0"))
      .join(":");
  }

  function kartuAksi({ aksi, tersedia, alasan }, onAksi) {
    const kartu = elemen("article", undefined, tersedia ? "kartu-aksi" : "kartu-aksi terkunci");
    const tombol = elemen("button", aksi.label, "tombol-aksi");
    tombol.type = "button";
    tombol.disabled = !tersedia;
    tombol.addEventListener("click", () => onAksi(aksi.id));
    const rincian = [aksi.durasi + " menit"];
    const labelEfek = { hpBaterai: "Baterai" };

    for (const kunci of aksi.efekTerlihat ?? []) {
      const nilai = aksi.efek?.[kunci];
      const label = config.meter[kunci]?.label ?? labelEfek[kunci];
      if (!label || !Number.isFinite(nilai)) continue;
      const tanda = nilai < 0 ? "−" : "+";
      const angka = kunci === "uang" ? rupiah.format(Math.abs(nilai)) : Math.abs(nilai);
      const satuan = kunci === "hpBaterai" ? "%" : "";
      rincian.push(label + " " + tanda + angka + satuan);
    }

    kartu.append(tombol, elemen("p", rincian.join(" · "), "rincian-aksi"));
    if (aksi.deskripsi) kartu.append(elemen("p", aksi.deskripsi));
    if (aksi.petunjuk) kartu.append(elemen("p", aksi.petunjuk, "petunjuk-aksi"));
    if (!tersedia) kartu.append(elemen("p", alasan, "alasan-aksi"));
    return kartu;
  }

  function renderStatus(state) {
    jam.textContent = formatJam(state.menit);
    jam.dateTime = jam.textContent;
    sinyal.textContent = state.hpBaterai === 0 ? "HP mati" : "Sinyal";
    baterai.textContent = "Baterai " + state.hpBaterai + "%";
    const selisih = config.menitKonser - state.menit;
    const mulai = formatJam(config.menitKonser);
    sisa.textContent = selisih >= 0
      ? selisih + " menit menuju " + mulai
      : -selisih + " menit sejak " + mulai;

    for (const [id, nilai] of Object.entries(state.meter)) {
      meter[id].textContent = id === "uang" ? rupiah.format(nilai) : nilai + "/" + config.meter[id].maks;
    }

    isiTas.replaceChildren();
    for (const [id, barang] of Object.entries(GAME.items)) {
      const baris = elemen("li");
      baris.append(elemen("span", barang.nama), elemen("strong", labelStatus[state.item[id]]));
      isiTas.append(baris);
    }
  }

  function render(state) {
    renderStatus(state);
    const fase = GAME.fase[state.fase];
    const skin = state.akhir ? undefined : skins[fase.skin];
    if (faseAktif !== fase.id || skinAktif !== skin) {
      skinAktif?.unmount();
      area.replaceChildren();
      area.scrollTop = 0;
      faseAktif = fase.id;
      skinAktif = skin;
      skinAktif?.mount(area, { onAksi });
    }

    if (skinAktif) {
      skinAktif.render(state, fase, Engine.daftarAksi());
    } else {
      area.replaceChildren(elemen("h1", state.akhir ? GAME.ending[state.akhir].judul : fase.nama, "judul-fase"));
    }
  }

  function onAksi(id) {
    const hasil = Engine.jalankan(id);
    const pesan = hasil.ok ? hasil.peristiwa.map(({ teks }) => teks).filter(Boolean) : [hasil.alasan];
    if (hasil.ok) render(hasil.state);
    clearTimeout(timerToast);
    toast.replaceChildren(...pesan.map((teks) => elemen("p", teks)));
    timerToast = setTimeout(() => toast.replaceChildren(), 6500);
  }

  function mulai(root) {
    area = root.querySelector(".area-skin");
    jam = root.querySelector(".status-bar time");
    sinyal = root.querySelector(".sinyal");
    baterai = root.querySelector(".baterai");
    sisa = root.querySelector(".sisa-waktu");
    isiTas = root.querySelector(".isi-tas");
    toast = root.querySelector(".toast");
    tas = root.querySelector(".laci-tas");
    const tombolTas = root.querySelector(".tombol-tas");
    tombolTas.addEventListener("click", () => tas.showModal());
    tas.addEventListener("close", () => tombolTas.focus());

    const daftarMeter = root.querySelector(".meter");
    meter = {};
    for (const [id, data] of Object.entries(config.meter)) {
      const baris = elemen("div");
      meter[id] = elemen("dd");
      baris.append(elemen("dt", data.label), meter[id]);
      daftarMeter.append(baris);
    }
    render(Engine.baru());
  }

  GAME.Skin = {
    daftar(id, skin) {
      skins[id] = skin;
    }
  };
  GAME.UI = { mulai, kartuAksi, formatJam, labelStatus };
})();
