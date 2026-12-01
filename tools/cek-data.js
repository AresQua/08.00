// Pemeriksa konsistensi data game. Jalankan: node tools/cek-data.js (opsional, butuh Node.js).
const vm = require("vm"), fs = require("fs");
const ctx = { window: {} }; ctx.window = ctx; vm.createContext(ctx);
["config","items","fase-rumah","fase-perjalanan","fase-gerbang","ending"].forEach(f => vm.runInContext(fs.readFileSync(require("path").join(__dirname,"..","data",f+".js"),"utf8"), ctx, {filename:f}));
const G = ctx.GAME, C = G.config;
const ids = new Set(), all = [], warn = [];
for (const f of C.urutanFase) { const fs_ = G.fase[f]; if(!fs_) { warn.push("fase hilang "+f); continue; }
  let penutup = 0; for (const a of fs_.aksi) { if (ids.has(a.id)) warn.push("id ganda "+a.id); ids.add(a.id); all.push([f,a]); if (a.penutupFase||a.penutupGame) penutup++; }
  if (!penutup) warn.push("fase tanpa penutup "+f); }
const kk = new Set(["sudah","sudahSalahSatu","belum","flag","flagSalahSatu","item","meterGte","meterLte","hpBateraiGte","hpBateraiLte","uangMin","hujan","menitLebihDari","menitKurangDariAtauSama"]);
function cekKond(k, where){ if(!k) return; for (const key of Object.keys(k)) { if(!kk.has(key)) warn.push(where+": kunci kondisi tak dikenal "+key);
  for (const k2 of ["sudah","sudahSalahSatu","belum"]) if(key===k2) k[key].forEach(i=>{ if(!ids.has(i)) warn.push(where+": id aksi tak ada "+i); });
  if (key==="item") Object.keys(k.item).forEach(i=>{ if(!G.items[i]) warn.push(where+": item tak ada "+i); }); } }
function cekEfek(e, where){ if(!e) return; if(e.menitTambahanDari && !(e.menitTambahanDari in C.tambahanMenit)) warn.push(where+": tambahanMenit tak ada "+e.menitTambahanDari);
  if(e.item) Object.keys(e.item).forEach(i=>{ if(!G.items[i]) warn.push(where+": item tak ada "+i); });
  if(e.akhir && !G.ending[e.akhir]) warn.push(where+": ending tak ada "+e.akhir); }
for (const [f,a] of all) { const w=f+"/"+a.id; cekKond(a.syarat,w); cekEfek(a.efek,w);
  (a.efekBersyarat||[]).forEach(x=>{cekKond(x.jika,w);cekEfek(x.efek,w);});
  (a.lemparan||[]).forEach(l=>{ if(l.peluangDari && !(l.peluangDari in C.peluang)) warn.push(w+": peluang tak ada "+l.peluangDari); cekKond(l.jika,w); cekEfek(l.jikaKena,w); cekEfek(l.jikaLuput,w); });
  if(a.paralel) (a.paralel.batalJikaSudah||[]).forEach(i=>{ if(!ids.has(i)) warn.push(w+": batalJikaSudah tak ada "+i); });
}
for (const n of G.fase.rumah.notifAwal) if(n.tautanAksi && !ids.has(n.tautanAksi)) warn.push("tautanAksi tak ada "+n.tautanAksi);
G.endingAturan.masalah.forEach(m=>cekKond(m.jika,"masalah/"+m.id)); G.umpanBalik.forEach((u,i)=>cekKond(u.jika,"umpanBalik/"+i)); G.endingTambahan.forEach((u,i)=>cekKond(u.jika,"tambahan/"+i));
const dur = {}; all.forEach(([f,a])=>dur[a.id]=a.durasi);
const jalur = ["cas_powerbank","mandi_kilat","baju_merch","sarapan_roti","baca_email","screenshot_tiket","packing_rapi","berangkat","beli_jas_hujan","moda_ojol","antre_digital","cek_tas","pakai_powerbank","tunjukkan_tiket_id","masuk_ruangan"];
const total = jalur.reduce((s,i)=>s+dur[i],0);
console.log("jumlah aksi:", all.length, "| peringatan:", warn.length); warn.forEach(w=>console.log(" !", w));
console.log("jalur sempurna (tanpa kejadian acak):", total, "menit -> selesai", Math.floor((420+total)/60)+":"+String((420+total)%60).padStart(2,"0"));
console.log("jalur 'semua bagus' (+keringkan rambut, +minum kecil, +toilet):", total+dur.keringkan_rambut+dur.beli_minum_kecil+dur.ke_toilet, "menit");
