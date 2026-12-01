// Definisi barang. Status di state.item: tersebar | dibawa | ketinggalan | rusak | dititip
window.GAME = window.GAME || {};

GAME.items = {
  hp:             { nama: "HP",              ikon: "hp",         kritis: false, awal: "dibawa" },
  tiket:          { nama: "E-ticket",        ikon: "tiket",      kritis: true,  awal: "dibawa", digital: true },
  id:             { nama: "Kartu identitas", ikon: "id",         kritis: true,  awal: "tersebar" },
  powerbank:      { nama: "Powerbank",       ikon: "powerbank",  kritis: false, awal: "tersebar" },
  lightstick:     { nama: "Lightstick",      ikon: "lightstick", kritis: false, awal: "tersebar", rapuh: true },
  kartuTransport: { nama: "Kartu transport", ikon: "kartu",      kritis: false, awal: "tersebar" }
};

// Checklist awal di aplikasi. Sengaja tidak lengkap: tanpa "screenshot tiket" dan "baca email panitia".
GAME.checklistAwal = ["id", "powerbank", "lightstick", "kartuTransport"];
