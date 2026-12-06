// Modul judgment dan state rhythm murni (tanpa DOM, Canvas, audio, atau timer browser).
(function () {
  "use strict";

  const { config } = GAME;

  function hitungAkurasi(perfect, good, jumlahNot, bobot = config.rhythm.bobotAkurasi) {
    if (!Number.isInteger(jumlahNot) || jumlahNot <= 0) return 0;
    return ((perfect * bobot.perfect + good * bobot.good) / jumlahNot) * 100;
  }

  function periksaChart(dataChart = GAME.rhythmCharts, namaStage) {
    const jumlahLane = config.rhythm.jumlahLane;
    if (!dataChart || typeof dataChart !== "object" || !dataChart.meta || !dataChart.charts) {
      return { ok: false, alasan: "Data chart tidak tersedia atau format tidak valid." };
    }
    const { meta, charts } = dataChart;
    if (meta.schemaVersion !== 1) {
      return { ok: false, alasan: "Versi skema chart tidak didukung: " + meta.schemaVersion };
    }
    if (meta.lanes !== jumlahLane) {
      return { ok: false, alasan: "Jumlah lane chart (" + meta.lanes + ") tidak cocok dengan konfigurasi (" + jumlahLane + ")." };
    }

    const daftarStage = namaStage ? [namaStage] : config.prolog.urutanStage;
    const ringkasan = {};

    for (const stage of daftarStage) {
      const notes = charts[stage];
      if (!Array.isArray(notes) || notes.length === 0) {
        return { ok: false, alasan: "Chart stage " + stage + " kosong atau tidak ditemukan." };
      }

      let prevTime = -1;
      let prevLane = -1;
      const perTimestamp = new Map();

      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (!n || !Number.isInteger(n.timeMs) || n.timeMs < 0) {
          return { ok: false, alasan: stage + " note #" + i + ": timeMs harus integer >= 0." };
        }
        if (!Number.isInteger(n.lane) || n.lane < 0 || n.lane >= jumlahLane) {
          return { ok: false, alasan: stage + " note #" + i + ": lane harus integer 0.." + (jumlahLane - 1) + "." };
        }
        if (n.timeMs < prevTime || (n.timeMs === prevTime && n.lane <= prevLane)) {
          return { ok: false, alasan: stage + " note #" + i + ": urutan (timeMs, lane) tidak menaik atau duplikat." };
        }
        prevTime = n.timeMs;
        prevLane = n.lane;

        const jumlahDiWaktu = (perTimestamp.get(n.timeMs) ?? 0) + 1;
        if (jumlahDiWaktu > 2) {
          return { ok: false, alasan: stage + " note #" + i + ": lebih dari 2 note simultan pada " + n.timeMs + " ms." };
        }
        perTimestamp.set(n.timeMs, jumlahDiWaktu);
      }

      ringkasan[stage] = {
        jumlahNot: notes.length,
        chord: notes.length - perTimestamp.size,
        awalMs: notes[0].timeMs,
        akhirMs: notes[notes.length - 1].timeMs
      };
    }

    return {
      ok: true,
      alasan: "",
      durasiMetaMs: meta.durationMs,
      audio: meta.audio,
      status: meta.status,
      ringkasan
    };
  }

  function buat(opsi = {}) {
    const stage = opsi.stage ?? config.prolog.urutanStage[0];
    const cfgRhythm = opsi.configRhythm ?? config.rhythm;
    const dataSumber = opsi.dataChart ?? GAME.rhythmCharts;

    let daftarMentah;
    let durasiMetaMs = opsi.durasiMs ?? 0;

    if (Array.isArray(opsi.chart)) {
      daftarMentah = opsi.chart;
    } else {
      const cek = periksaChart(dataSumber, stage);
      if (!cek.ok) throw new Error("Chart tidak valid: " + cek.alasan);
      daftarMentah = dataSumber.charts[stage];
      if (!durasiMetaMs) durasiMetaMs = cek.durasiMetaMs;
    }

    const offsetMs = Number.isFinite(opsi.offsetMs) ? opsi.offsetMs : cfgRhythm.offsetDefaultMs;
    const jumlahLane = cfgRhythm.jumlahLane;
    const perLane = Array.from({ length: jumlahLane }, () => []);
    const notes = daftarMentah.map((n, id) => {
      if (!Number.isInteger(n.timeMs) || n.timeMs < 0 || !Number.isInteger(n.lane) || n.lane < 0 || n.lane >= jumlahLane) {
        throw new RangeError("Note tidak valid pada indeks " + id + ".");
      }
      perLane[n.lane].push(id);
      return {
        id,
        timeMs: n.timeMs,
        lane: n.lane,
        status: "menunggu", // menunggu | dinilai | miss
        hasil: null,        // perfect | good | miss | null
        selisihMs: null
      };
    });

    return {
      stage,
      offsetMs,
      durasiMs: durasiMetaMs,
      jumlahLane,
      windowMs: { ...cfgRhythm.windowMs },
      skorCfg: { ...cfgRhythm.skor },
      bobotAkurasi: { ...cfgRhythm.bobotAkurasi },
      notes,
      perLane,
      jumlahNot: notes.length,
      waktuLaguMs: 0,
      waktuEfektifMs: offsetMs,
      status: "siap", // siap | hitung_mundur | bermain | jeda | selesai | gagal_teknis
      perfect: 0,
      good: 0,
      miss: 0,
      terjawab: 0,
      combo: 0,
      maxCombo: 0,
      skor: 0,
      akurasi: 0,
      kursorMiss: 0,
      kursorLane: Array(jumlahLane).fill(0),
      judgmentTerakhir: null
    };
  }

  function aturOffset(state, offsetMs) {
    if (!Number.isFinite(offsetMs)) throw new RangeError("Offset harus berupa angka finite.");
    state.offsetMs = offsetMs;
    state.waktuEfektifMs = state.waktuLaguMs + offsetMs;
    return state.offsetMs;
  }

  function cariBatasBawah(notes, targetMs) {
    let kiri = 0;
    let kanan = notes.length;
    while (kiri < kanan) {
      const tengah = (kiri + kanan) >>> 1;
      if (notes[tengah].timeMs < targetMs) kiri = tengah + 1;
      else kanan = tengah;
    }
    return kiri;
  }

  // Kembalikan rentang [awal, akhir) note pada jendela terlihat agar renderer tidak scan seluruh chart.
  function rentangTerlihat(state, songTimeMs, sebelumMs, sesudahMs) {
    const waktuEfektif = songTimeMs + state.offsetMs;
    const minMs = waktuEfektif - sesudahMs;
    const maksMs = waktuEfektif + sebelumMs;
    const awal = cariBatasBawah(state.notes, minMs);
    let akhir = awal;
    while (akhir < state.notes.length && state.notes[akhir].timeMs <= maksMs) {
      akhir++;
    }
    return { awal, akhir, waktuEfektifMs: waktuEfektif };
  }

  function notTerlihat(state, songTimeMs, sebelumMs, sesudahMs) {
    const { awal, akhir } = rentangTerlihat(state, songTimeMs, sebelumMs, sesudahMs);
    return state.notes.slice(awal, akhir);
  }

  function majukanWaktu(state, songTimeMs) {
    if (!Number.isFinite(songTimeMs)) return { missBaru: [] };
    const waktuAman = Math.max(0, songTimeMs);
    state.waktuLaguMs = waktuAman;
    state.waktuEfektifMs = waktuAman + state.offsetMs;

    const batasMiss = state.windowMs.good;
    const missBaru = [];

    while (state.kursorMiss < state.notes.length) {
      const note = state.notes[state.kursorMiss];
      if (note.status !== "menunggu") {
        state.kursorMiss++;
        continue;
      }
      if (state.waktuEfektifMs - note.timeMs > batasMiss) {
        note.status = "miss";
        note.hasil = "miss";
        note.selisihMs = state.waktuEfektifMs - note.timeMs;
        state.miss++;
        state.terjawab++;
        state.combo = 0;
        state.akurasi = hitungAkurasi(state.perfect, state.good, state.jumlahNot, state.bobotAkurasi);
        state.judgmentTerakhir = {
          id: note.id,
          lane: note.lane,
          hasil: "miss",
          selisihMs: note.selisihMs,
          waktuMs: waktuAman
        };
        missBaru.push(note);
        state.kursorMiss++;
      } else {
        break;
      }
    }

    return { missBaru };
  }

  function tekanLane(state, lane, songTimeMs) {
    if (!Number.isInteger(lane) || lane < 0 || lane >= state.jumlahLane) {
      return { kena: false, hasil: null, lane, waktuMs: songTimeMs };
    }
    if (!Number.isFinite(songTimeMs)) {
      return { kena: false, hasil: null, lane, waktuMs: songTimeMs };
    }

    // Pastikan note yang sudah lewat jendela dinilai miss sebelum mencari target terdekat.
    const { missBaru } = majukanWaktu(state, songTimeMs);
    const waktuEfektif = state.waktuEfektifMs;
    const batasGood = state.windowMs.good;
    const batasPerfect = state.windowMs.perfect;
    const daftarLane = state.perLane[lane];

    // Geser kursor lane melewati note yang sudah dinilai atau miss.
    while (
      state.kursorLane[lane] < daftarLane.length &&
      state.notes[daftarLane[state.kursorLane[lane]]].status !== "menunggu"
    ) {
      state.kursorLane[lane]++;
    }

    let kandidat = null;
    let absTerdekat = Infinity;

    for (let i = state.kursorLane[lane]; i < daftarLane.length; i++) {
      const note = state.notes[daftarLane[i]];
      if (note.status !== "menunggu") continue;

      const selisih = waktuEfektif - note.timeMs;
      const absSelisih = Math.abs(selisih);

      if (note.timeMs > waktuEfektif + batasGood) break;

      if (absSelisih <= batasGood && absSelisih < absTerdekat) {
        absTerdekat = absSelisih;
        kandidat = { note, selisih, absSelisih };
      }
    }

    if (!kandidat) {
      return { kena: false, hasil: null, lane, waktuMs: state.waktuLaguMs, missBaru };
    }

    const { note, selisih, absSelisih } = kandidat;
    const hasil = absSelisih <= batasPerfect ? "perfect" : "good";
    note.status = "dinilai";
    note.hasil = hasil;
    note.selisihMs = selisih;

    if (hasil === "perfect") state.perfect++;
    else state.good++;

    state.terjawab++;
    state.combo++;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    state.skor += state.skorCfg[hasil];
    state.akurasi = hitungAkurasi(state.perfect, state.good, state.jumlahNot, state.bobotAkurasi);
    state.judgmentTerakhir = {
      id: note.id,
      lane,
      hasil,
      selisihMs: selisih,
      waktuMs: state.waktuLaguMs
    };

    return {
      kena: true,
      id: note.id,
      lane,
      hasil,
      selisihMs: selisih,
      waktuMs: state.waktuLaguMs,
      combo: state.combo,
      maxCombo: state.maxCombo,
      skor: state.skor,
      akurasi: state.akurasi,
      missBaru
    };
  }

  function selesaikanLagu(state, durasiAktualMs) {
    const waktuAkhir = Number.isFinite(durasiAktualMs)
      ? Math.max(state.waktuLaguMs, durasiAktualMs)
      : Math.max(state.waktuLaguMs, state.durasiMs);

    // Semua note tersisa yang belum dinilai dianggap miss saat lagu berakhir.
    for (let i = state.kursorMiss; i < state.notes.length; i++) {
      const note = state.notes[i];
      if (note.status !== "menunggu") continue;
      note.status = "miss";
      note.hasil = "miss";
      note.selisihMs = waktuAkhir + state.offsetMs - note.timeMs;
      state.miss++;
      state.terjawab++;
      state.combo = 0;
    }
    state.kursorMiss = state.notes.length;
    state.akurasi = hitungAkurasi(state.perfect, state.good, state.jumlahNot, state.bobotAkurasi);
    state.status = "selesai";

    return {
      stage: state.stage,
      skor: state.skor,
      akurasi: state.akurasi,
      clear: state.akurasi >= config.prolog.ambangClear,
      maxCombo: state.maxCombo,
      perfect: state.perfect,
      good: state.good,
      miss: state.miss,
      jumlahNot: state.jumlahNot,
      offsetMs: state.offsetMs,
      durasiAktualMs: waktuAkhir
    };
  }

  function ringkasanHud(state) {
    return {
      stage: state.stage,
      status: state.status,
      skor: state.skor,
      combo: state.combo,
      maxCombo: state.maxCombo,
      akurasi: state.akurasi,
      perfect: state.perfect,
      good: state.good,
      miss: state.miss,
      terjawab: state.terjawab,
      jumlahNot: state.jumlahNot,
      judgmentTerakhir: state.judgmentTerakhir ? { ...state.judgmentTerakhir } : null
    };
  }

  GAME.RhythmEngine = {
    hitungAkurasi,
    periksaChart,
    buat,
    aturOffset,
    rentangTerlihat,
    notTerlihat,
    majukanWaktu,
    tekanLane,
    selesaikanLagu,
    ringkasanHud
  };
})();
