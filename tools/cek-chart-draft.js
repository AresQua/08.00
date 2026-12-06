// Validasi draft chart, tanpa dependensi npm.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const root = path.resolve(__dirname, '..');
const GAME = {}; vm.runInNewContext(fs.readFileSync(path.join(root,'data/rhythm-charts.js'),'utf8'),{window:{GAME},GAME});
const {meta,charts}=GAME.rhythmCharts;
assert.equal(meta.schemaVersion,1); assert.equal(meta.lanes,4);
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,meta.audio))).digest('hex'),meta.sha256);
const timeline = {};
for (const name of ['Normal','Hard','Extreme']) {
 const notes=charts[name], last=[-Infinity,-Infinity,-Infinity,-Infinity], counts=new Map(), unique=new Set(); let prev=-1, prevLane=-1;
 assert.equal(notes.length,meta.chartSummary[name].notes);
 for (const n of notes) {
  assert(Number.isInteger(n.timeMs)&&n.timeMs>=0&&n.timeMs<meta.durationMs);
  assert(Number.isInteger(n.lane)&&n.lane>=0&&n.lane<4);
  assert(n.timeMs>prev || (n.timeMs===prev&&n.lane>prevLane));
  assert(n.timeMs-last[n.lane]>=155); last[n.lane]=n.timeMs; prev=n.timeMs; prevLane=n.lane;
  const k=n.timeMs+':'+n.lane; assert(!unique.has(k)); unique.add(k);
  const a=counts.get(n.timeMs)||[]; a.push(n.lane); counts.set(n.timeMs,a); assert(a.length<=2);
  if(a.length===2) assert(Math.floor(a[0]/2)!==Math.floor(a[1]/2));
 }
 timeline[name]=new Set(counts.keys());
 const tt=[...counts.keys()]; const gap=name==='Normal'?245:name==='Hard'?145:73;
 for(let i=1;i<tt.length;i++)assert(tt[i]-tt[i-1]>=gap);
 assert.equal(notes.length-counts.size,meta.chartSummary[name].chords);
 console.log(name+': '+notes.length+' note, '+(notes.length-counts.size)+' chord, valid');
}
for (const t of timeline.Normal) assert(timeline.Hard.has(t));
for (const t of timeline.Hard) assert(timeline.Extreme.has(t));
console.log('0 kesalahan struktur. Belum playtest.');
