const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..','core'),R=require('../core/instruments/model'),H=require('../core/communicators/model'),box={window:{}};
Object.assign(box,{globalThis:box,Rose:R});vm.createContext(box);
for(const f of ['instruments/units/CD.js','instruments/units/CFA.js','instruments/units/CFC.js','instruments/units/CFP.js','instruments/units/manifold.js','instruments/bodies/manifold.js','communicators/manifold306.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),box);
const M=box.window.RoseManifolds,B=box.window.RoseBodies,ids=Object.keys(M.types),units=['CD','CFA','CFC','CFP'];
const make=(k,id,change={})=>R.fit(Object.assign(R.init(k),{paused:false},change),id,!!M.types[id]?.gas);
const run=(s,t=3)=>{let r;for(let i=0;i<t*1000;i++)r=R.advance?R.advance(s,.001):R.step(s,.001);return r};
const svg={h:'H',l:'L',cam:['CH','CL'],feed:['FH','FL'],mid:'MID',f:'F',d:'D',b:'B',ink:'I',bg:'G',muted:'M',num:(x,n=2)=>x.toFixed(n),fmt:x=>(x/1000).toFixed(2),dash:'-3.0',text:()=>'',path:()=>''};
function mesh(set,key){const [n,len,blob]=B[set][key],b=Buffer.from(blob,'base64'),p=[];A.equal(b.length,n*6+len*2,key);for(let i=0;i<n;i++)p.push([0,1,2].map(j=>b.readInt16LE(i*6+j*2)/50));for(let i=0;i<len;i++)A.ok(b.readUInt16LE(n*6+i*2)<n);return p}
const span=(p,j)=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))];

test('Блоки · список есть у приборов перепада, у 3051L нет',()=>{
 for(const k of units)A.equal(M.list(k).length,5);A.equal(M.list('L').length,0);
 A.equal(R.fit(R.init('L'),'t3').mf,'');
 A.deepEqual(ids.map(id=>M.types[id].n),[3,3,4,5,5]);
});
test('Блоки · число вентилей в исполнении совпадает с названием',()=>{
 for(const id of ids){const t=M.types[id];A.equal(2+t.eq.length+(t.drain||[]).filter(Boolean).length+(t.mid?1:0),t.n,id)}
});
test('Блоки · пояснения с источником, разрезы с короткими именами',()=>{
 for(const k of units)for(const id of ids){const u=M.unit(k,id),n=u.notes(make(k,id));
  for(const q of ['process','vent','equal','block','lines'])A.ok(n[q][2].length&&n[q][2].every(([t,l])=>t&&(!l||l.startsWith('https://'))),id+q);
  A.equal(u.cuts[0].n,undefined);A.equal(new Set(u.cuts.map(c=>c.id)).size,u.cuts.length);
  for(const c of u.cuts){A.ok(c.name.length<=14,c.name);A.ok(n[c.note],c.note);if(c.n)A.ok(c.at.length===3&&Number.isFinite(c.dy))}
 }
});
test('Блоки · каналы доходят от порта до седла и от седла до фланца',()=>{
 for(const id of ids){const t=M.types[id];for(const [n,d] of [['H',-1],['L',1]]){const p=mesh('manifold',id+'_proc'+n),c=mesh('manifold',id+'_cham'+n),v=t.iso(d);
  A.ok(span(p,1)[0]<t.bottom+10,id);A.ok(Math.abs(Math.max(...p.map(q=>q[0]*d))-v.at[0]*d)<1.5||t.port>v.at[0]*d,id);
  A.ok(span(c,1)[1]>-2,id);A.ok(c.some(q=>Math.hypot(q[0]-v.at[0],q[1]-v.at[1],q[2]-v.at[2])<4.6),id);
  if(t.drain?.[(d+1)/2])A.ok(span(mesh('manifold',id+'_vent'+n),1)[0]<t.bottom+1,id)}
  const b=mesh('manifold',id+'_block');A.ok(Math.abs(span(b,1)[0]-t.bottom)<.05&&Math.abs(span(b,1)[1])<.05,id)}
});
test('Блоки · в работе показание то же, что со штатным блоком',()=>{
 for(const k of units){const base=Object.assign(R.init(k),{paused:false}),want=run(base).i;for(const id of ids)A.ok(Math.abs(run(make(k,id)).i-want)<1e-9,k+id)}
});
test('Блоки · уравнивание под давлением даёт ноль',()=>{
 for(const id of ids){const s=make('CD',id);R.valve(s,'block',1);R.valve(s,'equal',0);if(s.gas){{const q=run(s,8);A.ok(Math.abs(q.h-q.l)>1000,'один уравнительный камеры не соединяет')}R.valve(s,'equal',1)}
  const r=run(s,8);A.ok(Math.abs(r.h-r.l)<1&&r.h>R.receiver+1000,id)}
});
test('Газовый блок · закрытый дренаж не нужен для перепада, пропуск не влияет на показание',()=>{
 const s=make('CD','g5'),want=run(s).i;R.valve(s,'mid');A.ok(Math.abs(run(s).i-want)<1e-9);A.ok(Math.abs(s.mid-R.receiver)<1);
 R.valve(s,'block',0);R.valve(s,'block',1);R.valve(s,'equal',0);R.valve(s,'equal',1);const r=run(s,5);
 A.ok(Math.abs(r.h-R.receiver)<1&&Math.abs(r.l-R.receiver)<1);
});
test('4 вентиля · один дренаж сбрасывает обе камеры через уравнительный',()=>{
 const s=make('CD','h4');R.valve(s,'block',0);R.valve(s,'block',1);R.valve(s,'vent',0);let r=run(s);A.ok(Math.abs(r.h-R.receiver)<1&&r.l>99000);
 R.valve(s,'equal',0);r=run(s);A.ok(Math.abs(r.l-R.receiver)<1);
});
test('Блоки · 2D-схема: все вентили нажимаются, число и вид по исполнению',()=>{
 for(const k of units)for(const id of ids){const s=make(k,id),t=M.types[id],u=M.unit(k,id);
  const states=[{},{vent:[true,true],block:[true,true]},{eq:true,e:[true,true],mv:!!t.gas},{fault:'hp'},{fault:'swap'},{fault:'equal'}];
  for(const q of states){const o=u.scheme(svg,Object.assign({},s,q),{hp:120000,lp:100000,h:120000,l:100000,dp:20000});
   const got=[...o.matchAll(/data-valve="(\w+)"/g)].map(m=>m[1]).sort();A.deepEqual(got,['b0','b1','eq','v0','v1',...(t.gas?['eq2','vm']:[])].sort(),id);
   A.ok(!/undefined|NaN/.test(o),id);for(const m of o.matchAll(/font-size="(\d+)"/g))A.ok(+m[1]>=11);for(const m of o.matchAll(/<text x="[\d.-]+" y="([\d.]+)"/g))A.ok(+m[1]<=398)}
 }
});
test('306 · тела каналов и сброс камеры датчика при давлении в трубе',()=>{
 for(const id of ['m1','m2']){const c=mesh('m306',id+'_cham'),p=mesh('m306',id+'_proc');A.ok(span(p,1)[0]<18);A.ok(span(c,1)[1]>111)}
 for(const n of [1,2]){const s=H.init(0);H.fit(s,n);H.advance(s,3);A.ok(Math.abs(H.output(s)-12)<1e-6);
  s.iso=false;s.p=8e5;H.advance(s,3);A.ok(Math.abs(H.output(s)-12)<1e-6,'отсечённая камера держит давление');
  s.bleed=true;H.advance(s,8);A.equal(H.felt(s),0);A.ok(Math.abs(H.output(s)-4)<1e-3);
  s.bleed=false;s.iso=true;H.advance(s,5);A.equal(H.felt(s),8e5)}
 const s=H.init(0);s.p=3e5;A.equal(H.felt(s),3e5);
});
