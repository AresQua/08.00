// Skin rhythm game terpisah: 1 Canvas 2D untuk playfield + DOM/CSS aksesibel untuk HUD dan kontrol.
(function () {
  "use strict";

  const { config, RhythmEngine, RhythmRenderer, RhythmAdapter } = GAME;
  const LABEL_LANE = ["D", "F", "J", "K"];
  const LABEL_JUDGMENT = { perfect: "PERFECT", good: "GOOD", miss: "MISS" };
  const SEGMEN_DEV = [
    { label: "0:00", detik: 0 },
    { label: "0:45", detik: 45 },
    { label: "1:30", detik: 90 },
    { label: "2:10", detik: 130 }
  ];

  function buatElemen(tag, kelas, teks) {
    const el = document.createElement(tag);
    if (kelas) el.className = kelas;
    if (teks !== undefined) el.textContent = teks;
    return el;
  }

  function buatSkin() {
    let wadah = null;
    let akar = null;
    let handlers = {};
    let opsiSesi = {};

    let state = null;
    let renderer = null;
    let audio = null;
    let input = null;
    let resizeObserver = null;
    let onWindowResize = null;
    let mediaMotion = null;
    let onMotionChange = null;

    let rafId = 0;
    let timerCountdown = 0;
    let faseLokal = "siap"; // siap | hitung_mundur | bermain | jeda | selesai | gagal_teknis
    let stageAktif = config.prolog.urutanStage[0];
    let offsetMs = config.rhythm.offsetDefaultMs;
    let mulaiSegmenDetik = 0;
    let posisiJedaDetik = 0;

    // Cache nilai HUD agar DOM hanya diperbarui saat nilai berubah, bukan setiap frame.
    let cacheHud = {};
    let elStage, elSkor, elCombo, elAkurasi, elTombolPause, elFeedback;
    let elArena, elCanvas, elOverlay, tombolPads = [];

    function bersihkanTimerDanRaf() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (timerCountdown) {
        clearTimeout(timerCountdown);
        timerCountdown = 0;
      }
    }

    function bersihkanAudio() {
      if (audio) {
        audio.hancurkan();
        audio = null;
      }
    }

    function perbaruiHud(paksa = false) {
      if (!state) return;
      const hud = RhythmEngine.ringkasanHud(state);
      if (paksa || cacheHud.stage !== hud.stage) {
        elStage.textContent = hud.stage;
        cacheHud.stage = hud.stage;
      }
      if (paksa || cacheHud.skor !== hud.skor) {
        elSkor.textContent = String(hud.skor);
        cacheHud.skor = hud.skor;
      }
      if (paksa || cacheHud.combo !== hud.combo) {
        elCombo.textContent = hud.combo > 0 ? hud.combo + "x" : "0x";
        cacheHud.combo = hud.combo;
      }
      const teksAkurasi = hud.akurasi.toFixed(1) + "%";
      if (paksa || cacheHud.akurasi !== teksAkurasi) {
        elAkurasi.textContent = teksAkurasi;
        cacheHud.akurasi = teksAkurasi;
      }
      const j = hud.judgmentTerakhir;
      const idJ = j ? j.id + ":" + j.hasil : "";
      if (paksa || cacheHud.judgment !== idJ) {
        cacheHud.judgment = idJ;
        if (j) {
          elFeedback.textContent = LABEL_JUDGMENT[j.hasil] || "";
          elFeedback.dataset.hasil = j.hasil;
        } else {
          elFeedback.textContent = "";
          delete elFeedback.dataset.hasil;
        }
      }
      const bolehPause = faseLokal === "bermain" || faseLokal === "hitung_mundur";
      if (paksa || cacheHud.bolehPause !== bolehPause) {
        elTombolPause.disabled = !bolehPause;
        cacheHud.bolehPause = bolehPause;
      }
    }

    function tampilkanOverlay(isi) {
      elOverlay.replaceChildren(...isi);
      elOverlay.hidden = false;
    }

    function sembunyikanOverlay() {
      elOverlay.replaceChildren();
      elOverlay.hidden = true;
    }

    function tampilkanFallbackTeknis(pesan) {
      bersihkanTimerDanRaf();
      if (audio) audio.jeda();
      if (input) input.lepasSemuaLane();
      faseLokal = "gagal_teknis";
      if (state) state.status = "gagal_teknis";
      perbaruiHud(true);

      const kartu = buatElemen("div", "rhythm-kartu");
      kartu.append(
        buatElemen("h2", "rhythm-judul", "Gangguan Teknis"),
        buatElemen("p", "rhythm-teks", pesan || "Audio atau layar permainan tidak dapat dijalankan. Percobaan ini tidak dihitung.")
      );
      const aksi = buatElemen("div", "rhythm-aksi-grup");
      const btnUlang = buatElemen("button", "rhythm-btn rhythm-btn-utama", "Ulang Teknis");
      btnUlang.type = "button";
      btnUlang.addEventListener("click", () => siapkanStage(stageAktif));

      const btnKeluar = buatElemen("button", "rhythm-btn", "Keluar");
      btnKeluar.type = "button";
      btnKeluar.addEventListener("click", () => {
        if (handlers.onKeluarTeknis) handlers.onKeluarTeknis({ alasan: pesan });
      });

      aksi.append(btnUlang, btnKeluar);
      kartu.append(aksi);
      tampilkanOverlay([kartu]);
    }

    function tampilkanLayarSiap() {
      faseLokal = "siap";
      if (state) state.status = "siap";
      perbaruiHud(true);

      const kartu = buatElemen("div", "rhythm-kartu");
      kartu.append(
        buatElemen("h2", "rhythm-judul", stageAktif),
        buatElemen("p", "rhythm-teks", state.jumlahNot + " not · Tombol D / F / J / K atau ketuk lane.")
      );

      if (opsiSesi.modeDev) {
        // Pemilih stage dev
        const pilihStage = buatElemen("div", "rhythm-dev-baris");
        for (const nama of config.prolog.urutanStage) {
          const btn = buatElemen("button", nama === stageAktif ? "rhythm-chip aktif" : "rhythm-chip", nama);
          btn.type = "button";
          btn.addEventListener("click", () => siapkanStage(nama));
          pilihStage.append(btn);
        }
        kartu.append(pilihStage);

        // Kalibrasi offset terpisah dari timestamp chart
        const barisOffset = buatElemen("div", "rhythm-dev-baris");
        const labelOffset = buatElemen("span", "rhythm-dev-label", "Offset: " + (offsetMs > 0 ? "+" : "") + offsetMs + " ms");
        const btnKurang = buatElemen("button", "rhythm-chip", "-10");
        btnKurang.type = "button";
        btnKurang.addEventListener("click", () => {
          offsetMs = Math.max(-200, offsetMs - 10);
          RhythmEngine.aturOffset(state, offsetMs);
          labelOffset.textContent = "Offset: " + (offsetMs > 0 ? "+" : "") + offsetMs + " ms";
        });
        const btnReset = buatElemen("button", "rhythm-chip", "0");
        btnReset.type = "button";
        btnReset.addEventListener("click", () => {
          offsetMs = config.rhythm.offsetDefaultMs;
          RhythmEngine.aturOffset(state, offsetMs);
          labelOffset.textContent = "Offset: 0 ms";
        });
        const btnTambah = buatElemen("button", "rhythm-chip", "+10");
        btnTambah.type = "button";
        btnTambah.addEventListener("click", () => {
          offsetMs = Math.min(200, offsetMs + 10);
          RhythmEngine.aturOffset(state, offsetMs);
          labelOffset.textContent = "Offset: " + (offsetMs > 0 ? "+" : "") + offsetMs + " ms";
        });
        barisOffset.append(labelOffset, btnKurang, btnReset, btnTambah);
        kartu.append(barisOffset);

        // Pemilih segmen untuk review chart saat development
        const barisSegmen = buatElemen("div", "rhythm-dev-baris");
        barisSegmen.append(buatElemen("span", "rhythm-dev-label", "Segmen:"));
        for (const seg of SEGMEN_DEV) {
          const btn = buatElemen("button", seg.detik === mulaiSegmenDetik ? "rhythm-chip aktif" : "rhythm-chip", seg.label);
          btn.type = "button";
          btn.addEventListener("click", () => {
            mulaiSegmenDetik = seg.detik;
            tampilkanLayarSiap();
          });
          barisSegmen.append(btn);
        }
        kartu.append(barisSegmen);
      }

      const aksi = buatElemen("div", "rhythm-aksi-grup");
      const btnMulai = buatElemen("button", "rhythm-btn rhythm-btn-utama", "Mulai Lagu");
      btnMulai.type = "button";
      btnMulai.addEventListener("click", () => mulaiDenganCountdown(mulaiSegmenDetik));
      aksi.append(btnMulai);

      if (handlers.onKeluarTeknis) {
        const btnKembali = buatElemen("button", "rhythm-btn", "Kembali");
        btnKembali.type = "button";
        btnKembali.addEventListener("click", () => handlers.onKeluarTeknis({ alasan: "batal_sebelum_mulai" }));
        aksi.append(btnKembali);
      }

      kartu.append(aksi);
      tampilkanOverlay([kartu]);

      if (renderer) renderer.gambar(state, mulaiSegmenDetik * 1000, performance.now());
    }

    function jalankanLoopRender() {
      bersihkanTimerDanRaf();
      function tick(nowMs) {
        if (faseLokal !== "bermain") {
          rafId = 0;
          return;
        }
        // Saat audio tidak maju (paused/stalled), chart tidak maju.
        const waktuMs = audio ? audio.waktuLaguMs() : state.waktuLaguMs;
        if (audio && audio.sedangBerjalan()) {
          const { missBaru } = RhythmEngine.majukanWaktu(state, waktuMs);
          if (missBaru.length > 0) {
            for (const m of missBaru) renderer.catatEfek(m.lane, "miss", nowMs);
            perbaruiHud();
          }
        }
        renderer.gambar(state, state.waktuLaguMs, nowMs);
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }

    function mulaiDenganCountdown(mulaiDetik) {
      if (!renderer) {
        tampilkanFallbackTeknis("Canvas 2D tidak tersedia pada peramban ini.");
        return;
      }

      bersihkanTimerDanRaf();
      faseLokal = "hitung_mundur";
      state.status = "hitung_mundur";
      perbaruiHud(true);

      // Mulai audio dari gesture pemain lalu tahan sesaat untuk countdown agar izin autoplay aman.
      if (!audio) {
        audio = RhythmAdapter.buatAudio(config.rhythm.audioSrc, {
          onEnded: (durasiAktualMs) => selesaikanPermainan(durasiAktualMs),
          onError: (_jenis, pesan) => tampilkanFallbackTeknis(pesan),
          onStalled: () => {
            // Audio tersendat: loop render berhenti memajukan chart sampai audio berjalan lagi.
          }
        });
      }

      const detikTarget = Number.isFinite(mulaiDetik) ? mulaiDetik : 0;

      // Kunci gesture autoplay: panggil play() langsung dalam handler klik, lalu jeda untuk hitung mundur.
      audio.mulaiDariGesture(detikTarget).then((berhasil) => {
        if (!berhasil || faseLokal !== "hitung_mundur") return;
        audio.jeda();
        audio.aturWaktuDetik(detikTarget);

        // Jika mulai di tengah lagu (mode dev), lewati note sebelum detikTarget agar tidak langsung miss.
        if (detikTarget > 0 && state.terjawab === 0) {
          const targetMs = detikTarget * 1000 + state.offsetMs;
          while (state.kursorMiss < state.notes.length && state.notes[state.kursorMiss].timeMs < targetMs - 100) {
            state.notes[state.kursorMiss].status = "dinilai";
            state.kursorMiss++;
          }
          state.waktuLaguMs = detikTarget * 1000;
        }

        let sisa = 3;
        const angka = buatElemen("p", "rhythm-countdown", String(sisa));
        tampilkanOverlay([angka]);
        renderer.gambar(state, detikTarget * 1000, performance.now());

        function langkah() {
          if (faseLokal !== "hitung_mundur") return;
          sisa--;
          if (sisa > 0) {
            angka.textContent = String(sisa);
            timerCountdown = setTimeout(langkah, 650);
            return;
          }
          sembunyikanOverlay();
          faseLokal = "bermain";
          state.status = "bermain";
          perbaruiHud(true);
          audio.lanjutDariGesture().then((ok) => {
            if (!ok || faseLokal !== "bermain") return;
            jalankanLoopRender();
          });
        }

        timerCountdown = setTimeout(langkah, 650);
      });
    }

    function jedaPermainan(sebab) {
      if (faseLokal !== "bermain" && faseLokal !== "hitung_mundur") return;
      bersihkanTimerDanRaf();
      if (audio) {
        posisiJedaDetik = audio.waktuLaguMs() / 1000;
        audio.jeda();
      }
      if (input) input.lepasSemuaLane();
      faseLokal = "jeda";
      state.status = "jeda";
      perbaruiHud(true);

      const kartu = buatElemen("div", "rhythm-kartu");
      const pesan = sebab === "hidden" || sebab === "blur"
        ? "Permainan dijeda sementara karena fokus berpindah."
        : "Permainan dijeda.";
      kartu.append(
        buatElemen("h2", "rhythm-judul", "Jeda"),
        buatElemen("p", "rhythm-teks", pesan)
      );

      const aksi = buatElemen("div", "rhythm-aksi-grup");
      const btnLanjut = buatElemen("button", "rhythm-btn rhythm-btn-utama", "Lanjutkan");
      btnLanjut.type = "button";
      btnLanjut.addEventListener("click", () => mulaiDenganCountdown(posisiJedaDetik));

      const btnUlang = buatElemen("button", "rhythm-btn", "Ulang Teknis");
      btnUlang.type = "button";
      btnUlang.addEventListener("click", () => siapkanStage(stageAktif));

      const btnKeluar = buatElemen("button", "rhythm-btn", "Keluar");
      btnKeluar.type = "button";
      btnKeluar.addEventListener("click", () => {
        if (handlers.onKeluarTeknis) handlers.onKeluarTeknis({ alasan: "keluar_dari_jeda" });
      });

      aksi.append(btnLanjut, btnUlang, btnKeluar);
      kartu.append(aksi);
      tampilkanOverlay([kartu]);
    }

    function selesaikanPermainan(durasiAktualMs) {
      if (faseLokal === "selesai") return;
      bersihkanTimerDanRaf();
      if (audio) audio.jeda();
      if (input) input.lepasSemuaLane();
      faseLokal = "selesai";

      const hasil = RhythmEngine.selesaikanLagu(state, durasiAktualMs);
      perbaruiHud(true);

      if (handlers.onSelesai) {
        handlers.onSelesai(hasil);
        return;
      }

      // Layar hasil mandiri M13 (tanpa jam cerita, penalti, atau prediksi bangun).
      const kartu = buatElemen("div", "rhythm-kartu");
      kartu.append(
        buatElemen("h2", "rhythm-judul", hasil.clear ? "Stage Selesai" : "Belum Clear"),
        buatElemen("p", "rhythm-skor-akhir", String(hasil.skor)),
        buatElemen("p", "rhythm-teks", "Akurasi " + hasil.akurasi.toFixed(1) + "% · Max Combo " + hasil.maxCombo + "x"),
        buatElemen("p", "rhythm-rincian", "Perfect " + hasil.perfect + " · Good " + hasil.good + " · Miss " + hasil.miss)
      );

      const aksi = buatElemen("div", "rhythm-aksi-grup");
      const btnUlang = buatElemen("button", "rhythm-btn rhythm-btn-utama", "Main Lagi");
      btnUlang.type = "button";
      btnUlang.addEventListener("click", () => siapkanStage(stageAktif));
      aksi.append(btnUlang);

      if (handlers.onKeluarTeknis) {
        const btnKeluar = buatElemen("button", "rhythm-btn", "Keluar");
        btnKeluar.type = "button";
        btnKeluar.addEventListener("click", () => handlers.onKeluarTeknis({ alasan: "selesai_dev" }));
        aksi.append(btnKeluar);
      }

      kartu.append(aksi);
      tampilkanOverlay([kartu]);
    }

    function siapkanStage(namaStage) {
      bersihkanTimerDanRaf();
      bersihkanAudio();
      stageAktif = namaStage || config.prolog.urutanStage[0];
      posisiJedaDetik = mulaiSegmenDetik;

      const cek = RhythmEngine.periksaChart(GAME.rhythmCharts, stageAktif);
      if (!cek.ok) {
        tampilkanFallbackTeknis("Chart tidak valid: " + cek.alasan);
        return;
      }

      state = RhythmEngine.buat({ stage: stageAktif, offsetMs });
      if (renderer) renderer.reset();
      cacheHud = {};
      tampilkanLayarSiap();
    }

    function sesuaikanCanvas() {
      if (!renderer || !elArena) return;
      const rect = elArena.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        renderer.sesuaikanUkuran(rect.width, rect.height, window.devicePixelRatio || 1);
        if (state && faseLokal !== "bermain") {
          renderer.gambar(state, state.waktuLaguMs, performance.now());
        }
      }
    }

    function mount(container, opsi = {}) {
      unmount();
      wadah = container;
      handlers = opsi.handlers ?? opsi;
      opsiSesi = opsi;
      stageAktif = opsi.stage ?? config.prolog.urutanStage[0];
      offsetMs = Number.isFinite(opsi.offsetMs) ? opsi.offsetMs : config.rhythm.offsetDefaultMs;
      mulaiSegmenDetik = Number.isFinite(opsi.mulaiDetik) ? opsi.mulaiDetik : 0;

      akar = buatElemen("section", "skin-rhythm");
      akar.setAttribute("aria-label", "Permainan rhythm");

      // HUD DOM aksesibel (tanpa jam cerita / penalti / waktu konser)
      const hud = buatElemen("header", "rhythm-hud");
      elStage = buatElemen("span", "rhythm-stage", stageAktif);
      elSkor = buatElemen("strong", "rhythm-skor", "0");
      elCombo = buatElemen("span", "rhythm-combo", "0x");
      elAkurasi = buatElemen("span", "rhythm-akurasi", "0.0%");
      elTombolPause = buatElemen("button", "rhythm-pause", "Jeda");
      elTombolPause.type = "button";
      elTombolPause.disabled = true;
      elTombolPause.addEventListener("click", () => jedaPermainan("tombol"));

      const stat = buatElemen("div", "rhythm-stat");
      stat.append(elStage, elSkor, elCombo, elAkurasi);
      hud.append(stat, elTombolPause);

      // Area playfield dengan satu Canvas 2D + overlay DOM
      elArena = buatElemen("div", "rhythm-arena");
      elCanvas = buatElemen("canvas", "rhythm-canvas");
      elCanvas.setAttribute("aria-hidden", "true");
      elFeedback = buatElemen("p", "rhythm-feedback");
      elFeedback.setAttribute("aria-live", "off");
      elOverlay = buatElemen("div", "rhythm-overlay");
      elArena.append(elCanvas, elFeedback, elOverlay);

      // 4 tombol lane DOM aksesibel (multitouch pointerId + label keyboard D/F/J/K)
      const padsWrap = buatElemen("div", "rhythm-pads");
      tombolPads = [];
      for (let lane = 0; lane < config.rhythm.jumlahLane; lane++) {
        const btn = buatElemen("button", "rhythm-pad", LABEL_LANE[lane] || String(lane + 1));
        btn.type = "button";
        btn.dataset.lane = String(lane);
        btn.setAttribute("aria-label", "Lane " + (lane + 1) + " tombol " + (LABEL_LANE[lane] || lane + 1));
        padsWrap.append(btn);
        tombolPads.push(btn);
      }

      akar.append(hud, elArena, padsWrap);
      wadah.replaceChildren(akar);

      // Inisialisasi renderer Canvas 2D
      mediaMotion = typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
      const hasilRenderer = RhythmRenderer.buat(elCanvas, {
        reducedMotion: Boolean(mediaMotion?.matches)
      });

      if (!hasilRenderer.ok) {
        renderer = null;
        tampilkanFallbackTeknis(hasilRenderer.alasan);
        return;
      }
      renderer = hasilRenderer;

      if (mediaMotion && typeof mediaMotion.addEventListener === "function") {
        onMotionChange = (ev) => renderer.setReducedMotion(ev.matches);
        mediaMotion.addEventListener("change", onMotionChange);
      }

      // Observasi resize / orientasi
      if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(() => sesuaikanCanvas());
        resizeObserver.observe(elArena);
      }
      onWindowResize = () => sesuaikanCanvas();
      window.addEventListener("resize", onWindowResize);

      // Pasang input keyboard + pointer multitouch
      input = RhythmAdapter.pasangInput({
        tombolLane: tombolPads,
        onTekan: (lane) => {
          if (renderer) renderer.setLaneAktif(lane, true);
          if (tombolPads[lane]) tombolPads[lane].classList.add("aktif");
          if (faseLokal !== "bermain" || !audio || !audio.sedangBerjalan()) return;

          // Judgment memakai clock audio otoritatif langsung saat input terjadi.
          const songTimeMs = audio.waktuLaguMs();
          const res = RhythmEngine.tekanLane(state, lane, songTimeMs);
          if (res.kena) {
            renderer.catatEfek(lane, res.hasil, performance.now());
            perbaruiHud();
          } else if (res.missBaru && res.missBaru.length > 0) {
            perbaruiHud();
          }
        },
        onLepas: (lane) => {
          if (renderer) renderer.setLaneAktif(lane, false);
          if (tombolPads[lane]) tombolPads[lane].classList.remove("aktif");
        },
        onPause: () => jedaPermainan("tombol"),
        onGangguanFokus: (sebab) => jedaPermainan(sebab)
      });

      sesuaikanCanvas();
      siapkanStage(stageAktif);
    }

    function render() {
      sesuaikanCanvas();
      perbaruiHud(true);
    }

    function unmount() {
      bersihkanTimerDanRaf();
      bersihkanAudio();
      if (input) {
        input.lepas();
        input = null;
      }
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
      if (onWindowResize) {
        window.removeEventListener("resize", onWindowResize);
        onWindowResize = null;
      }
      if (mediaMotion && onMotionChange && typeof mediaMotion.removeEventListener === "function") {
        mediaMotion.removeEventListener("change", onMotionChange);
        onMotionChange = null;
      }
      mediaMotion = null;
      renderer = null;
      state = null;
      tombolPads = [];
      cacheHud = {};
      if (wadah && akar && akar.parentNode === wadah) {
        wadah.removeChild(akar);
      }
      akar = null;
      wadah = null;
    }

    return { mount, render, unmount, state: () => state };
  }

  const skinRhythm = buatSkin();
  if (GAME.Skin && typeof GAME.Skin.daftar === "function") {
    GAME.Skin.daftar("rhythm", skinRhythm);
  }
  GAME.RhythmSkin = skinRhythm;
})();
