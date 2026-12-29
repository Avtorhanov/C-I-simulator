const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../core/gas/model'),H=require('../core/gas/hmi'),L=require('../core/gas/lessons');
const make=id=>H.init(G.init(id));
const run=(s,t)=>{for(let i=0;i<Math.round(t*20);i++){G.step(s,.05);H.step(s,.05);L.step(s)}};
const key=(s,k,hold=0)=>{H.down(s,k);run(s,hold?hold+.1:.1);H.up(s);run(s,.1)};
const mA=(s,i=0)=>+G.observe(s).results[i].current.toFixed(2);
function act(s,a){
 if(a.k)return key(s,a.k,a.hold);
 if(a.ack){L.mark(s,1);return run(s,.1)}
 if('power' in a)H.power(s,a.power);
 if('fault' in a)G.fault(s.channels[0],a.fault);
 if('input' in a)G.feed(s,'air',a.input);
 if('feed' in a)G.feed(s,a.feed,a.feed==='pgs'?50:0);
 if(a.pc)H.pc(s,...a.pc);
 run(s,a.wait||.2);
}
for(const id of ['atom','advant','dgs','polytron'])for(const lesson of L.of(id))test(id+' · '+lesson.title,()=>{
 const s=make(id);L.begin(s,lesson.id);let n=0;
 while(!s.lesson.done){
  const step=lesson.steps[s.lesson.i],a=L.next(s,step);
  assert(++n<900,'застрял: '+step.t+' '+JSON.stringify(H.screen(s)));
  act(s,a||{wait:.5});
 }
 if(['span','mspan','pcspan'].includes(lesson.id)){G.feed(s,'air',50);run(s,120);assert(Math.abs(s.channels[0].pv-50)<.1,s.channels[0].pv)}
 if(lesson.id==='loop'){G.feed(s,'air',0);run(s,120);assert.equal(mA(s),4);G.feed(s,'air',50);run(s,120);assert.equal(mA(s),12)}
});
test('ключ · вход в меню только после 5 с, выход удержанием 2 с',()=>{
 const s=make('atom');key(s,'E',4);assert.equal(s.h.view,'main');
 key(s,'E',5);assert.equal(s.h.view,'menu');
 key(s,'D');assert.equal(s.h.stack[0].i,1);key(s,'U');assert.equal(s.h.stack[0].i,0);
 key(s,'E',2);assert.equal(s.h.view,'main');
 key(s,'E',5);run(s,121);assert.equal(s.h.view,'main','2 минуты без ключа');
});
test('пароль · неверный не пускает, пароль изготовителя не подбирается',()=>{
 const s=make('advant');s.set.pass='1111';key(s,'E',5);
 key(s,'D');key(s,'D');key(s,'E');key(s,'E');assert(s.h.edit.pass);key(s,'E',2);
 assert.equal(H.screen(s).text,'НЕВЕРНЫЙ ПАРОЛЬ');run(s,3);assert.equal(s.h.stack.length,2);
});
test('пароль АТОМ · ввод с правого разряда, 1 подходит',()=>{
 const enter=s=>{key(s,'E',5);key(s,'D');key(s,'E');key(s,'E');assert(s.h.edit.pass)};
 let s=make('atom');enter(s);assert.equal(s.h.edit.pos,3);assert.equal(s.h.edit.chars,'0000');
 key(s,'U');assert.equal(s.h.edit.chars,'0001');key(s,'E',2);assert.equal(s.h.edit,null);assert.equal(H.screen(s).k,'ask');
 s=make('atom');enter(s);key(s,'E',2);assert.equal(H.screen(s).text,'НЕВЕРНЫЙ ПАРОЛЬ');
 // Advant: заводской пароль и порядок ввода прежние.
 s=make('advant');assert.equal(s.set.pass,'0000');
});
test('токи и реле · РЭ, таблицы состояний',()=>{
 for(const [id,zero,over] of [['atom',3,23],['dgs',2.6,22]]){
  const s=make(id);key(s,'D',2);run(s,4);assert.equal(s.h.svc.k,'zero');assert.equal(mA(s),zero);
  key(s,'E');run(s,3);assert.equal(s.h.svc,null);assert.equal(mA(s),4);
  G.feed(s,'air',115);run(s,60);assert.equal(mA(s),over);assert.deepEqual(G.observe(s).relays,{fault:true,p1:true,p2:true});
  H.power(s,false);assert.deepEqual(G.observe(s).relays,{fault:true,p1:false,p2:false});
  H.power(s,true);run(s,5);assert.equal(mA(s),2);run(s,20);assert.equal(s.phase,'run');
 }
 const s=make('dgs');key(s,'U');key(s,'E');key(s,'U');key(s,'D');key(s,'E');run(s,4);assert.equal(s.h.svc.k,'span');assert.equal(mA(s),3.4);
 run(s,310);assert.equal(s.h.svc,null,'автовыход через 5 минут');
});
test('калибровка · не тем газом не записывается',()=>{
 const s=make('dgs');key(s,'D',2);run(s,4);G.feed(s,'pgs',50);run(s,60);key(s,'D');
 assert.equal(s.h.log.at(-1).ok,false);assert.equal(s.channels[0].cal.zero,0);
});
test('гистерезис и задержка порога',()=>{
 const s=make('atom'),c=s.channels[0];c.h1=2;c.d1=5;
 G.feed(s,'air',15);run(s,4);const t=G.observe(s).alarm;run(s,20);assert.equal(t,0);assert.equal(G.observe(s).alarm,1);
 G.feed(s,'air',9);run(s,60);assert.equal(G.observe(s).alarm,1);G.feed(s,'air',7);run(s,60);assert.equal(G.observe(s).alarm,0);
});
test('автоотключение дисплея',()=>{
 const s=make('atom');s.set.sleep='ВКЛ';run(s,61);assert.equal(H.screen(s).k,'off');
 key(s,'D');assert.equal(H.screen(s).k,'main');run(s,61);G.feed(s,'air',30);run(s,20);assert.equal(H.screen(s).k,'main');
});
// ДГС ЭРИС-210 без экрана: режим читают по лампе.
const S=require('../core/gas/signals');
test('ЭРИС-210 · каждый сигнал распознаётся и отличается от остальных',()=>{
 const seen=new Map();
 for(const x of S.list){
  const s=make('dgs');S.pose(s,x.id);assert.equal(S.of(s).id,x.id);
  for(let i=0;i<4000;i++){G.step(s,.05);H.step(s,.05);S.pose(s,x.id)}
  assert.equal(S.of(s).id,x.id,'держится 200 с: '+x.id);
  const want=x.mA.replace(',','.');if(/^[\d.]+$/.test(want))assert.equal(mA(s),+want,x.id);
  const o=G.observe(s).relays,on=[['fault','Авария'],['p1','Порог 1'],['p2','Порог 2']].filter(([k])=>o[k]).map(a=>a[1]).join(', ');
  assert.equal(on,x.relay||'',x.id);
  const look=Array.from({length:100},(_,i)=>{const r=S.look(x.id,i/100);return r.light+r.leds}).join();
  assert(!seen.has(look),x.id+' = '+seen.get(look));seen.set(look,x.id);
  S.pose(s,null);assert.equal(S.of(s).id,'ok');assert.equal(mA(s),4);
 }
});
test('ЭРИС-210 · запуск, инициализация, прогрев, норма идут по порядку',()=>{
 const s=make('dgs');H.power(s,false);H.power(s,true);const got=[];
 for(let i=0;i<500;i++){run(s,.05);const id=S.of(s).id;if(got.at(-1)!==id)got.push(id)}
 assert.deepEqual(got,['start','init','warm','ok']);
});
test('ЭРИС-210 · в проверке неверный ответ не засчитан, верный есть среди вариантов',()=>{
 const l=L.of('dgs').find(x=>x.id==='quiz');for(const st of l.steps)assert(st.ask.includes(st.pose)&&new Set(st.ask).size===3);
 const s=make('dgs');L.begin(s,'quiz');run(s,30);assert.equal(s.lesson.i,0);
 L.mark(s,1);run(s,.1);assert.equal(s.lesson.i,1);
});
test('ЭРИС-210 · сбитая последовательность ключа начинается заново',()=>{
 const s=make('dgs');for(const k of 'UEUU')key(s,k);assert.equal(L.seqDone(s),1);
 for(const k of 'EUDE')key(s,k);run(s,4);assert.equal(S.of(s).id,'span');
});
