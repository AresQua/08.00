// Dialog Pengaturan & Kalibrasi Offset (non-ranked, tersedia tanpa unlock Encore, jeda Hidden Skip saat terbuka).
(function () {
  "use strict";

  const { config, Penyimpanan, RhythmAdapter } = GAME;

  function elemen(tag, kelas, teks) {
    const el = document.createElement(tag);
    if (kelas) el.className = kelas;
    if (teks !== undefined) el.textContent = teks;
    return el;
  }

  let dialogEl = null;
  let sedangTerbuka = false;
  let pemanggilFokus = null;
  let onUbahAktif = null;
  let onTutupAktif = null;
  const pendengarTerbuka = new Set();

  // State internal preview & kalibrasi (selalu dibersihkan saat tutup).
  let rafPreview = 0;
  let timerKalibrasi = 0;
  let kalibrasiAktif = false;
  let laneCapture = -1;
  let onKeyCapture = null;
  let hitSoundPreview = null;

  function beriTahuStatusTerbuka(terbuka) {
    sedangTerbuka = terbuka;
    for (const fn of pendengarTerbuka) {
      try { fn(terbuka); } catch {}
    }
  }

  function hentikanPreviewDanKalibrasi() {
    if (rafPreview) {
      cancelAnimationFrame(rafPreview);
      rafPreview = 0;
    }
    if (timerKalibrasi) {
      clearInterval(timerKalibrasi);
      timerKalibrasi = 0;
    }
    kalibrasiAktif = false;
    laneCapture = -1;
    if (onKeyCapture) {
      window.removeEventListener("keydown", onKeyCapture, true);
      onKeyCapture = null;
    }
    if (hitSoundPreview) {
      hitSoundPreview.hancurkan();
      hitSoundPreview = null;
    }
  }

  function pastikanDialog(root) {
    if (dialogEl && dialogEl.isConnected) return dialogEl;
    dialogEl = root.querySelector(".laci-pengaturan");
    if (!dialogEl) {
      dialogEl = elemen("dialog", "laci-tas laci-pengaturan");
      dialogEl.setAttribute("aria-labelledby", "judul-pengaturan");
      root.append(dialogEl);
    }
    dialogEl.addEventListener("close", () => {
      hentikanPreviewDanKalibrasi();
      beriTahuStatusTerbuka(false);
      const cbTutup = onTutupAktif;
      onTutupAktif = null;
      onUbahAktif = null;
      if (cbTutup) cbTutup(Penyimpanan.bacaPreferensi());
      if (pemanggilFokus && typeof pemanggilFokus.focus === "function") {
        pemanggilFokus.focus({ preventScroll: true });
      }
      pemanggilFokus = null;
    });
    return dialogEl;
  }

  function bangunIsi(dialog, opsi = {}) {
    hentikanPreviewDanKalibrasi();
    let pref = Penyimpanan.bacaPreferensi();
    const r = config.rhythm;

    function simpanDanKabari(parsial) {
      pref = Penyimpanan.simpanPreferensi(parsial);
      if (onUbahAktif) onUbahAktif(pref);
      return pref;
    }

    const kepala = elemen("header", "pengaturan-kepala");
    const judul = elemen("h2", null, "Pengaturan Rhythm");
    judul.id = "judul-pengaturan";
    const btnTutupAtas = elemen("button", "pengaturan-tutup", "Tutup");
    btnTutupAtas.type = "button";
    btnTutupAtas.addEventListener("click", () => dialog.close());
    kepala.append(judul, btnTutupAtas);

    const badan = elemen("div", "pengaturan-badan");

    // 1. Preview kecepatan & posisi receptor (non-ranked, tanpa skor)
    const kotakPreview = elemen("div", "pengaturan-preview");
    const garisPreview = elemen("div", "pengaturan-preview-garis");
    const notePreview = elemen("div", "pengaturan-preview-note");
    kotakPreview.append(garisPreview, notePreview);

    function perbaruiGarisPreview() {
      const shift = (r.shiftReceptorPx && r.shiftReceptorPx[pref.posisiReceptor]) ?? 0;
      garisPreview.style.top = (68 + shift * 0.5) + "%";
    }
    perbaruiGarisPreview();

    const mulaiPreview = performance.now();
    function animasiPreview(nowMs) {
      if (!dialog.open) {
        rafPreview = 0;
        return;
      }
      const siklus = Math.max(400, pref.approachMs);
      const p = ((nowMs - mulaiPreview) % siklus) / siklus;
      notePreview.style.top = (p * 74) + "%";
      rafPreview = requestAnimationFrame(animasiPreview);
    }
    rafPreview = requestAnimationFrame(animasiPreview);

    // 2. Scroll Speed (Approach Time 500–1800 ms, default 1100, preset 550)
    const grupSpeed = elemen("section", "pengaturan-grup");
    const labelSpeed = elemen("label", "pengaturan-label", "Kecepatan Jatuh (Approach): " + pref.approachMs + " ms");
    labelSpeed.htmlFor = "input-approach-ms";
    const sliderSpeed = elemen("input", "pengaturan-slider");
    sliderSpeed.id = "input-approach-ms";
    sliderSpeed.type = "range";
    sliderSpeed.min = String(r.approachMinMs ?? 500);
    sliderSpeed.max = String(r.approachMaksMs ?? 1800);
    sliderSpeed.step = String(r.approachStepMs ?? 50);
    sliderSpeed.value = String(pref.approachMs);
    sliderSpeed.addEventListener("input", () => {
      const val = Number(sliderSpeed.value);
      simpanDanKabari({ approachMs: val });
      labelSpeed.textContent = "Kecepatan Jatuh (Approach): " + pref.approachMs + " ms";
    });
    const barisPresetSpeed = elemen("div", "pengaturan-baris");
    const btnCepat = elemen("button", "rhythm-chip", "Cepat (550 ms)");
    btnCepat.type = "button";
    btnCepat.addEventListener("click", () => {
      simpanDanKabari({ approachMs: r.approachPresetCepatMs ?? 550 });
      sliderSpeed.value = String(pref.approachMs);
      labelSpeed.textContent = "Kecepatan Jatuh (Approach): " + pref.approachMs + " ms";
    });
    const btnStandar = elemen("button", "rhythm-chip", "Standar (1100 ms)");
    btnStandar.type = "button";
    btnStandar.addEventListener("click", () => {
      simpanDanKabari({ approachMs: r.approachDefaultMs ?? 1100 });
      sliderSpeed.value = String(pref.approachMs);
      labelSpeed.textContent = "Kecepatan Jatuh (Approach): " + pref.approachMs + " ms";
    });
    barisPresetSpeed.append(btnCepat, btnStandar);
    grupSpeed.append(
      labelSpeed,
      sliderSpeed,
      barisPresetSpeed,
      elemen("p", "pengaturan-ket", "Nilai lebih kecil membuat note jatuh lebih cepat tanpa mengubah timing chart atau window judgment.")
    );

    // 3. Posisi Receptor (Atas / Standar / Bawah)
    const grupReceptor = elemen("section", "pengaturan-grup");
    grupReceptor.append(elemen("p", "pengaturan-label", "Posisi Garis & Zona Sentuh"));
    const barisRec = elemen("div", "pengaturan-baris");
    const tombolRec = new Map();
    for (const [id, teks] of [["atas", "Atas"], ["standar", "Standar"], ["bawah", "Bawah"]]) {
      const b = elemen("button", pref.posisiReceptor === id ? "rhythm-chip aktif" : "rhythm-chip", teks);
      b.type = "button";
      b.addEventListener("click", () => {
        simpanDanKabari({ posisiReceptor: id });
        for (const [k, btn] of tombolRec) btn.classList.toggle("aktif", k === pref.posisiReceptor);
        perbaruiGarisPreview();
      });
      tombolRec.set(id, b);
      barisRec.append(b);
    }
    grupReceptor.append(barisRec);

    // 4. Timing Offset (-200..+200 ms, step 5) + Wizard Kalibrasi Non-Ranked
    const grupOffset = elemen("section", "pengaturan-grup");
    const labelOffset = elemen("p", "pengaturan-label", "Timing Offset: " + (pref.offsetMs > 0 ? "+" : "") + pref.offsetMs + " ms");
    const barisOffset = elemen("div", "pengaturan-baris");
    function ubahOffset(baru) {
      simpanDanKabari({ offsetMs: baru });
      labelOffset.textContent = "Timing Offset: " + (pref.offsetMs > 0 ? "+" : "") + pref.offsetMs + " ms";
    }
    for (const [teks, delta] of [["-20", -20], ["-5", -5], ["0", null], ["+5", 5], ["+20", 20]]) {
      const b = elemen("button", "rhythm-chip", teks);
      b.type = "button";
      b.addEventListener("click", () => ubahOffset(delta === null ? 0 : pref.offsetMs + delta));
      barisOffset.append(b);
    }
    const ketOffset = elemen(
      "p",
      "pengaturan-ket",
      "Nilai + membaca ketukan lebih awal; nilai − lebih lambat. Ulangi kalibrasi bila mengganti audio/Bluetooth."
    );

    const kotakKalibrasi = elemen("div", "pengaturan-kalibrasi");
    const statusKal = elemen("p", "pengaturan-ket", "Kalibrasi non-ranked: 4 pemanasan + 12 ketukan mengikuti metronom.");
    const denyutKal = elemen("div", "kalibrasi-denyut");
    const barisKal = elemen("div", "pengaturan-baris");
    const btnMulaiKal = elemen("button", "rhythm-chip", "Mulai Kalibrasi");
    btnMulaiKal.type = "button";
    const btnKetukKal = elemen("button", "rhythm-btn rhythm-btn-utama", "Ketuk Sesuai Beat");
    btnKetukKal.type = "button";
    btnKetukKal.hidden = true;
    const btnTerapkanKal = elemen("button", "rhythm-chip aktif", "Terapkan");
    btnTerapkanKal.type = "button";
    btnTerapkanKal.hidden = true;

    let sampelKal = [];
    let waktuBeatTerakhir = 0;
    let saranKal = 0;
    const intervalBeatMs = 600;

    function hentikanKalibrasiLokal() {
      if (timerKalibrasi) {
        clearInterval(timerKalibrasi);
        timerKalibrasi = 0;
      }
      kalibrasiAktif = false;
      btnMulaiKal.textContent = "Mulai Kalibrasi";
      btnKetukKal.hidden = true;
    }

    btnMulaiKal.addEventListener("click", () => {
      if (kalibrasiAktif) {
        hentikanKalibrasiLokal();
        statusKal.textContent = "Kalibrasi dibatalkan.";
        return;
      }
      sampelKal = [];
      btnTerapkanKal.hidden = true;
      kalibrasiAktif = true;
      btnMulaiKal.textContent = "Batal";
      btnKetukKal.hidden = false;
      if (!hitSoundPreview) hitSoundPreview = RhythmAdapter.buatHitSound();

      waktuBeatTerakhir = performance.now();
      const bunyiBeat = () => {
        waktuBeatTerakhir = performance.now();
        denyutKal.classList.remove("aktif");
        void denyutKal.offsetWidth;
        denyutKal.classList.add("aktif");
        hitSoundPreview.mainkan(Math.max(40, pref.volumeMusik), "perfect");
      };
      bunyiBeat();
      timerKalibrasi = setInterval(bunyiBeat, intervalBeatMs);
      statusKal.textContent = "Ketuk tombol mengikuti denyut (0 / 16)...";
    });

    btnKetukKal.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      if (!kalibrasiAktif) return;
      const sekarang = performance.now();
      let selisih = sekarang - waktuBeatTerakhir;
      if (selisih > intervalBeatMs / 2) selisih -= intervalBeatMs;
      sampelKal.push(selisih);
      const totalTarget = (r.kalibrasiPemanasanTap ?? 4) + (r.kalibrasiMinTap ?? 12);
      statusKal.textContent = "Ketukan tercatat: " + sampelKal.length + " / " + totalTarget;

      if (sampelKal.length >= totalTarget) {
        hentikanKalibrasiLokal();
        const hasil = RhythmAdapter.hitungOffsetKalibrasi(sampelKal);
        if (hasil.ok) {
          saranKal = hasil.offsetDisarankanMs;
          statusKal.textContent = "Median error " + hasil.medianErrorMs.toFixed(1) + " ms → saran offset "
            + (saranKal > 0 ? "+" : "") + saranKal + " ms.";
          btnTerapkanKal.textContent = "Terapkan (" + (saranKal > 0 ? "+" : "") + saranKal + " ms)";
          btnTerapkanKal.hidden = false;
        } else {
          statusKal.textContent = hasil.alasan;
        }
      }
    });

    btnTerapkanKal.addEventListener("click", () => {
      ubahOffset(saranKal);
      btnTerapkanKal.hidden = true;
      statusKal.textContent = "Offset diterapkan.";
    });

    barisKal.append(btnMulaiKal, btnTerapkanKal);
    kotakKalibrasi.append(statusKal, denyutKal, btnKetukKal, barisKal);
    grupOffset.append(labelOffset, barisOffset, ketOffset, kotakKalibrasi);

    // 5. Volume Musik & Volume Hit Sound
    const grupAudio = elemen("section", "pengaturan-grup");
    const labelVolMusik = elemen("label", "pengaturan-label", "Volume Musik: " + pref.volumeMusik + "%");
    labelVolMusik.htmlFor = "input-vol-musik";
    const sliderVolMusik = elemen("input", "pengaturan-slider");
    sliderVolMusik.id = "input-vol-musik";
    sliderVolMusik.type = "range";
    sliderVolMusik.min = "0";
    sliderVolMusik.max = "100";
    sliderVolMusik.step = "5";
    sliderVolMusik.value = String(pref.volumeMusik);
    sliderVolMusik.addEventListener("input", () => {
      simpanDanKabari({ volumeMusik: Number(sliderVolMusik.value) });
      labelVolMusik.textContent = "Volume Musik: " + pref.volumeMusik + "%";
    });

    const labelVolHit = elemen("label", "pengaturan-label", "Hit Sound (Opsional): " + (pref.volumeHit === 0 ? "Mati" : pref.volumeHit + "%"));
    labelVolHit.htmlFor = "input-vol-hit";
    const sliderVolHit = elemen("input", "pengaturan-slider");
    sliderVolHit.id = "input-vol-hit";
    sliderVolHit.type = "range";
    sliderVolHit.min = "0";
    sliderVolHit.max = "100";
    sliderVolHit.step = "10";
    sliderVolHit.value = String(pref.volumeHit);
    sliderVolHit.addEventListener("input", () => {
      simpanDanKabari({ volumeHit: Number(sliderVolHit.value) });
      labelVolHit.textContent = "Hit Sound (Opsional): " + (pref.volumeHit === 0 ? "Mati" : pref.volumeHit + "%");
    });
    grupAudio.append(labelVolMusik, sliderVolMusik, labelVolHit, sliderVolHit);

    // 6. Efek Visual, Early/Late, Getaran (opsional), Lebar Desktop
    const grupVisual = elemen("section", "pengaturan-grup");
    grupVisual.append(elemen("p", "pengaturan-label", "Efek Visual"));
    const barisEfek = elemen("div", "pengaturan-baris");
    const tombolEfek = new Map();
    for (const [id, teks] of [["off", "Off"], ["low", "Low"], ["full", "Full"]]) {
      const b = elemen("button", pref.efekVisual === id ? "rhythm-chip aktif" : "rhythm-chip", teks);
      b.type = "button";
      b.addEventListener("click", () => {
        simpanDanKabari({ efekVisual: id });
        for (const [k, btn] of tombolEfek) btn.classList.toggle("aktif", k === pref.efekVisual);
      });
      tombolEfek.set(id, b);
      barisEfek.append(b);
    }

    const labelEarly = elemen("label", "pengaturan-cek");
    const cekEarly = elemen("input");
    cekEarly.type = "checkbox";
    cekEarly.checked = pref.tampilEarlyLate;
    cekEarly.addEventListener("change", () => simpanDanKabari({ tampilEarlyLate: cekEarly.checked }));
    labelEarly.append(cekEarly, elemen("span", null, "Tampilkan indikator Early / Late (−/+ ms)"));
    grupVisual.append(barisEfek, labelEarly);

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      const labelGetar = elemen("label", "pengaturan-cek");
      const cekGetar = elemen("input");
      cekGetar.type = "checkbox";
      cekGetar.checked = pref.getaran;
      cekGetar.addEventListener("change", () => simpanDanKabari({ getaran: cekGetar.checked }));
      labelGetar.append(cekGetar, elemen("span", null, "Getaran singkat saat mengenai note"));
      grupVisual.append(labelGetar);
    }

    const barisLebar = elemen("div", "pengaturan-baris");
    const tombolLebar = new Map();
    for (const [id, teks] of [["standar", "Bingkai 390px"], ["lebar", "Lebar Desktop 520px"]]) {
      const b = elemen("button", pref.lebarDesktop === id ? "rhythm-chip aktif" : "rhythm-chip", teks);
      b.type = "button";
      b.addEventListener("click", () => {
        simpanDanKabari({ lebarDesktop: id });
        for (const [k, btn] of tombolLebar) btn.classList.toggle("aktif", k === pref.lebarDesktop);
      });
      tombolLebar.set(id, b);
      barisLebar.append(b);
    }
    grupVisual.append(elemen("p", "pengaturan-label", "Lebar Area Rhythm (Desktop)"), barisLebar);

    // 7. Remap Keyboard (4 kode fisik unik)
    const grupRemap = elemen("section", "pengaturan-grup");
    grupRemap.append(elemen("p", "pengaturan-label", "Tombol Keyboard (4 Lane)"));
    const pesanRemap = elemen("p", "pengaturan-ket", "Ketuk lane lalu tekan tombol keyboard baru.");
    const barisRemap = elemen("div", "pengaturan-baris");
    const tombolRemap = [];

    function segarkanTombolRemap() {
      tombolRemap.forEach((btn, idx) => {
        btn.textContent = "L" + (idx + 1) + ": " + (laneCapture === idx ? "..." : RhythmAdapter.labelTombol(pref.tombolLane[idx]));
        btn.classList.toggle("aktif", laneCapture === idx);
      });
    }

    for (let i = 0; i < (r.jumlahLane ?? 4); i++) {
      const b = elemen("button", "rhythm-chip", "L" + (i + 1) + ": " + RhythmAdapter.labelTombol(pref.tombolLane[i]));
      b.type = "button";
      b.disabled = Boolean(opsi.kunciRemap);
      b.addEventListener("click", () => {
        laneCapture = i;
        pesanRemap.textContent = "Tekan tombol baru untuk Lane " + (i + 1) + " (Escape untuk batal).";
        segarkanTombolRemap();
        if (onKeyCapture) window.removeEventListener("keydown", onKeyCapture, true);
        onKeyCapture = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          if (ev.code === "Escape") {
            laneCapture = -1;
            window.removeEventListener("keydown", onKeyCapture, true);
            onKeyCapture = null;
            pesanRemap.textContent = "Remap dibatalkan.";
            segarkanTombolRemap();
            return;
          }
          const terlarang = new Set(r.tombolTerlarang ?? ["Escape", "Tab", "Enter", "Space"]);
          if (terlarang.has(ev.code)) {
            pesanRemap.textContent = "Tombol " + ev.code + " tidak boleh dipakai.";
            return;
          }
          if (pref.tombolLane.some((k, idx) => idx !== laneCapture && k === ev.code)) {
            pesanRemap.textContent = "Tombol " + RhythmAdapter.labelTombol(ev.code) + " sudah dipakai lane lain.";
            return;
          }
          const baru = [...pref.tombolLane];
          baru[laneCapture] = ev.code;
          simpanDanKabari({ tombolLane: baru });
          pesanRemap.textContent = "Lane " + (laneCapture + 1) + " diatur ke " + RhythmAdapter.labelTombol(ev.code) + ".";
          laneCapture = -1;
          window.removeEventListener("keydown", onKeyCapture, true);
          onKeyCapture = null;
          segarkanTombolRemap();
        };
        window.addEventListener("keydown", onKeyCapture, true);
      });
      tombolRemap.push(b);
      barisRemap.append(b);
    }
    grupRemap.append(barisRemap, pesanRemap);

    // 8. Tombol Reset Default & Tutup
    const kaki = elemen("footer", "pengaturan-kaki");
    const btnReset = elemen("button", "rhythm-btn", "Reset Default");
    btnReset.type = "button";
    btnReset.addEventListener("click", () => {
      pref = Penyimpanan.resetPreferensi();
      if (onUbahAktif) onUbahAktif(pref);
      bangunIsi(dialog, opsi);
    });
    const btnSelesai = elemen("button", "rhythm-btn rhythm-btn-utama", "Simpan & Tutup");
    btnSelesai.type = "button";
    btnSelesai.addEventListener("click", () => dialog.close());
    kaki.append(btnReset, btnSelesai);

    badan.append(kotakPreview, grupSpeed, grupReceptor, grupOffset, grupAudio, grupVisual, grupRemap);
    dialog.replaceChildren(kepala, badan, kaki);
  }

  function buka(root, opsi = {}) {
    const dialog = pastikanDialog(root || document.querySelector("#app"));
    pemanggilFokus = document.activeElement;
    onUbahAktif = opsi.onUbah || null;
    onTutupAktif = opsi.onTutup || null;
    bangunIsi(dialog, opsi);
    beriTahuStatusTerbuka(true);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function pantauStatus(fn) {
    pendengarTerbuka.add(fn);
    return () => pendengarTerbuka.delete(fn);
  }

  GAME.PengaturanUI = {
    buka,
    pantauStatus,
    sedangTerbuka: () => sedangTerbuka
  };
})();
