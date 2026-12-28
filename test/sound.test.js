const {test}=require('node:test'),assert=require('node:assert/strict');
global.localStorage={v:{},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=x}};
const S=require('../core/sound.js'),F=require('../core/sound-flow.js');
// Громкость каждого голоса по снимку, без Web Audio.
const loud=out=>{const a=S.create();a.play(out);return a.levels},some=l=>Math.max(0,...Object.values(l));
const quiet=(out,why)=>assert.equal(some(loud(out)),0,why+' '+JSON.stringify(loud(out)));

test('Звук: нет расхода — тишина, больше расход — громче, есть предел',()=>{
 for(const k in S.TONE){assert.equal(S.level(k,0),0);const full=S.TONE[k][3];assert.ok(S.level(k,full/4)<S.level(k,full));assert.equal(S.level(k,full*9),S.TONE[k][2]);assert.ok(S.TONE[k][2]<.6)}
 assert.equal(S.level('gas',NaN),0);
});
test('Звук: пауза и выключатель глушат всё, пропавший из снимка голос молчит',()=>{
 const a=S.create();a.set({exhaust:5});assert.ok(a.levels.exhaust>0);a.set({exhaust:5},{quiet:true});assert.equal(a.levels.exhaust,0);
 localStorage.setItem('cis.sound','0');a.set({exhaust:5});assert.equal(a.levels.exhaust,0);localStorage.setItem('cis.sound','1');
 a.set({exhaust:5});a.set({pos:.5});assert.equal(a.levels.exhaust,0);assert.ok(a.levels.pos>0);
 a.last=null;a.play({flows:{},hits:['click']},{quiet:true});assert.equal(a.last,null);
});
const MECH=['stem','rack','screw'],AIR=Object.keys(S.TONE).filter(k=>S.TONE[k][5]==='puff');
test('Звук: среда — фон, рядом с работающим устройством ещё тише; воздух идёт выхлопами',()=>{
 const top=k=>S.TONE[k][2],loudest=Math.max(...S.MEDIA.map(top));
 assert.deepEqual([...S.MEDIA,...AIR,...MECH].sort(),Object.keys(S.TONE).sort(),'каждый голос в одной группе');
 for(const k of [...AIR,...MECH])assert.ok(top(k)>=5*loudest,k);
 const alone=loud({flows:{water:1}}).water,near=loud({flows:{water:1,stem:.3}});assert.ok(near.water<alone&&near.water>0&&near.stem>20*near.water);
 for(const k of ['feed','relief','pos','posIn','sov','exhaust','leak','vent','bottle'])assert.ok(AIR.includes(k),k);
});
// Сколько секунд слышен воздух. go(dt) — шаг модели, возвращает снимок для звука.
const airTime=(go,sec)=>{let n=0;for(let i=0;i<sec*50;i++){const l=loud(go(.02));if(AIR.some(k=>l[k]>0))n++}return n/50};
test('Воздух: только пока его впускают или выпускают, затвор стоит — тишина',()=>{
 // Комплекс 10-XZV-103: открылся, стоит, ПАЗ закрыл, стоит. То же с негерметичным приводом.
 for(const cfg of [{},{act:{leakK:.15}}]){
  const E=require('../core/komoto/esd-model.js').createEsd(cfg),h=F.esd();let x=0,moved=0;
  const go=dt=>{const r=E.step(dt);if(Math.abs(r.a-x)>1e-6)moved+=dt;x=r.a;return h(r.t,r,r.a)};
  airTime(go,20);assert.equal(airTime(go,5),0,'закрыт');
  for(const act of [()=>E.cmd(true),()=>E.paz(true)]){act();moved=0;const n=airTime(go,25);assert.ok(n>.2&&n<moved+1.6,n+' / '+moved);assert.equal(airTime(go,10),0,'стоит')}
 }
 // 10-FV-104: из середины в середину, на упор, с утечкой мембраны. Стоит — воздуха нет, хотя утечка в модели осталась.
 const M=require('../core/komoto/manual-model.js');
 for(const fault of ['ok','leak','jam']){
  const s=M.initial(),h=F.manual(),go=dt=>{M.step(s,dt);return h(s)};s.fault=fault;airTime(go,15);
  for(const mA of [16,20,8,4]){s.input=mA;const n=airTime(go,15);assert.ok((n>0||fault==='jam')&&n<12,fault+' '+mA+' '+n);assert.equal(airTime(go,5),0,fault+' '+mA)}
  if(fault==='leak'){s.input=12;airTime(go,15);assert.ok(s.out.qLeak>0);assert.equal(airTime(go,5),0)}
 }
 // Байпас бустера и расход через ФР без изменения давления тоже молчат.
 for(const [id,q] of [['booster',{qBy:.4}],['fr',{q:1}],['asd',{q:.3}]]){const s={t:0,x:.5,p:3,q:0,qBy:0,cmd:0,bypass:0,manual:0,...q},h=F.lab(id);assert.equal(airTime(dt=>{s.t+=dt;return h(s)},2),0,id)}
});
test('Клапан в линии: закрыт — 0, с просветом расход растёт, а перепад на клапане падает',()=>{
 assert.deepEqual(F.line(0),{q:0,dp:0});let q=0,dp=1;
 for(const a of [.02,.1,.3,.6,1]){const x=F.line(a);assert.ok(x.q>q&&x.dp<dp);({q,dp}=x)}assert.ok(Math.abs(q-1)<1e-9);
 for(const [f,main] of [[F.liquid,'water'],[F.gas,'gas']]){
  quiet({flows:f(F.line(0))},main);let was=0;for(const a of [.05,.2,.5,1]){const l=loud({flows:f(F.line(a))})[main];assert.ok(l>was);was=l}
 }
 // Прикрытый клапан: у жидкости треск кавитации, у газа свист. На полном проходе их нет.
 assert.ok(loud({flows:F.liquid(F.line(.1))}).cav>0&&loud({flows:F.liquid(F.line(1))}).cav===0);
 assert.ok(loud({flows:F.gas(F.line(.05))}).whistle>0&&loud({flows:F.gas(F.line(1))}).whistle===0);
 // Вода и газ собраны из разных голосов.
 const w=loud({flows:F.liquid(F.line(1))}),g=loud({flows:F.gas(F.line(1))});assert.ok(!('gas' in w)&&!('water' in g)&&!('bubble' in g));
 assert.ok('oil' in F.liquid(F.line(1),{oil:true}));
});
test('Стенды клапанов и пневматики: среда по просвету, воздух по расходу, щелчок катушки',()=>{
 const st=(x)=>({t:0,x:0,p:0,rel:0,q:0,qBy:0,cmd:0,bypass:.35,manual:0,pull:false,...x});
 for(const [id,main] of [['plug','water'],['disc','water'],['ball','gas']]){
  const h=F.lab(id),s=st();h(s);s.t=.1;quiet(h(s),id+' закрыт');
  Object.assign(s,{t:.2,x:.05,rel:.3});const o=loud(h(s));assert.ok(o[main]>0&&(o.stem||o.rack)>0);
  s.t=.3;const p=loud(h(s));assert.ok(p[main]>0&&!(p.stem||p.rack),'стоит — слышна только среда');
 }
 const fr=F.lab('fr'),s=st({q:2});fr(s);Object.assign(s,{t:.05,p:.2});assert.ok(loud(fr(s)).feed>0);Object.assign(s,{t:.1,p:.1,q:-.4});assert.ok(loud(fr(s)).relief>0);s.t=.4;quiet(fr(s),'ФР: давление не меняется');
 const sov=F.lab('sov'),v=st();assert.deepEqual(sov(v).hits,[]);Object.assign(v,{t:.02,p:.1,pull:true,q:2});const o=sov(v);assert.deepEqual(o.hits,['click']);assert.ok(loud(o).feed>0);
 assert.deepEqual(sov(v).hits,[],'кадр без шага модели щелчок не повторяет');Object.assign(v,{t:.04,p:0,pull:false,q:-2});assert.ok(loud(sov(v)).sov>0);
 const pos=F.lab('asd'),a=st({x:.5,p:2,q:-.5});pos(a);Object.assign(a,{t:.05,p:1.9});assert.ok(loud(pos(a)).pos>0);Object.assign(a,{t:.4,q:-.5});quiet(pos(a),'позиционер держит');
});
test('Старые страницы LV и XZV: ход и воздух, в покое закрытого тишина',()=>{
 const K=require('../core/komoto/model.js');
 for(const rot of [false,true]){
  const s=K.initial(rot),h=F.drive(rot),hear=()=>h(s,K.observe(s)),run=t=>{let m=0;const hits=[];for(let i=0;i<t*50;i++){K.step(s,.02);const o=hear();hits.push(...o.hits);m=Math.max(m,some(loud(o)))}return {m,hits,end:loud(hear())}};
  s.input=rot?0:4;run(6);quiet(hear(),'закрыт');
  s.input=rot?1:20;const a=run(6);assert.ok(a.end.water>0&&!a.end.pos&&!a.end.posIn&&!a.end.feed&&!a.end.stem&&!a.end.rack);assert.deepEqual(a.hits,rot?['click']:[]);
  s.input=rot?0:4;const b=run(8);assert.ok(b.m>0);assert.equal(some(b.end),0);
 }
});
test('Комплексы 10-XZV-103 и 10-FV-104: этан и воздух из расчёта',()=>{
 const E=require('../core/komoto/esd-model.js').createEsd(),h=F.esd(),hits=[];let o;
 const run=t=>{for(let i=0;i<t*50;i++){const r=E.step(.02);o=h(r.t,r,r.a);hits.push(...o.hits)}return loud(o)};
 run(1);assert.equal(run(3).gas,0);E.cmd(true);hits.length=0;run(.5);const open=run(20);assert.ok(open.gas>0&&!open.exhaust&&!open.stem);assert.ok(hits.includes('click')&&hits.includes('stop'));
 E.paz(true);run(.4);assert.ok(loud(o).exhaust>0||loud(o).sov>0);const shut=run(25);assert.equal(shut.gas,0);assert.equal(shut.exhaust,0);
 const M=require('../core/komoto/manual-model.js'),s=M.initial(),m=F.manual(),go=t=>{let l;for(let i=0;i<t*50;i++){M.step(s,.02);l=loud(m(s))}return l};
 assert.ok(go(3).gas>0);s.input=4;const c=go(12);assert.equal(c.gas,0);assert.equal(c.stem,0);
 M.turn(s,1);assert.ok(go(.3).screw>0);assert.ok(go(6).gas>0);
 const ear=F.fv(),air={feed:0,relief:0,pos:.5,posIn:0,leak:.1,stem:0},V={t:1,x:.5,p:2,pSup:5};quiet({flows:{...ear(air,V).flows,gas:0,jet:0,whistle:0}},'стоит');
 const f=ear({...air,hit:'stop'},{...V,t:1.02,x:.49,p:1.95});assert.ok(loud(f).pos>0);assert.deepEqual(f.hits,['stop']);assert.ok(f.flows.gas[0]>0&&!('hit' in f.flows));
});
test('Датчики 3051: сброс, капля из отсечённой жидкости, переток, уровень у 3051L',()=>{
 const R=require('../core/instruments/model.js'),{ValveTurn}=require('../core/instruments/shell.js');
 const run=(s,h,t)=>{const hits=[];let m={},o;for(let i=0;i<t*50;i++){const r=R.step(s,.02);o=h(s,r);hits.push(...o.hits);const l=loud(o);for(const k in l)m[k]=Math.max(m[k]||0,l[k])}return {hits,m,end:loud(o)}};
 let s=R.init('CD'),h=F.rose(R);s.input=s.base;assert.equal(some(run(s,h,1).end),0,'нет перепада, вентили стоят');
 R.valve(s,'block',0);R.valve(s,'vent',0);const a=run(s,h,4);assert.ok(a.m.vent>0);assert.equal(a.end.vent||0,0,'камера пуста');
 R.valve(s,'block',0);{const o=run(s,h,2);assert.ok(o.m.vent>0&&!o.end.vent&&o.end.gas>0,'пуск слышен, дальше газ идёт насквозь тихим фоном')}
 s=R.init('CFP');h=F.rose(R);s.wet=true;s.input=0;run(s,h,.5);R.valve(s,'block',0);R.valve(s,'vent',0);const b=run(s,h,1);assert.ok(b.hits.includes('drop'));assert.equal(b.end.spray||0,0);
 R.valve(s,'block',0);const c=run(s,h,1).end;assert.ok(c.spray>0&&!c.vent);
 s=R.init('CFA');h=F.rose(R);assert.ok(run(s,h,.5).end.gas>0,'поток в трубе');s.input=0;assert.equal(some(run(s,h,.5).end),0);
 s=R.init('L');h=F.rose(R);assert.equal(some(run(s,h,1).end),0);s.input=2.5;const d=run(s,h,4);assert.ok(d.m.water>0);assert.equal(some(d.end),0,'уровень встал');
 s.turn=ValveTurn({v1:false});h=F.rose(R);run(s,h,.1);s.turn.go('v1');let scr=0;for(let i=0;i<20;i++){s.turn.step(.02);scr=Math.max(scr,run(s,h,.02).end.screw)}assert.ok(scr>0);
});
test('Уровнемеры: налив и слив, вентили камеры, продукт',()=>{
 const M=require('../core/level/model.js'),h=F.level(),a=M.init('5300');
 const run=t=>{const m={};let o;for(let i=0;i<t*50;i++){M.advance(a,.02);o=loud(h(a));for(const k in o)m[k]=Math.max(m[k]||0,o[k])}return {m,end:o}};
 assert.equal(some(run(1).m),0);a.level=1.6;const r=run(5);assert.ok(r.m.water>0&&r.m.bubble>0);assert.equal(some(r.end),0);
 a.product='oil';a.level=1.2;const o=run(5);assert.ok(o.m.oil>0&&!o.m.water);
 M.setMount(a,'chamber');run(1);M.setValve(a,'low',false);assert.ok(run(1.4).m.screw>0);a.level=2;run(5);M.setValve(a,'low',true);const c=run(1);assert.ok(c.m.bubble>0,'переток в камеру');assert.equal(some(run(8).end),0);
});
test('Trex: блок 306, клапан с DVC6200. Анализаторы: ПНГ, ПГС, реле. БКВ: щелчок только у микровыключателя',()=>{
 const H=require('../core/communicators/model.js'),h=F.trex(H.L),pt=H.init(0),fv=H.init(1);let t=0;
 const run=(a,i,d)=>{let l,m={};for(let n=0;n<d*50;n++){t+=.02;H.advance(a,.02);l=loud(h(a,i,t));for(const k in l)m[k]=Math.max(m[k]||0,l[k])}return {end:l,m}};
 assert.equal(some(run(pt,0,.2).m),0);H.fit(pt,2);pt.bleed=true;assert.ok(run(pt,0,1).end.spray>0);pt.iso=false;assert.equal(run(pt,0,3).end.spray,0);
 const o=run(fv,1,4).end;assert.ok(o.water>0&&!o.pos&&!o.stem);fv.I=.004;const c=run(fv,1,20);assert.ok(c.m.pos>0&&c.m.stem>0);assert.equal(some(c.end),0);
 const G=require('../core/gas/model.js'),g=G.init('atom'),d=F.detector(),ear=()=>d(g,G.observe(g).relays);
 quiet(ear(),'воздух');G.feed(g,'pgs',50);assert.ok(loud(ear()).bottle>0);const hits=[];for(let i=0;i<30;i++){G.step(g,.05);hits.push(...ear().hits)}assert.ok(!loud(ear()).bottle,'пуск газа кончился');for(let i=0;i<600;i++){G.step(g,.05);hits.push(...ear().hits)}assert.deepEqual(hits,['relay','relay']);G.feed(g,'air',0);quiet(ear(),'сняли смесь');
 const B=require('../core/switchbox/model.js');
 for(const [id,n] of [['by2m11',2],['lsb3060',0]]){const s=B.init(id),b=F.box();s.target=90;const hit=[];let m=0,l;for(let i=0;i<250;i++){B.step(s,20);const q=b(s);hit.push(...q.hits);l=some(loud(q));m=Math.max(m,l)}assert.equal(hit.length,n);assert.ok(m>0);assert.equal(l,0)}
});
