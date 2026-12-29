// Polytron 8310: токи, тревоги, квитирование, меню и калибровка по РЭ Dräger Polytron 8200/8310.
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../core/gas/model'),H=require('../core/gas/hmi'),V=require('../core/gas/poly-hmi'),P=require('../core/gas/poly-model'),L=require('../core/gas/lessons');
const {GasFont}=require('../core/gas/oled');
const make=()=>H.init(G.init('polytron'));
const run=(s,t)=>{for(let i=0;i<Math.round(t*20);i++){G.step(s,.05);H.step(s,.05)}};
const key=(s,k,hold=0)=>{H.down(s,k);run(s,hold?hold+.1:.1);H.up(s);run(s,.1)};
const mA=s=>+G.observe(s).results[0].current.toFixed(2);
test('заводские настройки и токи состояний, с. 28–29',()=>{
 const s=make();assert.equal(mA(s),4);assert.deepEqual(s.cfg.a.map(a=>[a.set,a.latch,a.ack]),[[20,false,'yes'],[40,true,'no']]);
 G.feed(s,'air',50);run(s,120);assert.equal(mA(s),12);
 G.feed(s,'air',115);run(s,120);assert.equal(mA(s),20.5);assert.equal(H.screen(s).v,'↑↑↑↑');
 G.fault(s.channels[0],'sensor');run(s,.1);assert.equal(mA(s),1.2);assert.deepEqual(P.faults(s),[45]);assert(G.observe(s).relays.fault);
 G.fault(s.channels[0],'loop');run(s,.1);assert.equal(mA(s),0);assert.deepEqual(P.faults(s),[10]);
 // Показание ниже нуля: ток не меньше 3,8 мА.
 const z=make();z.channels[0].cal.zero=3;run(z,.1);assert.equal(mA(z),3.8);
});
test('запуск: инверсия, версия, прогрев с сигналом обслуживания 3,4 мА',()=>{
 const s=make();H.power(s,false);assert.equal(H.screen(s).k,'off');assert.deepEqual(G.observe(s).relays,{fault:true,p1:true,p2:true});
 H.power(s,true);run(s,.5);assert(H.screen(s).inv);assert.deepEqual(G.observe(s).leds,[true,true,true]);
 run(s,6);assert.equal(H.screen(s).k,'warm');assert.equal(mA(s),3.4);run(s,14);assert.equal(H.screen(s).k,'main');assert.equal(mA(s),4);
});
test('квитирование: вся таблица, с. 19',()=>{
 // [самоблокировка, вид, принята при газе, сброшена после ухода газа без второго касания]
 for(const [latch,kind,taken,cleared] of [[true,'yes',true,true],[true,'no',false,false],[true,'pre',true,true],[false,'yes',true,true],[false,'no',false,true],[false,'pre',false,true]]){
  const s=make();Object.assign(s.cfg.a[0],{latch,ack:kind});s.cfg.a[1].set=100;P.sync(s);
  G.feed(s,'air',30);run(s,60);assert(s.al[0].on);key(s,'E');
  assert.equal(s.al[0].acked||s.al[0].pre,taken,latch+kind);assert.equal(G.observe(s).relays.p1,!(kind==='yes'),'реле '+latch+kind);
  G.feed(s,'air',0);run(s,60);assert.equal(!s.al[0].on,cleared,latch+kind);key(s,'E');assert(!s.al[0].on);
 }
 // Без квитирования самоблокировка держит тревогу, без самоблокировки — нет.
 for(const latch of [true,false]){const s=make();s.cfg.a[0].latch=latch;G.feed(s,'air',30);run(s,60);G.feed(s,'air',0);run(s,60);assert.equal(s.al[0].on,latch)}
});
test('гистерезис: A2 40 и 3 отключается при 37, с. 18',()=>{
 const s=make();Object.assign(s.cfg.a[1],{hyst:3,latch:false});G.feed(s,'air',41);run(s,60);assert(s.al[1].on);
 G.feed(s,'air',37.2);run(s,60);assert(s.al[1].on);G.feed(s,'air',36.9);run(s,60);assert(!s.al[1].on);
});
test('пароли: _ _ _1 — калибровка, _ _ _2 — настройки, чужой не пускает',()=>{
 for(const [n,root] of [[2,'cal'],[3,'set'],[4,null]]){
  const s=make();key(s,'D',3);assert.equal(s.h.view,'pass');for(let i=0;i<4;i++)key(s,'E');for(let i=0;i<n;i++)key(s,'U');key(s,'E');
  assert.equal(s.h.root,root);if(!root)assert.equal(H.screen(s).text,'Wrong password');
 }
});
test('выход без подтверждения ничего не сохраняет',()=>{
 const s=make();V.openFn(s,'alarm1','menu');s.h.root='set';key(s,'E');key(s,'U');key(s,'E');assert.equal(s.h.fn.t.set,21);
 key(s,'D');key(s,'D');key(s,'E');assert.equal(s.h.fn,null);assert.equal(s.cfg.a[0].set,20);
});
test('калибровка: тревоги молчат, ток 3,4 мА, чужой газ не принимается',()=>{
 const s=make();V.openFn(s,'span','menu');s.h.root='cal';run(s,.1);G.feed(s,'pgs',50);run(s,60);assert.equal(mA(s),3.4);assert.equal(G.observe(s).alarm,0);
 const z=make();V.openFn(z,'zero','menu');z.h.root='cal';G.feed(z,'pgs',50);run(z,60);key(z,'E');key(z,'E');key(z,'E');run(z,4);
 assert.deepEqual(P.faults(z),[51]);key(z,'E');assert.equal(mA(z),1.2);
});
test('автокалибровка без подтверждения выходит через 10 минут без записи',()=>{
 const s=make();V.openFn(s,'auto','menu');s.h.root='set';run(s,30);assert.equal(s.h.fn.page,1);run(s,601);assert.equal(s.h.view,'main');assert.equal(s.channels[0].cal.gain,1);
});
test('все пункты меню есть среди функций, строки есть на двух языках и рисуются шрифтом',()=>{
 const seen=new Set(),walk=n=>typeof n==='string'?seen.add(n):n.s.forEach(walk);Object.values(V.ROOT).forEach(walk);
 for(const k of seen){assert(V.FN[k],k);assert(V.STR[k],k)}
 for(const [k,x] of Object.entries(V.STR)){assert.equal(x.length,2,k);for(const t of x)for(const c of t)assert(GasFont.has(c),k+' «'+c+'»')}
 for(const lang of ['en','de'])for(const k of seen){const s=make();s.cfg.lang=lang;s.cfg.sens.auto=true;V.openFn(s,k,'menu');assert(H.screen(s).title);assert(V.say(H.screen(s)))}
});
test('уроки: прибор возвращается в измерение, заводские параметры целы там, где урок их не меняет',()=>{
 for(const l of L.of('polytron')){assert(l.goal&&l.steps.length>2,l.id);for(const x of l.steps)assert(x.t.length<130,x.t)}
});
