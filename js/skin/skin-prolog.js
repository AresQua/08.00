// Skin prolog malam (V1.1 — The Night Before): layar pembuka 22:30, hidden skip 15 detik,
// sesi rhythm game berantai, hasil tanpa penalti/jam cerita, dan transisi tidur.
(function () {
  "use strict";

  const { config, Prolog, RhythmSkin } = GAME;

  function elemen(tag, kelas, teks) {
    const node = document.createElement(tag);
    if (kelas) node.className = kelas;
    if (teks !== undefined) node.textContent = teks;
    return node;
  }

  // Timer layar aktif terlihat untuk Hidden Skip (berhenti saat tab tersembunyi, dibersihkan saat keluar, tidak terpicu ganda).
  function buatTimerSkip(opsi = {}) {
    const targetMs = (opsi.targetDetik ?? config.prolog.tundaSkipDetik) * 1000;
    const dokumen = opsi.dokumen ?? document;
    const sekarang = opsi.sekarang ?? (() => performance.now());
    const jadwalkan = opsi.setTimeout ?? ((fn, ms) => window.setTimeout(fn, ms));
    const batalkanJadwal = opsi.clearTimeout ?? ((id) => window.clearTimeout(id));
    const onTampil = opsi.onTampil;

    let akumulasiMs = 0;
    let mulaiAktifMs = null;
    let timerId = 0;
    let terpicu = false;
    let berhenti = false;
    let jedaEksternal = false;
    let terpasang = false;

    function detikAktif() {
      const tambahan = mulaiAktifMs !== null ? Math.max(0, sekarang() - mulaiAktifMs) : 0;
      return (akumulasiMs + tambahan) / 1000;
    }

    function picu() {
      if (terpicu || berhenti) return;
      terpicu = true;
      lepasListener();
      if (timerId) {
        batalkanJadwal(timerId);
        timerId = 0;
      }
      if (onTampil) onTampil(detikAktif());
    }

    function mulaiHitung() {
      if (berhenti || terpicu || dokumen.hidden || jedaEksternal) return;
      if (mulaiAktifMs === null) mulaiAktifMs = sekarang();
      const sisa = targetMs - akumulasiMs;
      if (sisa <= 0) {
        picu();
        return;
      }
      if (timerId) batalkanJadwal(timerId);
      timerId = jadwalkan(() => {
        timerId = 0;
        if (berhenti || terpicu || dokumen.hidden || jedaEksternal) return;
        akumulasiMs += Math.max(0, sekarang() - mulaiAktifMs);
        mulaiAktifMs = sekarang();
        if (akumulasiMs >= targetMs) picu();
        else mulaiHitung();
      }, sisa);
    }

    function jedaHitung() {
      if (timerId) {
        batalkanJadwal(timerId);
        timerId = 0;
      }
      if (mulaiAktifMs !== null) {
        akumulasiMs += Math.max(0, sekarang() - mulaiAktifMs);
        mulaiAktifMs = null;
      }
    }

    function setJedaEksternal(aktif) {
      const nilai = Boolean(aktif);
      if (jedaEksternal === nilai || berhenti || terpicu) return;
      jedaEksternal = nilai;
      if (jedaEksternal) jedaHitung();
      else mulaiHitung();
    }

    function onVisibilityChange() {
      if (berhenti || terpicu) return;
      if (dokumen.hidden) jedaHitung();
      else mulaiHitung();
    }

    function lepasListener() {
      if (!terpasang) return;
      terpasang = false;
      dokumen.removeEventListener("visibilitychange", onVisibilityChange);
    }

    function mulai() {
      if (berhenti || terpicu) return;
      if (!terpasang) {
        terpasang = true;
        dokumen.addEventListener("visibilitychange", onVisibilityChange);
      }
      if (!dokumen.hidden && !jedaEksternal) mulaiHitung();
    }

    function batal() {
      if (berhenti) return;
      berhenti = true;
      jedaHitung();
      lepasListener();
    }

    return { mulai, batal, setJedaEksternal, detikAktif, sudahTerpicu: () => terpicu };
  }

  function dialogHasil(hasilRhythm, opsi) {
    if (opsi.batasTercapai) {
      return "Jari-jariku mulai pegal. Kayaknya cukup sampai di sini dulu.";
    }
    if (hasilRhythm.outcome === "abandoned") {
      return "Tadi berhenti di tengah jalan. Mau coba sekali lagi?";
    }
    if (!hasilRhythm.clear) {
      return "Belum ketemu ritmenya. Coba sekali lagi?";
    }
    const akurasiAkhir = hasilRhythm.akurasiAkhir ?? hasilRhythm.akurasi;
    if (akurasiAkhir >= config.prolog.ambangAkurasi.tinggi) {
      return opsi.bolehLanjut
        ? "Barusan mulus banget. Satu lagu lagi di tingkat berikutnya?"
        : "Tanganku masih panas. Satu lagu lagi?";
    }
    return opsi.bolehLanjut
      ? "Lumayan masuk iramanya. Lanjut ke tahap berikutnya, atau satu lagu lagi?"
      : "Satu lagu lagi?";
  }

  function buatSkinProlog() {
    let wadah = null;
    let akar = null;
    let handlers = {};
    let sesi = null;
    let timerSkip = null;
    let lepasPantauSetting = null;
    let rhythmAktif = false;

    function bersihkanTimerSkip() {
      if (lepasPantauSetting) {
        lepasPantauSetting();
        lepasPantauSetting = null;
      }
      if (timerSkip) {
        timerSkip.batal();
        timerSkip = null;
      }
    }

    function lepasRhythm() {
      if (rhythmAktif) {
        RhythmSkin.unmount();
        rhythmAktif = false;
      }
    }

    function perbaruiJamMalam() {
      if (!handlers.onJamMalam || !sesi) return;
      const waktu = Prolog.jamMalam(sesi.attempt.length);
      handlers.onJamMalam(waktu.menitTampil);
    }

    function selesaikanKeTidur(masukan) {
      bersihkanTimerSkip();
      lepasRhythm();
      const hasilProlog = Prolog.selesaikan(masukan);
      tampilkanTransisiTidur(hasilProlog);
    }

    function tampilkanTransisiTidur(hasilProlog) {
      const kartu = elemen("section", "prolog-layar prolog-tidur");
      const judul = elemen("h1", "prolog-judul", hasilProlog.skip ? "Memilih tidur lebih awal" : "Lampu kamar dimatikan");
      judul.tabIndex = -1;
      const teks = elemen(
        "p",
        "prolog-teks",
        hasilProlog.skip
          ? "Kamu menaruh HP di samping bantal tanpa membuka lagunya. Malam terasa tenang."
          : "Kamu meletakkan HP di meja dan memejamkan mata. Besok hari konser."
      );
      const btnBangun = elemen("button", "prolog-btn prolog-btn-utama", "Tidur");
      btnBangun.type = "button";
      btnBangun.addEventListener("click", () => {
        if (handlers.onSelesaiProlog) handlers.onSelesaiProlog(hasilProlog);
      });

      kartu.append(judul, teks, btnBangun);
      akar.replaceChildren(kartu);
      judul.focus({ preventScroll: true });
    }

    function tampilkanPembuka() {
      bersihkanTimerSkip();
      lepasRhythm();
      perbaruiJamMalam();

      const layar = elemen("section", "prolog-layar prolog-pembuka");
      const lencana = elemen("p", "prolog-lencana", "One More Night");
      const judul = elemen("h1", "prolog-judul", "Belum bisa tidur.");
      judul.tabIndex = -1;
      const teks = elemen(
        "p",
        "prolog-teks",
        "Besok konser yang kamu tunggu-tunggu. Aplikasi rhythm favoritmu terbuka di layar HP."
      );

      const btnPlay = elemen("button", "prolog-btn prolog-btn-utama prolog-btn-play", "Play");
      btnPlay.type = "button";
      btnPlay.addEventListener("click", () => {
        bersihkanTimerSkip();
        mulaiLagu(config.prolog.urutanStage[0], false);
      });

      // Tautan kecil Hidden Skip: tidak tampil di awal, muncul setelah 15 detik layar aktif tanpa notifikasi/perubahan fokus.
      const btnSkip = elemen("button", "prolog-skip", "Tidur saja...");
      btnSkip.type = "button";
      btnSkip.hidden = true;
      btnSkip.addEventListener("click", () => {
        const detik = timerSkip ? timerSkip.detikAktif() : config.prolog.tundaSkipDetik;
        const pilih = Prolog.pilihSkip(sesi, { detikAktif: detik });
        if (!pilih.ok) return;
        sesi = pilih.sesi;
        selesaikanKeTidur(sesi);
      });

      layar.append(lencana, judul, teks, btnPlay, btnSkip);
      akar.replaceChildren(layar);
      judul.focus({ preventScroll: true });

      timerSkip = buatTimerSkip({
        onTampil: () => {
          // Munculkan secara tenang tanpa mengubah fokus atau memajukan jam.
          if (btnSkip.isConnected) btnSkip.hidden = false;
        }
      });
      if (GAME.PengaturanUI?.pantauStatus) {
        lepasPantauSetting = GAME.PengaturanUI.pantauStatus((terbuka) => {
          timerSkip?.setJedaEksternal(terbuka);
        });
        if (GAME.PengaturanUI.sedangTerbuka?.()) timerSkip.setJedaEksternal(true);
      }
      timerSkip.mulai();
    }

    function mulaiLagu(stage, retry) {
      bersihkanTimerSkip();
      lepasRhythm();
      akar.replaceChildren();

      const wadahRhythm = elemen("div", "prolog-rhythm-wadah");
      akar.append(wadahRhythm);
      rhythmAktif = true;

      RhythmSkin.mount(wadahRhythm, {
        stage,
        modeDev: false,
        onSelesai: (hasilRhythm) => {
          lepasRhythm();
          const akurasiAkhir = hasilRhythm.akurasiAkhir ?? hasilRhythm.akurasi;
          const catat = Prolog.catatAttempt(sesi, {
            stage,
            accuracy: akurasiAkhir,
            retry,
            outcome: "completed"
          });
          if (!catat.ok) {
            selesaikanKeTidur({ attempt: sesi.attempt, abortTeknis: true });
            return;
          }
          sesi = catat.sesi;
          // Encore hanya terbuka dari completed clear Extreme (>= 50%), bukan abandoned/dev.
          if (
            stage === config.prolog.urutanStage[config.prolog.urutanStage.length - 1] &&
            hasilRhythm.outcome === "completed" &&
            hasilRhythm.clear
          ) {
            GAME.Penyimpanan?.bukaEncore?.();
          }
          perbaruiJamMalam();
          tampilkanHasil(hasilRhythm, catat.opsi);
        },
        onAbandon: (hasilRhythm, info = {}) => {
          lepasRhythm();
          // Abandoned wajib memakai akurasiAkhir (denominator seluruh note + ghost), bukan akurasiLive.
          const akurasiAkhir = hasilRhythm.akurasiAkhir ?? hasilRhythm.akurasi;
          const catat = Prolog.catatAttempt(sesi, {
            stage,
            accuracy: akurasiAkhir,
            retry,
            outcome: "abandoned"
          });
          if (!catat.ok) {
            selesaikanKeTidur({ attempt: sesi.attempt, abortTeknis: true });
            return;
          }
          sesi = catat.sesi;
          perbaruiJamMalam();
          // Restart sukarela langsung memulai attempt ulang dengan retry: true selama belum batas 5 attempt.
          if (info.mintaUlang && catat.opsi.bolehRetry) {
            mulaiLagu(stage, true);
            return;
          }
          tampilkanHasil(hasilRhythm, catat.opsi);
        },
        onBatalSebelumMulai: () => {
          lepasRhythm();
          if (sesi.attempt.length === 0) {
            tampilkanPembuka();
          } else {
            // Batal sebelum musik mulai pada attempt lanjutan: tidak menambah attempt, lanjut tidur dengan hasil sah terdahulu.
            selesaikanKeTidur(sesi);
          }
        },
        onKeluarTeknis: () => {
          lepasRhythm();
          // Keluar teknis nyata sebelum 1 hasil sah -> fallback 07:00; jika sudah ada hasil -> pakai hasil terdahulu.
          selesaikanKeTidur({ attempt: sesi.attempt, abortTeknis: true });
        }
      });
    }

    function tampilkanHasil(hasilRhythm, opsi) {
      const layar = elemen("section", "prolog-layar prolog-hasil");
      const akurasiAkhir = hasilRhythm.akurasiAkhir ?? hasilRhythm.akurasi;
      const statusTeks = hasilRhythm.outcome === "abandoned"
        ? "Berhenti"
        : (hasilRhythm.clear ? "Clear" : "Gagal");
      const badgeTeks = hasilRhythm.stage
        + " · " + statusTeks
        + (hasilRhythm.rank ? " · Rank " + hasilRhythm.rank : "")
        + (hasilRhythm.fullCombo ? " · FC" : "");
      const stageBadge = elemen("p", "prolog-lencana", badgeTeks);
      const judul = elemen("h1", "prolog-skor-hasil", String(hasilRhythm.skor));
      judul.tabIndex = -1;

      const ringkas = elemen("dl", "prolog-statistik");
      const baris = [
        ["Akurasi", akurasiAkhir.toFixed(1) + "%"],
        ["Max Combo", hasilRhythm.maxCombo + "x"],
        ["Perfect", String(hasilRhythm.perfect)],
        ["Good", String(hasilRhythm.good)],
        ["Miss", String(hasilRhythm.miss)]
      ];
      if (hasilRhythm.ghost > 0) {
        baris.push(["Ghost", String(hasilRhythm.ghost)]);
      }
      for (const [label, nilai] of baris) {
        const div = elemen("div");
        div.append(elemen("dt", null, label), elemen("dd", null, nilai));
        ringkas.append(div);
      }

      // Dialog natural tanpa jam cerita, penalti, risiko, atau prediksi jam bangun.
      const dialog = elemen("p", "prolog-dialog", dialogHasil(hasilRhythm, opsi));

      const aksi = elemen("div", "prolog-aksi");
      if (opsi.bolehLanjut && opsi.stageBerikut) {
        const btnLanjut = elemen("button", "prolog-btn prolog-btn-utama", "Lanjut (" + opsi.stageBerikut + ")");
        btnLanjut.type = "button";
        btnLanjut.addEventListener("click", () => mulaiLagu(opsi.stageBerikut, false));
        aksi.append(btnLanjut);
      }
      if (opsi.bolehRetry) {
        const btnRetry = elemen("button", opsi.bolehLanjut ? "prolog-btn" : "prolog-btn prolog-btn-utama", "Retry");
        btnRetry.type = "button";
        btnRetry.addEventListener("click", () => mulaiLagu(opsi.stageSaatIni, true));
        aksi.append(btnRetry);
      }
      const btnBerhenti = elemen("button", opsi.batasTercapai ? "prolog-btn prolog-btn-utama" : "prolog-btn", "Berhenti");
      btnBerhenti.type = "button";
      btnBerhenti.addEventListener("click", () => selesaikanKeTidur(sesi));
      aksi.append(btnBerhenti);

      layar.append(stageBadge, judul, ringkas, dialog, aksi);
      akar.replaceChildren(layar);
      judul.focus({ preventScroll: true });
    }

    function mount(container, opsi = {}) {
      unmount();
      wadah = container;
      handlers = opsi;
      sesi = Prolog.buatSesi();
      akar = elemen("div", "skin-prolog");
      wadah.replaceChildren(akar);
      tampilkanPembuka();
    }

    function unmount() {
      bersihkanTimerSkip();
      lepasRhythm();
      if (wadah && akar && akar.parentNode === wadah) {
        wadah.removeChild(akar);
      }
      akar = null;
      wadah = null;
      sesi = null;
      handlers = {};
    }

    return { mount, unmount, sesi: () => sesi };
  }

  const skinProlog = buatSkinProlog();
  if (GAME.Skin && typeof GAME.Skin.daftar === "function") {
    GAME.Skin.daftar("prolog", skinProlog);
  }
  GAME.PrologSkin = {
    mount: skinProlog.mount,
    unmount: skinProlog.unmount,
    sesi: skinProlog.sesi,
    buatTimerSkip,
    dialogHasil
  };
})();
