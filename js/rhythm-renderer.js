// Renderer Canvas 2D khusus playfield rhythm (shared geometry Canvas <-> DOM, visual Neura 08.00, pool efek ringan).
(function () {
  "use strict";

  const { config, RhythmEngine } = GAME;

  const WARNA = {
    latarAtas: "#0e1528",
    latarTengah: "#161d34",
    latarBawah: "#101424",
    garisLane: "rgba(148, 178, 206, 0.16)",
    garisJudgment: "#39c5bb",
    garisJudgmentInti: "#e8fffd",
    garisChord: "rgba(232, 247, 255, 0.72)",
    laneAktif: [
      "rgba(57, 197, 187, 0.16)",
      "rgba(255, 143, 184, 0.16)",
      "rgba(255, 143, 184, 0.16)",
      "rgba(57, 197, 187, 0.16)"
    ],
    note: ["#39c5bb", "#ff8fb8", "#ff8fb8", "#39c5bb"],
    noteTepi: ["#c5fff9", "#ffe0ec", "#ffe0ec", "#c5fff9"],
    efek: {
      perfect: "#39c5bb",
      good: "#ffd166",
      miss: "#ff6b7a",
      ghost: "#8a9ab8"
    }
  };

  // Single source of truth geometri antara Canvas playfield dan DOM unified receptor/touch zone.
  function hitungGeometriPlayfield(opsi = {}) {
    const lebar = Math.max(1, Math.round(opsi.lebar || 360));
    const tinggi = Math.max(1, Math.round(opsi.tinggi || 480));
    const jumlahLane = opsi.jumlahLane ?? config.rhythm.jumlahLane ?? 4;
    const landscape = Boolean(opsi.landscape);
    const shiftPx = Number.isFinite(opsi.shiftPx) ? opsi.shiftPx : 0;
    const safeBottomPx = Number.isFinite(opsi.safeBottomPx) ? Math.max(0, opsi.safeBottomPx) : 0;

    const rasioGaris = landscape ? 0.61 : 0.68;
    const tinggiPad = landscape
      ? 64
      : Math.max(60, Math.min(110, Math.round(tinggi * 0.165)));
    const tinggiScoreBawah = landscape ? 24 : 34;
    const marginAtas = 14;
    const atasPadOffset = 14;

    const minY = Math.max(92, Math.round(tinggi * 0.42));
    const maksY = Math.max(minY, tinggi - safeBottomPx - tinggiScoreBawah - (tinggiPad - atasPadOffset) - 4);
    const yMentah = Math.round(tinggi * rasioGaris) + shiftPx;
    const garisJudgmentY = Math.max(minY, Math.min(maksY, yMentah));

    const padTop = Math.max(0, garisJudgmentY - atasPadOffset);
    const padBottom = Math.min(tinggi, padTop + tinggiPad);
    const tinggiPadAktual = Math.max(44, padBottom - padTop);
    const lebarLane = lebar / jumlahLane;
    const tinggiNote = Math.max(12, Math.min(18, Math.round(tinggi * 0.026)));
    const jarakJatuh = Math.max(40, garisJudgmentY - marginAtas);

    return {
      lebar,
      tinggi,
      jumlahLane,
      landscape,
      lebarLane,
      marginAtas,
      atasPadOffset,
      garisJudgmentY,
      padTop,
      tinggiPad: tinggiPadAktual,
      padBottom: padTop + tinggiPadAktual,
      tinggiScoreBawah,
      tinggiNote,
      jarakJatuh,
      shiftPx
    };
  }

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
    let approachMs = opsi.approachMs ?? config.rhythm.approachDefaultMs ?? 1100;
    let efekVisual = opsi.efekVisual ?? "low"; // off | low | full
    let reducedMotion = Boolean(opsi.reducedMotion);
    const durasiEfekMs = 190;

    let laneAktif = Array(jumlahLane).fill(false);

    // Fixed-size object pool untuk ring & partikel agar nol alokasi GC saat render.
    const POOL_EFEK = 24;
    const poolEfek = Array.from({ length: POOL_EFEK }, () => ({
      aktif: false, lane: 0, hasil: "perfect", mulaiMs: 0
    }));
    let indeksEfek = 0;

    const POOL_PARTIKEL = 32;
    const poolPartikel = Array.from({ length: POOL_PARTIKEL }, () => ({
      aktif: false, x: 0, y: 0, vx: 0, vy: 0, warna: "#39c5bb", mulaiMs: 0
    }));
    let indeksPartikel = 0;

    let geo = {
      ...hitungGeometriPlayfield({ lebar: 360, tinggi: 480, jumlahLane }),
      dpr: 1
    };
    let gradLatar = null;

    function bangunGradien() {
      if (typeof ctx.createLinearGradient !== "function") {
        gradLatar = WARNA.latarAtas;
        return;
      }
      const g = ctx.createLinearGradient(0, 0, 0, geo.tinggi);
      g.addColorStop(0, WARNA.latarAtas);
      g.addColorStop(0.55, WARNA.latarTengah);
      g.addColorStop(1, WARNA.latarBawah);
      gradLatar = g;
    }

    function sesuaikanUkuran(lebarCss, tinggiCss, dprAktual, opsiLayout = {}) {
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

      geo = {
        ...hitungGeometriPlayfield({
          lebar,
          tinggi,
          jumlahLane,
          landscape: opsiLayout.landscape,
          shiftPx: opsiLayout.shiftPx,
          safeBottomPx: opsiLayout.safeBottomPx
        }),
        dpr,
        lebarBuffer,
        tinggiBuffer
      };
      bangunGradien();

      return { ...geo };
    }

    function hitungYNote(noteTimeMs, waktuEfektifMs) {
      const sisaMs = noteTimeMs - waktuEfektifMs;
      const progres = 1 - sisaMs / approachMs;
      return geo.marginAtas + progres * geo.jarakJatuh;
    }

    function aturApproachMs(ms) {
      if (Number.isFinite(ms) && ms > 0) approachMs = ms;
    }

    function aturEfekVisual(mode) {
      if (mode === "off" || mode === "low" || mode === "full") efekVisual = mode;
    }

    function setLaneAktif(lane, aktif) {
      if (lane >= 0 && lane < jumlahLane) laneAktif[lane] = Boolean(aktif);
    }

    function setReducedMotion(aktif) {
      reducedMotion = Boolean(aktif);
    }

    function catatEfek(lane, hasil, nowMs) {
      if (lane < 0 || lane >= jumlahLane) return;
      if (efekVisual === "off") return;

      const slot = poolEfek[indeksEfek];
      indeksEfek = (indeksEfek + 1) % POOL_EFEK;
      slot.aktif = true;
      slot.lane = lane;
      slot.hasil = hasil;
      slot.mulaiMs = nowMs;

      if (efekVisual === "full" && !reducedMotion && (hasil === "perfect" || hasil === "good")) {
        const cx = lane * geo.lebarLane + geo.lebarLane * 0.5;
        const cy = geo.garisJudgmentY;
        const warna = WARNA.efek[hasil] || WARNA.garisJudgment;
        const sudut = [-2.4, -1.9, -1.2, -0.7];
        for (let k = 0; k < sudut.length; k++) {
          const p = poolPartikel[indeksPartikel];
          indeksPartikel = (indeksPartikel + 1) % POOL_PARTIKEL;
          p.aktif = true;
          p.x = cx;
          p.y = cy;
          p.vx = Math.cos(sudut[k]) * 0.11;
          p.vy = Math.sin(sudut[k]) * 0.14;
          p.warna = warna;
          p.mulaiMs = nowMs;
        }
      }
    }

    function reset() {
      laneAktif = Array(jumlahLane).fill(false);
      for (let i = 0; i < POOL_EFEK; i++) poolEfek[i].aktif = false;
      for (let i = 0; i < POOL_PARTIKEL; i++) poolPartikel[i].aktif = false;
    }

    function gambarNoteBulat(x, y, w, h, warna, warnaTepi) {
      const r = Math.min(6, h * 0.45);
      ctx.fillStyle = warna;
      if (typeof ctx.roundRect === "function" && typeof ctx.beginPath === "function") {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, w, h);
      }
      // Highlight atas tipis untuk kontras & keterbacaan pada Extreme.
      ctx.fillStyle = warnaTepi;
      ctx.fillRect(x + 3, y + 1, Math.max(2, w - 6), 2.5);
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
          ctx.fillRect(x, 0, lebarLane, garisJudgmentY + 12);
        }
        if (i > 0) {
          ctx.fillStyle = WARNA.garisLane;
          ctx.fillRect(Math.round(x), 0, 1, tinggi);
        }
      }

      // Garis judgment utama (selaras 1:1 dengan zona receptor DOM)
      ctx.fillStyle = WARNA.garisJudgment;
      ctx.fillRect(0, garisJudgmentY - 1, lebar, 3);
      ctx.fillStyle = WARNA.garisJudgmentInti;
      ctx.fillRect(0, garisJudgmentY, lebar, 1);

      // Render hanya note pada jendela terlihat + margin kecil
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

          // Penanda chord horizontal tipis bila note berikutnya berbagi timestamp sama
          if (i + 1 < akhir) {
            const berikut = state.notes[i + 1];
            if (berikut.status === "menunggu" && berikut.timeMs === note.timeMs) {
              const x1 = note.lane * lebarLane + lebarLane * 0.5;
              const x2 = berikut.lane * lebarLane + lebarLane * 0.5;
              ctx.fillStyle = WARNA.garisChord;
              ctx.fillRect(Math.min(x1, x2), Math.round(y) - 1, Math.abs(x2 - x1), 2.5);
            }
          }

          const x = note.lane * lebarLane + padNote;
          const yAtas = Math.round(y - tinggiNote * 0.5);
          gambarNoteBulat(
            x,
            yAtas,
            lebarNote,
            tinggiNote,
            WARNA.note[note.lane % WARNA.note.length],
            WARNA.noteTepi[note.lane % WARNA.noteTepi.length]
          );
        }
      }

      if (efekVisual === "off") return;

      // Efek hit terikat pool (tidak menutupi note jatuh)
      const batasEfek = reducedMotion ? 100 : durasiEfekMs;
      for (let i = 0; i < POOL_EFEK; i++) {
        const item = poolEfek[i];
        if (!item.aktif) continue;
        const umur = nowMs - item.mulaiMs;
        if (umur < 0 || umur > batasEfek) {
          item.aktif = false;
          continue;
        }
        const sisa = 1 - umur / batasEfek;
        const cx = item.lane * lebarLane + lebarLane * 0.5;
        const warna = WARNA.efek[item.hasil] || WARNA.garisJudgment;

        ctx.save();
        ctx.globalAlpha = Math.max(0, sisa * (reducedMotion ? 0.5 : 0.8));
        ctx.strokeStyle = warna;
        ctx.lineWidth = 2.5;
        const radius = reducedMotion ? 14 : 12 + (1 - sisa) * 18;
        ctx.beginPath();
        ctx.arc(cx, garisJudgmentY, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (efekVisual === "full" && !reducedMotion) {
        const batasPartikel = 200;
        for (let i = 0; i < POOL_PARTIKEL; i++) {
          const p = poolPartikel[i];
          if (!p.aktif) continue;
          const umur = nowMs - p.mulaiMs;
          if (umur < 0 || umur > batasPartikel) {
            p.aktif = false;
            continue;
          }
          const sisa = 1 - umur / batasPartikel;
          ctx.save();
          ctx.globalAlpha = Math.max(0, sisa * 0.85);
          ctx.fillStyle = p.warna;
          ctx.fillRect(p.x + p.vx * umur - 2, p.y + p.vy * umur - 2, 4, 4);
          ctx.restore();
        }
      }
    }

    return {
      ok: true,
      sesuaikanUkuran,
      aturApproachMs,
      aturEfekVisual,
      hitungYNote,
      setLaneAktif,
      setReducedMotion,
      catatEfek,
      reset,
      gambar,
      geometri: () => ({ ...geo })
    };
  }

  GAME.RhythmRenderer = { buat, hitungGeometriPlayfield };
})();
