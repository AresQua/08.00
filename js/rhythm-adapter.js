// Adapter audio (HTMLAudioElement default file://, anchor timestamp, generation token) dan input keyboard/pointer multitouch.
(function () {
  "use strict";

  const { config } = GAME;

  function sekarangMonotonik() {
    return typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
  }

  // Normalisasi DOM event.timeStamp ke clock monotonic performance.now() dengan fallback aman.
  function normalisasiWaktuEvent(eventTimeStamp, perfNow = sekarangMonotonik(), dateNow = Date.now()) {
    if (typeof eventTimeStamp === "number" && Number.isFinite(eventTimeStamp) && eventTimeStamp >= 0) {
      if (Math.abs(eventTimeStamp - perfNow) <= 10000) {
        return { ok: true, waktuMs: eventTimeStamp, sumber: "monotonic" };
      }
      if (Math.abs(eventTimeStamp - dateNow) <= 10000) {
        return { ok: true, waktuMs: perfNow - (dateNow - eventTimeStamp), sumber: "epoch_konversi" };
      }
    }
    return { ok: false, waktuMs: perfNow, sumber: "fallback" };
  }

  // Label ramah tampilan untuk kode tombol fisik keyboard (hasil remap).
  function labelTombol(kode) {
    if (typeof kode !== "string" || !kode) return "?";
    if (kode.startsWith("Key") && kode.length === 4) return kode.slice(3);
    if (kode.startsWith("Digit") && kode.length === 6) return kode.slice(5);
    const peta = {
      Semicolon: ";", Comma: ",", Period: ".", Slash: "/",
      BracketLeft: "[", BracketRight: "]", Quote: "'", Minus: "-", Equal: "=",
      ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓"
    };
    return peta[kode] || kode.slice(0, 4).toUpperCase();
  }

  // Kalkulasi kalibrasi offset median (tahan outlier), konsisten dengan waktuEfektif = songTime + offset.
  function hitungOffsetKalibrasi(daftarErrorMs, opsi = {}) {
    const r = config.rhythm ?? {};
    const pemanasan = Number.isInteger(opsi.pemanasan) ? opsi.pemanasan : (r.kalibrasiPemanasanTap ?? 4);
    const minTap = Number.isInteger(opsi.minTap) ? opsi.minTap : (r.kalibrasiMinTap ?? 12);
    const minOffset = r.offsetMinMs ?? -200;
    const maksOffset = r.offsetMaksMs ?? 200;
    const step = r.offsetStepMs ?? 5;

    if (!Array.isArray(daftarErrorMs)) {
      return { ok: false, alasan: "Data sampel kalibrasi harus berupa array.", jumlahValid: 0 };
    }
    const valid = daftarErrorMs
      .slice(pemanasan)
      .filter((v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 500)
      .sort((a, b) => a - b);

    if (valid.length < minTap) {
      return {
        ok: false,
        alasan: "Diperlukan minimal " + minTap + " ketukan setelah " + pemanasan + " ketukan pemanasan.",
        jumlahValid: valid.length
      };
    }

    const tengah = Math.floor(valid.length / 2);
    const medianErrorMs = valid.length % 2 === 1
      ? valid[tengah]
      : (valid[tengah - 1] + valid[tengah]) / 2;

    // Jika pemain mengetuk terlambat (+20 ms dari ketukan), offset perlu negatif (-20 ms) agar waktuEfektif mundur ke beat.
    const mentah = -medianErrorMs;
    const clamped = Math.max(minOffset, Math.min(maksOffset, mentah));
    const offsetDisarankanMs = Math.round(clamped / step) * step;

    return {
      ok: true,
      medianErrorMs,
      offsetDisarankanMs: Object.is(offsetDisarankanMs, -0) ? 0 : offsetDisarankanMs,
      jumlahValid: valid.length
    };
  }

  // Hit sound sintetik opsional via Web Audio (tanpa fetch lokal; default volume 0 / Off).
  function buatHitSound() {
    let ctxAudio = null;

    function mainkan(volumePersen, hasil) {
      if (!Number.isFinite(volumePersen) || volumePersen <= 0) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!ctxAudio) ctxAudio = new AudioCtx();
        if (ctxAudio.state === "suspended" && typeof ctxAudio.resume === "function") {
          ctxAudio.resume().catch(() => {});
        }
        const sekarang = ctxAudio.currentTime;
        const osc = ctxAudio.createOscillator();
        const gain = ctxAudio.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(hasil === "perfect" ? 880 : 620, sekarang);
        const vol = Math.max(0, Math.min(1, volumePersen / 100)) * 0.16;
        gain.gain.setValueAtTime(vol, sekarang);
        gain.gain.exponentialRampToValueAtTime(0.0001, sekarang + 0.032);
        osc.connect(gain);
        gain.connect(ctxAudio.destination);
        osc.start(sekarang);
        osc.stop(sekarang + 0.035);
      } catch {
        // Abaikan bila peramban menolak Web Audio.
      }
    }

    function hancurkan() {
      if (ctxAudio && typeof ctxAudio.close === "function") {
        try { ctxAudio.close().catch(() => {}); } catch {}
      }
      ctxAudio = null;
    }

    return { mainkan, hancurkan };
  }

  function buatAudio(src, callbacks = {}) {
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = src;

    const timeoutBufferingMs = callbacks.timeoutBufferingMs ?? config.rhythm.timeoutBufferingMs ?? 8000;
    const nowFn = callbacks.sekarang ?? sekarangMonotonik;
    const setTimer = callbacks.setTimeout ?? ((fn, ms) => setTimeout(fn, ms));
    const clearTimer = callbacks.clearTimeout ?? ((id) => clearTimeout(id));

    let hancur = false;
    let statusAudio = "siap"; // siap | loading | playing | paused | buffering | finished | error | disposed
    let generasi = 0;
    let sedangPreUnlock = false;
    let menungguBuffer = false;
    let timerBuffer = 0;
    let lastCurrentTimeMs = 0;

    // Anchor playback aktif untuk memetakan event.timeStamp ke clock media tanpa tergantung callback render.
    const anchor = {
      valid: false,
      mediaTimeMs: 0,
      monotonicTimeMs: 0,
      rate: 1
    };

    function bersihkanTimerBuffer() {
      if (timerBuffer) {
        clearTimer(timerBuffer);
        timerBuffer = 0;
      }
    }

    function segarkanAnchor() {
      const mediaMs = waktuLaguMentahMs();
      anchor.mediaTimeMs = mediaMs;
      anchor.monotonicTimeMs = nowFn();
      anchor.rate = Number.isFinite(audio.playbackRate) && audio.playbackRate > 0 ? audio.playbackRate : 1;
      anchor.valid = !hancur && !audio.paused && !audio.ended && !menungguBuffer;
      lastCurrentTimeMs = mediaMs;
    }

    function batalkanAnchor() {
      anchor.valid = false;
    }

    function waktuLaguMentahMs() {
      return Number.isFinite(audio.currentTime) && audio.currentTime >= 0 ? audio.currentTime * 1000 : 0;
    }

    function waktuLaguMs() {
      const mediaMs = waktuLaguMentahMs();
      if (!hancur && !audio.paused && !audio.ended && !menungguBuffer) {
        // Jika clock media maju nyata, segarkan anchor agar tetap akurat setelah drift kecil.
        if (mediaMs !== lastCurrentTimeMs) {
          segarkanAnchor();
        }
      }
      return mediaMs;
    }

    function petakanWaktuEvent(eventTimeStamp) {
      const mediaSekarangMs = waktuLaguMs();
      if (!anchor.valid) {
        return { songTimeMs: mediaSekarangMs, waktuLaguSekarangMs: mediaSekarangMs, sumber: "fallback_anchor" };
      }
      const norm = normalisasiWaktuEvent(eventTimeStamp, nowFn(), Date.now());
      if (!norm.ok) {
        return { songTimeMs: mediaSekarangMs, waktuLaguSekarangMs: mediaSekarangMs, sumber: "fallback_timestamp" };
      }
      const deltaMonotonik = norm.waktuMs - anchor.monotonicTimeMs;
      const estimasiMs = anchor.mediaTimeMs + deltaMonotonik * anchor.rate;
      // Validasi kewajaran terhadap clock media aktual agar timestamp kacau tidak memalsukan judgment.
      if (!Number.isFinite(estimasiMs) || Math.abs(estimasiMs - mediaSekarangMs) > 1000) {
        return { songTimeMs: mediaSekarangMs, waktuLaguSekarangMs: mediaSekarangMs, sumber: "fallback_batas" };
      }
      return {
        songTimeMs: Math.max(0, estimasiMs),
        waktuLaguSekarangMs: mediaSekarangMs,
        sumber: norm.sumber
      };
    }

    function onEnded() {
      if (hancur || sedangPreUnlock || (statusAudio !== "playing" && statusAudio !== "buffering")) return;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      batalkanAnchor();
      statusAudio = "finished";
      if (callbacks.onEnded) callbacks.onEnded(durasiMs(), generasi);
    }

    function onError() {
      if (hancur || statusAudio === "disposed" || statusAudio === "finished") return;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      sedangPreUnlock = false;
      batalkanAnchor();
      statusAudio = "error";
      if (callbacks.onError) {
        callbacks.onError("audio_error", "Audio gagal dimuat atau diputar.", generasi);
      }
    }

    function onStalled() {
      if (hancur || sedangPreUnlock || statusAudio !== "playing") return;
      // Stalled saja tidak dianggap audio berhenti jika clock media masih maju.
      if (callbacks.onStalled) callbacks.onStalled(generasi);
    }

    function onWaiting() {
      if (hancur || sedangPreUnlock || audio.paused || audio.ended || statusAudio !== "playing") return;
      menungguBuffer = true;
      statusAudio = "buffering";
      batalkanAnchor();
      bersihkanTimerBuffer();
      const genSaatIni = generasi;
      timerBuffer = setTimer(() => {
        timerBuffer = 0;
        if (hancur || genSaatIni !== generasi || !menungguBuffer || statusAudio !== "buffering") return;
        statusAudio = "error";
        if (callbacks.onError) {
          callbacks.onError("buffering_timeout", "Audio terlalu lama memuat. Coba ulang teknis.", genSaatIni);
        }
      }, timeoutBufferingMs);
      if (callbacks.onWaiting) callbacks.onWaiting(genSaatIni);
    }

    function onPlaying() {
      // Abaikan event playing stale setelah jeda/disposal/error atau selama pre-unlock muted.
      if (hancur || sedangPreUnlock || audio.paused || audio.ended) return;
      if (statusAudio !== "playing" && statusAudio !== "buffering" && statusAudio !== "loading") return;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      statusAudio = "playing";
      segarkanAnchor();
      if (callbacks.onPlaying) callbacks.onPlaying(generasi);
    }

    function onSeeked() {
      if (hancur || sedangPreUnlock || statusAudio !== "playing") return;
      if (!audio.paused && !audio.ended && !menungguBuffer) segarkanAnchor();
    }

    function onRateChange() {
      if (hancur || sedangPreUnlock || statusAudio !== "playing") return;
      if (!audio.paused && !audio.ended && !menungguBuffer) segarkanAnchor();
    }

    function onLoadedMetadata() {
      if (!hancur && callbacks.onReady) callbacks.onReady(durasiMs(), generasi);
    }

    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.addEventListener("stalled", onStalled);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("seeked", onSeeked);
    audio.addEventListener("ratechange", onRateChange);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);

    function durasiMs() {
      return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 0;
    }

    function aturWaktuDetik(detik) {
      if (!Number.isFinite(detik) || detik < 0) return;
      try {
        audio.currentTime = detik;
        lastCurrentTimeMs = detik * 1000;
        if (anchor.valid) segarkanAnchor();
      } catch {
        // Seek bisa ditolak sebelum metadata siap; akan dicoba ulang saat play.
      }
    }

    // Siapkan audio dari gesture pemain dalam kondisi muted agar tidak membocorkan fragmen suara sebelum countdown selesai.
    function preUnlockDariGesture(mulaiDetik) {
      if (hancur) return Promise.resolve({ ok: false, generasi });
      const gen = ++generasi;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      sedangPreUnlock = true;
      statusAudio = "loading";
      batalkanAnchor();
      if (Number.isFinite(mulaiDetik) && mulaiDetik >= 0) {
        aturWaktuDetik(mulaiDetik);
      }
      audio.muted = true;
      try {
        const hasil = audio.play();
        if (hasil && typeof hasil.then === "function") {
          return hasil.then(() => {
            // Generation lama dilarang melakukan side effect apa pun (termasuk audio.muted/pause/status).
            if (hancur || gen !== generasi) {
              return { ok: false, stale: true, generasi: gen };
            }
            sedangPreUnlock = false;
            audio.pause();
            if (Number.isFinite(mulaiDetik) && mulaiDetik >= 0) aturWaktuDetik(mulaiDetik);
            audio.muted = false;
            statusAudio = "paused";
            return { ok: true, generasi: gen };
          }).catch(() => {
            if (hancur || gen !== generasi) {
              return { ok: false, stale: true, generasi: gen };
            }
            sedangPreUnlock = false;
            audio.muted = false;
            statusAudio = "error";
            if (callbacks.onError) {
              callbacks.onError("play_ditolak", "Pemutaran audio ditolak peramban. Ketuk tombol untuk mulai.", gen);
            }
            return { ok: false, generasi: gen };
          });
        }
        sedangPreUnlock = false;
        audio.pause();
        if (Number.isFinite(mulaiDetik) && mulaiDetik >= 0) aturWaktuDetik(mulaiDetik);
        audio.muted = false;
        statusAudio = "paused";
        return Promise.resolve({ ok: true, generasi: gen });
      } catch {
        sedangPreUnlock = false;
        audio.muted = false;
        statusAudio = "error";
        if (callbacks.onError) {
          callbacks.onError("play_ditolak", "Pemutaran audio gagal dimulai.", gen);
        }
        return Promise.resolve({ ok: false, generasi: gen });
      }
    }

    function mulaiDariGesture(mulaiDetik) {
      if (hancur) return Promise.resolve(false);
      const gen = ++generasi;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      sedangPreUnlock = false;
      statusAudio = "loading";
      batalkanAnchor();
      audio.muted = false;
      if (Number.isFinite(mulaiDetik) && mulaiDetik >= 0) {
        aturWaktuDetik(mulaiDetik);
      }
      try {
        const hasil = audio.play();
        if (hasil && typeof hasil.then === "function") {
          return hasil.then(() => {
            // Generation lama dilarang melakukan side effect terhadap playback generation aktif.
            if (hancur || gen !== generasi) {
              return false;
            }
            if (audio.paused || audio.ended) {
              statusAudio = audio.ended ? "finished" : "paused";
              batalkanAnchor();
              return false;
            }
            statusAudio = "playing";
            segarkanAnchor();
            return true;
          }).catch(() => {
            if (hancur || gen !== generasi) {
              return false;
            }
            statusAudio = "error";
            batalkanAnchor();
            if (callbacks.onError) {
              callbacks.onError("play_ditolak", "Pemutaran audio ditolak peramban. Ketuk tombol untuk mulai.", gen);
            }
            return false;
          });
        }
        if (audio.paused || audio.ended) {
          statusAudio = audio.ended ? "finished" : "paused";
          batalkanAnchor();
          return Promise.resolve(false);
        }
        statusAudio = "playing";
        segarkanAnchor();
        return Promise.resolve(true);
      } catch {
        statusAudio = "error";
        batalkanAnchor();
        if (callbacks.onError) {
          callbacks.onError("play_ditolak", "Pemutaran audio gagal dimulai.", gen);
        }
        return Promise.resolve(false);
      }
    }

    function jeda() {
      if (hancur) return;
      generasi++;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      if (sedangPreUnlock) {
        sedangPreUnlock = false;
        audio.muted = false;
      }
      batalkanAnchor();
      audio.pause();
      if (statusAudio !== "finished" && statusAudio !== "error") {
        statusAudio = "paused";
      }
    }

    function lanjutDariGesture() {
      return mulaiDariGesture();
    }

    function aturVolume(persen) {
      if (hancur || !Number.isFinite(persen)) return;
      audio.volume = Math.max(0, Math.min(1, persen / 100));
    }

    function sedangBerjalan() {
      return !hancur && !sedangPreUnlock && !audio.paused && !audio.ended && !menungguBuffer && statusAudio === "playing";
    }

    function hancurkan() {
      if (hancur) return;
      hancur = true;
      generasi++;
      bersihkanTimerBuffer();
      menungguBuffer = false;
      sedangPreUnlock = false;
      batalkanAnchor();
      statusAudio = "disposed";
      audio.muted = false;
      audio.pause();
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("stalled", onStalled);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("seeked", onSeeked);
      audio.removeEventListener("ratechange", onRateChange);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeAttribute("src");
      try {
        audio.load();
      } catch {
        // Abaikan jika browser tidak mengizinkan reset load.
      }
    }

    return {
      preUnlockDariGesture,
      mulaiDariGesture,
      lanjutDariGesture,
      jeda,
      aturWaktuDetik,
      aturVolume,
      waktuLaguMs,
      petakanWaktuEvent,
      durasiMs,
      sedangBerjalan,
      status: () => statusAudio,
      generasi: () => generasi,
      hancurkan
    };
  }

  function pasangInput(opsi = {}) {
    const targetKey = opsi.targetKey ?? window;
    const dokumen = opsi.dokumen ?? document;
    const tombolLane = opsi.tombolLane ?? [];
    const petaTombol = new Map((opsi.tombolKode ?? config.rhythm.tombolLane).map((kode, lane) => [kode, lane]));

    let aktif = true;
    const kunciAktif = new Set();
    const pointerAktif = new Map(); // pointerId -> lane
    const hitunganLane = Array(config.rhythm.jumlahLane).fill(0);

    function aktifkanLane(lane, sumber, timeStamp) {
      if (!aktif) return;
      const sebelum = hitunganLane[lane];
      hitunganLane[lane]++;
      // Hanya transisi 0 -> 1 pada lane yang memicu input baru (mencegah ghost ganda multi-device saat lane masih ditahan).
      if (sebelum === 0 && opsi.onTekan) {
        opsi.onTekan(lane, sumber, timeStamp);
      }
    }

    function nonaktifkanLane(lane) {
      if (hitunganLane[lane] > 0) hitunganLane[lane]--;
      if (hitunganLane[lane] === 0 && opsi.onLepas) opsi.onLepas(lane);
    }

    function lepasSemuaLane() {
      kunciAktif.clear();
      pointerAktif.clear();
      for (let lane = 0; lane < hitunganLane.length; lane++) {
        if (hitunganLane[lane] > 0) {
          hitunganLane[lane] = 0;
          if (opsi.onLepas) opsi.onLepas(lane);
        }
      }
    }

    function onKeyDown(event) {
      if (!aktif) return;
      if (event.code === "Escape") {
        if (!event.repeat && opsi.onPause) opsi.onPause();
        return;
      }
      const lane = petaTombol.get(event.code);
      if (lane === undefined) return;
      if (event.repeat || kunciAktif.has(event.code)) return;
      kunciAktif.add(event.code);
      aktifkanLane(lane, "keyboard", event.timeStamp);
    }

    function onKeyUp(event) {
      if (!aktif) return;
      const lane = petaTombol.get(event.code);
      if (lane === undefined || !kunciAktif.has(event.code)) return;
      kunciAktif.delete(event.code);
      nonaktifkanLane(lane);
    }

    function onBlur() {
      if (!aktif) return;
      lepasSemuaLane();
      if (opsi.onGangguanFokus) opsi.onGangguanFokus("blur");
    }

    function onVisibilityChange() {
      if (!aktif) return;
      if (dokumen.hidden) {
        lepasSemuaLane();
        if (opsi.onGangguanFokus) opsi.onGangguanFokus("hidden");
      }
    }

    const listenerTombol = [];
    tombolLane.forEach((el, lane) => {
      function onPointerDown(event) {
        if (!aktif) return;
        if (event.button !== undefined && event.button !== 0 && event.pointerType === "mouse") return;
        event.preventDefault();
        if (pointerAktif.has(event.pointerId)) return;
        pointerAktif.set(event.pointerId, lane);
        if (typeof el.setPointerCapture === "function") {
          try { el.setPointerCapture(event.pointerId); } catch {}
        }
        aktifkanLane(lane, "pointer", event.timeStamp);
      }

      function lepasPointer(event) {
        const laneTertahan = pointerAktif.get(event.pointerId);
        if (laneTertahan === undefined) return;
        pointerAktif.delete(event.pointerId);
        nonaktifkanLane(laneTertahan);
      }

      el.addEventListener("pointerdown", onPointerDown);
      el.addEventListener("pointerup", lepasPointer);
      el.addEventListener("pointercancel", lepasPointer);
      el.addEventListener("lostpointercapture", lepasPointer);
      listenerTombol.push({ el, onPointerDown, lepasPointer });
    });

    targetKey.addEventListener("keydown", onKeyDown);
    targetKey.addEventListener("keyup", onKeyUp);
    targetKey.addEventListener("blur", onBlur);
    dokumen.addEventListener("visibilitychange", onVisibilityChange);

    function lepas() {
      aktif = false;
      lepasSemuaLane();
      targetKey.removeEventListener("keydown", onKeyDown);
      targetKey.removeEventListener("keyup", onKeyUp);
      targetKey.removeEventListener("blur", onBlur);
      dokumen.removeEventListener("visibilitychange", onVisibilityChange);
      for (const { el, onPointerDown, lepasPointer } of listenerTombol) {
        el.removeEventListener("pointerdown", onPointerDown);
        el.removeEventListener("pointerup", lepasPointer);
        el.removeEventListener("pointercancel", lepasPointer);
        el.removeEventListener("lostpointercapture", lepasPointer);
      }
      listenerTombol.length = 0;
    }

    return { lepas, lepasSemuaLane };
  }

  GAME.RhythmAdapter = {
    normalisasiWaktuEvent,
    labelTombol,
    hitungOffsetKalibrasi,
    buatHitSound,
    buatAudio,
    pasangInput
  };
})();
