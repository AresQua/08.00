(function () {
  "use strict";

  const { config, Engine } = GAME;
  const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
  const labelStatus = {
    tersebar: "Tersebar", dibawa: "Dibawa", ketinggalan: "Ketinggalan", rusak: "Rusak", dititip: "Dititip"
  };
  const skins = Object.create(null);
  let area, jam, sinyal, baterai, sisa, meter, tas, isiTas, toast, selisihWaktu;
  let menuEl, tombolEncoreEl, statusBarEl, hudEl;
  let skinAktif, faseAktif, timerToast, tombolHint, timerHint, timerSelisih;
  const hintTerpakai = new Set();

  function elemen(tag, teks, kelas) {
    const node = document.createElement(tag);
    if (teks !== undefined) node.textContent = teks;
    if (kelas) node.className = kelas;
    return node;
  }

  function formatJam(menit) {
    const bersih = ((menit % 1440) + 1440) % 1440;
    return [Math.floor(bersih / 60), bersih % 60]
      .map((bagian) => String(bagian).padStart(2, "0"))
      .join(":");
  }

  function kartuAksi({ aksi, tersedia, alasan }, onAksi) {
    const kartu = elemen("article", undefined, tersedia ? "kartu-aksi" : "kartu-aksi terkunci");
    const tombol = elemen("button", aksi.label, "tombol-aksi");
    tombol.type = "button";
    tombol.disabled = !tersedia;
    tombol.addEventListener("click", () => onAksi(aksi.id));
    const rincian = [];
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

    const kepala = elemen("div", undefined, "kartu-kepala");
    const durasi = elemen("div", undefined, "lipatan-durasi");
    durasi.append(elemen("p", aksi.durasi + " menit", "rincian-aksi durasi-aksi"));
    kepala.append(tombol, durasi);
    kartu.append(kepala);
    if (rincian.length) kartu.append(elemen("p", rincian.join(" · "), "rincian-aksi"));
    if (aksi.deskripsi) kartu.append(elemen("p", aksi.deskripsi));
    if (aksi.petunjuk) kartu.append(elemen("p", aksi.petunjuk, "petunjuk-aksi"));
    if (!tersedia) kartu.append(elemen("p", alasan, "alasan-aksi"));
    return kartu;
  }

  function pulihkanFokus(wadah, id, cadangan) {
    if (!id) return;
    const tombol = [...wadah.querySelectorAll("button[data-aksi]")];
    const indeks = Math.max(tombol.findIndex((node) => node.dataset.aksi === id), 0);
    const aktif = [...tombol.slice(indeks), ...tombol.slice(0, indeks)].find((node) => !node.disabled);
    const tujuan = aktif ?? cadangan;
    tujuan.focus({ preventScroll: true });
  }

  function nilaiMeter(id, nilai) {
    return id === "uang" ? rupiah.format(nilai) : nilai + "/" + config.meter[id].maks;
  }

  function renderBarang(daftar, state) {
    daftar.replaceChildren();
    for (const [id, barang] of Object.entries(GAME.items)) {
      const baris = elemen("li");
      baris.append(elemen("span", barang.nama), elemen("strong", labelStatus[state.item[id]]));
      daftar.append(baris);
    }
  }

  function mainUlang(seed) {
    clearTimeout(timerToast);
    toast.replaceChildren();
    tampilkanSelisihWaktu(0);
    if (GAME.PrologSkin) {
      mulaiProlog(seed);
    } else {
      mulaiPermainan(seed);
    }
    area.tabIndex = -1;
    area.focus({ preventScroll: true });
  }

  function renderEnding(state) {
    const ringkasan = GAME.Ending.ringkasan(state);
    const layar = elemen("article", undefined, "layar-ending");
    layar.dataset.tipe = ringkasan.tipe;
    const judul = elemen("h1", ringkasan.judul, "judul-fase");
    judul.tabIndex = -1;
    const waktu = elemen("time", formatJam(state.menit));
    waktu.dateTime = waktu.textContent;
    const jamAkhir = elemen("p", ringkasan.tipe === "gagal" ? "Jam akhir " : "Jam masuk ", "ending-waktu");
    jamAkhir.append(waktu);
    layar.append(judul, jamAkhir, elemen("p", ringkasan.teks));
    for (const teks of ringkasan.tambahan) layar.append(elemen("p", teks));

    const detail = elemen("div", undefined, "ending-detail");
    const barang = elemen("ul", undefined, "isi-tas");
    renderBarang(barang, state);
    const meterAkhir = elemen("dl", undefined, "meter");
    for (const [id, nilai] of Object.entries(state.meter)) {
      const baris = elemen("div");
      baris.append(elemen("dt", config.meter[id].label), elemen("dd", nilaiMeter(id, nilai)));
      meterAkhir.append(baris);
    }
    detail.append(elemen("h2", "Status barang"), barang, elemen("h2", "Meter akhir"), meterAkhir);
    layar.append(detail);

    if (ringkasan.umpanBalik.length) {
      const saran = elemen("ul", undefined, "ending-saran");
      for (const teks of ringkasan.umpanBalik) saran.append(elemen("li", teks));
      layar.append(elemen("h2", "Yang bisa dicoba lain kali"), saran);
    }

    const tindakan = elemen("div", undefined, "ending-tindakan");
    const lagi = elemen("button", "Main lagi");
    const ulang = elemen("button", "Ulangi seed ini");
    const keMenu = elemen("button", "Menu utama");
    lagi.type = ulang.type = keMenu.type = "button";
    lagi.addEventListener("click", () => {
      const seed = GAME.RNG.pilihSeed(undefined, "");
      mainUlang(seed === state.seed ? (seed + 1) >>> 0 : seed);
    });
    ulang.addEventListener("click", () => mainUlang(state.seed));
    keMenu.addEventListener("click", kembaliKeMenu);
    tindakan.append(lagi, ulang, keMenu);
    layar.append(tindakan);
    area.replaceChildren(layar);
    judul.focus({ preventScroll: true });
  }


  function perbaruiAngka(node, teks) {
    if (node.textContent === teks) return;
    const pernahDiisi = node.textContent !== "";
    node.textContent = teks;
    if (!pernahDiisi || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const animasi of node.getAnimations()) animasi.cancel();
    node.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 230, easing: "ease-out" });
  }

  function renderSinyal(state) {
    let batang = 0;
    let label = "HP mati";
    if (state.hpBaterai > 0) {
      if (state.fase === "gerbang") {
        batang = state.flag.tiketTampil ? 1 : 0;
        label = batang ? "Sinyal Dome lemah, satu batang" : "Sinyal Dome terlalu lemah";
      } else {
        batang = state.fase === "rumah" ? 4 : 3;
        label = state.fase === "rumah" ? "Sinyal kuat di Rumah" : "Sinyal tersedia selama Perjalanan";
      }
    }
    sinyal.dataset.batang = batang;
    sinyal.classList.toggle("sinyal-mati", state.hpBaterai === 0);
    sinyal.setAttribute("aria-label", label);
    sinyal.title = label;
  }

  function renderStatus(state) {
    perbaruiAngka(jam, formatJam(state.menit));
    jam.dateTime = jam.textContent;
    renderSinyal(state);
    perbaruiAngka(baterai, "Baterai " + state.hpBaterai + "%");
    const selisih = config.menitKonser - state.menit;
    const mulai = formatJam(config.menitKonser);
    perbaruiAngka(sisa, selisih >= 0
      ? selisih + " menit menuju " + mulai
      : -selisih + " menit sejak " + mulai);

    for (const [id, nilai] of Object.entries(state.meter)) {
      perbaruiAngka(meter[id], nilaiMeter(id, nilai));
    }

    renderBarang(isiTas, state);
  }

  function sembunyikanHint() {
    clearTimeout(timerHint);
    area.classList.remove("hint-durasi-aktif");
  }

  function renderHint(state) {
    const aktif = area.classList.contains("hint-durasi-aktif");
    const terpakai = hintTerpakai.has(state.fase);
    tombolHint.hidden = Boolean(state.akhir);
    tombolHint.disabled = terpakai || Boolean(state.akhir);
    tombolHint.textContent = aktif ? "Hint aktif" : terpakai ? "Hint habis" : "Hint";
  }

  function bukaHint() {
    const state = Engine.state();
    if (state.akhir || hintTerpakai.has(state.fase)) return;
    if (!area.querySelector(".tombol-aksi")?.getClientRects().length) return;
    hintTerpakai.add(state.fase);
    area.classList.add("hint-durasi-aktif");
    renderHint(state);
    const transisi = getComputedStyle(area.querySelector(".lipatan-durasi")).transitionDuration;
    const jedaTutup = Number.parseFloat(transisi) * 1000;
    timerHint = setTimeout(() => {
      sembunyikanHint();
      renderHint(Engine.state());
    }, 10000 - jedaTutup);
  }

  function render(state) {
    renderStatus(state);
    const fase = GAME.fase[state.fase];
    const skin = state.akhir ? undefined : skins[fase.skin];
    if (faseAktif !== fase.id || skinAktif !== skin) {
      sembunyikanHint();
      skinAktif?.unmount();
      area.replaceChildren();
      area.scrollTop = 0;
      faseAktif = fase.id;
      skinAktif = skin;
      skinAktif?.mount(area, { onAksi });
    }

    renderHint(state);
    if (state.akhir) {
      renderEnding(state);
    } else if (skinAktif) {
      skinAktif.render(state, fase, Engine.daftarAksi());
    } else {
      area.replaceChildren(elemen("h1", fase.nama, "judul-fase"));
    }
  }

  function ukurKartuAksi() {
    const ukuran = new Map();
    for (const tombol of area.querySelectorAll(".tombol-aksi[data-aksi]")) {
      const kartu = tombol.closest(".kartu-aksi");
      const kotak = kartu.getBoundingClientRect();
      const warnaKartu = getComputedStyle(kartu);
      const warnaTombol = getComputedStyle(tombol);
      ukuran.set(tombol.dataset.aksi, {
        atas: kotak.top,
        tinggi: kotak.height,
        latarKartu: warnaKartu.backgroundColor,
        latarTombol: warnaTombol.backgroundColor,
        teksTombol: warnaTombol.color,
        terkunci: tombol.disabled
      });
    }
    return ukuran;
  }

  function animasikanKartuAksi(sebelum) {
    const waktu = { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
    for (const tombol of area.querySelectorAll(".tombol-aksi[data-aksi]")) {
      const lama = sebelum.get(tombol.dataset.aksi);
      if (!lama) continue;
      const kartu = tombol.closest(".kartu-aksi");
      const kotak = kartu.getBoundingClientRect();
      const geser = lama.atas - kotak.top;
      const tambahan = Math.max(0, kotak.height - lama.tinggi);
      if (Math.abs(geser) > 1 || tambahan > 1) {
        kartu.animate([
          { transform: "translateY(" + geser + "px)", clipPath: "inset(0 0 " + tambahan + "px 0 round 12px)" },
          { transform: "translateY(0)", clipPath: "inset(0 round 12px)" }
        ], waktu);
      }
      if (lama.terkunci === tombol.disabled) continue;
      kartu.animate([{ backgroundColor: lama.latarKartu }, { backgroundColor: getComputedStyle(kartu).backgroundColor }], waktu);
      tombol.animate([
        { backgroundColor: lama.latarTombol, color: lama.teksTombol },
        { backgroundColor: getComputedStyle(tombol).backgroundColor, color: getComputedStyle(tombol).color }
      ], waktu);
      kartu.querySelector(".alasan-aksi")?.animate([
        { opacity: 0, transform: "translateY(-4px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], { ...waktu, delay: 45, fill: "backwards" });
    }
  }

  function tampilkanSelisihWaktu(menit) {
    clearTimeout(timerSelisih);
    selisihWaktu.replaceChildren();
    if (menit <= 0) return;
    selisihWaktu.append(elemen("span", "−" + menit, "angka-waktu-hilang"));
    timerSelisih = setTimeout(() => selisihWaktu.replaceChildren(), 900);
  }

  function onAksi(id) {
    const menitSebelum = Engine.state().menit;
    const posisiGulir = area.scrollTop;
    const faseSebelum = faseAktif;
    const hasil = Engine.jalankan(id);
    const pesan = hasil.ok ? hasil.peristiwa.map(({ teks }) => teks).filter(Boolean) : [hasil.alasan];
    if (hasil.ok) {
      if (hasil.state.akhir) GAME.Penyimpanan.rekam(hasil.state);
      const faseSama = !hasil.state.akhir && hasil.state.fase === faseSebelum;
      const animasi = faseSama && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const kartuSebelum = animasi ? ukurKartuAksi() : null;
      render(hasil.state);
      tampilkanSelisihWaktu(hasil.state.menit - menitSebelum);
      if (faseSama) area.scrollTop = posisiGulir;
      if (kartuSebelum) animasikanKartuAksi(kartuSebelum);
    }
    clearTimeout(timerToast);
    toast.replaceChildren();
    if (!pesan.length) return;
    const isi = elemen("div", undefined, "toast-isi");
    isi.append(...pesan.map((teks) => elemen("p", teks)));
    toast.append(isi);
    timerToast = setTimeout(() => toast.replaceChildren(), 6500);
  }

  function gulir(target) {
    const posisi = area.scrollTop + target.getBoundingClientRect().top - area.getBoundingClientRect().top;
    const kurangGerak = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    area.scrollTo({ top: posisi - 12, behavior: kurangGerak ? "instant" : "smooth" });
  }

  function tutupHalus(panel, selesai) {
    if (panel.hasAttribute("data-menutup")) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      selesai();
      return;
    }
    panel.setAttribute("data-menutup", "");
    panel.inert = true;
    const animasi = panel.animate([
      { opacity: 1, transform: "translateY(0)" },
      { opacity: 0, transform: "translateY(12px)" }
    ], { duration: 170, easing: "ease-in", fill: "forwards" });
    const akhiri = () => {
      animasi.cancel();
      panel.inert = false;
      panel.removeAttribute("data-menutup");
      if (panel.isConnected) selesai();
    };
    animasi.finished.then(akhiri, akhiri);
  }

  function pasangTutupDialog(dialog) {
    function mintaTutup(event) {
      event.preventDefault();
      tutupHalus(dialog, () => dialog.close());
    }

    dialog.addEventListener("cancel", mintaTutup);
    dialog.querySelector("form").addEventListener("submit", mintaTutup);

    if (!dialog.hasAttribute("data-tutup-luar")) return;
    let tekanDiLuar = false;
    function diLuarKartu(event) {
      if (event.target !== dialog) return false;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
    }
    dialog.addEventListener("pointerdown", (event) => {
      tekanDiLuar = diLuarKartu(event);
    });
    dialog.addEventListener("click", (event) => {
      if (tekanDiLuar && diLuarKartu(event)) mintaTutup(event);
      tekanDiLuar = false;
    });
  }

  function bukaDetail(judul, teks) {
    const dialog = document.querySelector(".laci-detail");
    dialog.querySelector("h2").textContent = judul;
    dialog.querySelector("p").textContent = teks;
    dialog.showModal();
  }

  function pasangKoleksi(root) {
    const tombol = root.querySelector(".tombol-koleksi");
    const dialog = root.querySelector(".laci-koleksi");
    const daftar = dialog.querySelector("ul");
    tombol.addEventListener("click", () => {
      const ditemukan = new Set(GAME.Penyimpanan.baca().ending);
      daftar.replaceChildren();
      for (const { id, judul } of Object.values(GAME.ending)) {
        const terbuka = ditemukan.has(id);
        const baris = elemen("li", undefined, terbuka ? "koleksi-terbuka" : "koleksi-terkunci");
        const siluet = elemen("span", undefined, "koleksi-siluet");
        siluet.setAttribute("aria-hidden", "true");
        baris.append(siluet, elemen("span", terbuka ? judul : "???"));
        daftar.append(baris);
      }
      dialog.showModal();
    });
    dialog.addEventListener("close", () => tombol.focus());
  }

  function renderStatusMalam(menitTampil) {
    const teks = formatJam(menitTampil);
    jam.textContent = teks;
    jam.dateTime = teks;
    sinyal.dataset.batang = 4;
    sinyal.classList.remove("sinyal-mati");
    sinyal.setAttribute("aria-label", "Sinyal kuat di Rumah");
    sinyal.title = "Sinyal kuat di Rumah";
    baterai.textContent = "Baterai " + config.hp.bateraiAwal + "%";
  }

  function tampilkanNarasiBangunLewat(state) {
    renderStatus(state);
    hudEl.hidden = true;
    const narasi = GAME.Prolog.narasiPagi(state.prolog);
    const layar = elemen("section", undefined, "layar-bangun-lewat");
    const waktu = elemen("time", formatJam(state.menit));
    waktu.dateTime = waktu.textContent;
    const judul = elemen("h1", narasi.judul);
    judul.tabIndex = -1;
    const teks = elemen("p", narasi.teks);
    const alarm = elemen("p", narasi.alarmTeks, "bangun-alarm");
    const lanjut = elemen("button", "Lihat hasil");
    lanjut.type = "button";
    lanjut.addEventListener("click", () => {
      hudEl.hidden = false;
      render(state);
    });
    layar.append(waktu, judul, teks, alarm, lanjut);
    area.replaceChildren(layar);
    area.scrollTop = 0;
    judul.focus({ preventScroll: true });
  }

  function mulaiProlog(seed) {
    hintTerpakai.clear();
    sembunyikanHint();
    clearTimeout(timerToast);
    toast.replaceChildren();
    tampilkanSelisihWaktu(0);
    skinAktif?.unmount();
    skinAktif = undefined;
    faseAktif = "prolog";

    statusBarEl.hidden = false;
    hudEl.hidden = true;
    area.hidden = false;
    area.scrollTop = 0;

    renderStatusMalam(config.prolog.menitMulaiMalam);
    GAME.PrologSkin.mount(area, {
      onJamMalam: renderStatusMalam,
      onSelesaiProlog: (hasilProlog) => {
        GAME.PrologSkin.unmount();
        skinAktif = undefined;
        faseAktif = undefined;
        mulaiPermainan(seed, hasilProlog);
      }
    });
    skinAktif = GAME.PrologSkin;
  }

  function perbaruiTombolEncore() {
    if (!tombolEncoreEl) return;
    tombolEncoreEl.hidden = !GAME.Penyimpanan.baca().encoreTerbuka;
  }

  function kembaliKeMenu() {
    clearTimeout(timerToast);
    toast.replaceChildren();
    tampilkanSelisihWaktu(0);
    sembunyikanHint();
    skinAktif?.unmount();
    skinAktif = undefined;
    faseAktif = undefined;
    area.replaceChildren();
    area.hidden = true;
    statusBarEl.hidden = true;
    hudEl.hidden = true;
    perbaruiTombolEncore();
    menuEl.hidden = false;
    menuEl.querySelector(".menu-mulai")?.focus({ preventScroll: true });
  }

  // Encore Mode: bebas memilih chart tanpa memengaruhi Engine, seed, cerita, atau koleksi ending.
  function bukaEncore() {
    if (!GAME.Penyimpanan.baca().encoreTerbuka || !GAME.RhythmSkin) return;
    clearTimeout(timerToast);
    toast.replaceChildren();
    sembunyikanHint();
    skinAktif?.unmount();
    skinAktif = undefined;
    faseAktif = "encore";

    menuEl.hidden = true;
    statusBarEl.hidden = true;
    hudEl.hidden = true;
    area.hidden = false;
    area.scrollTop = 0;

    function tampilkanPilihStage() {
      GAME.RhythmSkin.unmount();
      skinAktif = undefined;
      const layar = elemen("section", undefined, "skin-prolog");
      const isi = elemen("div", undefined, "prolog-layar");
      const lencana = elemen("p", "Encore Mode", "prolog-lencana");
      const judul = elemen("h1", "Pilih Tingkat Kesulitan", "prolog-judul");
      judul.tabIndex = -1;
      const teks = elemen("p", "Main bebas tanpa memengaruhi cerita, seed, atau koleksi ending.", "prolog-teks");

      const daftar = elemen("div", undefined, "prolog-aksi");
      for (const stage of config.prolog.urutanStage) {
        const btn = elemen("button", stage, "prolog-btn prolog-btn-utama");
        btn.type = "button";
        btn.addEventListener("click", () => mainkanEncore(stage));
        daftar.append(btn);
      }
      const btnPengaturan = elemen("button", "Pengaturan", "prolog-btn");
      btnPengaturan.type = "button";
      btnPengaturan.addEventListener("click", () => {
        GAME.PengaturanUI?.buka(document.querySelector("#app"));
      });
      const btnKembali = elemen("button", "Kembali ke Menu", "prolog-btn");
      btnKembali.type = "button";
      btnKembali.addEventListener("click", kembaliKeMenu);
      daftar.append(btnPengaturan, btnKembali);

      isi.append(lencana, judul, teks, daftar);
      layar.append(isi);
      area.replaceChildren(layar);
      judul.focus({ preventScroll: true });
    }

    function tampilkanHasilEncore(stage, hasil) {
      GAME.RhythmSkin.unmount();
      skinAktif = undefined;
      const layar = elemen("section", undefined, "skin-prolog");
      const isi = elemen("div", undefined, "prolog-layar");
      const lencana = elemen("p", "Encore · " + stage + (hasil.clear ? " · Clear" : " · Gagal"), "prolog-lencana");
      const skor = elemen("h1", String(hasil.skor), "prolog-skor-hasil");
      skor.tabIndex = -1;

      const stat = elemen("dl", undefined, "prolog-statistik");
      for (const [label, nilai] of [
        ["Akurasi", hasil.akurasi.toFixed(1) + "%"],
        ["Max Combo", hasil.maxCombo + "x"],
        ["Perfect", String(hasil.perfect)],
        ["Good", String(hasil.good)],
        ["Miss", String(hasil.miss)]
      ]) {
        const div = elemen("div");
        div.append(elemen("dt", label), elemen("dd", nilai));
        stat.append(div);
      }

      const aksi = elemen("div", undefined, "prolog-aksi");
      const btnUlang = elemen("button", "Main Lagi", "prolog-btn prolog-btn-utama");
      btnUlang.type = "button";
      btnUlang.addEventListener("click", () => mainkanEncore(stage));
      const btnStage = elemen("button", "Pilih Stage", "prolog-btn");
      btnStage.type = "button";
      btnStage.addEventListener("click", tampilkanPilihStage);
      const btnMenu = elemen("button", "Kembali ke Menu", "prolog-btn");
      btnMenu.type = "button";
      btnMenu.addEventListener("click", kembaliKeMenu);
      aksi.append(btnUlang, btnStage, btnMenu);

      isi.append(lencana, skor, stat, aksi);
      layar.append(isi);
      area.replaceChildren(layar);
      skor.focus({ preventScroll: true });
    }

    function mainkanEncore(stage) {
      area.replaceChildren();
      skinAktif = GAME.RhythmSkin;
      GAME.RhythmSkin.mount(area, {
        stage,
        modeDev: false,
        onSelesai: (hasil) => tampilkanHasilEncore(stage, hasil),
        onKeluarTeknis: () => tampilkanPilihStage()
      });
    }

    tampilkanPilihStage();
  }

  function mulaiPermainan(seed, hasilProlog) {
    hintTerpakai.clear();
    sembunyikanHint();
    const state = Engine.baru(seed, hasilProlog);
    GAME.Penyimpanan.rekam(state);

    // Jika bangun lewat 08:15, tampilkan narasi bangun dulu sebelum ending gerbang_tutup/just_one_more (tanpa aksi pagi).
    if (state.prolog && (state.akhir === "gerbang_tutup" || state.akhir === "just_one_more")) {
      tampilkanNarasiBangunLewat(state);
      return;
    }

    hudEl.hidden = false;
    render(state);
  }

  function mulai(root) {
    area = root.querySelector(".area-skin");
    menuEl = root.querySelector(".menu-depan");
    tombolEncoreEl = root.querySelector(".menu-encore");
    statusBarEl = root.querySelector(".status-bar");
    hudEl = root.querySelector(".hud");
    jam = root.querySelector(".status-bar time");
    sinyal = root.querySelector(".sinyal");
    baterai = root.querySelector(".baterai");
    sisa = root.querySelector(".sisa-waktu");
    selisihWaktu = root.querySelector(".selisih-waktu");
    isiTas = root.querySelector(".isi-tas");
    toast = root.querySelector(".toast");
    tas = root.querySelector(".laci-tas");
    tombolHint = root.querySelector(".tombol-hint");
    tombolHint.addEventListener("click", bukaHint);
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
    for (const dialog of root.querySelectorAll(".laci-tas")) pasangTutupDialog(dialog);
    pasangKoleksi(root);
    perbaruiTombolEncore();
    const tombolPengaturanMenu = menuEl.querySelector(".menu-pengaturan");
    if (tombolPengaturanMenu) {
      tombolPengaturanMenu.addEventListener("click", () => {
        GAME.PengaturanUI?.buka(root);
      });
    }
    if (tombolEncoreEl) {
      tombolEncoreEl.addEventListener("click", () => {
        tutupHalus(menuEl, () => bukaEncore());
      });
    }
    menuEl.querySelector(".menu-mulai").addEventListener("click", () => {
      tutupHalus(menuEl, () => {
        menuEl.hidden = true;
        if (GAME.PrologSkin) {
          mulaiProlog();
        } else {
          statusBarEl.hidden = false;
          area.hidden = false;
          hudEl.hidden = false;
          mulaiPermainan();
        }
        area.focus({ preventScroll: true });
      });
    });
  }

  GAME.Skin = {
    daftar(id, skin) {
      skins[id] = skin;
    }
  };
  GAME.UI = { mulai, kartuAksi, formatJam, labelStatus, pulihkanFokus, gulir, tutupHalus, bukaDetail };
})();
