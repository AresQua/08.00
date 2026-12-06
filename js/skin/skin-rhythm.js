// Skin rhythm game terpisah (M18): 1 Canvas 2D playfield + unified handheld receptor/touch zone + DOM HUD & Settings.
(function () {
  "use strict";

  const { config, RhythmEngine, RhythmRenderer, RhythmAdapter, Penyimpanan } = GAME;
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

  function formatSkor(skor) {
    return String(Math.max(0, Math.round(skor))).padStart(6, "0");
  }

  function buatSkin() {
    let wadah = null;
    let bingkaiEl = null;
    let akar = null;
    let handlers = {};
    let opsiSesi = {};

    let state = null;
    let renderer = null;
    let audio = null;
    let hitSound = null;
    let input = null;
    let resizeObserver = null;
    let onWindowResize = null;
    let mediaMotion = null;
    let onMotionChange = null;

    let rafId = 0;
    let timerCountdown = 0;
    let timerFeedback = 0;
    let sesiToken = 0;
    let sudahKomit = false;
    let musikPernahMulai = false;
    let faseLokal = "siap";
    let stageAktif = config.prolog.urutanStage[0];
    let pref = null;
    let offsetMs = config.rhythm.offsetDefaultMs;
    let mulaiSegmenDetik = 0;
    let posisiJedaDetik = 0;
    let ukuranTerakhir = { w: 0, h: 0 };

    // Cache nilai HUD agar DOM hanya diperbarui saat nilai berubah, bukan setiap frame.
    let cacheHud = {};
    let elStage, elSkor, elComboAngka, elComboWadah, elAkurasi;
    let elTombolPause, elTombolSetting, elFeedback, elFeedbackTeks, elFeedbackDelta;
    let elProgresIsi, elArena, elCanvas, elPadsWrap, elOverlay, tombolPads = [];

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

    function bersihkanFeedback() {
      if (timerFeedback) {
        clearTimeout(timerFeedback);
        timerFeedback = 0;
      }
      if (elFeedback) {
        elFeedback.classList.remove("tampil");
        delete elFeedback.dataset.hasil;
      }
      if (elFeedbackTeks) elFeedbackTeks.textContent = "";
      if (elFeedbackDelta) elFeedbackDelta.textContent = "";
    }

    function bersihkanAudio() {
      if (audio) {
        audio.hancurkan();
        audio = null;
      }
    }

    function bacaPreferensiAman() {
      return Penyimpanan?.bacaPreferensi ? Penyimpanan.bacaPreferensi() : {
        approachMs: config.rhythm.approachDefaultMs ?? 1100,
        posisiReceptor: "standar",
        offsetMs: config.rhythm.offsetDefaultMs ?? 0,
        volumeMusik: 100,
        volumeHit: 0,
        efekVisual: "low",
        tampilEarlyLate: true,
        getaran: false,
        lebarDesktop: "standar",
        tombolLane: [...config.rhythm.tombolLane]
      };
    }

    function terapkanKelasBingkai() {
      if (!bingkaiEl) return;
      bingkaiEl.classList.add("mode-rhythm");
      bingkaiEl.classList.toggle("mode-rhythm-lebar", pref?.lebarDesktop === "lebar");
    }

    function pasangInputDenganPreferensi() {
      if (input) {
        input.lepas();
        input = null;
      }
      const tombolKode = pref?.tombolLane ?? config.rhythm.tombolLane;
      tombolPads.forEach((btn, lane) => {
        const lbl = RhythmAdapter.labelTombol(tombolKode[lane]);
        btn.textContent = lbl;
        btn.setAttribute("aria-label", "Lane " + (lane + 1) + " tombol " + lbl);
      });

      input = RhythmAdapter.pasangInput({
        tombolLane: tombolPads,
        tombolKode,
        onTekan: (lane, _sumber, eventTimeStamp) => {
          if (renderer) renderer.setLaneAktif(lane, true);
          if (tombolPads[lane]) tombolPads[lane].classList.add("aktif");
          if (faseLokal !== "bermain" || !audio || !audio.sedangBerjalan()) return;

          const peta = audio.petakanWaktuEvent(eventTimeStamp);
          const res = RhythmEngine.tekanLane(state, lane, peta.songTimeMs, {
            waktuLaguMs: peta.waktuLaguSekarangMs
          });
          if (res.kena) {
            renderer.catatEfek(lane, res.hasil, performance.now());
            if (pref.volumeHit > 0 && hitSound) hitSound.mainkan(pref.volumeHit, res.hasil);
            if (pref.getaran && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
              try { navigator.vibrate(8); } catch {}
            }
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
        onPause: () => {
          if (GAME.PengaturanUI?.sedangTerbuka?.()) return;
          jedaPermainan("tombol");
        },
        onGangguanFokus: (sebab) => jedaPermainan(sebab)
      });
    }

    function terapkanPreferensiAman(prefBaru, bolehTerapkanGeometri) {
      pref = prefBaru;
      offsetMs = Number.isFinite(opsiSesi.offsetMs) ? opsiSesi.offsetMs : pref.offsetMs;
      terapkanKelasBingkai();
      if (audio) audio.aturVolume(pref.volumeMusik);
      if (renderer) {
        renderer.aturEfekVisual(pref.efekVisual);
        if (bolehTerapkanGeometri) {
          renderer.aturApproachMs(pref.approachMs);
        }
      }
      if (state && bolehTerapkanGeometri) {
        RhythmEngine.aturOffset(state, offsetMs);
      }
      if (bolehTerapkanGeometri) {
        pasangInputDenganPreferensi();
        sesuaikanCanvas(false);
      }
    }

    function bukaPengaturan() {
      if (!GAME.PengaturanUI) return;
      const aman = faseLokal === "siap" || faseLokal === "jeda";
      GAME.PengaturanUI.buka(bingkaiEl || document.querySelector("#app"), {
        kunciRemap: !aman,
        onUbah: (prefBaru) => terapkanPreferensiAman(prefBaru, aman),
        onTutup: (prefAkhir) => terapkanPreferensiAman(prefAkhir, aman)
      });
    }

    function perbaruiProgresLagu(waktuMs) {
      if (!elProgresIsi || !state) return;
      const durasi = (audio && audio.durasiMs() > 0) ? audio.durasiMs() : (state.durasiMs || 151200);
      const rasio = Math.max(0, Math.min(1, Math.max(0, waktuMs) / durasi));
      const persenBulat = Math.round(rasio * 200) / 200; // update tiap 0.5% agar ringan
      if (cacheHud.progres !== persenBulat) {
        cacheHud.progres = persenBulat;
        elProgresIsi.style.transform = "scaleX(" + persenBulat + ")";
      }
    }

    function perbaruiHud(paksa = false) {
      if (!state) return;
      const hud = RhythmEngine.ringkasanHud(state);
      if (paksa || cacheHud.stage !== hud.stage) {
        elStage.textContent = hud.stage;
        cacheHud.stage = hud.stage;
      }
      const teksSkor = formatSkor(hud.skor);
      if (paksa || cacheHud.skor !== teksSkor) {
        elSkor.textContent = teksSkor;
        cacheHud.skor = teksSkor;
      }
      if (paksa || cacheHud.combo !== hud.combo) {
        cacheHud.combo = hud.combo;
        if (hud.combo >= 2) {
          elComboAngka.textContent = String(hud.combo);
          elComboWadah.hidden = false;
        } else {
          elComboAngka.textContent = "";
          elComboWadah.hidden = true;
        }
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
          elFeedbackTeks.textContent = LABEL_JUDGMENT[j.hasil] || "";
          if (pref?.tampilEarlyLate && (j.hasil === "perfect" || j.hasil === "good") && Number.isFinite(j.selisihMs) && Math.abs(j.selisihMs) >= 8) {
            const msBulat = Math.round(j.selisihMs);
            elFeedbackDelta.textContent = (msBulat > 0 ? "+" : "") + msBulat + " ms";
          } else {
            elFeedbackDelta.textContent = "";
          }
          elFeedback.dataset.hasil = j.hasil;
          elFeedback.classList.add("tampil");
          if (timerFeedback) clearTimeout(timerFeedback);
          // Fade ~450 ms agar Miss dan judgment tidak terus membekas menutupi note.
          timerFeedback = setTimeout(() => {
            timerFeedback = 0;
            if (elFeedback) elFeedback.classList.remove("tampil");
          }, 450);
        } else {
          bersihkanFeedback();
        }
      }
      const bolehPause = faseLokal === "bermain" || faseLokal === "hitung_mundur" || faseLokal === "buffering";
      if (paksa || cacheHud.bolehPause !== bolehPause) {
        elTombolPause.disabled = !bolehPause;
        cacheHud.bolehPause = bolehPause;
      }
      const bolehSetting = faseLokal === "siap" || faseLokal === "jeda";
      if (paksa || cacheHud.bolehSetting !== bolehSetting) {
        elTombolSetting.disabled = !bolehSetting;
        cacheHud.bolehSetting = bolehSetting;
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

    function tampilkanFallbackTeknis(pesan, jenisError) {
      const token = ++sesiToken;
      bersihkanTimerDanRaf();
      bersihkanFeedback();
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
      bersihkanFeedback();
      perbaruiProgresLagu(mulaiSegmenDetik * 1000);
      perbaruiHud(true);

      const kartu = buatElemen("div", "rhythm-kartu");
      const labelTombolTeks = (pref?.tombolLane ?? config.rhythm.tombolLane).map(RhythmAdapter.labelTombol).join(" / ");
      kartu.append(
        buatElemen("h2", "rhythm-judul", stageAktif),
        buatElemen("p", "rhythm-teks", state.jumlahNot + " not · Ketuk zona receptor atau tombol " + labelTombolTeks + ".")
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

      const btnAtur = buatElemen("button", "rhythm-btn", "Pengaturan");
      btnAtur.type = "button";
      btnAtur.addEventListener("click", bukaPengaturan);
      aksi.append(btnAtur);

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
          perbaruiProgresLagu(waktuMs);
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

      audio.aturVolume(pref.volumeMusik);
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
      // Pastikan preferensi terbaru diterapkan pada titik state aman sebelum mulai/resume.
      terapkanPreferensiAman(bacaPreferensiAman(), true);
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
      audio.aturVolume(pref.volumeMusik);

      audio.preUnlockDariGesture(detikTarget).then((unlock) => {
        if (!unlock.ok || token !== sesiToken) return;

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
      bersihkanFeedback();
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
      const pesan = sebab === "orientasi"
        ? "Permainan dijeda karena ukuran atau orientasi layar berubah."
        : (sebab === "hidden" || sebab === "blur"
          ? "Permainan dijeda sementara karena fokus berpindah."
          : "Permainan dijeda.");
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

      const btnAtur = buatElemen("button", "rhythm-btn", "Pengaturan");
      btnAtur.type = "button";
      btnAtur.addEventListener("click", bukaPengaturan);
      aksi.append(btnAtur);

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
      bersihkanFeedback();
      if (audio) audio.jeda();
      if (input) input.lepasSemuaLane();
      faseLokal = "selesai";

      const hasil = RhythmEngine.selesaikanLagu(state, durasiAktualMs);
      perbaruiProgresLagu(hasil.durasiAktualMs);
      perbaruiHud(true);

      if (handlers.onSelesai) {
        handlers.onSelesai(hasil);
        return;
      }

      const kartu = buatElemen("div", "rhythm-kartu");
      const labelStatus = (hasil.clear ? "Stage Selesai" : "Belum Clear")
        + " · Rank " + hasil.rank
        + (hasil.fullCombo ? " · FC" : "");
      kartu.append(
        buatElemen("h2", "rhythm-judul", labelStatus),
        buatElemen("p", "rhythm-skor-akhir", formatSkor(hasil.skor)),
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
      bersihkanFeedback();
      bersihkanAudio();
      pref = bacaPreferensiAman();
      offsetMs = Number.isFinite(opsiSesi.offsetMs) ? opsiSesi.offsetMs : pref.offsetMs;
      stageAktif = namaStage || config.prolog.urutanStage[0];
      posisiJedaDetik = mulaiSegmenDetik;

      const cek = RhythmEngine.periksaChart(GAME.rhythmCharts, stageAktif);
      if (!cek.ok) {
        tampilkanFallbackTeknis("Chart tidak valid: " + cek.alasan, "chart_invalid");
        return;
      }

      state = RhythmEngine.buat({ stage: stageAktif, offsetMs });
      if (renderer) {
        renderer.reset();
        renderer.aturApproachMs(pref.approachMs);
        renderer.aturEfekVisual(pref.efekVisual);
      }
      terapkanKelasBingkai();
      pasangInputDenganPreferensi();
      sesuaikanCanvas(false);
      cacheHud = {};
      tampilkanLayarSiap();
    }

    function sesuaikanCanvas(cekPerubahanDisruptif = true) {
      if (!renderer || !elArena) return;
      const rect = elArena.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const berubahBesar = cekPerubahanDisruptif
        && ukuranTerakhir.w > 0
        && (Math.abs(rect.width - ukuranTerakhir.w) > 40 || Math.abs(rect.height - ukuranTerakhir.h) > 40);
      ukuranTerakhir = { w: rect.width, h: rect.height };

      if (berubahBesar && (faseLokal === "bermain" || faseLokal === "hitung_mundur")) {
        jedaPermainan("orientasi");
      }

      const landscape = window.innerWidth > window.innerHeight && window.innerHeight <= 520;
      const shiftMap = config.rhythm.shiftReceptorPx ?? { atas: -12, standar: 0, bawah: 12 };
      const shiftPx = shiftMap[pref?.posisiReceptor] ?? 0;

      // Shared geometry: menyelaraskan garis Canvas dan zona receptor DOM (<= 1 CSS px).
      const geo = renderer.sesuaikanUkuran(rect.width, rect.height, window.devicePixelRatio || 1, {
        landscape,
        shiftPx
      });

      if (elPadsWrap) {
        elPadsWrap.style.top = geo.padTop + "px";
        elPadsWrap.style.height = geo.tinggiPad + "px";
        elPadsWrap.style.setProperty("--atas-pad", geo.atasPadOffset + "px");
      }

      if (state && faseLokal !== "bermain" && faseLokal !== "hitung_mundur") {
        renderer.gambar(state, state.waktuLaguMs, performance.now());
      }
    }

    function mount(container, opsi = {}) {
      unmount();
      wadah = container;
      bingkaiEl = container.closest?.(".bingkai-hp") ?? document.querySelector("#app");
      handlers = opsi.handlers ?? opsi;
      opsiSesi = opsi;
      pref = bacaPreferensiAman();
      stageAktif = opsi.stage ?? config.prolog.urutanStage[0];
      offsetMs = Number.isFinite(opsi.offsetMs) ? opsi.offsetMs : pref.offsetMs;
      mulaiSegmenDetik = Number.isFinite(opsi.mulaiDetik) ? opsi.mulaiDetik : 0;
      ukuranTerakhir = { w: 0, h: 0 };

      terapkanKelasBingkai();

      akar = buatElemen("section", "skin-rhythm");
      akar.setAttribute("aria-label", "Permainan rhythm");

      // Header ringkas: identitas lagu One More Night + stage + Pengaturan + Jeda (tanpa jam cerita / penalti)
      const hud = buatElemen("header", "rhythm-hud");
      const infoLagu = buatElemen("div", "rhythm-info-lagu");
      infoLagu.append(buatElemen("span", "rhythm-judul-lagu", config.rhythm.judulLagu || "One More Night"));
      elStage = buatElemen("span", "rhythm-stage", stageAktif);
      infoLagu.append(elStage);

      const kontrolAtas = buatElemen("div", "rhythm-kontrol-atas");
      elTombolSetting = buatElemen("button", "rhythm-ikon-btn", "Atur");
      elTombolSetting.type = "button";
      elTombolSetting.setAttribute("aria-label", "Buka Pengaturan");
      elTombolSetting.addEventListener("click", bukaPengaturan);

      elTombolPause = buatElemen("button", "rhythm-pause", "Jeda");
      elTombolPause.type = "button";
      elTombolPause.disabled = true;
      elTombolPause.addEventListener("click", () => jedaPermainan("tombol"));
      kontrolAtas.append(elTombolSetting, elTombolPause);
      hud.append(infoLagu, kontrolAtas);

      // Progress bar lagu tipis (hanya progres lagu 0..100%, bukan countdown konser)
      const progres = buatElemen("div", "rhythm-progres");
      progres.setAttribute("aria-hidden", "true");
      elProgresIsi = buatElemen("div", "rhythm-progres-isi");
      progres.append(elProgresIsi);

      // Arena utama: 1 Canvas 2D + Combo besar + Judgment/Early-Late + Unified Receptor/Touch Zone + Score bawah + Overlay
      elArena = buatElemen("div", "rhythm-arena");
      elCanvas = buatElemen("canvas", "rhythm-canvas");
      elCanvas.setAttribute("aria-hidden", "true");

      elComboWadah = buatElemen("div", "rhythm-combo-besar");
      elComboWadah.hidden = true;
      elComboWadah.setAttribute("aria-hidden", "true");
      elComboAngka = buatElemen("strong", "rhythm-combo-angka", "");
      elComboWadah.append(elComboAngka, buatElemen("span", "rhythm-combo-label", "COMBO"));

      elFeedback = buatElemen("div", "rhythm-feedback");
      elFeedback.setAttribute("aria-live", "off");
      elFeedbackTeks = buatElemen("p", "rhythm-feedback-teks", "");
      elFeedbackDelta = buatElemen("p", "rhythm-feedback-delta", "");
      elFeedback.append(elFeedbackTeks, elFeedbackDelta);

      // Unified Receptor & DOM Touch Zone (satu zona, tanpa duplikasi baris/label)
      elPadsWrap = buatElemen("div", "rhythm-pads");
      tombolPads = [];
      for (let lane = 0; lane < config.rhythm.jumlahLane; lane++) {
        const btn = buatElemen("button", "rhythm-pad", "");
        btn.type = "button";
        btn.dataset.lane = String(lane);
        elPadsWrap.append(btn);
        tombolPads.push(btn);
      }

      // Bar score & live accuracy ringkas di ruang bawah aman
      const bawah = buatElemen("div", "rhythm-bawah");
      const wrapSkor = buatElemen("div", "rhythm-bawah-item");
      wrapSkor.append(buatElemen("span", "rhythm-bawah-label", "SCORE"));
      elSkor = buatElemen("strong", "rhythm-skor", "000000");
      wrapSkor.append(elSkor);

      const wrapAcc = buatElemen("div", "rhythm-bawah-item rhythm-bawah-kanan");
      wrapAcc.append(buatElemen("span", "rhythm-bawah-label", "ACC"));
      elAkurasi = buatElemen("strong", "rhythm-akurasi", "—");
      wrapAcc.append(elAkurasi);
      bawah.append(wrapSkor, wrapAcc);

      elOverlay = buatElemen("div", "rhythm-overlay");
      elArena.append(elCanvas, elComboWadah, elFeedback, elPadsWrap, bawah, elOverlay);

      akar.append(hud, progres, elArena);
      wadah.replaceChildren(akar);

      hitSound = RhythmAdapter.buatHitSound();

      mediaMotion = typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
      const hasilRenderer = RhythmRenderer.buat(elCanvas, {
        reducedMotion: Boolean(mediaMotion?.matches),
        approachMs: pref.approachMs,
        efekVisual: pref.efekVisual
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
        resizeObserver = new ResizeObserver(() => sesuaikanCanvas(true));
        resizeObserver.observe(elArena);
      }
      onWindowResize = () => sesuaikanCanvas(true);
      window.addEventListener("resize", onWindowResize);

      siapkanStage(stageAktif);
    }

    function render() {
      sesuaikanCanvas(false);
      perbaruiHud(true);
    }

    function unmount() {
      ++sesiToken;
      faseLokal = "disposed";
      if (state) state.status = "disposed";
      bersihkanTimerDanRaf();
      bersihkanFeedback();
      bersihkanAudio();
      if (hitSound) {
        hitSound.hancurkan();
        hitSound = null;
      }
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
      if (bingkaiEl) {
        bingkaiEl.classList.remove("mode-rhythm", "mode-rhythm-lebar");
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
      bingkaiEl = null;
    }

    return { mount, render, unmount, state: () => state };
  }

  const skinRhythm = buatSkin();
  if (GAME.Skin && typeof GAME.Skin.daftar === "function") {
    GAME.Skin.daftar("rhythm", skinRhythm);
  }
  GAME.RhythmSkin = skinRhythm;
})();
