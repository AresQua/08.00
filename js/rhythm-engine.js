// Modul judgment dan state rhythm murni (tanpa DOM, Canvas, audio, atau timer browser).
(function () {
  "use strict";

  const { config } = GAME;
  const STATUS_NON_AKTIF = new Set([
    "loading", "hitung_mundur", "jeda", "buffering", "selesai", "abandoned", "gagal_teknis", "disposed"
  ]);

  function hitungAkurasiLive(
    perfect,
    good,
    miss,
    ghost = 0,
    bobot = config.rhythm.bobotAkurasi,
    bobotGhost = config.rhythm.bobotGhost ?? 0.25
  ) {
    const penyebut = perfect + good + miss + bobotGhost * ghost;
    if (!Number.isFinite(penyebut) || penyebut <= 0) return null;
    return ((perfect * bobot.perfect + good * bobot.good) / penyebut) * 100;
  }

  function hitungAkurasiAkhir(
    perfect,
    good,
    jumlahNot,
    ghost = 0,
    bobot = config.rhythm.bobotAkurasi,
    bobotGhost = config.rhythm.bobotGhost ?? 0.25
  ) {
    if (!Number.isInteger(jumlahNot) || jumlahNot <= 0) return 0;
    const penyebut = jumlahNot + bobotGhost * ghost;
    if (!Number.isFinite(penyebut) || penyebut <= 0) return 0;
    return ((perfect * bobot.perfect + good * bobot.good) / penyebut) * 100;
  }

  // Alias kompatibilitas untuk pemanggil lama.
  function hitungAkurasi(perfect, good, jumlahNot, bobot = config.rhythm.bobotAkurasi, ghost = 0) {
    return hitungAkurasiAkhir(perfect, good, jumlahNot, ghost, bobot, config.rhythm.bobotGhost ?? 0.25);
  }

  function tentukanRank(akurasiAkhir, ambangRank = config.rhythm.ambangRank) {
    const daftar = Array.isArray(ambangRank) && ambangRank.length
      ? ambangRank
      : [
          { id: "S", min: 95 },
          { id: "A", min: 85 },
          { id: "B", min: 70 },
          { id: "C", min: 50 },
          { id: "D", min: 0 }
        ];
    for (const item of daftar) {
      if (akurasiAkhir >= item.min) return item.id;
    }
    return daftar[daftar.length - 1].id;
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

    const windowMs = { ...cfgRhythm.windowMs };
    const bobotGhost = Number.isFinite(opsi.bobotGhost) ? opsi.bobotGhost : (cfgRhythm.bobotGhost ?? 0.25);
    const missGraceMs = Number.isFinite(opsi.missGraceMs) ? opsi.missGraceMs : (cfgRhythm.missGraceMs ?? 50);
    const rentangGhost = notes.length > 0
      ? { awalMs: notes[0].timeMs - windowMs.good, akhirMs: notes[notes.length - 1].timeMs + windowMs.good }
      : null;

    return {
      stage,
      offsetMs,
      durasiMs: durasiMetaMs,
      jumlahLane,
      windowMs,
      skorCfg: { ...cfgRhythm.skor },
      bobotAkurasi: { ...cfgRhythm.bobotAkurasi },
      bobotGhost,
      missGraceMs,
      ambangRank: cfgRhythm.ambangRank ? cfgRhythm.ambangRank.map((r) => ({ ...r })) : undefined,
      rentangGhost,
      notes,
      perLane,
      jumlahNot: notes.length,
      waktuLaguMs: 0,
      waktuEfektifMs: offsetMs,
      status: "siap", // siap | loading | hitung_mundur | bermain | jeda | buffering | selesai | abandoned | gagal_teknis | disposed
      perfect: 0,
      good: 0,
      miss: 0,
      ghost: 0,
      terlambatGrace: 0,
      terjawab: 0,
      combo: 0,
      maxCombo: 0,
      skor: 0,
      akurasiLive: null,
      akurasiAkhir: 0,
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

  function perbaruiAkurasiState(state) {
    state.akurasiLive = hitungAkurasiLive(
      state.perfect, state.good, state.miss, state.ghost, state.bobotAkurasi, state.bobotGhost
    );
    state.akurasiAkhir = hitungAkurasiAkhir(
      state.perfect, state.good, state.jumlahNot, state.ghost, state.bobotAkurasi, state.bobotGhost
    );
    state.akurasi = state.akurasiAkhir;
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

  // Kembalikan rentang [awal, akhir) note pada jendela terlihat (mendukung songTimeMs negatif saat pre-roll).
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

  function majukanWaktu(state, songTimeMs, opsi = {}) {
    if (!Number.isFinite(songTimeMs)) return { missBaru: [] };
    state.waktuLaguMs = songTimeMs;
    state.waktuEfektifMs = songTimeMs + state.offsetMs;

    // Tidak ada miss yang dikomit saat pre-roll negatif atau saat state tidak aktif bermain.
    if (songTimeMs < 0 || (STATUS_NON_AKTIF.has(state.status) && !opsi.paksa)) {
      return { missBaru: [] };
    }

    // missGraceMs hanya menunda finalisasi Miss, tidak memperluas window Perfect/Good.
    const grace = Number.isFinite(opsi.missGraceMs) ? Math.max(0, opsi.missGraceMs) : state.missGraceMs;
    const batasFinalisasiMiss = state.windowMs.good + grace;
    const missBaru = [];

    while (state.kursorMiss < state.notes.length) {
      const note = state.notes[state.kursorMiss];
      if (note.status !== "menunggu") {
        state.kursorMiss++;
        continue;
      }
      if (state.waktuEfektifMs - note.timeMs > batasFinalisasiMiss) {
        note.status = "miss";
        note.hasil = "miss";
        note.selisihMs = state.waktuEfektifMs - note.timeMs;
        state.miss++;
        state.terjawab++;
        state.combo = 0;
        perbaruiAkurasiState(state);
        state.judgmentTerakhir = {
          id: note.id,
          lane: note.lane,
          hasil: "miss",
          selisihMs: note.selisihMs,
          waktuMs: songTimeMs
        };
        missBaru.push(note);
        state.kursorMiss++;
      } else {
        break;
      }
    }

    return { missBaru };
  }

  function tekanLane(state, lane, songTimeMs, opsi = {}) {
    if (!Number.isInteger(lane) || lane < 0 || lane >= state.jumlahLane) {
      return { kena: false, ghost: false, hasil: null, lane, waktuMs: songTimeMs };
    }
    if (!Number.isFinite(songTimeMs)) {
      return { kena: false, ghost: false, hasil: null, lane, waktuMs: songTimeMs };
    }

    // Larang judgment maupun ghost tap saat pre-roll negatif atau pada state non-playing.
    if (songTimeMs < 0 || STATUS_NON_AKTIF.has(state.status)) {
      return { kena: false, ghost: false, hasil: null, lane, waktuMs: songTimeMs, diabaikan: true };
    }

    const waktuLaguSekarang = Number.isFinite(opsi.waktuLaguMs) ? opsi.waktuLaguMs : songTimeMs;
    const { missBaru } = majukanWaktu(state, Math.max(state.waktuLaguMs, waktuLaguSekarang));

    // Judgment selalu dihitung dari timestamp input aktual (waktuEventEfektif), bukan waktu render.
    const waktuEventEfektif = songTimeMs + state.offsetMs;
    const batasGood = state.windowMs.good;
    const batasPerfect = state.windowMs.perfect;
    const daftarLane = state.perLane[lane];

    // Geser kursor lane melewati note yang sudah dinilai atau dikomit miss terlebih dahulu.
    while (
      state.kursorLane[lane] < daftarLane.length &&
      state.notes[daftarLane[state.kursorLane[lane]]].status !== "menunggu"
    ) {
      state.kursorLane[lane]++;
    }

    // Cek apakah event datang melewati grace saat note target sudah terlanjur dikomit miss (tidak rollback!).
    const keterlambatanMs = waktuLaguSekarang - songTimeMs;
    if (keterlambatanMs > state.missGraceMs) {
      for (let i = Math.min(state.kursorLane[lane], daftarLane.length) - 1; i >= 0; i--) {
        const noteLama = state.notes[daftarLane[i]];
        if (waktuEventEfektif - noteLama.timeMs > batasGood) break;
        if (noteLama.status === "miss" && Math.abs(waktuEventEfektif - noteLama.timeMs) <= batasGood) {
          state.terlambatGrace++;
          return {
            kena: false,
            ghost: false,
            terlambatGrace: true,
            hasil: null,
            lane,
            waktuMs: songTimeMs,
            missBaru
          };
        }
      }
    }

    let kandidat = null;
    let absTerdekat = Infinity;

    for (let i = state.kursorLane[lane]; i < daftarLane.length; i++) {
      const note = state.notes[daftarLane[i]];
      if (note.status !== "menunggu") continue;

      const selisih = waktuEventEfektif - note.timeMs;
      const absSelisih = Math.abs(selisih);

      if (note.timeMs > waktuEventEfektif + batasGood) break;

      // Batas inklusif <= batasGood; tie-breaking (<) otomatis memilih note lebih awal.
      if (absSelisih <= batasGood && absSelisih < absTerdekat) {
        absTerdekat = absSelisih;
        kandidat = { note, selisih, absSelisih };
      }
    }

    if (!kandidat) {
      // Ghost tap hanya dihitung dalam rentang [notePertama - goodWindow, noteTerakhir + goodWindow].
      const dalamRentang = state.rentangGhost
        && waktuEventEfektif >= state.rentangGhost.awalMs
        && waktuEventEfektif <= state.rentangGhost.akhirMs;

      if (dalamRentang) {
        state.ghost++;
        state.combo = 0;
        perbaruiAkurasiState(state);
        state.judgmentTerakhir = {
          id: "ghost:" + state.ghost,
          lane,
          hasil: "ghost",
          selisihMs: null,
          waktuMs: songTimeMs
        };
        return {
          kena: false,
          ghost: true,
          hasil: "ghost",
          lane,
          waktuMs: songTimeMs,
          combo: state.combo,
          skor: state.skor,
          akurasiLive: state.akurasiLive,
          akurasiAkhir: state.akurasiAkhir,
          missBaru
        };
      }

      return { kena: false, ghost: false, hasil: null, lane, waktuMs: songTimeMs, missBaru };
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
    perbaruiAkurasiState(state);
    state.judgmentTerakhir = {
      id: note.id,
      lane,
      hasil,
      selisihMs: selisih,
      waktuMs: songTimeMs
    };

    return {
      kena: true,
      ghost: false,
      id: note.id,
      lane,
      hasil,
      selisihMs: selisih,
      waktuMs: songTimeMs,
      combo: state.combo,
      maxCombo: state.maxCombo,
      skor: state.skor,
      akurasiLive: state.akurasiLive,
      akurasiAkhir: state.akurasiAkhir,
      akurasi: state.akurasiAkhir,
      missBaru
    };
  }

  function finalisasi(state, durasiAktualMs, outcome) {
    const waktuAkhir = Number.isFinite(durasiAktualMs)
      ? Math.max(Math.max(0, state.waktuLaguMs), durasiAktualMs)
      : Math.max(Math.max(0, state.waktuLaguMs), state.durasiMs);

    // Seluruh note tersisa yang belum dinilai dihitung sebagai miss saat selesai atau abandon.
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
    perbaruiAkurasiState(state);

    const isCompleted = outcome === "completed";
    state.status = isCompleted ? "selesai" : "abandoned";

    const akurasiAkhir = state.akurasiAkhir;
    const clear = isCompleted && akurasiAkhir >= config.prolog.ambangClear;
    const fullCombo = isCompleted && state.miss === 0 && state.ghost === 0 && (state.perfect + state.good === state.jumlahNot);
    const rank = tentukanRank(akurasiAkhir, state.ambangRank);

    return {
      outcome,
      stage: state.stage,
      skor: state.skor,
      akurasi: akurasiAkhir,
      akurasiAkhir,
      akurasiLive: state.akurasiLive,
      clear,
      rank,
      fullCombo,
      maxCombo: state.maxCombo,
      perfect: state.perfect,
      good: state.good,
      miss: state.miss,
      ghost: state.ghost,
      terlambatGrace: state.terlambatGrace,
      jumlahNot: state.jumlahNot,
      offsetMs: state.offsetMs,
      durasiAktualMs: waktuAkhir
    };
  }

  function selesaikanLagu(state, durasiAktualMs) {
    return finalisasi(state, durasiAktualMs, "completed");
  }

  function batalkanLagu(state, durasiAktualMs) {
    return finalisasi(state, durasiAktualMs, "abandoned");
  }

  function ringkasanHud(state) {
    return {
      stage: state.stage,
      status: state.status,
      skor: state.skor,
      combo: state.combo,
      maxCombo: state.maxCombo,
      akurasiLive: state.akurasiLive,
      akurasiAkhir: state.akurasiAkhir,
      akurasi: state.akurasiLive ?? 0,
      perfect: state.perfect,
      good: state.good,
      miss: state.miss,
      ghost: state.ghost,
      terjawab: state.terjawab,
      jumlahNot: state.jumlahNot,
      judgmentTerakhir: state.judgmentTerakhir ? { ...state.judgmentTerakhir } : null
    };
  }

  GAME.RhythmEngine = {
    hitungAkurasi,
    hitungAkurasiLive,
    hitungAkurasiAkhir,
    tentukanRank,
    periksaChart,
    buat,
    aturOffset,
    rentangTerlihat,
    notTerlihat,
    majukanWaktu,
    tekanLane,
    selesaikanLagu,
    batalkanLagu,
    ringkasanHud
  };
})();
