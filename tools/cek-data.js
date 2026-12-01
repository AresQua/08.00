// Pemeriksa konsistensi data game. Jalankan: node tools/cek-data.js (opsional, butuh Node.js).
const vm = require("vm"), fs = require("fs");
const path = require("path");
const ctx = vm.createContext({ console });
ctx.window = ctx;
const skrip = [
  "data/config.js", "data/items.js", "data/fase-rumah.js",
  "data/fase-perjalanan.js", "data/fase-gerbang.js", "data/ending.js",
  "js/simulasi.js"
];
for (const file of skrip) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), ctx, { filename: file });
}

const { config, fase, Simulasi } = ctx.GAME;
const { ok, peringatan } = Simulasi.periksaData();
const aksi = Object.values(fase).flatMap((data) => data.aksi);
console.log("jumlah aksi:", aksi.length, "| peringatan:", peringatan.length);
if (!ok) process.exit(1);

const dur = Object.fromEntries(aksi.map(({ id, durasi }) => [id, durasi]));
const jalur = ["cas_powerbank","mandi_kilat","baju_merch","sarapan_roti","baca_email","screenshot_tiket","packing_rapi","berangkat","beli_jas_hujan","moda_ojol","antre_digital","cek_tas","pakai_powerbank","tunjukkan_tiket_id","masuk_ruangan"];
const total = jalur.reduce((s,i)=>s+dur[i],0);
const menitSelesai = config.menitMulai + total;
console.log("jalur sempurna (tanpa kejadian acak):", total, "menit -> selesai", Math.floor(menitSelesai/60)+":"+String(menitSelesai%60).padStart(2,"0"));
console.log("jalur 'semua bagus' (+keringkan rambut, +minum kecil, +toilet):", total+dur.keringkan_rambut+dur.beli_minum_kecil+dur.ke_toilet, "menit");
