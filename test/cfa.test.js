const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dir=path.join(__dirname,'..','core','instruments'),R=require('../core/instruments/model'),box={window:{}};
box.globalThis=box;vm.createContext(box);
for(const f of ['units/CFA.js','bodies/CFA.js'])vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),box);
const U=box.window.RoseUnits.CFA,bodies=box.window.RoseBodies.CFA;
const make=(change={})=>{const s=Object.assign(R.init('CFA'),{opt:'even',paused:false},change);return s};
const svg={h:'H',l:'L',cam:['H','L'],feed:['H','L'],f:'F',d:'D',b:'B',ink:'I',bg:'G',muted:'M',num:(x,n=2)=>x.toFixed(n),fmt:x=>(x/1000).toFixed(2),dash:'-3.0',
 text:(x,y,t,c='I',z=14)=>{A.ok(z>=11,'мелкий текст: '+t);A.ok(y<=397);return `<text x="${x}" y="${y}" fill="${c}">${t}</text>`},
 path:(p,c,w=3,f='none')=>`<path d="${p}" stroke="${c}" stroke-width="${w}" fill="${f}"/>`};
function mesh(key){
 const [n,len,blob]=bodies[key],b=Buffer.from(blob,'base64'),p=[];A.equal(b.length,n*6+len*2);
 for(let i=0;i<n;i++)p.push([0,1,2].map(j=>b.readInt16LE(i*6+j*2)/50));
 for(let i=0;i<len;i++)A.ok(b.readUInt16LE(n*6+i*2)<n);
 return p;
}
const span=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];

test('CFA · пояснения есть для всех узлов, с источником',()=>{
 const n=U.notes(make());
 for(const k of ['membrane','electrode','oil','isolator','process','vent','equal','block','electronics','primary','slots','mount']){
  A.ok(n[k],k);A.ok(n[k][0]&&n[k][1].length>20,k);A.ok(n[k][2].length&&n[k][2].every(([t,u])=>t&&(!u||u.startsWith('https://'))),k);
 }
 for(const c of U.cuts)if(c.note)A.ok(n[c.note],c.id);
});
test('CFA · разрезы: главный по осям HP–LP, коды не повторяются, имена короткие',()=>{
 A.equal(new Set(U.cuts.map(c=>c.id)).size,U.cuts.length);A.equal(U.cuts[0].n,undefined);
 for(const c of U.cuts){A.ok(c.name.length<=14,c.name);A.ok(c.hint);if(c.n)A.equal(c.at.length,3)}
});
test('CFA · тела: каналы идут от щелей зонда до разделителей',()=>{
 for(const k of ['head','flange','body','weld','follower','plate','packing','probe','pipe','tapH','tapL','camH','camL'])A.ok(bodies[k],k);
 const H=mesh('tapH'),L=mesh('tapL'),cH=mesh('camH'),cL=mesh('camL');
 // Щели выходят на лобовую грань (+z), отверстия LP — на тыл планки; обе камеры идут по всей трубе.
 A.ok(span(H,2)[1]>9.5);A.ok(span(L,2)[1]<8.1);for(const p of [H,L]){A.ok(span(p,1)[0]<-340);A.ok(span(p,1)[1]>-13)}
 // До седла x = ∓22, после него — камера, которая доходит до дна полости под разделителем.
 A.ok(Math.abs(span(H,0)[0]+22)<.3);A.ok(Math.abs(span(L,0)[1]-22)<.3);
 for(const p of [cH,cL])A.ok(span(p,1)[1]>13.6);
 A.ok(span(cH,0)[1]<2.1,'HP заканчивается под седлом уравнительного');A.ok(span(cL,0)[0]>-4.1);
 // Кромки зонда размера 2: ширина 26,9 мм, конец упёрт в стенку трубы.
 const P=mesh('probe'),[a,b]=span(P,0);A.ok(Math.abs(b-a-26.9)<.1);A.ok(Math.abs(Math.hypot(13.45,span(P,1)[0]+274)-77)<.1);
});
test('CFA · схема цела при любом положении вентилей и отказах',()=>{
 for(const fault of ['ok','hp','lp','equal','swap','open'])for(let m=0;m<32;m++)for(const opt of ['even','skew']){
  const s=make({fault,opt,block:[!!(m&1),!!(m&2)],vent:[!!(m&4),!!(m&8)],eq:!!(m&16),input:m%3*50,paused:m%5===0});s.dynamic=[true,true];
  const o=U.scheme(svg,s,R.step(s,.2));A.doesNotMatch(o,/NaN|undefined|Infinity/);
  for(const v of ['b0','b1','v0','v1','eq'])A.equal(o.split(`data-valve="${v}"`).length,2,v);
  A.equal(o.includes('#ff5a45'),fault==='hp'||fault==='lp');
  A.equal(/<g[ >]/.test(o)?o.split('<g').length:0,o.split('</g>').length);
  if(!s.input||s.paused)A.ok(!o.includes('data-tracer'));
  A.ok(U.facts(s,R.read(s)).startsWith('Щели '));
 }
});
test('CFA · профиль скорости: перекос не меняет средний расход',()=>{
 const mean=opt=>{let q=0,a=0;for(let i=0;i<2000;i++){const v=-1+(i+.5)/1000,w=Math.sqrt(1-v*v);q+=U.profile(v,opt)*w;a+=w}return q/a};
 A.ok(Math.abs(mean('even')-mean('skew'))<1e-9);A.ok(U.profile(.5,'skew')>U.profile(-.5,'skew')*1.4);A.equal(U.profile(1,'even'),0);
 A.equal(U.gain,undefined,'стенд не выдаёт число погрешности от перекоса');
});
test('CFA · развёрнутый зонд меняет давления щелей и тыла',()=>{
 const s=make({input:100}),r=R.step(s,5);A.match(U.facts(s,r),/104,00 − тыл 100,00/);
 R.fault(s,'swap');A.match(U.facts(s,R.step(s,5)),/100,00 − тыл 104,00/);
});
