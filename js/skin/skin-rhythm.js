// Skin rhythm game terpisah: 1 Canvas 2D untuk playfield + DOM/CSS aksesibel untuk HUD dan kontrol.
(function () {
  "use strict";

  const { config, RhythmEngine, RhythmRenderer, RhythmAdapter } = GAME;
  const LABEL_LANE = ["D", "F", "J", "K"];
  const LABEL_JUDGMENT = { perfect: "PERFECT", good: "GOOD", miss: "MISS", ghost: "GHOST" };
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
    let sesiToken = 0; // Generation token untuk mencegah race condition promise/timer/RAF/event sesi lama.
    let sudahKomit = false;
    let musikPernahMulai = false;
    let faseLokal = "siap"; // siap | loading | hitung_mundur | bermain | jeda | buffering | selesai | abandoned | gagal_teknis | disposed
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
      const teksAkurasi = hud.akurasiLive === null ? "—" : hud.akurasiLive.toFixed(1) + "%";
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
      const bolehPause = faseLokal === "bermain" || faseLokal === "hitung_mundur" || faseLokal === "buffering";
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

    // Recovery teknis gratis HANYA terbuka pada error teknis nyata (bukan menu Pause biasa).
    function tampilkanFallbackTeknis(pesan, jenisError) {
      const token = ++sesiToken;
      bersihkanTimerDanRaf();
      if (audio) audio.jeda();
      if (input) input.lepasSemuaLane();
      faseLokal = "gagal_teknis";
      if (state) state.status = "gagal_teknis";
      perbaruiHud(true);

      const kartu = buatElemen("div", "rhythm-kartu");
      kartu.append(
        buatElemen("h2", "rhythm-judul", jenisError === "play_ditolak" ? "Audio Perlu Ketukan" : "Gangguan Teknis"),
        buatElemen("p", "rhythm-teks", pesan || "Audio atau layar permainan tidak dapat dijalankan. Percobaan ini tidak dihitung.")
      );
      const aksi = buatElemen("div", "rhythm-aksi-grup");

      if (jenisError === "play_ditolak" && audio && renderer) {
        const btnTap = buatElemen("button", "rhythm-btn rhythm-btn-utama", "Ketuk untuk Mulai");
        btnTap.type = "button";
        btnTap.addEventListener("click", () => {
          if (token !== sesiToken) return;
          btnTap.disabled = true;
          mulaiPlaybackLangsung(posisiJedaDetik);
        });
        aksi.append(btnTap);
      } else {
        const btnUlang = buatElemen("button", "rhythm-btn rhythm-btn-utama", "Ulang Teknis");
        btnUlang.type = "button";
        btnUlang.addEventListener("click", () => {
          if (token !== sesiToken) return;
          btnUlang.disabled = true;
          siapkanStage(stageAktif);
        });
        aksi.append(btnUlang);
      }

      const btnKeluar = buatElemen("button", "rhythm-btn", "Keluar");
      btnKeluar.type = "button";
      btnKeluar.addEventListener("click", () => {
        if (token !== sesiToken) return;
        btnKeluar.disabled = true;
        if (handlers.onKeluarTeknis) handlers.onKeluarTeknis({ alasan: pesan });
      });

      aksi.append(btnKeluar);
      kartu.append(aksi);
      tampilkanOverlay([kartu]);
    }

    function tampilkanLayarSiap() {
      const token = sesiToken;
      faseLokal = "siap";
      if (state) state.status = "siap";
      perbaruiHud(true);

      const kartu = buatElemen("div", "rhythm-kartu");
      kartu.append(
        buatElemen("h2", "rhythm-judul", stageAktif),
        buatElemen("p", "rhythm-teks", state.jumlahNot + " not · Tombol D / F / J / K atau ketuk lane.")
      );

      if (opsiSesi.modeDev) {
        const pilihStage = buatElemen("div", "rhythm-dev-baris");
        for (const nama of config.prolog.urutanStage) {
          const btn = buatElemen("button", nama === stageAktif ? "rhythm-chip aktif" : "rhythm-chip", nama);
          btn.type = "button";
          btn.addEventListener("click", () => siapkanStage(nama));
          pilihStage.append(btn);
        }
        kartu.append(pilihStage);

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
      btnMulai.addEventListener("click", () => {
        if (token !== sesiToken) return;
        btnMulai.disabled = true;
        mulaiDenganCountdown(mulaiSegmenDetik, false);
      });
      aksi.append(btnMulai);

      if (handlers.onBatalSebelumMulai || handlers.onKeluarTeknis) {
        const btnKembali = buatElemen("button", "rhythm-btn", "Kembali");
        btnKembali.type = "button";
        btnKembali.addEventListener("click", () => {
          if (token !== sesiToken) return;
          btnKembali.disabled = true;
          if (handlers.onBatalSebelumMulai) handlers.onBatalSebelumMulai();
          else handlers.onKeluarTeknis({ alasan: "batal_sebelum_mulai", sebelumMulai: true });
        });
        aksi.append(btnKembali);
      }

      kartu.append(aksi);
      tampilkanOverlay([kartu]);

      if (renderer) renderer.gambar(state, mulaiSegmenDetik * 1000, performance.now());
    }

    function jalankanLoopRender(token) {
      bersihkanTimerDanRaf();
      function tick(nowMs) {
        if (token !== sesiToken || (faseLokal !== "bermain" && faseLokal !== "buffering")) {
          rafId = 0;
          return;
        }
        // Saat audio tidak maju (paused/buffering), chart tidak maju.
        if (audio && audio.sedangBerjalan()) {
          if (faseLokal === "buffering") {
            faseLokal = "bermain";
            state.status = "bermain";
            sembunyikanOverlay();
            perbaruiHud(true);
          }
          const waktuMs = audio.waktuLaguMs();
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

    function mulaiPlaybackLangsung(detikTarget) {
      const token = ++sesiToken;
      sembunyikanOverlay();
      faseLokal = "bermain";
      state.status = "bermain";
      perbaruiHud(true);

      audio.mulaiDariGesture(detikTarget).then((ok) => {
        if (!ok || token !== sesiToken || faseLokal !== "bermain" || !audio || !audio.sedangBerjalan()) return;
        musikPernahMulai = true;
        jalankanLoopRender(token);
      });
    }

    function mulaiDenganCountdown(mulaiDetik, sedangResume) {
      if (!renderer) {
        tampilkanFallbackTeknis("Canvas 2D tidak tersedia pada peramban ini.", "canvas_gagal");
        return;
      }

      const token = ++sesiToken;
      bersihkanTimerDanRaf();
      faseLokal = "loading";
      state.status = "loading";
      perbaruiHud(true);

      const detikTarget = Number.isFinite(mulaiDetik) ? mulaiDetik : 0;
      posisiJedaDetik = detikTarget;

      if (!audio) {
        audio = RhythmAdapter.buatAudio(config.rhythm.audioSrc, {
          onEnded: (durasiAktualMs) => {
            if (sudahKomit || (faseLokal !== "bermain" && faseLokal !== "buffering")) return;
            selesaikanPermainan(durasiAktualMs);
          },
          onError: (jenis, pesan) => {
            if (sudahKomit || faseLokal === "selesai" || faseLokal === "abandoned" || faseLokal === "disposed") return;
            tampilkanFallbackTeknis(pesan, jenis);
          },
          onWaiting: () => {
            if (sudahKomit || faseLokal !== "bermain") return;
            faseLokal = "buffering";
            state.status = "buffering";
            if (input) input.lepasSemuaLane();
            perbaruiHud(true);
            tampilkanOverlay([buatElemen("p", "rhythm-teks", "Memuat audio...")]);
          },
          onPlaying: () => {
            if (sudahKomit || faseLokal !== "buffering") return;
            faseLokal = "bermain";
            state.status = "bermain";
            sembunyikanOverlay();
            perbaruiHud(true);
          }
        });
      }

      // Siapkan audio dari gesture dalam kondisi muted (tanpa fragmen suara bocor) sebelum countdown 3-2-1.
      audio.preUnlockDariGesture(detikTarget).then((unlock) => {
        if (!unlock.ok || token !== sesiToken) return;

        // Jika mulai di tengah lagu (mode dev), lewati note sebelum detikTarget agar tidak langsung miss.
        if (!sedangResume && detikTarget > 0 && state.terjawab === 0) {
          const targetMs = detikTarget * 1000 + state.offsetMs;
          while (state.kursorMiss < state.notes.length && state.notes[state.kursorMiss].timeMs < targetMs - state.windowMs.good) {
            state.notes[state.kursorMiss].status = "dinilai";
            state.kursorMiss++;
          }
          state.waktuLaguMs = detikTarget * 1000;
        }

        faseLokal = "hitung_mundur";
        state.status = "hitung_mundur";
        perbaruiHud(true);

        const jumlahHitungan = config.rhythm.countdownDetik ?? 3;
        const langkahMs = config.rhythm.countdownLangkahMs ?? 1000;
        const totalCountdownMs = jumlahHitungan * langkahMs;
        const mulaiMonotonikMs = performance.now();

        const angka = buatElemen("p", "rhythm-countdown", String(jumlahHitungan));
        tampilkanOverlay([angka]);

        // Pre-roll visual negatif (hanya sebelum audio mulai dari 0) agar note pertama masuk mulus tanpa teleport.
        function renderPreRoll(nowMs) {
          if (token !== sesiToken || faseLokal !== "hitung_mundur") {
            rafId = 0;
            return;
          }
          const berlalu = Math.max(0, nowMs - mulaiMonotonikMs);
          const sisaMs = Math.max(0, totalCountdownMs - berlalu);
          const angkaTampil = Math.max(1, Math.ceil(sisaMs / langkahMs));
          if (angka.textContent !== String(angkaTampil)) {
            angka.textContent = String(angkaTampil);
          }

          const waktuVisualMs = (!sedangResume && detikTarget === 0)
            ? -sisaMs
            : detikTarget * 1000;
          renderer.gambar(state, waktuVisualMs, nowMs);

          if (sisaMs <= 0) {
            rafId = 0;
            mulaiPlaybackLangsung(detikTarget);
            return;
          }
          rafId = requestAnimationFrame(renderPreRoll);
        }
        rafId = requestAnimationFrame(renderPreRoll);
      });
    }

    function batalkanSukarela(mode) {
      if (sudahKomit) return;
      sudahKomit = true;
      ++sesiToken;
      bersihkanTimerDanRaf();
      if (audio) audio.jeda();
      if (input) input.lepasSemuaLane();
      faseLokal = "abandoned";

      const durasiMs = Math.max(posisiJedaDetik * 1000, state ? state.waktuLaguMs : 0);
      const hasil = RhythmEngine.batalkanLagu(state, durasiMs);
      perbaruiHud(true);

      if (handlers.onAbandon) {
        handlers.onAbandon(hasil, { mintaUlang: mode === "ulang" });
        return;
      }

      if (mode === "ulang") {
        siapkanStage(stageAktif);
        return;
      }
      if (handlers.onKeluarTeknis) {
        handlers.onKeluarTeknis({ alasan: "abandoned_dev" });
      }
    }

    function jedaPermainan(sebab) {
      if (faseLokal !== "bermain" && faseLokal !== "hitung_mundur" && faseLokal !== "buffering") return;
      const token = ++sesiToken;
      bersihkanTimerDanRaf();
      if (audio && musikPernahMulai) {
        posisiJedaDetik = audio.waktuLaguMs() / 1000;
      }
      if (audio) audio.jeda();
      if (input) input.lepasSemuaLane();
      faseLokal = "jeda";
      if (state) state.status = "jeda";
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
      btnLanjut.addEventListener("click", () => {
        if (token !== sesiToken) return;
        btnLanjut.disabled = true;
        mulaiDenganCountdown(posisiJedaDetik, musikPernahMulai);
      });
      aksi.append(btnLanjut);

      // Setelah musik berjalan, ulang/berhenti sukarela adalah abandoned attempt (bukan recovery teknis gratis).
      if (musikPernahMulai) {
        const btnUlang = buatElemen("button", "rhythm-btn", "Ulang Lagu");
        btnUlang.type = "button";
        btnUlang.addEventListener("click", () => {
          if (token !== sesiToken) return;
          btnUlang.disabled = true;
          batalkanSukarela("ulang");
        });
        const btnKeluar = buatElemen("button", "rhythm-btn", "Berhenti");
        btnKeluar.type = "button";
        btnKeluar.addEventListener("click", () => {
          if (token !== sesiToken) return;
          btnKeluar.disabled = true;
          batalkanSukarela("keluar");
        });
        aksi.append(btnUlang, btnKeluar);
      } else {
        const btnBatal = buatElemen("button", "rhythm-btn", "Batal");
        btnBatal.type = "button";
        btnBatal.addEventListener("click", () => {
          if (token !== sesiToken) return;
          btnBatal.disabled = true;
          if (handlers.onBatalSebelumMulai) handlers.onBatalSebelumMulai();
          else if (handlers.onKeluarTeknis) handlers.onKeluarTeknis({ alasan: "batal_sebelum_mulai", sebelumMulai: true });
        });
        aksi.append(btnBatal);
      }

      kartu.append(aksi);
      tampilkanOverlay([kartu]);
    }

    function selesaikanPermainan(durasiAktualMs) {
      if (sudahKomit || faseLokal === "selesai" || faseLokal === "abandoned") return;
      sudahKomit = true;
      ++sesiToken;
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

      // Layar hasil mandiri M13/dev (tanpa jam cerita, penalti, atau prediksi bangun).
      const kartu = buatElemen("div", "rhythm-kartu");
      const labelStatus = (hasil.clear ? "Stage Selesai" : "Belum Clear")
        + " · Rank " + hasil.rank
        + (hasil.fullCombo ? " · FC" : "");
      kartu.append(
        buatElemen("h2", "rhythm-judul", labelStatus),
        buatElemen("p", "rhythm-skor-akhir", String(hasil.skor)),
        buatElemen("p", "rhythm-teks", "Akurasi " + hasil.akurasiAkhir.toFixed(1) + "% · Max Combo " + hasil.maxCombo + "x"),
        buatElemen("p", "rhythm-rincian",
          "Perfect " + hasil.perfect + " · Good " + hasil.good + " · Miss " + hasil.miss
          + (hasil.ghost > 0 ? " · Ghost " + hasil.ghost : "")
        )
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
      ++sesiToken;
      sudahKomit = false;
      musikPernahMulai = false;
      bersihkanTimerDanRaf();
      bersihkanAudio();
      stageAktif = namaStage || config.prolog.urutanStage[0];
      posisiJedaDetik = mulaiSegmenDetik;

      const cek = RhythmEngine.periksaChart(GAME.rhythmCharts, stageAktif);
      if (!cek.ok) {
        tampilkanFallbackTeknis("Chart tidak valid: " + cek.alasan, "chart_invalid");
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
        if (state && faseLokal !== "bermain" && faseLokal !== "hitung_mundur") {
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
      elAkurasi = buatElemen("span", "rhythm-akurasi", "—");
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

      mediaMotion = typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
      const hasilRenderer = RhythmRenderer.buat(elCanvas, {
        reducedMotion: Boolean(mediaMotion?.matches)
      });

      if (!hasilRenderer.ok) {
        renderer = null;
        tampilkanFallbackTeknis(hasilRenderer.alasan, "canvas_gagal");
        return;
      }
      renderer = hasilRenderer;

      if (mediaMotion && typeof mediaMotion.addEventListener === "function") {
        onMotionChange = (ev) => renderer.setReducedMotion(ev.matches);
        mediaMotion.addEventListener("change", onMotionChange);
      }

      if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(() => sesuaikanCanvas());
        resizeObserver.observe(elArena);
      }
      onWindowResize = () => sesuaikanCanvas();
      window.addEventListener("resize", onWindowResize);

      input = RhythmAdapter.pasangInput({
        tombolLane: tombolPads,
        onTekan: (lane, _sumber, eventTimeStamp) => {
          if (renderer) renderer.setLaneAktif(lane, true);
          if (tombolPads[lane]) tombolPads[lane].classList.add("aktif");
          // Tidak menilai input atau ghost saat countdown, jeda, buffering, recovery, atau sesi berakhir.
          if (faseLokal !== "bermain" || !audio || !audio.sedangBerjalan()) return;

          const peta = audio.petakanWaktuEvent(eventTimeStamp);
          const res = RhythmEngine.tekanLane(state, lane, peta.songTimeMs, {
            waktuLaguMs: peta.waktuLaguSekarangMs
          });
          if (res.kena) {
            renderer.catatEfek(lane, res.hasil, performance.now());
            perbaruiHud();
          } else if (res.ghost) {
            renderer.catatEfek(lane, "ghost", performance.now());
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
      ++sesiToken;
      faseLokal = "disposed";
      if (state) state.status = "disposed";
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
