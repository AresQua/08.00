// Permanent pure-Node test suite untuk M18 (Handheld Shared Geometry 7x3, Scroll Speed Independence,
// Offset Calibration & Sign, Preferences Persistence/Migration/Remap, Hidden Skip Pause, & Regresi).
// Jalankan: node tools/cek-rhythm-ui.js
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

function buatStorageMemori(awal = {}) {
  const map = new Map(Object.entries(awal));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v))
  };
}

function muatKonteks(storageMock) {
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, table() {}, assert: console.assert.bind(console) },
    URLSearchParams,
    localStorage: storageMock,
    performance: { now: () => 1000 },
    devicePixelRatio: 2
  });
  ctx.window = ctx;
  ctx.document = buatEventTarget();
  ctx.document.hidden = false;
  ctx.GAME = { Skin: { daftar() {} }, RhythmSkin: { mount() {}, unmount() {} } };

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
    "js/penyimpanan.js",
    "js/simulasi.js",
    "js/skin/skin-prolog.js"
  ];
  for (const file of skrip) {
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), ctx, { filename: file });
  }
  return ctx.GAME;
}

const GAME = muatKonteks(buatStorageMemori());
const { config, RhythmRenderer, RhythmEngine, RhythmAdapter, PrologSkin } = GAME;

// 1. Shared Geometry 7 Viewport x 3 Posisi Receptor (21/21 kombinasi)
{
  // Ukuran arena aktual (mengurangi status bar ~28px + header+progres ~48px di portrait, ~24+40 di landscape)
  const viewports = [
    { nama: "320x568", w: 320, h: 568, arenaW: 320, arenaH: 492, landscape: false },
    { nama: "360x640", w: 360, h: 640, arenaW: 360, arenaH: 564, landscape: false },
    { nama: "390x844", w: 390, h: 844, arenaW: 390, arenaH: 768, landscape: false },
    { nama: "412x915", w: 412, h: 844, arenaW: 390, arenaH: 768, landscape: false },
    { nama: "667x375", w: 667, h: 375, arenaW: 640, arenaH: 311, landscape: true },
    { nama: "844x390", w: 844, h: 390, arenaW: 640, arenaH: 326, landscape: true },
    { nama: "1440x900", w: 1440, h: 900, arenaW: 390, arenaH: 768, landscape: false }
  ];
  const shifts = Object.entries(config.rhythm.shiftReceptorPx);
  assert.strictEqual(shifts.length, 3);

  let lulus = 0;
  for (const vp of viewports) {
    for (const [namaShift, shiftPx] of shifts) {
      const geo = RhythmRenderer.hitungGeometriPlayfield({
        lebar: vp.arenaW,
        tinggi: vp.arenaH,
        landscape: vp.landscape,
        shiftPx,
        safeBottomPx: 0
      });
      // Target sentuh >= 44x44 CSS px
      assert(geo.lebarLane >= 44, vp.nama + "/" + namaShift + ": lebar lane < 44");
      assert(geo.tinggiPad >= 44, vp.nama + "/" + namaShift + ": tinggi pad < 44");
      // Garis Canvas dan garis receptor DOM (padTop + atasPadOffset) selaras (<= 1 CSS px)
      const yDomGaris = geo.padTop + geo.atasPadOffset;
      assert(Math.abs(geo.garisJudgmentY - yDomGaris) <= 1, vp.nama + "/" + namaShift + ": selisih Canvas-DOM > 1px");
      // Pad di dalam arena & tidak tumpang tindih dengan ruang score bawah
      assert(geo.padTop >= 0 && geo.padBottom <= vp.arenaH - geo.tinggiScoreBawah + 1, vp.nama + "/" + namaShift + ": pad tumpang tindih score");
      // Cek rasio default
      if (namaShift === "standar") {
        const rasioHp = (geo.garisJudgmentY + (vp.h - vp.arenaH)) / vp.h;
        if (!vp.landscape) {
          assert(rasioHp >= 0.67 && rasioHp <= 0.75, vp.nama + ": rasio HP portrait di luar rentang: " + rasioHp.toFixed(3));
        } else {
          assert(rasioHp >= 0.64 && rasioHp <= 0.72, vp.nama + ": rasio HP landscape di luar rentang: " + rasioHp.toFixed(3));
        }
      }
      lulus++;
    }
  }
  assert.strictEqual(lulus, 21);
  console.log("PASS 1: Shared geometry 21/21 (7 viewport x 3 posisi receptor) selaras <=1px, pad >=44x44, tanpa overlap");
}

// 2. Scroll Speed Independence (500 / 550 / 1100 / 1800 ms) & Default 1100 ms
{
  assert.strictEqual(config.rhythm.approachDefaultMs, 1100);
  assert.strictEqual(config.rhythm.approachPresetCepatMs, 550);

  const mockCtx = {
    createLinearGradient() { return { addColorStop() {} }; },
    setTransform() {}, fillRect() {}, beginPath() {}, roundRect() {}, fill() {}, save() {}, restore() {}, arc() {}, stroke() {}
  };
  const mockCanvas = { width: 0, height: 0, clientWidth: 390, clientHeight: 768, getContext: () => mockCtx };

  const speeds = [500, 550, 1100, 1800];
  const hasilPerSpeed = [];
  const ySebelumGaris = [];

  for (const ms of speeds) {
    const rend = RhythmRenderer.buat(mockCanvas, { approachMs: ms });
    rend.sesuaikanUkuran(390, 768, 2);
    ySebelumGaris.push(rend.hitungYNote(5000, 4700)); // 300 ms sebelum garis

    const st = RhythmEngine.buat({ stage: "Normal" });
    st.status = "bermain";
    for (let i = 0; i < 40; i++) {
      const n = st.notes[i];
      RhythmEngine.tekanLane(st, n.lane, n.timeMs + (i % 4 === 0 ? 55 : -12));
    }
    hasilPerSpeed.push(RhythmEngine.selesaikanLagu(st, st.durasiMs));
  }

  for (let i = 1; i < hasilPerSpeed.length; i++) {
    assert.deepStrictEqual(hasilPerSpeed[0], hasilPerSpeed[i], "Scroll speed tidak boleh mengubah hasil judgment");
  }
  // Speed lebih cepat (approachMs lebih kecil) membuat note 300ms sebelum garis berada lebih atas (visual lebih cepat turun)
  assert(ySebelumGaris[0] < ySebelumGaris[2] && ySebelumGaris[2] < ySebelumGaris[3]);
  console.log("PASS 2: Scroll speed 500/550/1100/1800 ms tidak mengubah hasil judgment & default tetap 1100 ms");
}

// 3. Timing Offset Positif/Negatif & Kalibrasi Median
{
  // Arah offset: +100 -> waktuEfektif = songTime + 100 -> menekan di 900 untuk note 1000 = selisih 0 ms
  const chart = [{ timeMs: 1000, lane: 0 }];
  const sPos = RhythmEngine.buat({ stage: "Normal", chart, durasiMs: 2000, offsetMs: 100 });
  sPos.status = "bermain";
  assert.strictEqual(RhythmEngine.tekanLane(sPos, 0, 900).selisihMs, 0);

  // Arah offset: -100 -> waktuEfektif = songTime - 100 -> menekan di 1100 untuk note 1000 = selisih 0 ms
  const sNeg = RhythmEngine.buat({ stage: "Normal", chart, durasiMs: 2000, offsetMs: -100 });
  sNeg.status = "bermain";
  assert.strictEqual(RhythmEngine.tekanLane(sNeg, 0, 1100).selisihMs, 0);

  // Kalibrasi menolak < 12 tap valid setelah 4 pemanasan
  assert.strictEqual(RhythmAdapter.hitungOffsetKalibrasi([10, 10, 10, 10, 15, 15]).ok, false);

  // 4 pemanasan (diabaikan meski ekstrem) + 12 tap terlambat +22 ms dengan 1 outlier ekstrem +400 ms -> median +22 -> saran -20 ms
  const sampelTerlambat = [300, -250, 180, -190, 22, 20, 24, 21, 23, 22, 19, 25, 22, 21, 23, 400];
  const kLate = RhythmAdapter.hitungOffsetKalibrasi(sampelTerlambat);
  assert.strictEqual(kLate.ok, true);
  assert.strictEqual(kLate.jumlahValid, 12);
  assert.strictEqual(kLate.offsetDisarankanMs, -20);

  // 4 pemanasan + 12 tap terlalu cepat -30 ms -> saran +30 ms
  const sampelCepat = [0, 0, 0, 0, -30, -28, -32, -30, -29, -31, -30, -30, -27, -33, -30, -30];
  const kEarly = RhythmAdapter.hitungOffsetKalibrasi(sampelCepat);
  assert.strictEqual(kEarly.ok, true);
  assert.strictEqual(kEarly.offsetDisarankanMs, 30);
  console.log("PASS 3: Arah offset +/- & kalibrasi median (4 pemanasan + 12 tap, tahan outlier)");
}

// 4. Preferensi Persistence, Migrasi Save V1.1, Validasi Clamp/Remap, Reset, & Storage Ditolak
{
  // 4a. Migrasi save V1.1 lama tanpa preferensi -> koleksi, seed, Encore tetap utuh
  const storeLama = buatStorageMemori({
    "jam-8-tepat.koleksi": JSON.stringify({ ending: ["sempurna"], seedTerakhir: 8, encoreTerbuka: false })
  });
  const G1 = muatKonteks(storeLama);
  assert.deepStrictEqual([...G1.Penyimpanan.baca().ending], ["sempurna"]);
  assert.strictEqual(G1.Penyimpanan.baca().seedTerakhir, 8);
  assert.strictEqual(G1.Penyimpanan.baca().encoreTerbuka, false);
  const def = G1.Penyimpanan.bacaPreferensi();
  assert.strictEqual(def.approachMs, 1100);
  assert.strictEqual(def.posisiReceptor, "standar");
  assert.strictEqual(def.volumeHit, 0);

  // 4b. Simpan & clamp out-of-range + tolak duplikat/reserved remap + tidak membuka Encore/secret
  const pSimpan = G1.Penyimpanan.simpanPreferensi({
    approachMs: 250,           // di-clamp ke 500
    offsetMs: 999,             // di-clamp ke 200
    posisiReceptor: "atas",
    volumeMusik: 80,
    efekVisual: "full",
    tombolLane: ["KeyA", "KeyS", "KeyL", "Semicolon"]
  });
  assert.strictEqual(pSimpan.approachMs, 500);
  assert.strictEqual(pSimpan.offsetMs, 200);
  assert.strictEqual(pSimpan.posisiReceptor, "atas");
  assert.deepStrictEqual([...pSimpan.tombolLane], ["KeyA", "KeyS", "KeyL", "Semicolon"]);
  assert.strictEqual(G1.Penyimpanan.baca().encoreTerbuka, false, "Pengaturan tidak boleh membuka Encore");

  // Reload dari storage sama
  const G2 = muatKonteks(storeLama);
  assert.strictEqual(G2.Penyimpanan.bacaPreferensi().approachMs, 500);
  assert.deepStrictEqual([...G2.Penyimpanan.bacaPreferensi().tombolLane], ["KeyA", "KeyS", "KeyL", "Semicolon"]);

  // Tolak tombol reserved (Escape) dan duplikat -> kembali ke default tombolLane
  const pBadKey = G2.Penyimpanan.simpanPreferensi({ tombolLane: ["Escape", "KeyF", "KeyJ", "KeyK"] });
  assert.deepStrictEqual([...pBadKey.tombolLane], ["KeyD", "KeyF", "KeyJ", "KeyK"]);
  const pDupKey = G2.Penyimpanan.simpanPreferensi({ tombolLane: ["KeyD", "KeyD", "KeyJ", "KeyK"] });
  assert.deepStrictEqual([...pDupKey.tombolLane], ["KeyD", "KeyF", "KeyJ", "KeyK"]);

  // Reset default
  const pReset = G2.Penyimpanan.resetPreferensi();
  assert.strictEqual(pReset.approachMs, 1100);
  assert.strictEqual(pReset.offsetMs, 0);
  assert.strictEqual(pReset.posisiReceptor, "standar");

  // Corrupt JSON & localStorage ditolak -> tetap jalan tanpa error
  const G3 = muatKonteks(buatStorageMemori({ "jam-8-tepat.koleksi": "{corrupt" }));
  assert.strictEqual(G3.Penyimpanan.bacaPreferensi().approachMs, 1100);
  const G4 = muatKonteks({
    getItem() { throw new Error("SecurityError"); },
    setItem() { throw new Error("SecurityError"); }
  });
  assert.strictEqual(G4.Penyimpanan.simpanPreferensi({ approachMs: 550 }).approachMs, 550);
  assert.strictEqual(G4.Penyimpanan.baca().encoreTerbuka, false);
  console.log("PASS 4: Preferensi persistence, migrasi V1.1, clamp/remap validation, reset, & no-storage resilience");
}

// 5. Keyboard Remap pada RhythmAdapter & Jeda Hidden Skip saat Overlay Settings Terbuka
{
  const targetKey = buatEventTarget();
  const doc = buatEventTarget();
  doc.hidden = false;
  const pads = [0, 1, 2, 3].map(() => buatEventTarget());
  const hits = [];
  const inp = RhythmAdapter.pasangInput({
    targetKey, dokumen: doc, tombolLane: pads,
    tombolKode: ["KeyA", "KeyS", "KeyL", "Semicolon"],
    onTekan: (lane) => hits.push(lane)
  });
  targetKey.dispatch("keydown", { code: "KeyA", repeat: false, timeStamp: 10 });
  targetKey.dispatch("keydown", { code: "Semicolon", repeat: false, timeStamp: 11 });
  targetKey.dispatch("keydown", { code: "KeyD", repeat: false, timeStamp: 12 }); // lama tidak aktif lagi
  assert.deepStrictEqual(hits, [0, 3]);
  inp.lepas();

  // Hidden Skip timer berhenti saat Settings/Kalibrasi terbuka (setJedaEksternal)
  let tMs = 0;
  let qId = 0;
  const q = new Map();
  let picu = 0;
  const timer = PrologSkin.buatTimerSkip({
    targetDetik: 15,
    dokumen: doc,
    sekarang: () => tMs,
    setTimeout: (fn, ms) => { const id = ++qId; q.set(id, { fn, due: tMs + ms }); return id; },
    clearTimeout: (id) => q.delete(id),
    onTampil: () => picu++
  });
  function maju(ms) {
    tMs += ms;
    for (const [id, item] of [...q.entries()]) {
      if (item.due <= tMs) { q.delete(id); item.fn(); }
    }
  }
  timer.mulai();
  maju(10000); // 10 detik aktif
  timer.setJedaEksternal(true); // buka Settings
  maju(25000); // 25 detik di dalam Settings -> timer TIDAK boleh maju!
  assert.strictEqual(picu, 0);
  assert.strictEqual(timer.detikAktif(), 10);
  timer.setJedaEksternal(false); // tutup Settings
  maju(4900); // 14.9 detik aktif -> belum muncul
  assert.strictEqual(picu, 0);
  maju(100); // tepat 15.0 detik aktif -> muncul sekali
  assert.strictEqual(picu, 1);
  console.log("PASS 5: Keyboard remap aktif di adapter & timer Hidden Skip dijeda saat Settings terbuka");
}

// 6. Integritas index.html (ui-pengaturan.js, tombol Pengaturan menu, 0 fetch() lokal)
{
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const srcs = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map((m) => m[1]);
  assert(srcs.includes("js/ui-pengaturan.js"), "js/ui-pengaturan.js harus dimuat");
  assert(srcs.indexOf("js/ui-pengaturan.js") < srcs.indexOf("js/ui-inti.js"), "ui-pengaturan.js harus sebelum ui-inti.js");
  assert(html.includes('class="menu-pengaturan"'), "Tombol Pengaturan harus ada di menu utama");
  assert(html.includes('<p class="menu-versi">V1.1</p>'), "Versi menu tetap V1.1 selama M18");
  for (const s of srcs) {
    const isi = fs.readFileSync(path.join(root, s), "utf8");
    new vm.Script(isi, { filename: s });
    assert(!/\bfetch\s*\(/.test(isi), "Dilarang memakai fetch() lokal di " + s);
  }
  console.log("PASS 6: Integritas & sintaks seluruh " + srcs.length + " skrip index.html valid, 0 fetch()");
}
console.log("SEMUA ACCEPTANCE TESTS M18 LULUS.");
