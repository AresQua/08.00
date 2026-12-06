// Adapter audio (HTMLAudioElement default file://) dan input keyboard/pointer multitouch.
(function () {
  "use strict";

  const { config } = GAME;

  function buatAudio(src, callbacks = {}) {
    const audio = new Audio();
    audio.preload = "auto";
    audio.src = src;

    let hancur = false;
    let menungguBuffer = false;

    function onEnded() {
      if (!hancur && callbacks.onEnded) callbacks.onEnded(durasiMs());
    }

    function onError() {
      if (!hancur && callbacks.onError) {
        callbacks.onError("audio_error", "Audio gagal dimuat atau diputar.");
      }
    }

    function onStalled() {
      if (hancur) return;
      menungguBuffer = true;
      if (callbacks.onStalled) callbacks.onStalled();
    }

    function onWaiting() {
      if (hancur) return;
      menungguBuffer = true;
      if (callbacks.onWaiting) callbacks.onWaiting();
    }

    function onPlaying() {
      if (hancur) return;
      menungguBuffer = false;
      if (callbacks.onPlaying) callbacks.onPlaying();
    }

    function onLoadedMetadata() {
      if (!hancur && callbacks.onReady) callbacks.onReady(durasiMs());
    }

    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.addEventListener("stalled", onStalled);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);

    function durasiMs() {
      return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 0;
    }

    function waktuLaguMs() {
      return Number.isFinite(audio.currentTime) && audio.currentTime >= 0 ? audio.currentTime * 1000 : 0;
    }

    function aturWaktuDetik(detik) {
      if (!Number.isFinite(detik) || detik < 0) return;
      try {
        audio.currentTime = detik;
      } catch {
        // Seek bisa ditolak sebelum metadata siap; akan dicoba ulang saat play.
      }
    }

    function mulaiDariGesture(mulaiDetik) {
      if (hancur) return Promise.resolve(false);
      if (Number.isFinite(mulaiDetik) && mulaiDetik >= 0) {
        aturWaktuDetik(mulaiDetik);
      }
      try {
        const hasil = audio.play();
        if (hasil && typeof hasil.then === "function") {
          return hasil.then(() => true).catch((err) => {
            if (!hancur && callbacks.onError) {
              callbacks.onError("play_ditolak", "Pemutaran audio ditolak peramban. Ketuk tombol ulang teknis.");
            }
            return false;
          });
        }
        return Promise.resolve(true);
      } catch {
        if (!hancur && callbacks.onError) {
          callbacks.onError("play_ditolak", "Pemutaran audio gagal dimulai.");
        }
        return Promise.resolve(false);
      }
    }

    function jeda() {
      if (!hancur) audio.pause();
    }

    function lanjutDariGesture() {
      return mulaiDariGesture();
    }

    function sedangBerjalan() {
      return !hancur && !audio.paused && !audio.ended && !menungguBuffer;
    }

    function hancurkan() {
      if (hancur) return;
      hancur = true;
      audio.pause();
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("stalled", onStalled);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeAttribute("src");
      try {
        audio.load();
      } catch {
        // Abaikan jika browser tidak mengizinkan reset load.
      }
    }

    return {
      mulaiDariGesture,
      lanjutDariGesture,
      jeda,
      aturWaktuDetik,
      waktuLaguMs,
      durasiMs,
      sedangBerjalan,
      hancurkan
    };
  }

  function pasangInput(opsi = {}) {
    const targetKey = opsi.targetKey ?? window;
    const dokumen = opsi.dokumen ?? document;
    const tombolLane = opsi.tombolLane ?? [];
    const petaTombol = new Map((opsi.tombolKode ?? config.rhythm.tombolLane).map((kode, lane) => [kode, lane]));

    const kunciAktif = new Set();
    const pointerAktif = new Map(); // pointerId -> lane
    const hitunganLane = Array(config.rhythm.jumlahLane).fill(0);

    function aktifkanLane(lane, sumber, timeStamp) {
      hitunganLane[lane]++;
      if (opsi.onTekan) opsi.onTekan(lane, sumber, timeStamp);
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
      if (event.code === "Escape") {
        if (!event.repeat && opsi.onPause) opsi.onPause();
        return;
      }
      const lane = petaTombol.get(event.code);
      if (lane === undefined) return;
      // Abaikan keyboard repeat agar satu tahanan tidak memicu judgment ganda.
      if (event.repeat || kunciAktif.has(event.code)) return;
      kunciAktif.add(event.code);
      aktifkanLane(lane, "keyboard", event.timeStamp);
    }

    function onKeyUp(event) {
      const lane = petaTombol.get(event.code);
      if (lane === undefined || !kunciAktif.has(event.code)) return;
      kunciAktif.delete(event.code);
      nonaktifkanLane(lane);
    }

    function onBlur() {
      lepasSemuaLane();
      if (opsi.onGangguanFokus) opsi.onGangguanFokus("blur");
    }

    function onVisibilityChange() {
      if (dokumen.hidden) {
        lepasSemuaLane();
        if (opsi.onGangguanFokus) opsi.onGangguanFokus("hidden");
      }
    }

    const listenerTombol = [];
    tombolLane.forEach((el, lane) => {
      function onPointerDown(event) {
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

  GAME.RhythmAdapter = { buatAudio, pasangInput };
})();
