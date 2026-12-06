(function () {
  "use strict";

  const kunci = "jam-8-tepat.koleksi";
  const ditemukan = new Set();
  let seedTerakhir = null;
  let seedBelumTersimpan = false;
  let encoreTerbuka = false;
  let preferensi = null;

  function cfgRhythm() {
    return GAME.config?.rhythm ?? {};
  }

  function preferensiDefault() {
    const def = cfgRhythm().preferensiDefault ?? {};
    return {
      versi: cfgRhythm().preferensiVersi ?? 1,
      approachMs: def.approachMs ?? 1100,
      posisiReceptor: def.posisiReceptor ?? "standar",
      offsetMs: def.offsetMs ?? 0,
      volumeMusik: def.volumeMusik ?? 100,
      volumeHit: def.volumeHit ?? 0,
      efekVisual: def.efekVisual ?? "low",
      tampilEarlyLate: def.tampilEarlyLate !== false,
      getaran: Boolean(def.getaran),
      lebarDesktop: def.lebarDesktop ?? "standar",
      tombolLane: Array.isArray(def.tombolLane) ? [...def.tombolLane] : ["KeyD", "KeyF", "KeyJ", "KeyK"]
    };
  }

  function clampStep(nilai, min, maks, step, cadangan) {
    if (typeof nilai !== "number" || !Number.isFinite(nilai)) return cadangan;
    const clamped = Math.max(min, Math.min(maks, nilai));
    return step > 0 ? Math.round(clamped / step) * step : Math.round(clamped);
  }

  function validasiTombolLane(calon, cadangan) {
    const r = cfgRhythm();
    const jumlah = r.jumlahLane ?? 4;
    const terlarang = new Set(r.tombolTerlarang ?? ["Escape", "Tab", "Enter", "Space"]);
    if (!Array.isArray(calon) || calon.length !== jumlah) return [...cadangan];
    const unik = new Set();
    for (const kode of calon) {
      if (typeof kode !== "string" || !kode.trim() || terlarang.has(kode) || unik.has(kode)) {
        return [...cadangan];
      }
      unik.add(kode);
    }
    return [...calon];
  }

  function validasiPreferensi(mentah) {
    const def = preferensiDefault();
    if (!mentah || typeof mentah !== "object" || Array.isArray(mentah)) return def;

    const r = cfgRhythm();
    const shiftMap = r.shiftReceptorPx ?? { atas: -12, standar: 0, bawah: 12 };
    const posisiSah = Object.hasOwn(shiftMap, mentah.posisiReceptor) ? mentah.posisiReceptor : def.posisiReceptor;
    const efekSah = ["off", "low", "full"].includes(mentah.efekVisual) ? mentah.efekVisual : def.efekVisual;
    const lebarSah = ["standar", "lebar"].includes(mentah.lebarDesktop) ? mentah.lebarDesktop : def.lebarDesktop;

    return {
      versi: def.versi,
      approachMs: clampStep(
        mentah.approachMs,
        r.approachMinMs ?? 500,
        r.approachMaksMs ?? 1800,
        r.approachStepMs ?? 50,
        def.approachMs
      ),
      posisiReceptor: posisiSah,
      offsetMs: clampStep(
        mentah.offsetMs,
        r.offsetMinMs ?? -200,
        r.offsetMaksMs ?? 200,
        r.offsetStepMs ?? 5,
        def.offsetMs
      ),
      volumeMusik: clampStep(mentah.volumeMusik, 0, 100, 1, def.volumeMusik),
      volumeHit: clampStep(mentah.volumeHit, 0, 100, 1, def.volumeHit),
      efekVisual: efekSah,
      tampilEarlyLate: typeof mentah.tampilEarlyLate === "boolean" ? mentah.tampilEarlyLate : def.tampilEarlyLate,
      getaran: typeof mentah.getaran === "boolean" ? mentah.getaran : def.getaran,
      lebarDesktop: lebarSah,
      tombolLane: validasiTombolLane(mentah.tombolLane, def.tombolLane)
    };
  }

  function simpanKeStorage() {
    try {
      window.localStorage.setItem(kunci, JSON.stringify({
        ending: [...ditemukan],
        seedTerakhir,
        encoreTerbuka,
        preferensi: preferensi ?? preferensiDefault()
      }));
      seedBelumTersimpan = false;
    } catch {
      // Permainan tetap berjalan jika penyimpanan ditolak.
    }
  }

  function muat() {
    try {
      const data = JSON.parse(window.localStorage.getItem(kunci));
      if (Array.isArray(data?.ending)) {
        for (const id of data.ending) {
          if (Object.hasOwn(GAME.ending, id)) ditemukan.add(id);
        }
      }
      if (!seedBelumTersimpan && Number.isInteger(data?.seedTerakhir) && data.seedTerakhir === (data.seedTerakhir >>> 0)) {
        seedTerakhir = data.seedTerakhir;
      }
      if (data?.encoreTerbuka === true) {
        encoreTerbuka = true;
      }
      if (preferensi === null && data?.preferensi && typeof data.preferensi === "object") {
        preferensi = validasiPreferensi(data.preferensi);
      }
    } catch {
      // Koleksi dan preferensi dalam memori tetap tersedia.
    }
    if (preferensi === null) preferensi = preferensiDefault();
  }

  function rekam(state) {
    muat();
    seedTerakhir = state.seed;
    seedBelumTersimpan = true;
    if (Object.hasOwn(GAME.ending, state.akhir)) ditemukan.add(state.akhir);
    if (state.prolog?.extremeClear === true) encoreTerbuka = true;
    simpanKeStorage();
  }

  function bukaEncore() {
    muat();
    if (encoreTerbuka) return;
    encoreTerbuka = true;
    simpanKeStorage();
  }

  function baca() {
    muat();
    return { ending: [...ditemukan], seedTerakhir, encoreTerbuka };
  }

  function bacaPreferensi() {
    muat();
    return { ...preferensi, tombolLane: [...preferensi.tombolLane] };
  }

  function simpanPreferensi(parsial = {}) {
    muat();
    const gabungan = { ...preferensi, ...parsial };
    preferensi = validasiPreferensi(gabungan);
    simpanKeStorage();
    return bacaPreferensi();
  }

  function resetPreferensi() {
    muat();
    preferensi = preferensiDefault();
    simpanKeStorage();
    return bacaPreferensi();
  }

  GAME.Penyimpanan = {
    baca,
    rekam,
    bukaEncore,
    preferensiDefault,
    validasiPreferensi,
    bacaPreferensi,
    simpanPreferensi,
    resetPreferensi
  };
})();
