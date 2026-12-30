const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../core/komoto/manual-model.js');
const run=(s,t=25)=>{for(let i=0;i<t*50;i++)M.step(s,.02);return s};
test('Дублёр: клапан стоит на задании, колебаний нет',()=>{
 for(const [mA,x] of [[4,0],[8,.25],[12,.5],[14.4,.65],[16,.75],[18.4,.9],[20,1]]){
  const s=M.initial();s.input=mA;run(s);assert.ok(Math.abs(s.x-x)<.006,mA+' мА: '+s.x);
  let a=1,b=0;for(let i=0;i<500;i++){M.step(s,.02);a=Math.min(a,s.x);b=Math.max(b,s.x)}
  assert.ok(b-a<.004,mA+' мА качается: '+(b-a));
 }
});
test('Дублёр: ниже 4,5 бар ход не больше 70 %, с 4,5 бар полный',()=>{
 let last=-1;
 for(let p=0;p<=4.4001;p+=.2){const s=M.initial();s.input=20;s.set=p;run(s,40);assert.ok(s.x<=.7001,p+' бар: '+s.x);assert.ok(s.x>=last-1e-6);last=s.x}
 for(const p of [4.5,5,8]){const s=M.initial();s.input=20;s.set=p;run(s,40);assert.ok(s.x>.995,p+' бар: '+s.x)}
});
test('Дублёр: полный ход за разумное время, пружина закрывает',()=>{
 const s=M.initial();s.input=4;run(s);s.input=20;let t=0;while(s.x<.99&&t<20){M.step(s,.02);t+=.02}
 assert.ok(t>1&&t<9,'открытие '+t);s.input=4;t=0;while(s.x>.01&&t<20){M.step(s,.02);t+=.02}assert.ok(t>1&&t<9,'закрытие '+t);
});
test('Дублёр: каждое касание закрывает на 25 % до упора, потом открывает на 25 %',()=>{
 const s=M.initial();assert.equal(s.wheel,1,'рабочее положение — открыт');
 assert.deepEqual(Array.from({length:10},()=>M.turn(s)),[.75,.5,.25,0,.25,.5,.75,1,.75,.5]);
 // Ползунок наряда мог оставить штурвал между делениями: первое касание доводит до деления.
 s.wheelTo=.81;s.wheelDir=1;assert.equal(M.turn(s),1);s.wheelTo=.81;s.wheelDir=-1;assert.equal(M.turn(s),.75);
});
test('Дублёр: при полном открытии клапан ведёт сигнал 4–20 мА, прикрытый ограничивает ход',()=>{
 const s=M.initial();for(const [mA,x] of [[20,1],[4,0],[13.7,.606]]){s.input=mA;run(s);assert.ok(Math.abs(s.x-x)<.006,mA+' мА: '+s.x);assert.equal(M.observe(s).held,'')}
 s.input=20;run(s);M.turn(s);run(s,3);assert.ok(Math.abs(s.x-.75)<.002);assert.equal(M.observe(s).held,'stop');
 s.input=8;run(s);assert.ok(Math.abs(s.x-.25)<.006,'ниже упора работает позиционер');s.input=20;
 for(let i=0;i<3;i++)M.turn(s);run(s,5);assert.ok(s.x<.001);assert.equal(s.wheel,0);
 for(let i=0;i<4;i++)M.turn(s);run(s);assert.ok(s.x>.995);assert.equal(s.lift,false);
});
test('Дублёр: без воздуха клапан открывают штурвалом, с воздухом его снова ведёт сигнал',()=>{
 const s=M.initial();s.fault='air';run(s);assert.ok(s.x<.001,'штурвал на 100 % сам клапан не держит');
 for(let i=0;i<4;i++)M.turn(s);run(s,6);assert.ok(s.x<.001);M.turn(s);M.turn(s);run(s,4);assert.ok(Math.abs(s.x-.5)<.002);assert.equal(M.observe(s).held,'lift');
 s.fault='ok';s.input=8;run(s);assert.equal(s.lift,false);assert.ok(Math.abs(s.x-.25)<.006);
});
test('БКВ BY-2M11: 30 мм хода — 90° вала, кулачки 3° и 87°',()=>{
 for(const [x,deg] of [[0,0],[.5,45],[1,90]])assert.ok(Math.abs(M.switches(x).theta-deg)<1e-9);
 let last=-1;for(let x=0;x<=1.0001;x+=.01){const q=M.switches(x);assert.ok(q.theta>last&&!(q.shut&&q.open));last=q.theta}
 const at=x=>{const {shut,open}=M.switches(x);return [shut,open]};
 assert.deepEqual(at(0),[true,false]);assert.deepEqual(at(.1),[false,false]);assert.deepEqual(at(.9),[false,false]);assert.deepEqual(at(1),[false,true]);
 const s=M.initial();s.input=4;run(s);assert.equal(M.observe(s).bkv.shut,true);s.input=20;run(s);assert.equal(M.observe(s).bkv.open,true);
});
test('Крышка БКВ: клапан ходит и без неё, контакты НЗ и НО переключаются парами, питание цепей снято',()=>{
 const {initial,step,observe}=M,on=(x,f='ok')=>{const s=initial();M.fault(s,f);s.x=x;return observe(s).box.pairs.filter(p=>p[1]).map(p=>p[0]).join()};
 assert.equal(on(0),'2–3,4–5');assert.equal(on(.5),'1–2,4–5');assert.equal(on(1),'1–2,5–6');
 // Отказы: провод к клемме 3, верхний выключатель, вал без кривошипа.
 assert.equal(on(0,'bkvWire'),'4–5');assert.equal(on(1,'bkvSw'),'1–2,4–5');assert.equal(on(1,'bkvLink'),'1–2,4–5');
 assert.equal(on(.2,'bkvC'),'2–3,4–5');assert.equal(on(.8,'bkvO'),'1–2,5–6');
 const q=initial();M.fault(q,'bkvDisc');q.x=1;assert.ok(observe(q).box.disc<60&&observe(q).bkv.open);
 // Настройка: только под снятой крышкой, в допуске отказ снят.
 M.fault(q,'bkvC');assert.ok(M.tune(q,'camC',4));assert.equal(q.box.camC,28);q.bkvLid=1;assert.equal(M.tune(q,'camC',20),'');assert.equal(q.fault,'bkvC');M.tune(q,'camC',4);assert.equal(q.fault,'ok');
 const s=initial();assert.equal(observe(s).box.power,true);
 s.bkvLid=1;s.input=20;step(s,20);assert.ok(s.x>.99);assert.equal(observe(s).box.power,false);assert.ok(observe(s).bkv.open);
});
test('Дублёр: отказы',()=>{
 for(const f of ['air','loop']){const s=M.initial();s.fault=f;run(s);assert.ok(s.x<.001,f)}
 let s=M.initial();s.fault='jam';s.input=20;run(s);assert.equal(s.x,.5);assert.ok(s.p>4.5);for(let i=0;i<6;i++)M.turn(s);run(s,5);assert.equal(s.x,.5);
 s=M.initial();s.fault='leak';run(s,5);assert.ok(s.out.qLeak>0);
});
test('Дублёр: практика проходится, значения конечны',()=>{
 const s=M.initial();s.task=0;s.set=4;s.input=20;run(s);assert.equal(s.task,1);s.set=5;run(s);assert.equal(s.task,2);
 M.turn(s);run(s,5);assert.equal(s.task,3);for(let i=0;i<7;i++)M.turn(s);s.input=4;run(s);assert.equal(s.task,4);s.set=0;run(s,40);for(let i=0;i<5;i++){M.turn(s);run(s,2)}run(s,4);assert.equal(s.task,5);
 for(const v of [s.x,s.p,s.pSup])assert.ok(Number.isFinite(v));
});

test('Коренной вентиль закрыт: воздуха нет, клапан закрыт, штурвал работает; открыт — ход вернулся',()=>{
 const V=require('../core/komoto/manual-model.js'),s=V.initial(),run=n=>{for(let i=0;i<n*50;i++)V.step(s,.02)};
 s.input=20;run(8);assert.ok(s.x>.99);
 s.air=0;run(25);assert.ok(s.pSup<.1,'питание '+s.pSup);assert.ok(s.p<.1);assert.ok(s.x<.005);assert.equal(V.observe(s).closed,true);
 for(let i=0;i<4;i++)V.turn(s);run(6);V.turn(s);run(3);assert.ok(Math.abs(s.x-.25)<.01);for(let i=0;i<3;i++)V.turn(s);
 s.air=1;run(12);assert.ok(s.x>.99);assert.ok(s.pSup>4.9);
});
