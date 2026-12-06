// Permanent pure-Node regression suite untuk M17 (Rhythm Core, Ghost, Timestamp/Grace, Lifecycle, Prolog Abandoned/Retry, & Regresi V1.0).
// Jalankan: node tools/cek-rhythm-core.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const root = path.resolve(__dirname, "..");

function buatEventTarget() {
  const map = new Map();
  return {
    addEventListener(jenis, fn) {
      if (!map.has(jenis)) map.set(jenis, new Set());
      map.get(jenis).add(fn);
    },
    removeEventListener(jenis, fn) {
      map.get(jenis)?.delete(fn);
    },
    dispatch(jenis, ev = {}) {
      for (const fn of [...(map.get(jenis) ?? [])]) fn(ev);
    },
    jumlahListener(jenis) {
      return map.get(jenis)?.size ?? 0;
    }
  };
}

function muatKonteks() {
  const audioInstances = [];
  let jamMonotonik = 1000;

  class MockAudio {
    constructor() {
      this._et = buatEventTarget();
      this.src = "";
      this.preload = "";
      this.paused = true;
      this.ended = false;
      this.muted = false;
      this.currentTime = 0;
      this.duration = 151.2;
      this.playbackRate = 1;
      this.rejectPlay = false;
      this.deferPlay = false;
      this._pendingResolvers = [];
      audioInstances.push(this);
    }
    addEventListener(j, fn) { this._et.addEventListener(j, fn); }
    removeEventListener(j, fn) { this._et.removeEventListener(j, fn); }
    dispatch(j, ev) { this._et.dispatch(j, ev); }
    jumlahListener(j) { return this._et.jumlahListener(j); }
    play() {
      if (this.rejectPlay) return Promise.reject(new Error("NotAllowedError"));
      if (this.deferPlay) {
        return new Promise((resolve, reject) => {
          this._pendingResolvers.push({
            resolve: (ubahPaused = true) => {
              if (ubahPaused) this.paused = false;
              resolve();
            },
            reject: (err = new Error("AbortError")) => reject(err)
          });
        });
      }
      this.paused = false;
      if (!this.muted) this.dispatch("playing");
      return Promise.resolve();
    }
    resolvePending(indeks = 0, ubahPaused = true) {
      const item = this._pendingResolvers[indeks];
      if (!item) throw new Error("Pending play tidak ditemukan pada indeks " + indeks);
      item.resolve(ubahPaused);
    }
    rejectPending(indeks = 0, err) {
      const item = this._pendingResolvers[indeks];
      if (!item) throw new Error("Pending play tidak ditemukan pada indeks " + indeks);
      item.reject(err);
    }
    flushPlay() {
      const list = this._pendingResolvers.splice(0);
      for (const item of list) item.resolve(false);
    }
    pause() { this.paused = true; }
    removeAttribute(k) { if (k === "src") this.src = ""; }
    load() {}
  }

  const ctx = vm.createContext({
    console: { log() {}, warn() {}, table() {}, assert: console.assert.bind(console) },
    URLSearchParams,
    Audio: MockAudio,
    performance: { now: () => jamMonotonik },
    devicePixelRatio: 1
  });
  ctx.window = ctx;
  ctx.document = buatEventTarget();
  ctx.document.hidden = false;

  const skrip = [
    "data/config.js",
    "data/items.js",
    "data/fase-rumah.js",
    "data/fase-perjalanan.js",
    "data/fase-gerbang.js",
    "data/ending.js",
    "data/rhythm-charts.js",
    "js/rng.js",
    "js/kondisi.js",
    "js/prolog.js",
    "js/engine.js",
    "js/ending.js",
    "js/rhythm-engine.js",
    "js/rhythm-renderer.js",
    "js/rhythm-adapter.js",
    "js/simulasi.js"
  ];
  for (const file of skrip) {
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), ctx, { filename: file });
  }
  return {
    GAME: ctx.GAME,
    ctx,
    audioInstances,
    setJamMonotonik: (ms) => { jamMonotonik = ms; },
    getJamMonotonik: () => jamMonotonik
  };
}

const { GAME, audioInstances, setJamMonotonik } = muatKonteks();
const { RhythmEngine, RhythmAdapter, RhythmRenderer, Prolog, Engine, Simulasi } = GAME;

// 1. Live vs Final Accuracy, Ghost Tap, Rank, & Full Combo
{
  const st = RhythmEngine.buat({ stage: "Normal" });
  st.status = "bermain";
  assert.strictEqual(st.akurasiLive, null, "Sebelum denominator > 0, akurasiLive harus null");

  // 20 Perfect di awal chart Normal (358 note), 0 ghost
  for (let i = 0; i < 20; i++) {
    const n = st.notes[i];
    const r = RhythmEngine.tekanLane(st, n.lane, n.timeMs);
    assert.strictEqual(r.kena, true);
    assert.strictEqual(r.hasil, "perfect");
  }
  assert.strictEqual(st.akurasiLive, 100);

  // Selesaikan tanpa input tersisa -> 20/358*100 = 5.58659217877095%
  const akhir = RhythmEngine.selesaikanLagu(st, st.durasiMs);
  assert(Math.abs(akhir.akurasiAkhir - (20 / 358 * 100)) < 1e-9);
  assert.strictEqual(akhir.perfect + akhir.good + akhir.miss, 358);
  assert.strictEqual(akhir.clear, false);
  assert.strictEqual(akhir.rank, "D");
  assert.strictEqual(akhir.fullCombo, false);

  // Full Perfect 0 ghost -> 100%, S, FC true
  const stFull = RhythmEngine.buat({ stage: "Normal" });
  stFull.status = "bermain";
  for (const n of stFull.notes) {
    assert.strictEqual(RhythmEngine.tekanLane(stFull, n.lane, n.timeMs).hasil, "perfect");
  }
  const hFull = RhythmEngine.selesaikanLagu(stFull, stFull.durasiMs);
  assert.strictEqual(hFull.akurasiAkhir, 100);
  assert.strictEqual(hFull.rank, "S");
  assert.strictEqual(hFull.fullCombo, true);
  assert.strictEqual(hFull.ghost, 0);

  // Full Perfect + 2 ghost Normal -> 358/(358+0.5)*100 = 99.8605...%, S, FC false (combo break!)
  const stGhost2 = RhythmEngine.buat({ stage: "Normal" });
  stGhost2.status = "bermain";
  for (const n of stGhost2.notes) {
    RhythmEngine.tekanLane(stGhost2, n.lane, n.timeMs);
  }
  // Tambah 2 ghost tap di dalam rentang chart pada lane tanpa note
  const tMid = stGhost2.notes[50].timeMs;
  const laneKosong = (stGhost2.notes[50].lane + 2) % 4;
  const g1 = RhythmEngine.tekanLane(stGhost2, laneKosong, tMid);
  assert.strictEqual(g1.ghost, true);
  assert.strictEqual(stGhost2.combo, 0, "Ghost tap harus memutus combo");
  const g2 = RhythmEngine.tekanLane(stGhost2, laneKosong, tMid + 1);
  assert.strictEqual(g2.ghost, true);
  const hG2 = RhythmEngine.selesaikanLagu(stGhost2, stGhost2.durasiMs);
  assert(Math.abs(hG2.akurasiAkhir - (358 / 358.5 * 100)) < 1e-9);
  assert.strictEqual(hG2.rank, "S");
  assert.strictEqual(hG2.fullCombo, false, "Ghost tap membatalkan Full Combo");
  assert.strictEqual(hG2.perfect + hG2.good + hG2.miss, 358);

  // No input -> 0%, D, P+G+M=N
  const stKosong = RhythmEngine.buat({ stage: "Normal" });
  stKosong.status = "bermain";
  const hKosong = RhythmEngine.selesaikanLagu(stKosong, stKosong.durasiMs);
  assert.strictEqual(hKosong.akurasiAkhir, 0);
  assert.strictEqual(hKosong.rank, "D");
  assert.strictEqual(hKosong.miss, 358);

  // Good-only 0 ghost -> 50%, clear true, C, FC true
  const stGood = RhythmEngine.buat({ stage: "Normal" });
  stGood.status = "bermain";
  for (const n of stGood.notes) {
    assert.strictEqual(RhythmEngine.tekanLane(stGood, n.lane, n.timeMs + 60).hasil, "good");
  }
  const hGood = RhythmEngine.selesaikanLagu(stGood, stGood.durasiMs);
  assert.strictEqual(hGood.akurasiAkhir, 50);
  assert.strictEqual(hGood.clear, true);
  assert.strictEqual(hGood.rank, "C");
  assert.strictEqual(hGood.fullCombo, true);
}
console.log("PASS 1: Live/final accuracy, ghost combo-break, rank S/A/B/C/D, Full Combo, dan P+G+M=N");

// 2. Abandoned Attempt Accuracy (Denominator Penuh N+0.25X, Tidak Pakai Live Accuracy untuk Cerita)
{
  // 2a. 20 Perfect di awal Normal (live 100%) lalu sengaja keluar -> final 5.58659% -> kategori rendah -> 06:30
  const stAb = RhythmEngine.buat({ stage: "Normal" });
  stAb.status = "bermain";
  for (let i = 0; i < 20; i++) {
    RhythmEngine.tekanLane(stAb, stAb.notes[i].lane, stAb.notes[i].timeMs);
  }
  assert.strictEqual(stAb.akurasiLive, 100);
  const resAb = RhythmEngine.batalkanLagu(stAb, stAb.notes[19].timeMs);
  assert.strictEqual(resAb.outcome, "abandoned");
  assert(Math.abs(resAb.akurasiAkhir - (20 / 358 * 100)) < 1e-9);
  assert.strictEqual(resAb.clear, false);
  assert.strictEqual(resAb.fullCombo, false);
  assert.strictEqual(resAb.perfect + resAb.good + resAb.miss, 358);

  const prologAb = Prolog.selesaikan({
    attempt: [{ stage: "Normal", accuracy: resAb.akurasiAkhir, retry: false, outcome: "abandoned" }]
  });
  assert.strictEqual(prologAb.kategoriAkurasi, "rendah");
  assert.strictEqual(prologAb.menitBangun, 390, "Abandoned 20/358 harus 06:30, bukan 07:00 dari live 100%");
  assert.strictEqual(prologAb.menitMalamAkhir, 1380);

  // 2b. Abandoned dengan 20 Perfect + 4 ghost -> 20 / (358 + 1) * 100
  const stAbG = RhythmEngine.buat({ stage: "Normal" });
  stAbG.status = "bermain";
  for (let i = 0; i < 20; i++) RhythmEngine.tekanLane(stAbG, stAbG.notes[i].lane, stAbG.notes[i].timeMs);
  const laneK = (stAbG.notes[19].lane + 2) % 4;
  for (let g = 0; g < 4; g++) RhythmEngine.tekanLane(stAbG, laneK, stAbG.notes[19].timeMs + g);
  const resAbG = RhythmEngine.batalkanLagu(stAbG, stAbG.notes[19].timeMs + 10);
  assert(Math.abs(resAbG.akurasiAkhir - (20 / 359 * 100)) < 1e-9);

  // 2c. Sudah punya attempt 1 Normal 90%, lalu attempt 2 abandoned 20 Perfect -> bestAccuracy tetap 90%
  const prologKeepBest = Prolog.selesaikan({
    attempt: [
      { stage: "Normal", accuracy: 90, retry: false, outcome: "completed" },
      { stage: "Normal", accuracy: resAb.akurasiAkhir, retry: true, outcome: "abandoned" }
    ]
  });
  assert.strictEqual(prologKeepBest.akurasiTerbaik, 90);
  assert.strictEqual(prologKeepBest.menitBangun, 487); // 472 + 15
  assert.strictEqual(prologKeepBest.alarmAktif, false);
}
console.log("PASS 2: Abandoned attempt wajib denominator penuh N+0.25X (bukan live accuracy)");

// 3. Retry Accounting, Anti-Double-Counting, & Recovery Teknis Tidak Bisa Jadi Restart Gratis
{
  // 3a. Voluntary restart: Normal attempt 1 abandoned (retry:false) -> Normal attempt 2 completed (retry:true)
  let sesi = Prolog.buatSesi();
  const c1 = Prolog.catatAttempt(sesi, { stage: "Normal", accuracy: 5.58, retry: false, outcome: "abandoned" });
  assert.strictEqual(c1.ok, true);
  assert.strictEqual(c1.clear, false);
  assert.strictEqual(c1.opsi.bolehLanjut, false);
  assert.strictEqual(c1.opsi.bolehRetry, true);
  assert.strictEqual(c1.jamMalam.menitTotal, 1380); // 23:00 (+30)
  sesi = c1.sesi;

  const c2 = Prolog.catatAttempt(sesi, { stage: "Normal", accuracy: 40, retry: true, outcome: "completed" });
  assert.strictEqual(c2.ok, true);
  assert.strictEqual(c2.jamMalam.menitTotal, 1410); // 23:30 (+60 total, no double count)
  const pRestart = Prolog.selesaikan(c2.sesi);
  assert.strictEqual(pRestart.totalAttempt, 2);
  assert.strictEqual(pRestart.retryCount, 1);
  assert.strictEqual(pRestart.abandonedCount, 1);
  assert.strictEqual(pRestart.menitBangun, 405); // 390 + 15

  // 3b. Voluntary quit tanpa mengulang: tidak menambah retryCount, tetap menghabiskan +30 menit
  const pQuit = Prolog.selesaikan(c1.sesi);
  assert.strictEqual(pQuit.totalAttempt, 1);
  assert.strictEqual(pQuit.retryCount, 0);
  assert.strictEqual(pQuit.menitMalamAkhir, 1380);
  assert.strictEqual(pQuit.menitBangun, 390);

  // 3c. Abandoned dengan partial >= 50% tetap tidak clear, tidak bisa Lanjut, tidak tambah +10 Extreme, tidak unlock Encore
  let sExt = Prolog.buatSesi();
  sExt = Prolog.catatAttempt(sExt, { stage: "Normal", accuracy: 70, retry: false, outcome: "completed" }).sesi;
  sExt = Prolog.catatAttempt(sExt, { stage: "Hard", accuracy: 70, retry: false, outcome: "completed" }).sesi;
  const rExtAb = Prolog.catatAttempt(sExt, { stage: "Extreme", accuracy: 65, retry: false, outcome: "abandoned" });
  assert.strictEqual(rExtAb.ok, true);
  assert.strictEqual(rExtAb.clear, false);
  const pExtAb = Prolog.selesaikan(rExtAb.sesi);
  assert.strictEqual(pExtAb.extremeSelesai, false, "Abandoned Extreme tidak boleh menambah penalti +10");
  assert.strictEqual(pExtAb.extremeClear, false, "Abandoned Extreme tidak boleh membuka Encore");
  assert.strictEqual(pExtAb.menitBangun, 420); // 07:00 tanpa +10

  // Abandoned Normal 60% tidak boleh Lanjut ke Hard
  assert.strictEqual(Prolog.validasi({
    attempt: [
      { stage: "Normal", accuracy: 60, retry: false, outcome: "abandoned" },
      { stage: "Hard", accuracy: 70, retry: false, outcome: "completed" }
    ]
  }).ok, false);

  // 3d. Batas 5 attempt mencakup abandoned (attempt ke-6 ditolak)
  let s5 = Prolog.buatSesi();
  for (let i = 0; i < 5; i++) {
    const r = Prolog.catatAttempt(s5, { stage: "Normal", accuracy: 20, retry: i > 0, outcome: "abandoned" });
    assert.strictEqual(r.ok, true);
    s5 = r.sesi;
  }
  assert.strictEqual(Prolog.opsiBerikut(s5).batasTercapai, true);
  assert.strictEqual(Prolog.opsiBerikut(s5).bolehRetry, false);
  assert.strictEqual(Prolog.catatAttempt(s5, { stage: "Normal", accuracy: 20, retry: true, outcome: "completed" }).ok, false);

  // 3e. Recovery teknis tidak tersedia pada menu Pause biasa (hanya di tampilkanFallbackTeknis)
  const srcSkinRhythm = fs.readFileSync(path.join(root, "js/skin/skin-rhythm.js"), "utf8");
  const blokPause = srcSkinRhythm.slice(srcSkinRhythm.indexOf("function jedaPermainan"), srcSkinRhythm.indexOf("function selesaikanPermainan"));
  assert(!blokPause.includes("Ulang Teknis"), "Menu Pause tidak boleh menyediakan Ulang Teknis gratis");
  assert(blokPause.includes("batalkanSukarela"), "Menu Pause harus memakai batalkanSukarela untuk ulang/berhenti");
}
console.log("PASS 3: Retry accounting, anti-double-counting, batas 5, Extreme abandoned, & larangan recovery teknis di Pause");

// 4. Batas ±45/±100 Inklusif, Tie-Break, Miss Grace 50 ms (TIDAK Perluas Window), Delay & Zero Ghost Non-Playing
{
  // 4a. Batas inklusif ±45/±100 & tie-break ke note lebih awal
  const chart = [
    { timeMs: 1000, lane: 0 },
    { timeMs: 1120, lane: 0 }, // jarak 120 ms -> titik tengah 1060 (+60 dari 1000, -60 dari 1120 -> tie ke 1000!)
    { timeMs: 2000, lane: 1 },
    { timeMs: 2000, lane: 2 }  // chord independen
  ];
  const st = RhythmEngine.buat({ stage: "Normal", chart, durasiMs: 4000, missGraceMs: 50 });
  st.status = "bermain";

  // Intro sebelum firstNote - 100 (899 ms) -> BUKAN ghost!
  const intro = RhythmEngine.tekanLane(st, 0, 899);
  assert.strictEqual(intro.kena, false);
  assert.strictEqual(intro.ghost, false);
  assert.strictEqual(st.ghost, 0);

  // Tie-break pada 1060 ms -> harus mengenai note #0 (timeMs 1000), bukan note #1 (1120)
  const rTie = RhythmEngine.tekanLane(st, 0, 1060);
  assert.strictEqual(rTie.kena, true);
  assert.strictEqual(rTie.id, 0);
  assert.strictEqual(rTie.hasil, "good");

  // Chord lane 1 (-45 ms -> Perfect) & lane 2 (+100 ms -> Good) independen
  assert.strictEqual(RhythmEngine.tekanLane(st, 1, 1955).hasil, "perfect");
  assert.strictEqual(RhythmEngine.tekanLane(st, 2, 2100).hasil, "good");

  // 4b. Miss grace 50 ms: event terlambat diproses pada waktuLaguMs = timeMs + 130 (masih <= 150)
  const chartGrace = [
    { timeMs: 1000, lane: 0 },
    { timeMs: 2000, lane: 0 },
    { timeMs: 3000, lane: 0 },
    { timeMs: 4000, lane: 0 }
  ];
  const stG = RhythmEngine.buat({ stage: "Normal", chart: chartGrace, durasiMs: 5000, missGraceMs: 50 });
  stG.status = "bermain";

  // Pada waktuLaguMs=1130 (belum > 1150): timestamp input 1045 -> Perfect (<= 45)
  const gP = RhythmEngine.tekanLane(stG, 0, 1045, { waktuLaguMs: 1130 });
  assert.strictEqual(gP.kena, true);
  assert.strictEqual(gP.hasil, "perfect");

  // Pada waktuLaguMs=2130 (belum > 2150): timestamp input 2100 -> Good (<= 100)
  const gG = RhythmEngine.tekanLane(stG, 0, 2100, { waktuLaguMs: 2130 });
  assert.strictEqual(gG.kena, true);
  assert.strictEqual(gG.hasil, "good");

  // Pada waktuLaguMs=3130 (masih dalam grace): timestamp input 3101 (+101 ms) -> BUKAN Good! (Grace tidak memperluas window ±100!)
  const gOut = RhythmEngine.tekanLane(stG, 0, 3101, { waktuLaguMs: 3130 });
  assert.strictEqual(gOut.kena, false);
  assert.strictEqual(gOut.ghost, true);

  // Delay di luar grace (waktuLaguMs=4250 > 4150): note 4000 sudah dikomit miss, event timestamp 4020 TIDAK rollback dan tercatat di terlambatGrace
  RhythmEngine.majukanWaktu(stG, 4250);
  assert.strictEqual(stG.notes[3].status, "miss");
  const gLate = RhythmEngine.tekanLane(stG, 0, 4020, { waktuLaguMs: 4250 });
  assert.strictEqual(gLate.kena, false);
  assert.strictEqual(gLate.terlambatGrace, true);
  assert.strictEqual(stG.notes[3].status, "miss", "Miss yang sudah dikomit tidak boleh rollback");
  assert.strictEqual(stG.terlambatGrace, 1);

  // 4c. Zero ghost & zero judgment pada semua state non-playing & pre-roll negatif
  const stateNonAktif = ["loading", "hitung_mundur", "jeda", "buffering", "gagal_teknis", "selesai", "abandoned", "disposed"];
  const stNP = RhythmEngine.buat({ stage: "Normal" });
  for (const status of stateNonAktif) {
    stNP.status = status;
    const r = RhythmEngine.tekanLane(stNP, 0, 1000);
    assert.strictEqual(r.diabaikan, true);
    assert.strictEqual(r.ghost, false);
  }
  stNP.status = "bermain";
  const rPre = RhythmEngine.tekanLane(stNP, 0, -500);
  assert.strictEqual(rPre.diabaikan, true);
  assert.strictEqual(stNP.ghost, 0);
  assert.strictEqual(stNP.miss, 0);

  // Pre-roll negatif tetap mengembalikan note terlihat untuk renderer
  const rangePre = RhythmEngine.rentangTerlihat(stNP, -300, 1220, 140);
  assert(rangePre.akhir > rangePre.awal, "Pre-roll negatif harus tetap menampilkan note pertama di renderer");

  // Offset ±100 / ±200 ms tidak mengubah chart asli
  const chartOff = [{ timeMs: 1000, lane: 0 }];
  const stOff = RhythmEngine.buat({ stage: "Normal", chart: chartOff, durasiMs: 2000, offsetMs: 100 });
  stOff.status = "bermain";
  assert.strictEqual(RhythmEngine.tekanLane(stOff, 0, 900).selisihMs, 0);
  assert.strictEqual(chartOff[0].timeMs, 1000);
}
console.log("PASS 4: Window inklusif ±45/±100, miss grace 50 ms tanpa perluas window, delay no-rollback, & 0 ghost non-playing");

// 5. Anti-Spam 4-Lane (< 50% pada 3 Chart), Input Cepat Sah Extreme, & FPS-Independence 30/60/120 Hz + Gap 100-250 ms
{
  for (const stage of GAME.config.prolog.urutanStage) {
    const st = RhythmEngine.buat({ stage });
    st.status = "bermain";
    for (let t = 0; t <= st.durasiMs; t += 65) {
      for (let lane = 0; lane < 4; lane++) {
        RhythmEngine.tekanLane(st, lane, t);
      }
    }
    const h = RhythmEngine.selesaikanLagu(st, st.durasiMs);
    assert(h.akurasiAkhir < 50, "Spam 4 lane tiap 65 ms pada " + stage + " harus < 50%, dapat: " + h.akurasiAkhir);
    assert.strictEqual(h.clear, false);
  }

  // Input cepat sah Extreme tanpa artificial cooldown -> 100% Perfect
  const stCepat = RhythmEngine.buat({ stage: "Extreme" });
  stCepat.status = "bermain";
  for (const n of stCepat.notes) {
    assert.strictEqual(RhythmEngine.tekanLane(stCepat, n.lane, n.timeMs).hasil, "perfect");
  }
  const hCepat = RhythmEngine.selesaikanLagu(stCepat, stCepat.durasiMs);
  assert.strictEqual(hCepat.akurasiAkhir, 100);
  assert.strictEqual(hCepat.fullCombo, true);

  // FPS-independence 30/60/120 Hz + frame gap 100-250 ms
  const notesExt = GAME.rhythmCharts.charts.Extreme;
  const jadwal = [];
  for (let i = 0; i < notesExt.length; i++) {
    if (i % 9 === 0) continue;
    jadwal.push({ timeMs: notesExt[i].timeMs + (i % 3 === 0 ? 55 : -15), lane: notesExt[i].lane });
  }
  jadwal.sort((a, b) => a.timeMs - b.timeMs || a.lane - b.lane);

  function simFps(step) {
    const st = RhythmEngine.buat({ stage: "Extreme" });
    st.status = "bermain";
    let idx = 0, t = 0, si = 0;
    while (t <= 151200) {
      while (idx < jadwal.length && jadwal[idx].timeMs <= t) {
        const ev = jadwal[idx++];
        RhythmEngine.tekanLane(st, ev.lane, ev.timeMs, { waktuLaguMs: ev.timeMs });
      }
      RhythmEngine.majukanWaktu(st, t);
      t += Array.isArray(step) ? step[si++ % step.length] : step;
    }
    return RhythmEngine.selesaikanLagu(st, 151200);
  }
  const f30 = simFps(1000 / 30);
  const f60 = simFps(1000 / 60);
  const f120 = simFps(1000 / 120);
  const fGap = simFps([100, 180, 250, 130, 210]);
  assert.deepStrictEqual(f30, f60);
  assert.deepStrictEqual(f60, f120);
  assert.deepStrictEqual(f120, fGap);
}
console.log("PASS 5: Anti-spam 4-lane (<50% semua chart), input cepat Extreme 100%, & FPS-independence 30/60/120 Hz + gap");

// 6. Input Dedup 0->1 Multi-Device, Stale Event Cleanup, & Audio Lifecycle Mock (Generation Token, Buffering, 20x Mount)
(async () => {
  // 6a. Input dedup 0->1: keyboard + pointer pada lane 0 bersamaan hanya memicu 1 onTekan; release lalu retrigger memicu lagi
  const targetKey = buatEventTarget();
  const dokumen = buatEventTarget();
  dokumen.hidden = false;
  const pads = [0, 1, 2, 3].map(() => buatEventTarget());
  const tekan = [];
  const lepas = [];
  const inp = RhythmAdapter.pasangInput({
    targetKey, dokumen, tombolLane: pads,
    onTekan: (lane, sumber) => tekan.push({ lane, sumber }),
    onLepas: (lane) => lepas.push(lane)
  });

  targetKey.dispatch("keydown", { code: "KeyD", repeat: false, timeStamp: 100 });
  pads[0].dispatch("pointerdown", { pointerId: 1, button: 0, pointerType: "touch", preventDefault() {}, timeStamp: 105 });
  assert.strictEqual(tekan.length, 1, "Tahanan ganda multi-device di lane sama tidak boleh memicu ghost palsu");
  targetKey.dispatch("keyup", { code: "KeyD" });
  assert.strictEqual(lepas.length, 0, "Lane 0 masih ditahan pointer");
  pads[0].dispatch("pointerup", { pointerId: 1 });
  assert.deepStrictEqual(lepas, [0]);
  // Retrigger setelah release
  pads[0].dispatch("pointerdown", { pointerId: 2, button: 0, pointerType: "touch", preventDefault() {}, timeStamp: 120 });
  assert.strictEqual(tekan.length, 2);
  inp.lepas();
  // Stale event sesudah lepas diabaikan
  targetKey.dispatch("keydown", { code: "KeyF", repeat: false, timeStamp: 130 });
  assert.strictEqual(tekan.length, 2);

  // 6b. Audio lifecycle: generation token abaikan promise stale, pre-unlock muted, waiting timeout, stalled tidak bekukan, 20x cleanup
  let errList = [];
  let timerMap = new Map();
  let nextTid = 0;
  setJamMonotonik(5000);

  const aud = RhythmAdapter.buatAudio("aset/rhythm/one-more-night.mp3", {
    timeoutBufferingMs: 1000,
    sekarang: () => 5000,
    setTimeout: (fn, ms) => { const id = ++nextTid; timerMap.set(id, { fn, ms }); return id; },
    clearTimeout: (id) => timerMap.delete(id),
    onError: (jenis, pesan) => errList.push({ jenis, pesan })
  });
  const inst = audioInstances.at(-1);

  // Pre-unlock muted
  const u1 = await aud.preUnlockDariGesture(0);
  assert.strictEqual(u1.ok, true);
  assert.strictEqual(inst.muted, false, "Muted harus dipulihkan setelah pre-unlock");
  assert.strictEqual(inst.paused, true);

  // Stale promise: start deferred play lalu jeda sebelum resolve -> promise lama harus diabaikan & audio tetap paused
  inst.deferPlay = true;
  const pStale = aud.mulaiDariGesture(0);
  aud.jeda();
  inst.flushPlay();
  const okStale = await pStale;
  assert.strictEqual(okStale, false);
  assert.strictEqual(inst.paused, true);

  // Normal play -> stalled tidak membekukan bila clock maju -> waiting membekukan & timeout memicu buffering_timeout
  inst.deferPlay = false;
  assert.strictEqual(await aud.mulaiDariGesture(10), true);
  assert.strictEqual(aud.sedangBerjalan(), true);
  inst.dispatch("stalled");
  assert.strictEqual(aud.sedangBerjalan(), true, "Stalled saja tidak boleh membekukan jika audio aktif");
  inst.dispatch("waiting");
  assert.strictEqual(aud.sedangBerjalan(), false, "Waiting harus membekukan playback/input");
  assert.strictEqual(timerMap.size, 1);
  // Jalankan timeout buffering
  for (const item of [...timerMap.values()]) item.fn();
  assert.strictEqual(errList.at(-1).jenis, "buffering_timeout");

  // Normalisasi timestamp monotonic & fallback
  const nMono = RhythmAdapter.normalisasiWaktuEvent(5020, 5050, Date.now());
  assert.strictEqual(nMono.ok, true);
  assert.strictEqual(nMono.sumber, "monotonic");
  const nInv = RhythmAdapter.normalisasiWaktuEvent(-999, 5050, Date.now());
  assert.strictEqual(nInv.ok, false);
  assert.strictEqual(nInv.sumber, "fallback");

  aud.hancurkan();
  assert.strictEqual(inst.jumlahListener("ended"), 0);
  assert.strictEqual(inst.jumlahListener("waiting"), 0);

  // 20x siklus buat + hancurkan tanpa kebocoran listener
  for (let i = 0; i < 20; i++) {
    const a = RhythmAdapter.buatAudio("aset/rhythm/one-more-night.mp3", {});
    const ins = audioInstances.at(-1);
    a.hancurkan();
    assert.strictEqual(ins.jumlahListener("ended"), 0);
    assert.strictEqual(ins.src, "");
  }

  // 6c. Overlap dua playback generation (urutan resolve/reject berbeda), stale preUnlock, & stale audio events
  {
    // Skenario 1 (reproduksi review): Start A -> jeda() -> Start B -> Resolve B -> Resolve stale A -> B harus tetap playing!
    let errOvl = [];
    let endedOvl = 0;
    const tMap = new Map();
    let tid = 0;
    const a1 = RhythmAdapter.buatAudio("aset/rhythm/one-more-night.mp3", {
      timeoutBufferingMs: 500,
      sekarang: () => 5000,
      setTimeout: (fn, ms) => { const id = ++tid; tMap.set(id, { fn, ms }); return id; },
      clearTimeout: (id) => tMap.delete(id),
      onError: (j, p) => errOvl.push({ j, p }),
      onEnded: () => endedOvl++
    });
    const m1 = audioInstances.at(-1);
    m1.deferPlay = true;

    const pA = a1.mulaiDariGesture(0); // pending #0 (gen 1)
    a1.jeda();                         // gen 2
    const pB = a1.mulaiDariGesture(5); // pending #1 (gen 3)
    m1.resolvePending(1, true);        // Resolve B dulu -> playback B aktif
    const okB = await pB;
    assert.strictEqual(okB, true);
    assert.strictEqual(m1.paused, false);
    assert.strictEqual(a1.status(), "playing");
    assert.strictEqual(a1.sedangBerjalan(), true);

    m1.resolvePending(0, false);       // Resolve A yang stale -> DILARANG memanggil audio.pause()!
    const okA = await pA;
    assert.strictEqual(okA, false);
    assert.strictEqual(m1.paused, false, "Stale promise A tidak boleh menghentikan playback B");
    assert.strictEqual(a1.status(), "playing");
    assert.strictEqual(a1.sedangBerjalan(), true);
    assert.strictEqual(errOvl.length, 0);

    // Skenario 2 (urutan terbalik): Start C -> jeda() -> Start D -> Resolve stale C -> Resolve D
    a1.jeda();
    const pC = a1.mulaiDariGesture(10); // pending #2
    a1.jeda();
    const pD = a1.mulaiDariGesture(15); // pending #3
    m1.resolvePending(2, false);        // Resolve stale C sebelum D
    assert.strictEqual(await pC, false);
    m1.resolvePending(3, true);         // Resolve D
    assert.strictEqual(await pD, true);
    assert.strictEqual(m1.paused, false);
    assert.strictEqual(a1.status(), "playing");
    assert.strictEqual(a1.sedangBerjalan(), true);

    // Skenario 3 (stale reject setelah playback aktif): Start E -> jeda() -> Start F (aktif) -> Reject stale E
    a1.jeda();
    const pE = a1.mulaiDariGesture(20); // pending #4
    a1.jeda();
    const pF = a1.mulaiDariGesture(25); // pending #5
    m1.resolvePending(5, true);
    assert.strictEqual(await pF, true);
    m1.rejectPending(4, new Error("AbortError"));
    assert.strictEqual(await pE, false);
    assert.strictEqual(errOvl.length, 0, "Stale reject tidak boleh memicu onError");
    assert.strictEqual(a1.status(), "playing");
    assert.strictEqual(m1.paused, false);
    assert.strictEqual(a1.sedangBerjalan(), true);

    // Skenario 4 (stale preUnlock resolve & reject setelah mulaiDariGesture aktif): tidak boleh mutasi audio.muted
    a1.jeda();
    const pPre1 = a1.preUnlockDariGesture(0); // pending #6 (set muted=true)
    const pLive1 = a1.mulaiDariGesture(0);    // pending #7 (set muted=false)
    m1.resolvePending(7, true);
    assert.strictEqual(await pLive1, true);
    assert.strictEqual(m1.muted, false);
    m1.resolvePending(6, false);              // stale preUnlock resolve
    const rPre1 = await pPre1;
    assert.strictEqual(rPre1.stale, true);
    assert.strictEqual(m1.muted, false, "Stale preUnlock resolve tidak boleh mengubah audio.muted");
    assert.strictEqual(m1.paused, false);
    assert.strictEqual(a1.status(), "playing");

    a1.jeda();
    const pPre2 = a1.preUnlockDariGesture(0); // pending #8
    const pLive2 = a1.mulaiDariGesture(0);    // pending #9
    m1.resolvePending(9, true);
    assert.strictEqual(await pLive2, true);
    m1.rejectPending(8, new Error("AbortError"));
    const rPre2 = await pPre2;
    assert.strictEqual(rPre2.stale, true);
    assert.strictEqual(m1.muted, false, "Stale preUnlock reject tidak boleh mengubah audio.muted");
    assert.strictEqual(errOvl.length, 0);
    assert.strictEqual(a1.status(), "playing");

    // Skenario 5 (stale DOM events setelah jeda & buffering timeout stale)
    m1.dispatch("waiting");
    assert.strictEqual(a1.status(), "buffering");
    const staleTimer = [...tMap.values()][0];
    a1.jeda();
    assert.strictEqual(a1.status(), "paused");
    staleTimer.fn(); // timer buffering dari generasi sebelum jeda tidak boleh memicu error
    assert.strictEqual(errOvl.length, 0);
    assert.strictEqual(a1.status(), "paused");

    // Stale playing / waiting / ended saat paused diabaikan
    m1.dispatch("playing");
    m1.dispatch("waiting");
    m1.dispatch("ended");
    assert.strictEqual(a1.status(), "paused");
    assert.strictEqual(a1.sedangBerjalan(), false);
    assert.strictEqual(endedOvl, 0);
    assert.strictEqual(tMap.size, 0);

    a1.hancurkan();
  }
  console.log("PASS 6: Input dedup 0->1, overlap generasi audio (resolve/reject/preUnlock/events), waiting/stalled, & 20x cleanup");

  // 7. Kompatibilitas Payload Legacy (10 Contoh BALANCING.md) & Regresi Baseline V1.0
  const legacyCases = [
    [{ skip: true }, 330, true],
    [{ attempt: [{ stage: "Normal", accuracy: 35, retry: false }] }, 390, true],
    [{ attempt: [{ stage: "Normal", accuracy: 70, retry: false }] }, 420, true],
    [{ attempt: [{ stage: "Normal", accuracy: 100, retry: false }] }, 420, true],
    [{ attempt: [{ stage: "Normal", accuracy: 35, retry: false }, { stage: "Normal", accuracy: 40, retry: true }] }, 405, true],
    [{ attempt: [{ stage: "Normal", accuracy: 90, retry: false }, { stage: "Normal", accuracy: 90, retry: true }] }, 487, false],
    [{ attempt: [{ stage: "Normal", accuracy: 70, retry: false }, { stage: "Hard", accuracy: 70, retry: false }] }, 420, true],
    [{ attempt: [{ stage: "Normal", accuracy: 90, retry: false }, { stage: "Hard", accuracy: 90, retry: false }] }, 472, false],
    [{ attempt: [{ stage: "Normal", accuracy: 90, retry: false }, { stage: "Hard", accuracy: 90, retry: false }, { stage: "Extreme", accuracy: 90, retry: false }] }, 482, false],
    [{
      attempt: [
        { stage: "Normal", accuracy: 90, retry: false },
        { stage: "Normal", accuracy: 88, retry: true },
        { stage: "Hard", accuracy: 85, retry: false },
        { stage: "Extreme", accuracy: 60, retry: false },
        { stage: "Extreme", accuracy: 75, retry: true }
      ]
    }, 510, false]
  ];
  for (const [inpLegacy, menit, alarm] of legacyCases) {
    const p = Prolog.selesaikan(inpLegacy);
    assert.strictEqual(p.menitBangun, menit);
    assert.strictEqual(p.alarmAktif, alarm);
  }

  // Regresi V1.0 seed 8 -> sempurna menit 473 (07:53)
  const stV10 = Engine.baru(8);
  const jalur = [
    "cas_powerbank", "mandi_kilat", "baju_merch", "sarapan_roti",
    "baca_email", "screenshot_tiket", "packing_rapi", "berangkat",
    ...(stV10.cuaca.hujan ? ["beli_jas_hujan"] : []),
    "moda_ojol", "antre_digital", "cek_tas", "pakai_powerbank",
    "tunjukkan_tiket_id", "masuk_ruangan"
  ];
  for (const id of jalur) assert.strictEqual(Engine.jalankan(id).ok, true);
  assert.strictEqual(stV10.akhir, "sempurna");
  assert.strictEqual(stV10.menit, 473);

  assert.strictEqual(Simulasi.periksaData().ok, true);

  // Sintaks seluruh skrip index.html & 0 fetch() lokal
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const srcs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map((m) => m[1]);
  for (const s of srcs) {
    const isi = fs.readFileSync(path.join(root, s), "utf8");
    new vm.Script(isi, { filename: s });
    assert(!/\bfetch\s*\(/.test(isi), "Dilarang memakai fetch() lokal di " + s);
  }
  console.log("PASS 7: Kompatibilitas 10 contoh legacy BALANCING, regresi V1.0 seed 8 (473), Simulasi OK, 0 fetch()");
  console.log("SEMUA ACCEPTANCE TESTS M17 LULUS.");
})();
