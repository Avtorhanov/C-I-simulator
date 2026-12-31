// «Наряд» на 10-FV-104: заявка travel от начала до сдачи. Позиционер настоящий — меню TS800 из core/lab/panels.js.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const F=require('../core/naryad/fv-model.js');
const src=fs.readFileSync(path.join(__dirname,'../core/lab/panels.js'),'utf8');

// Заявка вместе с позиционером, как их связывает экран: панель видит ход, модель берёт у неё задание.
function rig(seed=1,linked=true){
 const j=F.create('travel',{seed}),cl=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
 const env=vm.createContext({document:{getElementById:()=>null},s:{t:0,cmd:4,x:0,target:0,fault:'ok'},cl,resetRig(){}});vm.runInContext(src,env);
 const E=env.Positioners.makers.ts800();env.Positioners.saved=j.calibration;E.start('free');E.keep();Object.assign(E.H,{safe:true,offline:true});
 if(linked)j.setPanel({target:mA=>mA<3.6?0:E.target(mA),ctl:()=>E.ctl(),panel:{get mode(){return E.H.mode}}});
 const run=sec=>{for(let i=0;i<Math.round(sec*50);i++){j.step(.02);const p=j.panelInput();Object.assign(env.s,{t:p.t,x:p.x,cmd:p.mA,fault:p.supply<1.4?'fail':'ok'});E.tick()}return j.view};
 const r={j,E,run,
  go(id,o,sec=1){const a=j.do(id,o);assert.ok(a.ok,id+': '+a.msg);run(sec);j.after(id);return a},
  until(ok,T=200){for(let t=0;t<T;t+=.2){if(ok(j.view))return j.view;run(.2)}assert.fail('не дождались: '+j.view.arm.events.map(e=>e.text).join(' / '))},
  steps(){r.go('asu.steps');r.until(v=>v.arm.program);r.until(v=>!v.arm.program);return j.view.arm.results},
  last:()=>j.view.asu.log.filter(x=>x.who==='asu').at(-1)?.text,
  // Быстрая автокалибровка: 18 мА и UP 3 с. true — дошла до конца.
  tune(){const n=E.H.cals||0;r.go('asu.ma18');run(6);E.press('LU');assert.equal(E.H.mode,'cal');r.until(()=>E.H.mode!=='cal',90);return (E.H.cals||0)>n},
  repair(){r.go('air.toggle');r.go('fr.set',{value:4.5});r.go('wheel.turn',{value:100});run(4)}};
 return r;
}
const off=q=>q.points.map(p=>+(p.fact-p.target).toFixed(1));

test('Начало: воздуха нет, клапан закрыт, АСУ ТП отвечает только фактами',()=>{
 for(let seed=0;seed<12;seed++){
  const {j}=rig(seed),v=j.view;assert.equal(v.air,0);assert.ok(v.set===4.1||v.set===4.2);assert.ok(v.wheel>=.75&&v.wheel<=.85);assert.equal(v.x,0);assert.equal(v.ready,false);assert.equal(v.arm.di.closed,true);
 }
 const r=rig();r.go('asu.open');r.run(16);assert.match(r.last(),/^Ход не подтверждён, положение 0 %/);assert.equal(r.j.view.asu.nudge,true);
 assert.ok(r.j.view.asu.unread>0);r.j.do('asu.read');assert.equal(r.j.view.asu.unread,0);assert.equal(r.j.view.asu.nudge,false);
 r.go('asu.fuse');r.run(6);assert.match(r.last(),/^Предохранители целы/);
 const q=r.steps();assert.deepEqual(q.points.map(p=>p.fact),[0,0,0,0,0]);assert.equal(q.steps,'fail');assert.equal(r.j.finish().ok,false);assert.deepEqual(r.j.report().remarks,[]);
});
test('Неисправности открываются по очереди: давление, штурвал, калибровка',()=>{
 for(const seed of [1,2,3,4,5,6]){
  const r=rig(seed);r.go('air.toggle');r.run(4);
  let p=r.steps().points;assert.ok(p[4].fact>58&&p[4].fact<71,'низкое давление: '+p[4].fact);
  r.go('fr.set',{value:4.5});p=r.steps().points;const lim=100*r.j.view.wheel;assert.ok(Math.abs(p[4].fact-lim)<1.5,'упор: '+p[4].fact+' / '+lim);
  r.go('wheel.turn',{value:100});const q=r.steps(),d=off(q);assert.equal(q.steps,'fail');
  const up=d[1]>0;for(const e of d.slice(1,4))assert.ok(Math.abs(e)>=3&&Math.abs(e)<=4.2&&e>0===up,seed+': '+d);
  if(up)assert.equal(d[4],0);else assert.ok(d[4]<=-3&&d[4]>=-4.2,seed+': '+d);
  assert.equal(r.j.view.ready,false);
  assert.ok(r.tune());r.until(()=>r.E.H.mode==='run');
  const ok=r.steps();assert.equal(ok.steps,'ok',seed+': '+off(ok));assert.match(r.last(),/^Пороги: 0\s%\s→\s.*пройдены\.$/);assert.equal(r.j.view.ready,true);
 }
});
test('Без воздуха калибровка прерывается и ничего не меняет',()=>{
 const r=rig(3);assert.equal(r.tune(),false);assert.equal(r.E.cfg.vz,r.j.calibration.vz);
});
test('Калибровка при вкрученном штурвале или низком давлении: после ремонта нужна ещё одна',()=>{
 for(const [set,wheel] of [[4.5,null],[null,100]]){
  const r=rig(4);r.go('air.toggle');if(set)r.go('fr.set',{value:set});if(wheel!=null)r.go('wheel.turn',{value:wheel});r.run(4);
  r.tune();r.go('fr.set',{value:4.5});r.go('wheel.turn',{value:100});
  let q=r.steps();assert.equal(q.steps,'fail');assert.ok(q.points[4].fact<90,'100 %: '+q.points[4].fact);
  assert.ok(r.tune());q=r.steps();assert.equal(q.steps,'ok');
  const a=r.j.finish();assert.equal(a.ok,true);assert.ok(a.remarks.some(x=>x.startsWith('Автокалибровка запускалась до того')));
 }
});
test('Сдача: пороги без изменения настроек, замечания только в отчёте',()=>{
 const r=rig(5);
 for(let n=0;n<4;n++)r.go('pos.screw.'+n,{},.2);r.go('pos.cover.off');
 assert.deepEqual(r.j.points('pos').map(p=>p.id),['pos.loop']);assert.equal(r.j.measure('pos.loop','mA').text,'20,00 мА');
 r.repair();r.tune();r.steps();assert.equal(r.j.view.ready,true);
 const at=()=>r.j.actions('wheel')[0].value,turn=()=>{r.go('wheel.turn',{turn:true});return at()};
 assert.equal(at(),100);assert.deepEqual([1,2,3,4,5,6,7,8].map(turn),[75,50,25,0,25,50,75,100]);
 r.go('wheel.turn',{value:80});assert.equal(r.j.view.ready,false,'штурвал тронули');r.go('wheel.turn',{value:100});assert.equal(r.j.view.ready,true);
 r.go('fr.set',{value:6});assert.equal(r.j.view.ready,false);assert.equal(r.steps().steps,'ok');
 assert.deepEqual(r.j.view.remarks,[]);const a=r.j.finish();assert.ok(a.ok);
 assert.deepEqual(a.remarks,['Крышка позиционера не установлена.','После ФР 6,0 бар, рабочее давление 4,5 бар.']);
 assert.equal(r.j.view.done,true);assert.deepEqual(r.j.actions('air'),[]);assert.deepEqual(r.j.requests(),[]);
});
test('Чистая сдача — без замечаний; ползунок пишет в журнал одну строку',()=>{
 const r=rig(6);r.go('air.toggle');for(const x of [4.2,4.3,4.4,4.5])r.go('fr.set',{value:x},.1);r.go('wheel.turn',{value:100});r.tune();r.steps();
 const a=r.j.finish();assert.ok(a.ok);assert.deepEqual(a.remarks,[]);assert.equal(a.steps.filter(x=>/ФР/.test(x.text)).length,1);assert.ok(a.steps.some(x=>x.text==='Винтом ФР выставлено 4,5 бар'));
});
test('Ползунки: границы, шаг и отказ без значения',()=>{
 const r=rig();assert.equal(r.j.do('fr.set',{value:99}).ok,true);assert.equal(r.j.view.set,8);assert.equal(r.j.do('fr.set').ok,false);assert.equal(r.j.actions('wheel')[0].kind,'range');assert.ok([75,81].includes(r.j.actions('wheel')[0].value));assert.equal(r.j.actions('wheel')[0].unit,'%');
 r.j.do('wheel.turn',{value:-9});assert.equal(r.j.actions('wheel')[0].value,0);assert.equal(r.j.do('sovR.coil.check').ok,false);
});
test('Автокалибровка через меню: ENTER 3 с, TUNNING, AUTO RN1',()=>{
 const r=rig(3);r.repair();assert.equal(r.steps().steps,'fail');
 r.E.press('LE');assert.match(r.E.crumb(),/TUNNING/);r.E.press('E');assert.match(r.E.crumb(),/AUTO RN1/);r.E.press('E');if(r.E.H.mode!=='cal')r.E.press('LE');
 assert.equal(r.E.H.mode,'cal',r.E.crumb());r.until(()=>r.E.H.mode!=='cal',90);for(let i=0;i<4&&r.E.H.mode!=='run';i++)r.E.press('X');
 assert.equal(r.E.H.mode,'run');assert.equal(r.steps().steps,'ok');
});
test('Первое касание прикрытого штурвала открывает; оставленный прикрытым попадает в замечания',()=>{
 const r=rig(4);r.repair();r.tune();r.steps();r.go('wheel.turn',{turn:true});assert.equal(r.j.actions('wheel')[0].value,75);r.go('wheel.turn',{value:100});r.steps();
 const q=rig(4);q.go('wheel.turn',{turn:true});assert.equal(q.j.actions('wheel')[0].value,100);
});
test('Сигналы «Открыто» и «Закрыто» на АРМ даёт БКВ',()=>{
 const r=rig(2);assert.deepEqual([r.j.view.arm.di.closed,r.j.view.arm.di.open],[true,false]);
 r.repair();r.tune();r.go('asu.open');r.run(16);assert.deepEqual([r.j.view.arm.di.closed,r.j.view.arm.di.open],[false,true]);
});
test('Звук: воздух идёт через ФР и позиционер',()=>{
 const r=rig(1);r.go('air.toggle',{},0);let feed=0,fill=0,out=0;for(let i=0;i<500;i++){r.run(.02);const a=r.j.air;feed=Math.max(feed,a.feed);fill=Math.max(fill,a.posIn)}
 r.go('asu.close');for(let i=0;i<800;i++){r.run(.02);out=Math.max(out,r.j.air.pos)}
 assert.ok(feed>.05&&fill>.05&&out>.05);
});
test('Омметр в петле под током: предохранитель, АСУ ТП его меняет',()=>{
 const r=rig(2);r.repair();for(let n=0;n<4;n++)r.go('pos.screw.'+n,{},.2);r.go('pos.cover.off');
 assert.equal(r.j.measure('pos.loop','ohm').ol,true);r.run(8);assert.equal(r.j.view.arm.link,'none');assert.ok(r.j.view.x<.01);assert.equal(r.j.measure('pos.loop','V').text,'0,0 В');
 r.go('asu.fuse');r.run(6);assert.match(r.last(),/был сгоревший, заменён/);assert.equal(r.j.view.arm.link,'ok');r.run(12);assert.ok(r.j.view.x>.9);
});
test('Причины нигде не названы, без панели позиционер считает по той же калибровке, расчёт повторяется',()=>{
 const play=linked=>{const r=rig(7,linked);r.go('asu.open');r.run(16);r.steps();r.repair();r.steps();return r.j};
 const a=play(true),b=play(false);
 const text=[...a.view.asu.log.map(x=>x.text),...a.view.arm.events.map(x=>x.text),...a.view.arm.alarms,...a.requests().map(x=>x.label)].join('\n');
 assert.doesNotMatch(text,/штурвал|дублёр|калибр|вентил|воздух|давлен|возможно|вероятно|проверьте/i);
 assert.deepEqual(a.view.arm.results.points.map(p=>Math.round(p.fact)),b.view.arm.results.points.map(p=>Math.round(p.fact)));
 assert.equal(JSON.stringify(play(true).view.arm.events),JSON.stringify(a.view.arm.events));
});

test('БКВ: крышка, контакты под напряжением и омметр',()=>{
 const r=rig();assert.deepEqual(r.j.points('bkv'),[]);r.go('bkv.open');assert.equal(r.j.view.open.bkv,true);
 assert.deepEqual(r.j.points('bkv').map(p=>p.id),['bkv.1','bkv.2']);
 // Клапан закрыт: «Закрыто» замкнут, «Открыто» разомкнут.
 assert.equal(r.j.measure('bkv.1','V').text,'0,0 В');assert.equal(r.j.measure('bkv.2','V').text,'24,0 В');assert.equal(r.j.measure('bkv.1','mA').text,'—');assert.equal(r.j.view.arm.di.closed,true);
 r.repair();r.go('asu.ma18');r.run(12);r.go('asu.open');r.run(12);
 assert.equal(r.j.view.arm.link,'ok');
 // Омметр под питанием сжигает предохранитель только этой цепи; без питания контакт прозванивается.
 assert.equal(r.j.measure('bkv.1','ohm').ol,true);assert.equal(r.j.view.fuse.bkv,'blown');assert.equal(r.j.view.fuse.pos,'ok');
 assert.deepEqual(r.j.view.arm.di,{closed:false,open:false});assert.ok(r.j.view.arm.alarms.includes('Нет питания цепей БКВ'));assert.equal(r.j.view.ready,false);
 r.go('asu.close');r.run(12);assert.equal(r.j.measure('bkv.1','ohm').text,'0,2 Ом');
 r.go('asu.fuse');r.run(6);assert.match(r.last(),/«БКВ» был сгоревший, заменён/);assert.equal(r.j.view.arm.di.closed,true);
 r.go('bkv.close');assert.deepEqual(r.j.points('bkv'),[]);
});
