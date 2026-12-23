const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Rose=require('../core/instruments/model.js'),dir=path.join(__dirname,'../core/instruments');
const window={},box=vm.createContext({window,Rose,Math,console});
for(const f of ['bodies/CFC.js','units/CFC.js'])vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),box);
const unit=window.RoseUnits.CFC,bodies=window.RoseBodies.CFC;
const c={h:'#h',l:'#l',cam:['#h','#l'],feed:['#h','#l'],f:'#f',d:'#d',b:'#b',ink:'#i',bg:'#g',muted:'#m',dash:0,num:(x,n=2)=>x.toFixed(n),fmt:x=>(x/1000).toFixed(2),
 text:(x,y,t,k='#i',z=14)=>`<text x="${x}" y="${y}" fill="${k}" font-size="${z}">${t}</text>`,path:(d,k,w=3,f='none')=>`<path d="${d}" stroke="${k}" stroke-width="${w}" fill="${f}"/>`};
const make=(o={})=>Object.assign(Rose.init('CFC'),{opt:'even',paused:false},o);

test('405C: четыре отверстия по площади равны одному, β = 0,50',()=>{
 const {d,D,n,beta}=unit.geometry;
 assert.ok(Math.abs(n*d**2-(2*d)**2)<1e-9);
 assert.ok(Math.abs(beta-.5)<.001);
 assert.ok(Math.abs(Math.sqrt(n)*d/D-beta)<1e-12);
});
test('CFC: давление вдоль трубы падает на пластине и восстанавливается не полностью',()=>{
 const {share}=unit;
 assert.equal(share(100),1);assert.equal(share(0),1);
 assert.ok(share(-20)<0&&share(-60)<.01);
 for(let z=-70;z>-400;z-=5)assert.ok(share(z-5)>=share(z)-1e-9);
 assert.ok(share(-400)>.2&&share(-400)<.35);
});
test('CFC: тела и плоскости разреза на месте, у каждого вентиля есть свой разрез',()=>{
 for(const k of ['block','neck','ring','centering','spool','tapH','tapL','camH','camL','out'])assert.ok(bodies[k]?.[1]>300,k);
 const ids=unit.cuts.map(v=>v.id);
 assert.equal(new Set(ids).size,ids.length);assert.equal(unit.cuts[0].n,undefined);
 for(const v of unit.cuts)assert.ok(v.name.length<=14&&v.hint,v.id);
 for(const note of ['block','equal','vent','process','primary'])assert.ok(unit.cuts.some(v=>v.note===note),note);
});
// Каналы по вершинам тел: от стенки трубы у пластины до камеры под разделителем.
test('CFC: канал непрерывен от отбора до полости под разделителем',()=>{
 const pts=k=>{const [n,,b]=bodies[k],a=Buffer.from(b,'base64');return Array.from({length:n},(_,i)=>[0,2,4].map(j=>a.readInt16LE(i*6+j)/50))};
 const near=(k,p,r)=>pts(k).some(v=>Math.hypot(...v.map((x,i)=>x-p[i]))<r);
 for(const [i,s] of ['H','L'].entries()){
  const d=i*2-1;
  assert.ok(near('tap'+s,[0,-145.1,-3.25*d],2),'отбор '+s);
  assert.ok(near('tap'+s,[d*34,4,0],2.2),'седло '+s);
  assert.ok(near('cam'+s,[d*34,4,0],4.2),'за седлом '+s);
  assert.ok(near('cam'+s,[d*37.5,19,0],2.2),'камера '+s);
  assert.ok(near('cam'+s,[d*19,9,-26.3],1.6),'дренаж '+s);
 }
 assert.ok(near('camH',[0,4,15.4],2)&&near('camL',[0,4,15.6],4.1),'уравнительный');
});
test('CFC: пояснения заполнены при любых положениях вентилей',()=>{
 for(const s of [make(),make({eq:true,block:[false,true],opt:'skew'}),make({vent:[true,false]})]){
  const n=unit.notes(s);
  for(const k of ['membrane','electrode','oil','isolator','process','vent','equal','block','electronics','primary']){
   const [name,text,src]=n[k];assert.ok(name&&text.length>40&&src.length,k);
   assert.doesNotMatch(name+text,/undefined|NaN/);for(const q of src)assert.ok(q[0]&&(!q[1]||/^https:\/\/www\.emerson\.com\//.test(q[1])),k);
  }
 }
});
test('CFC: схема рисуется без пропусков во всех состояниях',()=>{
 const F=[false,true];
 for(const fault of ['ok','hp','lp','equal','swap','open'])for(const opt of ['even','skew'])for(const input of [0,50,110])for(const eq of F)for(const b of F)for(const v of F){
  const s=make({fault,opt,input,eq,block:[false,b],vent:[v,false]}),out=unit.scheme(c,s,Rose.read(s));
  assert.doesNotMatch(out,/NaN|undefined|null/);
  for(const id of ['b0','b1','v0','v1','eq'])assert.ok(out.includes(`data-valve="${id}"`),id);
  for(const m of out.matchAll(/font-size="([\d.]+)"/g))assert.ok(+m[1]>=11);
  for(const m of out.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"/g))assert.ok(+m[1]>=20&&+m[1]<=380&&+m[2]<=395);
  if(input)assert.equal(/data-tracer/.test(out),true);else assert.doesNotMatch(out,/data-tracer/);
  if(fault==='hp'||fault==='lp')assert.match(out,/#e2382d/);
  assert.doesNotMatch(unit.facts(s,Rose.read(s)),/NaN|undefined/);
 }
});
