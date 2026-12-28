const {test}=require('node:test'),assert=require('node:assert/strict');
global.localStorage={v:{},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=x}};
const S=require('../core/sound.js'),F=require('../core/sound-flow.js');
const AIR=['feed','relief','pos','posIn','sov','exhaust'];
// Громкость каждого голоса по снимку, без Web Audio.
const loud=flows=>{const a=S.create();a.set(flows);return a.levels},some=l=>Math.max(0,...Object.values(l));
// Прогон модели по 20 мс: сколько секунд слышен каждый голос. go(dt) отдаёт расходы.
const run=(go,sec)=>{const n={any:0};for(let i=0;i<sec*50;i++){const l=loud(go(.02));for(const k in l){assert.ok(AIR.includes(k),k);if(l[k])n[k]=(n[k]||0)+.02}if(some(l))n.any+=.02}return n};

test('Звук: только воздух; нет расхода — тишина, больше расход — громче, есть предел',()=>{
 assert.deepEqual(Object.keys(S.TONE).sort(),[...AIR].sort());
 for(const k of AIR){assert.equal(S.level(k,0),0);const full=S.TONE[k][3];assert.ok(S.level(k,full/4)<S.level(k,full));assert.equal(S.level(k,full*9),S.TONE[k][2])}
 assert.equal(S.level('feed',NaN),0);
});
test('Звук: пауза и выключатель глушат всё, пропавший из снимка голос молчит',()=>{
 const a=S.create();a.set({exhaust:5});assert.ok(a.levels.exhaust>0);a.set({exhaust:5},{quiet:true});assert.equal(a.levels.exhaust,0);
 localStorage.setItem('cis.sound','0');a.set({exhaust:5});assert.equal(a.levels.exhaust,0);localStorage.setItem('cis.sound','1');
 a.set({exhaust:5});a.set({pos:.5});assert.equal(a.levels.exhaust,0);assert.ok(a.levels.pos>0);
});
test('Клапаны units/lab: открывается — впуск, закрывается — выпуск, стоит — тишина',()=>{
 for(const [id,on,off] of [['plug','posIn','pos'],['disc','feed','sov'],['ball','feed','sov']]){
  const s={t:0,x:0,p:0,q:0},h=F.lab(id);let to=0;const go=dt=>{s.t+=dt;s.x+=Math.sign(to-s.x)*Math.min(Math.abs(to-s.x),dt*.5);return h(s)};
  assert.equal(run(go,1).any,0);to=1;let n=run(go,4);assert.ok(n[on]>1.8&&n.any<2.4&&!n[off],id);assert.equal(run(go,2).any,0);
  to=0;n=run(go,4);assert.ok(n[off]>1.8&&n.any<2.4&&!n[on],id);assert.equal(run(go,2).any,0);
 }
});
test('ФР, бустер, соленоид, позиционеры: слышно, пока меняется давление; постоянный расход молчит',()=>{
 for(const [id,up,down] of [['fr','feed','relief'],['booster','feed','exhaust'],['sov','feed','sov'],['asd','posIn','pos']]){
  const s={t:0,x:.5,p:2,q:0,qBy:0},h=F.lab(id);let q=0;const go=dt=>{s.t+=dt;s.q=q;s.p+=dt*q;return h(s)};go(.02);
  q=1;assert.ok(run(go,1)[up]>.9,id);q=-1;assert.ok(run(go,1)[down]>.9,id);
  q=0;run(go,.5);s.q=1;const still=dt=>{s.t+=dt;s.q=.4;s.qBy=.4;return h(s)};assert.equal(run(still,2).any,0,id);
 }
});
test('Старые страницы LV и XZV: воздух идёт вместе с ходом',()=>{
 const K=require('../core/komoto/model.js');
 for(const rot of [false,true]){
  const s=K.initial(rot),h=F.drive(rot),go=dt=>{K.step(s,dt);return h(s,K.observe(s))},on=rot?1:20,off=rot?0:4;
  s.input=off;run(go,6);assert.equal(run(go,2).any,0);
  s.input=on;assert.ok(run(go,8)[rot?'feed':'posIn']>.2);assert.equal(run(go,2).any,0);
  s.input=off;assert.ok(run(go,8)[rot?'sov':'pos']>.2);assert.equal(run(go,2).any,0);
 }
});
test('Комплекс 10-XZV-103: открылся, стоит, ПАЗ закрыл, стоит; то же с негерметичным приводом',()=>{
 for(const cfg of [{},{act:{leakK:.15}}]){
  const E=require('../core/komoto/esd-model.js').createEsd(cfg),h=F.esd();let x=0,moved=0;
  const go=dt=>{const r=E.step(dt);if(Math.abs(r.a-x)>1e-6)moved+=dt;x=r.a;return h(r.t,r,r.a)};
  run(go,20);assert.equal(run(go,5).any,0,'закрыт');
  for(const [act,voice] of [[()=>E.cmd(true),'feed'],[()=>E.paz(true),'exhaust']]){
   act();moved=0;const n=run(go,25);assert.ok(n[voice]>.2&&n.any<moved+1.6,n.any+' / '+moved);assert.equal(run(go,10).any,0,'стоит');
  }
 }
});
test('Комплекс 10-FV-104 и «Наряд»: ход, упор, утечка мембраны, заевший шток',()=>{
 const M=require('../core/komoto/manual-model.js');
 for(const fault of ['ok','leak','jam'])for(const job of [false,true]){
  const s=M.initial(),h=job?F.fv():F.manual(),go=dt=>{M.step(s,dt);const o=s.out;return job?h({feed:o.qFr,relief:o.qRelief,pos:Math.max(0,-o.qPos),posIn:Math.max(0,o.qPos)},s):h(s)};s.fault=fault;run(go,15);
  for(const mA of [16,20,8,4,12]){s.input=mA;const n=run(go,15);assert.ok((n.any>0||fault==='jam')&&n.any<12,fault+' '+mA+' '+n.any);assert.equal(run(go,5).any,0,fault+' '+mA)}
  if(fault==='leak')assert.ok(s.out.qLeak>0);
  if(fault==='ok'){s.set=3;assert.ok(run(go,5).relief>0,'ФР сбрасывает')}
 }
});
test('Trex: воздух только у клапана с DVC6200',()=>{
 const H=require('../core/communicators/model.js'),h=F.trex(H.L),pt=H.init(0),fv=H.init(1);let t=0;
 const go=(a,i)=>dt=>{t+=dt;H.advance(a,dt);return h(a,i,t)};
 H.fit(pt,2);pt.bleed=true;assert.equal(run(go(pt,0),2).any,0);
 run(go(fv,1),6);fv.I=.004;assert.ok(run(go(fv,1),20).pos>.1);assert.equal(run(go(fv,1),3).any,0);fv.I=.02;assert.ok(run(go(fv,1),20).posIn>.1);assert.equal(run(go(fv,1),3).any,0);
});
