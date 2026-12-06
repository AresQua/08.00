// Renderer Canvas 2D khusus playfield rhythm (menerima snapshot state dan waktu audio saja).
(function () {
  "use strict";

  const { config, RhythmEngine } = GAME;

  const WARNA = {
    latarAtas: "#0b1020",
    latarBawah: "#15122b",
    garisLane: "rgba(182, 206, 232, 0.14)",
    garisJudgment: "#f2fbff",
    garisChord: "rgba(255, 255, 255, 0.55)",
    laneAktif: [
      "rgba(46, 230, 214, 0.16)",
      "rgba(255, 92, 168, 0.16)",
      "rgba(255, 92, 168, 0.16)",
      "rgba(46, 230, 214, 0.16)"
    ],
    note: ["#2ee6d6", "#ff5ca8", "#ff5ca8", "#2ee6d6"],
    noteTepi: ["#b6fff8", "#ffd0e6", "#ffd0e6", "#b6fff8"],
    efek: {
      perfect: "#3cf2de",
      good: "#ffd166",
      miss: "#ff6b7a",
      ghost: "#8a9ab8"
    },
    reseptor: "rgba(230, 244, 255, 0.24)",
    teksLabel: "rgba(220, 236, 252, 0.65)"
  };

  const LABEL_LANE = ["D", "F", "J", "K"];

  function buat(canvas, opsi = {}) {
    if (!canvas || typeof canvas.getContext !== "function") {
      return { ok: false, alasan: "Elemen Canvas tidak tersedia." };
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { ok: false, alasan: "Konteks Canvas 2D tidak didukung pada peramban ini." };
    }

    const jumlahLane = opsi.jumlahLane ?? config.rhythm.jumlahLane;
    const dprMaks = opsi.dprMaks ?? config.rhythm.dprMaks;
    const approachMs = opsi.approachMs ?? 1100;
    const durasiEfekMs = 240;

    let reducedMotion = Boolean(opsi.reducedMotion);
    let laneAktif = Array(jumlahLane).fill(false);
    const efek = [];

    const geo = {
      lebar: 360,
      tinggi: 480,
      dpr: 1,
      lebarLane: 90,
      marginAtas: 14,
      garisJudgmentY: 420,
      tinggiNote: 18,
      jarakJatuh: 406
    };

    let gradLatar = null;

    function bangunGradien() {
      if (typeof ctx.createLinearGradient !== "function") {
        gradLatar = WARNA.latarAtas;
        return;
      }
      const g = ctx.createLinearGradient(0, 0, 0, geo.tinggi);
      g.addColorStop(0, WARNA.latarAtas);
      g.addColorStop(1, WARNA.latarBawah);
      gradLatar = g;
    }

    function sesuaikanUkuran(lebarCss, tinggiCss, dprAktual) {
      const lebar = Math.max(1, Math.round(lebarCss || canvas.clientWidth || 360));
      const tinggi = Math.max(1, Math.round(tinggiCss || canvas.clientHeight || 480));
      const dprMentah = Number.isFinite(dprAktual) ? dprAktual : (window.devicePixelRatio || 1);
      const dpr = Math.min(Math.max(1, dprMentah), dprMaks);

      // Backing buffer mengikuti DPR (dibatasi dprMaks) tanpa mengubah ukuran CSS.
      const lebarBuffer = Math.max(1, Math.round(lebar * dpr));
      const tinggiBuffer = Math.max(1, Math.round(tinggi * dpr));
      if (canvas.width !== lebarBuffer) canvas.width = lebarBuffer;
      if (canvas.height !== tinggiBuffer) canvas.height = tinggiBuffer;

      if (typeof ctx.setTransform === "function") {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      geo.lebar = lebar;
      geo.tinggi = tinggi;
      geo.dpr = dpr;
      geo.lebarLane = lebar / jumlahLane;
      geo.marginAtas = 14;
      geo.garisJudgmentY = Math.round(tinggi * 0.86);
      geo.tinggiNote = Math.max(14, Math.min(22, Math.round(tinggi * 0.036)));
      geo.jarakJatuh = Math.max(40, geo.garisJudgmentY - geo.marginAtas);
      bangunGradien();

      return { ...geo, lebarBuffer, tinggiBuffer };
    }

    function hitungYNote(noteTimeMs, waktuEfektifMs) {
      const sisaMs = noteTimeMs - waktuEfektifMs;
      const progres = 1 - sisaMs / approachMs;
      return geo.marginAtas + progres * geo.jarakJatuh;
    }

    function setLaneAktif(lane, aktif) {
      if (lane >= 0 && lane < jumlahLane) laneAktif[lane] = Boolean(aktif);
    }

    function setReducedMotion(aktif) {
      reducedMotion = Boolean(aktif);
    }

    function catatEfek(lane, hasil, nowMs) {
      if (lane < 0 || lane >= jumlahLane) return;
      efek.push({ lane, hasil, mulaiMs: nowMs });
      if (efek.length > 24) efek.shift();
    }

    function reset() {
      laneAktif = Array(jumlahLane).fill(false);
      efek.length = 0;
    }

    function gambar(state, songTimeMs, nowMs = 0) {
      const { lebar, tinggi, lebarLane, garisJudgmentY, tinggiNote } = geo;

      // Latar belakang playfield
      ctx.fillStyle = gradLatar || WARNA.latarAtas;
      ctx.fillRect(0, 0, lebar, tinggi);

      // Sorotan lane ditekan & pembatas lane
      for (let i = 0; i < jumlahLane; i++) {
        const x = i * lebarLane;
        if (laneAktif[i]) {
          ctx.fillStyle = WARNA.laneAktif[i % WARNA.laneAktif.length];
          ctx.fillRect(x, 0, lebarLane, tinggi);
        }
        if (i > 0) {
          ctx.fillStyle = WARNA.garisLane;
          ctx.fillRect(Math.round(x), 0, 1, tinggi);
        }
      }

      // Garis judgment & reseptor tiap lane
      ctx.fillStyle = WARNA.garisJudgment;
      ctx.fillRect(0, garisJudgmentY - 1, lebar, 3);

      const padReseptor = Math.max(6, Math.round(lebarLane * 0.12));
      for (let i = 0; i < jumlahLane; i++) {
        const rx = i * lebarLane + padReseptor;
        const rw = lebarLane - padReseptor * 2;
        ctx.strokeStyle = laneAktif[i] ? WARNA.note[i % WARNA.note.length] : WARNA.reseptor;
        ctx.lineWidth = laneAktif[i] ? 2.5 : 1.5;
        ctx.strokeRect(rx, garisJudgmentY - tinggiNote * 0.5, rw, tinggiNote);

        ctx.fillStyle = WARNA.teksLabel;
        ctx.font = "600 12px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(LABEL_LANE[i] || String(i + 1), i * lebarLane + lebarLane * 0.5, garisJudgmentY + tinggiNote + 12);
      }

      // Render hanya note yang berada pada jendela terlihat + margin kecil
      if (state && state.notes && state.notes.length > 0) {
        const { awal, akhir, waktuEfektifMs } = RhythmEngine.rentangTerlihat(
          state,
          songTimeMs,
          approachMs + 120,
          140
        );

        const padNote = Math.max(5, Math.round(lebarLane * 0.1));
        const lebarNote = Math.max(10, lebarLane - padNote * 2);

        for (let i = awal; i < akhir; i++) {
          const note = state.notes[i];
          if (note.status !== "menunggu") continue;

          const y = hitungYNote(note.timeMs, waktuEfektifMs);
          if (y < -tinggiNote || y > tinggi + tinggiNote) continue;

          // Penanda chord tipis bila note berikutnya berbagi timestamp sama
          if (i + 1 < akhir) {
            const berikut = state.notes[i + 1];
            if (berikut.status === "menunggu" && berikut.timeMs === note.timeMs) {
              const x1 = note.lane * lebarLane + lebarLane * 0.5;
              const x2 = berikut.lane * lebarLane + lebarLane * 0.5;
              ctx.fillStyle = WARNA.garisChord;
              ctx.fillRect(Math.min(x1, x2), Math.round(y) - 1, Math.abs(x2 - x1), 2);
            }
          }

          const x = note.lane * lebarLane + padNote;
          const yAtas = Math.round(y - tinggiNote * 0.5);
          ctx.fillStyle = WARNA.note[note.lane % WARNA.note.length];
          ctx.fillRect(x, yAtas, lebarNote, tinggiNote);
          ctx.fillStyle = WARNA.noteTepi[note.lane % WARNA.noteTepi.length];
          ctx.fillRect(x, yAtas, lebarNote, 3);
        }
      }

      // Efek hit singkat (dikurangi saat prefers-reduced-motion aktif)
      for (let i = efek.length - 1; i >= 0; i--) {
        const item = efek[i];
        const umur = nowMs - item.mulaiMs;
        const batas = reducedMotion ? 110 : durasiEfekMs;
        if (umur < 0 || umur > batas) {
          efek.splice(i, 1);
          continue;
        }
        const sisa = 1 - umur / batas;
        const cx = item.lane * lebarLane + lebarLane * 0.5;
        const warna = WARNA.efek[item.hasil] || WARNA.garisJudgment;

        ctx.save();
        ctx.globalAlpha = Math.max(0, sisa * (reducedMotion ? 0.6 : 0.85));
        ctx.strokeStyle = warna;
        ctx.lineWidth = 2.5;
        const radius = reducedMotion ? 16 : 14 + (1 - sisa) * 20;
        ctx.beginPath();
        ctx.arc(cx, garisJudgmentY, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    return {
      ok: true,
      sesuaikanUkuran,
      hitungYNote,
      setLaneAktif,
      setReducedMotion,
      catatEfek,
      reset,
      gambar,
      geometri: () => ({ ...geo })
    };
  }

  GAME.RhythmRenderer = { buat };
})();
