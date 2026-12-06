// Modul resolusi prolog murni (tanpa DOM, Canvas, audio, atau timer browser).
(function () {
  "use strict";

  const { config } = GAME;
  const cfg = config.prolog;

  function apakahObjek(nilai) {
    return typeof nilai === "object" && nilai !== null && !Array.isArray(nilai);
  }

  function jamMalam(jumlahAttempt) {
    if (!Number.isInteger(jumlahAttempt) || jumlahAttempt < 0 || jumlahAttempt > cfg.maksAttempt) {
      throw new RangeError("Jumlah percobaan prolog harus bilangan bulat 0.." + cfg.maksAttempt + ".");
    }
    const menitTotal = cfg.menitMulaiMalam + jumlahAttempt * cfg.menitPerAttempt;
    const menitTampil = ((menitTotal % cfg.menitPerHari) + cfg.menitPerHari) % cfg.menitPerHari;
    return { menitTotal, menitTampil };
  }

  function kategoriAkurasi(akurasi) {
    if (typeof akurasi !== "number" || !Number.isFinite(akurasi) || akurasi < 0 || akurasi > 100) {
      throw new RangeError("Akurasi harus berupa angka 0..100.");
    }
    // Tanpa pembulatan: rendah < 50, sedang >= 50 dan < 85, tinggi >= 85.
    if (akurasi < cfg.ambangAkurasi.sedang) return "rendah";
    if (akurasi < cfg.ambangAkurasi.tinggi) return "sedang";
    return "tinggi";
  }

  function validasiDaftarAttempt(daftar) {
    if (!Array.isArray(daftar)) return { ok: false, alasan: "Daftar percobaan prolog harus berupa array." };
    if (daftar.length > cfg.maksAttempt) {
      return { ok: false, alasan: "Jumlah percobaan melebihi batas maksimum (" + cfg.maksAttempt + ")." };
    }

    for (let i = 0; i < daftar.length; i++) {
      const item = daftar[i];
      if (!apakahObjek(item)) return { ok: false, alasan: "Percobaan ke-" + (i + 1) + " harus berupa objek." };

      const { stage, accuracy, retry } = item;
      const indeks = cfg.urutanStage.indexOf(stage);
      if (indeks === -1) return { ok: false, alasan: "Stage tidak dikenal pada percobaan ke-" + (i + 1) + ": " + stage };
      if (typeof accuracy !== "number" || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
        return { ok: false, alasan: "Akurasi tidak valid pada percobaan ke-" + (i + 1) + "." };
      }
      if (typeof retry !== "boolean") {
        return { ok: false, alasan: "Status retry harus boolean pada percobaan ke-" + (i + 1) + "." };
      }

      if (i === 0) {
        if (indeks !== 0) return { ok: false, alasan: "Percobaan pertama harus dimulai dari stage " + cfg.urutanStage[0] + "." };
        if (retry) return { ok: false, alasan: "Percobaan pertama tidak boleh bertanda retry." };
      } else {
        const sebelumnya = daftar[i - 1];
        const indeksSebelumnya = cfg.urutanStage.indexOf(sebelumnya.stage);
        if (retry) {
          if (indeks !== indeksSebelumnya) {
            return { ok: false, alasan: "Retry pada percobaan ke-" + (i + 1) + " harus mengulang stage yang sama." };
          }
        } else {
          if (sebelumnya.accuracy < cfg.ambangClear) {
            return { ok: false, alasan: "Tidak bisa lanjut stage sebelum percobaan sebelumnya clear (>= " + cfg.ambangClear + "%)." };
          }
          if (indeks !== indeksSebelumnya + 1) {
            return { ok: false, alasan: "Stage harus naik berurutan tanpa melompat atau melewati stage terakhir." };
          }
        }
      }
    }

    return { ok: true, alasan: "" };
  }

  function buatSesi() {
    return {
      attempt: [],
      skip: false,
      abortTeknis: false,
      menitMalam: cfg.menitMulaiMalam
    };
  }

  function opsiBerikut(sesi) {
    if (!apakahObjek(sesi) || !Array.isArray(sesi.attempt)) {
      throw new TypeError("Sesi prolog tidak valid.");
    }
    const cek = validasiDaftarAttempt(sesi.attempt);
    if (!cek.ok) throw new Error(cek.alasan);

    const jumlah = sesi.attempt.length;
    const sisaAttempt = Math.max(0, cfg.maksAttempt - jumlah);
    if (sesi.skip) {
      return {
        selesai: true,
        bolehPlay: false,
        bolehSkip: false,
        bolehRetry: false,
        bolehLanjut: false,
        bolehBerhenti: false,
        stageSaatIni: null,
        stageBerikut: null,
        batasTercapai: false,
        sisaAttempt
      };
    }

    if (jumlah === 0) {
      return {
        selesai: false,
        bolehPlay: true,
        bolehSkip: true,
        bolehRetry: false,
        bolehLanjut: false,
        bolehBerhenti: false,
        stageSaatIni: null,
        stageBerikut: cfg.urutanStage[0],
        batasTercapai: false,
        sisaAttempt
      };
    }

    const terakhir = sesi.attempt[jumlah - 1];
    const indeks = cfg.urutanStage.indexOf(terakhir.stage);
    const clear = terakhir.accuracy >= cfg.ambangClear;
    const batasTercapai = sisaAttempt === 0;
    const stageBerikut = (!batasTercapai && clear && indeks + 1 < cfg.urutanStage.length)
      ? cfg.urutanStage[indeks + 1]
      : null;

    return {
      selesai: false,
      bolehPlay: false,
      bolehSkip: false,
      bolehRetry: !batasTercapai,
      bolehLanjut: stageBerikut !== null,
      bolehBerhenti: true,
      stageSaatIni: terakhir.stage,
      stageBerikut,
      batasTercapai,
      sisaAttempt
    };
  }

  function catatAttempt(sesi, entri) {
    if (!apakahObjek(sesi) || !Array.isArray(sesi.attempt)) {
      return { ok: false, alasan: "Sesi prolog tidak valid.", sesi };
    }
    if (sesi.skip) {
      return { ok: false, alasan: "Sesi sudah memilih tidur (skip).", sesi };
    }
    if (!apakahObjek(entri)) {
      return { ok: false, alasan: "Data percobaan harus berupa objek.", sesi };
    }

    const daftarBaru = [
      ...sesi.attempt.map(({ stage, accuracy, retry }) => ({ stage, accuracy, retry })),
      { stage: entri.stage, accuracy: entri.accuracy, retry: entri.retry }
    ];
    const cek = validasiDaftarAttempt(daftarBaru);
    if (!cek.ok) return { ok: false, alasan: cek.alasan, sesi };

    const waktu = jamMalam(daftarBaru.length);
    const sesiBaru = {
      attempt: daftarBaru,
      skip: false,
      abortTeknis: false,
      menitMalam: waktu.menitTotal
    };
    const terakhir = daftarBaru[daftarBaru.length - 1];

    return {
      ok: true,
      sesi: sesiBaru,
      attempt: { ...terakhir },
      clear: terakhir.accuracy >= cfg.ambangClear,
      jamMalam: waktu,
      opsi: opsiBerikut(sesiBaru)
    };
  }

  function pilihSkip(sesi, opsi = {}) {
    if (!apakahObjek(sesi) || !Array.isArray(sesi.attempt)) {
      return { ok: false, alasan: "Sesi prolog tidak valid.", sesi };
    }
    if (sesi.skip) {
      return { ok: false, alasan: "Skip rahasia sudah dipilih.", sesi };
    }
    if (sesi.attempt.length > 0) {
      return { ok: false, alasan: "Skip rahasia tidak tersedia setelah bermain.", sesi };
    }
    if (opsi && opsi.detikAktif !== undefined) {
      if (typeof opsi.detikAktif !== "number" || !Number.isFinite(opsi.detikAktif) || opsi.detikAktif < cfg.tundaSkipDetik) {
        return {
          ok: false,
          alasan: "Skip rahasia baru tersedia setelah " + cfg.tundaSkipDetik + " detik layar aktif.",
          sesi
        };
      }
    }

    const sesiBaru = {
      attempt: [],
      skip: true,
      abortTeknis: false,
      menitMalam: cfg.menitMulaiMalam
    };
    return { ok: true, sesi: sesiBaru, opsi: opsiBerikut(sesiBaru) };
  }

  function validasi(masukan) {
    if (!apakahObjek(masukan)) {
      return { ok: false, alasan: "Hasil prolog harus berupa objek." };
    }
    if (masukan.skip !== undefined && typeof masukan.skip !== "boolean") {
      return { ok: false, alasan: "Field skip harus boolean." };
    }
    if (masukan.abortTeknis !== undefined && typeof masukan.abortTeknis !== "boolean") {
      return { ok: false, alasan: "Field abortTeknis harus boolean." };
    }
    if (masukan.attempt !== undefined && !Array.isArray(masukan.attempt)) {
      return { ok: false, alasan: "Field attempt harus berupa array." };
    }

    const skip = masukan.skip === true;
    const abortTeknis = masukan.abortTeknis === true;
    const attempt = masukan.attempt ?? [];

    if (skip && abortTeknis) {
      return { ok: false, alasan: "Skip rahasia tidak dapat digabung dengan keluar teknis." };
    }
    if (skip && attempt.length > 0) {
      return { ok: false, alasan: "Skip rahasia hanya sah sebelum percobaan pertama." };
    }
    if (!skip && !abortTeknis && attempt.length === 0) {
      return { ok: false, alasan: "Hasil prolog memerlukan minimal satu percobaan sah, skip, atau keluar teknis." };
    }

    return validasiDaftarAttempt(attempt);
  }

  function selesaikan(masukan) {
    const cek = validasi(masukan);
    if (!cek.ok) throw new Error("Hasil prolog tidak valid: " + cek.alasan);

    const skip = masukan.skip === true;
    const abortTeknis = masukan.abortTeknis === true;
    const attempt = (masukan.attempt ?? []).map(({ stage, accuracy, retry }) => ({ stage, accuracy, retry }));

    if (skip) {
      const waktu = jamMalam(0);
      const menitBangun = cfg.menitBangunDasar.skip;
      return {
        jalur: "skip",
        skip: true,
        abortTeknis: false,
        fallback: false,
        attempt: [],
        totalAttempt: 0,
        retryCount: 0,
        stageTertinggi: null,
        stageTertinggiNomor: 0,
        extremeSelesai: false,
        extremeClear: false,
        akurasiTerbaik: null,
        kategoriAkurasi: "skip",
        menitMalamAkhir: waktu.menitTotal,
        jamMalamTampil: waktu.menitTampil,
        menitBangunDasar: menitBangun,
        penaltiRetryMenit: 0,
        penaltiExtremeMenit: 0,
        penaltiMenit: 0,
        menitBangunSebelumClamp: menitBangun,
        menitBangun,
        alarmAktif: true,
        lewatBatasMasuk: menitBangun > config.menitBatasMasuk
      };
    }

    // Keluar teknis sebelum satu hasil sah jatuh ke baseline pagi 07:00, bukan secret 05:30.
    if (attempt.length === 0 && abortTeknis) {
      const waktu = jamMalam(0);
      const menitBangun = config.menitMulai;
      return {
        jalur: "fallback",
        skip: false,
        abortTeknis: true,
        fallback: true,
        attempt: [],
        totalAttempt: 0,
        retryCount: 0,
        stageTertinggi: null,
        stageTertinggiNomor: 0,
        extremeSelesai: false,
        extremeClear: false,
        akurasiTerbaik: null,
        kategoriAkurasi: "fallback",
        menitMalamAkhir: waktu.menitTotal,
        jamMalamTampil: waktu.menitTampil,
        menitBangunDasar: menitBangun,
        penaltiRetryMenit: 0,
        penaltiExtremeMenit: 0,
        penaltiMenit: 0,
        menitBangunSebelumClamp: menitBangun,
        menitBangun,
        alarmAktif: true,
        lewatBatasMasuk: menitBangun > config.menitBatasMasuk
      };
    }

    const totalAttempt = attempt.length;
    const retryCount = attempt.filter((item) => item.retry).length;
    const stageTertinggi = attempt[totalAttempt - 1].stage;
    const stageTertinggiNomor = cfg.urutanStage.indexOf(stageTertinggi) + 1;
    if (totalAttempt !== stageTertinggiNomor + retryCount) {
      throw new Error("Inkonsistensi jumlah percobaan terhadap stage tertinggi dan retry.");
    }

    const stageAkhir = cfg.urutanStage[cfg.urutanStage.length - 1];
    const extremeSelesai = attempt.some((item) => item.stage === stageAkhir);
    const extremeClear = attempt.some((item) => item.stage === stageAkhir && item.accuracy >= cfg.ambangClear);
    const akurasiTerbaik = Math.max(...attempt.map((item) => item.accuracy));
    const kategori = kategoriAkurasi(akurasiTerbaik);

    let menitBangunDasar;
    if (kategori === "rendah") {
      menitBangunDasar = cfg.menitBangunDasar.rendah;
    } else if (kategori === "sedang") {
      menitBangunDasar = cfg.menitBangunDasar.sedang;
    } else {
      menitBangunDasar = totalAttempt >= cfg.minAttemptLupaAlarm
        ? cfg.menitBangunDasar.tinggiBanyakAttempt
        : cfg.menitBangunDasar.tinggiSatuAttempt;
    }

    const alarmAktif = !(kategori === "tinggi" && totalAttempt >= cfg.minAttemptLupaAlarm);
    const penaltiRetryMenit = retryCount * cfg.penaltiRetryMenit;
    const penaltiExtremeMenit = extremeSelesai ? cfg.penaltiExtremeMenit : 0;
    const penaltiMenit = penaltiRetryMenit + penaltiExtremeMenit;
    const menitBangunSebelumClamp = menitBangunDasar + penaltiMenit;
    const menitBangun = Math.min(cfg.menitBangunMaks, menitBangunSebelumClamp);
    const waktu = jamMalam(totalAttempt);

    return {
      jalur: "rhythm",
      skip: false,
      abortTeknis,
      fallback: false,
      attempt,
      totalAttempt,
      retryCount,
      stageTertinggi,
      stageTertinggiNomor,
      extremeSelesai,
      extremeClear,
      akurasiTerbaik,
      kategoriAkurasi: kategori,
      menitMalamAkhir: waktu.menitTotal,
      jamMalamTampil: waktu.menitTampil,
      menitBangunDasar,
      penaltiRetryMenit,
      penaltiExtremeMenit,
      penaltiMenit,
      menitBangunSebelumClamp,
      menitBangun,
      alarmAktif,
      lewatBatasMasuk: menitBangun > config.menitBatasMasuk
    };
  }

  GAME.Prolog = {
    buatSesi,
    opsiBerikut,
    catatAttempt,
    pilihSkip,
    jamMalam,
    kategoriAkurasi,
    validasi,
    selesaikan
  };
})();
