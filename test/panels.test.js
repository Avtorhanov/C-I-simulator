// Учебники TS800, SAMSON 3730-3, Maxonic и инверсия ASD-5000: шаги, проверка, запись в журнал.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),CISim=require('../core/sim-core.js');
const src=['model','hmi','panels','tutor'].map(k=>fs.readFileSync(require.resolve('../core/lab/'+k+'.js'),'utf8')).join('\n');
function el(){return {style:{},firstChild:{style:{}},children:[],dataset:{},hidden:false,value:'',textContent:'',classList:{toggle(){}},
 replaceChildren(...c){this.children=c},setAttribute(k,v){this[k]=v},append(){},focus(){}}}
function rig(dev){
 const nodes=new Map(),store={};
 const document={body:{dataset:{initial:dev},classList:{toggle(){}}},createElement:el,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){},
  getElementById(k){if(!nodes.has(k))nodes.set(k,el());return nodes.get(k)}};
 const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
 const env=vm.createContext({CISim,document,localStorage,clearTimeout,setTimeout,Option:function(t,v){return {textContent:t,value:v}},addEventListener(){},Date,URL,Blob:class{}});
 vm.runInContext(src,env);
 const r=js=>vm.runInContext(js,env);
 r(`Tutor.bind({dev:'${dev}',name:'${dev}',errors:()=>(engine()?.H||H).errors})`);
 if(dev!=='asd')r(`Positioners.active=Positioners.makers['${dev}']();`);
 return {r,nodes,store,
  start(job){r(dev==='asd'?`startJob('${job}');H.safe=true`:`Positioners.active.start('${job}');Tutor.start('${job}');Positioners.active.H.safe=true`)},
  keys(seq){env.seq=seq;r(dev==='asd'?`for(const k of seq){key(k);Tutor.update()}`:`for(const k of seq)Positioners.active.press(k)`)},
  mA(v){r(`s.cmd=${v}`)},
  wait(sec){env.n=Math.round(sec*20);r(`for(let j=0;j<n;j++){step(.05);${dev==='asd'?'tickPanel()':'Positioners.active.tick()'};Tutor.update()}`)},
  answer(a){nodes.get('tAsk').value=a},
  confirm(){r('Tutor.confirm()');return JSON.parse(store['cis.journal']||'[]')},
  state:()=>r('Tutor.state()')};
}
function finish(p,{mA,wait=6,answer}={}){
 const st=p.state();assert.equal(st.i,st.total,'шаги: '+st.i+' из '+st.total+' · '+p.r('JSON.stringify((engine()?.H||H).message)'));
 if(mA!==undefined){p.mA(mA);p.wait(wait)}
 if(answer)p.answer(answer);
 const j=p.confirm();assert.ok(p.state().done,'проверка: '+p.nodes.get('tMsg')?.textContent);
 assert.equal(j.length,1);return j[0];
}
const D=n=>'D'.repeat(n),U=n=>'U'.repeat(n),R=n=>'R'.repeat(n),L=n=>'L'.repeat(n);
test('ASD-5000: инверсия входа 20-4mA, при 4 мА клапан открыт, запись в журнал',()=>{
 const p=rig('asd');p.start('inv');p.keys('MEEDEEEDEMM');
 assert.equal(p.r('config.INPUT'),'20-4mA');const e=finish(p,{mA:4});assert.match(e.op,/Инверсия/);assert.equal(e.err,0);
});
test('ASD-5000: проверка не засчитана без нужного тока',()=>{
 const p=rig('asd');p.start('inv');p.keys('MEEDEEEDEMM');p.mA(12);p.wait(4);p.confirm();
 assert.ok(!p.state().done);assert.equal(p.r('H.errors'),1);
});
test('TS800: быстрая автокалибровка при 18 мА и UP 3 с',()=>{
 const p=rig('ts800');p.start('cal');p.mA(18);p.wait(2);p.keys(['LU']);
 assert.equal(p.r('Positioners.active.H.mode'),'cal');p.wait(24);
 assert.equal(p.r('Positioners.active.H.cals'),1);finish(p,{mA:12});
});
test('TS800: без 18 мА быстрая калибровка не стартует',()=>{
 const p=rig('ts800');p.start('cal');p.keys(['LU']);assert.equal(p.r('Positioners.active.H.mode'),'run');assert.equal(p.r('Positioners.active.H.errors'),1);
});
test('TS800: без воздуха автокалибровка останавливается с ACT TYPE',()=>{
 const p=rig('ts800');p.start('cal');p.r("s.fault='fail'");p.mA(18);p.keys(['LU']);p.wait(8);
 assert.equal(p.r('Positioners.active.H.calError'),'ACT TYPE');
});
test('TS800: AUTO RN1 из меню TUNNING',()=>{
 const p=rig('ts800');p.start('run1');p.keys(['LE','E','E']);assert.equal(p.r('Positioners.active.H.mode'),'cal');p.wait(24);p.keys('XX');finish(p,{mA:12});
});
test('TS800: инверсия ACT REVE, при 4 мА клапан открыт',()=>{
 const p=rig('ts800');p.start('inv');p.keys(['LE',...D(2),'E',...D(8),'E','U','E','X','X']);
 assert.equal(p.r('Positioners.active.cfg.ACT'),'REVE');finish(p,{mA:4});
});
test('TS800: VAL ZERO и VAL END восстанавливают ход',()=>{
 const p=rig('ts800');p.start('stroke');p.wait(2);p.keys(['LE','E',...D(6),'E',...D(5),'E']);
 assert.ok(p.r('Positioners.active.cfg.vz')<.003);
 p.keys(['X','X']);p.mA(20);p.wait(3);p.keys(['LE','E',...D(7),'E',...U(40)]);p.wait(3);p.keys('E');
 assert.ok(p.r('Positioners.active.cfg.ve')>.997,p.r('Positioners.active.cfg.ve'));p.keys(['X','X']);finish(p,{mA:8});
});
test('TS800: PST при 20 мА завершается PST SUCS',()=>{
 const p=rig('ts800');p.start('pst');p.mA(20);p.wait(4);p.keys(['LE',...D(4),'E',...D(4),'E']);
 assert.equal(p.r('Positioners.active.H.mode'),'pst');p.wait(20);
 assert.equal(p.r('Positioners.active.cfg.PST'),'SUCS');p.keys([...D(2),'E']);finish(p,{answer:'PST SUCS'});
});
test('TS800: адрес HART только просмотр, ответ сверяется с экраном',()=>{
 const p=rig('ts800');p.start('hart');p.keys(['LE',...D(3),'E',...D(4),'E']);
 assert.match(p.r('Positioners.active.screenText()'),/05/);
 p.answer('00');p.confirm();assert.ok(!p.state().done);
 const e=finish(p,{answer:'05'});assert.equal(e.err,1);
});
test('TS800: пароль EMERGNCy UP › ENTER › DOWN › UP и FULL OP',()=>{
 const p=rig('ts800');p.start('free');p.keys(['LE',...U(1),'E','U','E','D','U']);
 assert.equal(p.r("Positioners.active.H.stack.at(-1).name"),'EMERGNCy');
 p.keys(['D','E']);p.wait(4);assert.ok(p.r('s.x')>.98);p.keys('X');p.wait(4);assert.ok(p.r('s.x')<.02);
});
test('SAMSON: инициализация MAX после AIR TO OPEN, код 0 = AUTO',()=>{
 const p=rig('samson');p.start('init');assert.equal(p.r('Positioners.active.cfg.init'),false);
 p.keys(['S',...R(6),'I']);assert.equal(p.r('Positioners.active.H.mode'),'init');p.wait(15);
 assert.equal(p.r('Positioners.active.cfg.c0'),'AUTO');assert.equal(p.r('Positioners.active.cfg.c7'),'↗↗');finish(p,{mA:20});
});
test('SAMSON: из SAFE инициализация даёт ошибку 54, без воздуха — 53',()=>{
 let p=rig('samson');p.start('free');p.keys(['P','R','R','P','I']);
 assert.deepEqual([...p.r('Positioners.active.cfg.errs')],[54]);
 p=rig('samson');p.start('init');p.r("s.fault='fail'");p.keys(['S','I']);p.wait(8);
 assert.deepEqual([...p.r('Positioners.active.cfg.errs')],[53]);assert.equal(p.r('Positioners.active.cfg.c0'),'MAN','прежний режим');
});
test('SAMSON: нажатие во время инициализации — STOP и SAFE',()=>{
 const p=rig('samson');p.start('init');p.keys(['S','I']);p.wait(1);p.keys('P');p.wait(4);
 assert.equal(p.r('Positioners.active.cfg.c0'),'SAFE');assert.equal(p.r('Positioners.active.cfg.init'),false);
});
test('SAMSON: код 46 меняется только после кода 3 = YES',()=>{
 const p=rig('samson');p.start('hart');p.keys([...L(3),'P']);assert.equal(p.r('Positioners.active.H.errors'),1);
 p.r('Positioners.active.H.offline=true');
 p.keys([...R(6),'P','R','P',...L(6),'P',...L(5),'P']);
 assert.equal(p.r('Positioners.active.cfg.c46'),0);finish(p,{answer:'0'});
});
test('SAMSON: код 7 ↗↘ — при 4 мА клапан открыт',()=>{
 const p=rig('samson');p.start('inv');p.keys([...R(3),'P','R','P',...R(4),'P','R','P']);
 assert.equal(p.r('Positioners.active.cfg.c7'),'↗↘');finish(p,{mA:4});
});
test('SAMSON: ручной режим, код 1 = 50 %, возврат в AUTO',()=>{
 const p=rig('samson');p.start('man');p.keys(['P','R','P','R','P',...R(500),'P']);p.wait(5);
 assert.ok(p.r('Positioners.active.H.man50'));p.keys(['L','P','L','P']);
 assert.equal(p.r('Positioners.active.cfg.c0'),'AUTO');finish(p,{answer:'50 %'});
});
test('SAMSON: код 3 снимается через 120 с без ввода',()=>{
 const p=rig('samson');p.start('free');p.keys([...R(3),'P','R','P']);assert.equal(p.r('Positioners.active.cfg.c3'),'YES');p.wait(121);
 assert.equal(p.r('Positioners.active.cfg.c3'),'No');assert.equal(p.r('Positioners.active.codeNo()'),0);
});
const INV=['LM','M','U','M','U','M','LM'],CAL=['LM','U','M','LU'],P1='Positioners.active.';
test('Maxonic: 09 SDIR FALL → rISE, при 20 мА клапан открыт',()=>{
 const p=rig('maxonic');p.start('inv');p.mA(20);p.wait(4);assert.ok(p.r('s.x')<.02,'FALL: 20 мА — закрыт');p.keys(INV);
 assert.equal(p.r(P1+'cfg.p09'),'rISE');finish(p,{mA:20});
});
test('Maxonic: калибровка 01 INIA удержанием ▲, STEP1–STEP5, booSt, END, A/M',()=>{
 const p=rig('maxonic');p.start('cal');p.mA(12);p.wait(4);
 assert.ok(Math.abs(p.r('s.x')-.5)>.01,'до калибровки ход сбит');
 p.keys(['LM','U','M']);assert.match(p.r(P1+'screenText()'),/no 01 INIA/);
 p.keys(['U']);assert.equal(p.r(P1+'H.mode'),'edit','короткого нажатия мало');p.keys(['LU']);
 const seen=[];for(let k=0;k<30;k++){seen.push(p.r(P1+'screenText()').split(' ').at(-1));p.wait(1)}
 assert.deepEqual([...new Set(seen)],['STEP1','STEP2','booSt','STEP3','STEP4','STEP5','END']);
 assert.equal(p.state().i,6,'END ещё не конец урока');p.keys('M');
 assert.ok(p.r(P1+'cfg.vz')<.003&&p.r(P1+'cfg.ve')>.997);
 const e=finish(p,{mA:12});assert.match(e.op,/Калибровка Maxonic/);
});
test('Maxonic: ▼ на booSt сразу ведёт к STEP3, A/M прерывает настройку',()=>{
 const p=rig('maxonic');p.start('cal');p.keys(CAL);p.wait(7);assert.match(p.r(P1+'screenText()'),/booSt/);p.keys('D');
 assert.match(p.r(P1+'screenText()'),/STEP3/);p.keys('M');assert.equal(p.r(P1+'H.mode'),'run');assert.equal(p.r(P1+'H.cals'),0);assert.equal(p.state().i,1,'урок вернулся к входу в меню');
});
test('Maxonic: без разрешения хода калибровка не идёт, без воздуха — rErr',()=>{
 let p=rig('maxonic');p.start('cal');p.r(P1+'H.safe=false');p.keys(CAL);
 assert.equal(p.r(P1+'H.mode'),'edit');assert.equal(p.r(P1+'H.errors'),1);
 p=rig('maxonic');p.start('cal');p.r("s.fault='fail'");p.keys(CAL);p.wait(8);
 assert.equal(p.r(P1+'H.mode'),'err');assert.match(p.r(P1+'screenText()'),/rErr/);assert.equal(p.r(P1+'H.cals'),0);p.keys('M');assert.equal(p.r(P1+'H.mode'),'run');
});
test('Maxonic: пять групп, листание параметров, минута без нажатий — выход без сохранения',()=>{
 const p=rig('maxonic');p.start('free');p.keys(['LM','M','M','M','M']);assert.match(p.r(P1+'screenText()'),/P5 CONFI/);p.keys(['M','U','D']);
 assert.match(p.r(P1+'screenText()'),/08 PRST/);p.keys(['LM','LM','M','U','M','U','M']);assert.match(p.r(P1+'screenText()'),/FALL 09 SDIR/);
 p.wait(61);assert.equal(p.r(P1+'H.mode'),'run');assert.equal(p.r(P1+'cfg.p09'),'rISE');
});
test('Maxonic: режимы A, M, SENS коротким A/M; в M клапан двигают ▲ и ▼',()=>{
 const p=rig('maxonic');p.start('free');p.keys(['M',...U(50)]);p.wait(4);assert.ok(Math.abs(p.r('s.x')-.5)<.02);
 p.keys('M');assert.match(p.r(P1+'screenText()'),/SENS/);p.keys('M');p.wait(4);assert.ok(p.r('s.x')<.02);
});
test('Журнал копит записи разных приборов',()=>{
 const p=rig('maxonic');p.start('inv');p.keys(INV);finish(p,{mA:20});
 p.start('inv');p.keys(INV);assert.equal(p.r(P1+'cfg.p09'),'rISE');
});
// ── Учебник возвращает на путь ──
test('Maxonic: чужой параметр не засчитывается за шаг, учебник называет кнопку выхода',()=>{
 const p=rig('maxonic');p.start('inv');p.keys(['LM','U','M']);// P1 › 01 INIA вместо P2 › 09 SDIR
 assert.equal(p.state().i,1);assert.equal(p.r(P1+'H.errors'),1);
 let a=p.r('Tutor.action()');assert.ok(a.back);assert.equal(a.k,'M');assert.match(a.t,/01 INIA, нужен 09 SDIR/);
 p.keys('M');a=p.r('Tutor.action()');assert.equal(a.code,'LM');assert.match(a.t,/Открыта группа P1, нужна P2/);
});
test('TS800: выход из раздела открывает шаг заново, лишняя настройка возвращается',()=>{
 const p=rig('ts800');p.start('inv');p.r(P1+'keep()');p.keys(['LE','D','D','E']);assert.equal(p.state().i,3);
 p.keys('X');assert.equal(p.state().i,2);p.keys(['U','E']);assert.ok(p.r('Tutor.action()').back);assert.equal(p.state().i,2);
 p.keys(['E','U','E']);assert.match(p.r('Tutor.action()').t,/Лишнее изменение: DEAD bND = 0\.4, было 0\.3/);
});
test('TS800: другая калибровка не закрывает урок AUTO RN1',()=>{
 const p=rig('ts800');p.start('run1');p.mA(18);p.keys(['LU']);assert.equal(p.state().i,1);assert.equal(p.r('Tutor.action()').k,'X');p.wait(24);assert.equal(p.state().i,1);
});
test('TS800: LOCK снимается из меню EMERGNCy',()=>{
 const p=rig('ts800');p.start('free');p.keys(['LE','U','E','U','E','D','U','U','E','U','E']);assert.equal(p.r(P1+'cfg.LOCK'),'LOCK');
 p.keys(['E','U','E']);assert.equal(p.r(P1+'cfg.LOCK'),'UNLOCK');
});
test('SAMSON: снятое через 120 с разрешение возвращает урок к коду 3',()=>{
 const p=rig('samson');p.start('inv');p.keys([...R(3),'P','R','P']);assert.equal(p.state().i,2);p.wait(121);
 assert.equal(p.state().i,1);assert.match(p.r('Tutor.action()').t,/до кода 3/);
});
// Действие учебника выполняется буквально: кнопка, ток, разрешение хода, HART или ожидание.
function obey(p,max=1500){
 for(let n=0;n<max;n++){
  const a=p.r('Tutor.action()'),mA=/Подайте (\d+) мА/.exec(a?.t||'');
  if(/^Шаги выполнены/.test(a?.t||''))return n;
  if(a?.k)p.keys([a.code||a.k]);
  else if(/[Рр]азреш/.test(a?.t||''))p.r(P1+'H.safe=true;Tutor.update()');
  else if(/HART/.test(a?.t||''))p.r(P1+'H.offline=true;Tutor.update()');
  else if(mA)p.mA(+mA[1]);
  p.wait(a?.k?.05:.5);
 }
 assert.fail('не дошёл: '+JSON.stringify([p.state(),p.r('Tutor.action()'),p.r(P1+'screenText()')]));
}
const KEYS={ts800:['U','D','D','E','E','E','X','LE','LU'],samson:['L','R','R','R','P','P','I','S'],maxonic:['M','M','U','U','D','LM','LU']};
const DONE={ts800:{cal:{mA:12},run1:{mA:12},inv:{mA:4},stroke:{mA:8},pst:{answer:'PST SUCS'},hart:{answer:'05'}},
 samson:{init:{mA:20},hart:{answer:'0'},inv:{mA:4},man:{answer:'50 %'}},maxonic:{cal:{mA:12},inim:{mA:12},inv:{mA:20}}};
for(const dev in DONE)for(const job in DONE[dev]){
 test(dev+' · '+job+': только по подсказкам, без ошибок и лишних шагов назад',()=>{
  const p=rig(dev);p.start(job);p.r(P1+'keep()');let top=0;
  for(let k=0;k<1500&&!/^Шаги/.test(p.r('Tutor.action()')?.t||'');k++){
   const a=p.r('Tutor.action()');assert.ok(!a?.back,'назад без причины: '+a?.t);
   obey1(p,a);assert.ok(p.state().i>=top,'шаг открылся заново: '+p.state().i);top=p.state().i;
  }
  const e=finish(p,DONE[dev][job]);assert.equal(e.err,0);
 });
 test(dev+' · '+job+': после случайных нажатий учебник доводит до конца',()=>{
  let q=7;const rnd=n=>(q=(q*48271)%2147483647)%n;
  for(let run=0;run<12;run++){
   const p=rig(dev);p.start(job);p.r(P1+'keep()');const log=[];
   for(let k=0;k<30;k++){
    const x=rnd(12);
    if(x===0){p.r(P1+'H.safe=!'+P1+'H.safe');log.push('safe')}
    else if(x===1){const v=[4,12,18,20][rnd(4)];p.mA(v);log.push(v)}
    else if(x===2){p.wait(4);log.push('wait')}
    else{
     const all=KEYS[dev];let c=all[rnd(all.length)];
     // Удержание доступно не везде: иначе это короткое нажатие.
     if(c[0]==='L'&&c.length===2){const h=p.r(P1+`hold('${c[1]}')`);c=h?h.code:c[1]}
     p.keys([c]);p.wait(.1);log.push(c);
    }
   }
   p.r(P1+'H.safe=true');
   try{obey(p);finish(p,DONE[dev][job])}catch(e){e.message='прогон '+run+' '+log.join(' ')+'\n'+e.message;throw e}
  }
 });
}
function obey1(p,a){
 const mA=/Подайте (\d+) мА/.exec(a?.t||'');
 if(a?.k)p.keys([a.code||a.k]);else if(/HART/.test(a?.t||''))p.r(P1+'H.offline=true;Tutor.update()');else if(mA)p.mA(+mA[1]);
 p.wait(a?.k?.05:.5);
}
// ── Свои операции: запись → название → урок по записи ──
const ops=p=>JSON.parse(p.store['cis.ops']||'[]');
function record(p,keys,{safe=true,wait=6}={}){
 p.r('Tutor.recStart()');
 if(safe)p.r('(engine()?.H||H).safe=true');
 p.keys(keys);p.wait(wait);
 assert.ok(p.r('Tutor.recStop()'),'запись остановлена');
}
test('Своя операция Maxonic: запись инверсии, название, урок по шагам и журнал',()=>{
 const p=rig('maxonic');p.start('free');
 record(p,INV);
 const id=p.r("Tutor.recSave('Инверсия по записи')");
 const [op]=ops(p);assert.equal(op.id,id);assert.equal(op.name,'Инверсия по записи');assert.equal(op.dev,'maxonic');
 assert.deepEqual(op.steps.map(x=>x.t+(x.k?':'+x.k:'')),['safe','key:LM','key:M','key:U','key:M','key:U','key:M','key:LM']);
 assert.equal(op.check.mA,4);assert.equal(op.check.x,1);
 assert.equal(p.state().job,id);assert.equal(p.state().title,'Инверсия по записи');assert.equal(p.state().total,8);
 assert.equal(p.r('Positioners.active.cfg.p09'),'rISE','урок начинается со свободного режима');
 p.r('Positioners.active.H.safe=true');p.keys(['LM','M','U','M','U','M','LM']);
 const e=finish(p,{mA:4});assert.equal(e.op,'Инверсия по записи');assert.equal(e.err,0);
 assert.deepEqual([...p.r('Tutor.ops()').map(o=>o.name)],['Инверсия по записи']);
});
test('Своя операция: повтор одной кнопки и ожидание экрана после калибровки',()=>{
 const p=rig('maxonic');p.start('free');
 record(p,CAL,{wait:26});
 p.r("Tutor.recSave('Калибровка по записи')");
 const st=ops(p)[0].steps;assert.equal(st.at(-1).t,'wait');assert.match(st.at(-2).screen,/STEP1/);
 p.r('Positioners.active.H.safe=true');p.keys(CAL);
 assert.ok(p.state().i<p.state().total,'ждём окончания калибровки');p.wait(26);p.keys([]);assert.equal(p.state().i,p.state().total);
});
test('Своя операция: не та кнопка — ошибка и подсказка',()=>{
 const p=rig('maxonic');p.start('free');record(p,['LM','M','U','M','U','M','LM']);p.r("Tutor.recSave('Инв')");
 p.r('Positioners.active.H.safe=true');p.keys(['D']);
 assert.match(p.state().msg,/нужна кнопка A\/M 3 с/);assert.equal(p.r('Positioners.active.H.errors'),1);assert.equal(p.state().i,1);
});
test('Своя операция: без нажатий и без названия не сохраняется; переименование и удаление',()=>{
 const p=rig('maxonic');p.start('free');
 p.r('Tutor.recStart()');assert.equal(p.r('Tutor.recStop()'),false);assert.equal(ops(p).length,0);
 record(p,['LM','LM']);assert.equal(p.r("Tutor.recSave('   ')"),null);assert.equal(ops(p).length,0);
 const id=p.r("Tutor.recSave('Вход и выход')");
 p.r('Tutor.start(Tutor.state().job)');assert.equal(p.state().title,'Вход и выход');
 p.r(`Tutor.remove('${id}')`);assert.equal(ops(p).length,0);assert.equal(p.state().job,'free');
});
test('Своя операция ASD-5000: запись по меню и прохождение',()=>{
 const p=rig('asd');p.start('free');
 record(p,'MEEDE'.split(''),{wait:3});
 p.r("Tutor.recSave('ASD: LOCK OFF')");
 const op=ops(p)[0];assert.equal(op.dev,'asd');assert.ok(op.steps.filter(x=>x.t==='key').length>=4);
 assert.equal(p.r('H.task'),op.id);assert.equal(p.r('H.job'),'free');
 p.r('H.safe=true');p.keys('MEEDE');const e=finish(p,{mA:4});assert.equal(e.op,'ASD: LOCK OFF');
});
