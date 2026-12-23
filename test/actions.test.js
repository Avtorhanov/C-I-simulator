// Свои подписи, ступенчатый прогон и команды стенда: чистая логика и настоящие модели.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),CISim=require('../core/sim-core.js');
const A=require('../core/actions.js');
const G=require('../core/gas/model'),H=require('../core/gas/hmi');

test('Подпись: замена здесь и во всех стендах, возврат исходной',()=>{
 let d=A.parse(null);
 d=A.rename(d,'asd','Пилот','Усилитель',false);
 assert.equal(A.lookup(d,'asd','Пилот'),'Усилитель');assert.equal(A.lookup(d,'ts800','Пилот'),undefined);
 d=A.rename(d,'asd','Пилот','Реле',true);
 assert.equal(A.lookup(d,'asd','Пилот'),'Реле');assert.equal(A.lookup(d,'ts800','Пилот'),'Реле');
 d=A.rename(d,'ts800','Пилот','  Свой   узел ',false);
 assert.equal(A.lookup(d,'ts800','Пилот'),'Свой узел');assert.equal(A.lookup(d,'asd','Пилот'),'Реле');
 d=A.rename(d,'ts800','Пилот','');d=A.rename(d,'asd','Пилот','Пилот');
 assert.deepEqual(d,{all:{},units:{}});
});
test('Подпись: чужие и испорченные данные не ломают словарь',()=>{
 for(const t of ['','null','[]','{"all":3,"units":[]}','{'])assert.deepEqual(A.parse(t),{all:{},units:{}});
 const d=A.parse('{}');
 assert.equal(A.lookup(d,'constructor','toString'),undefined);
 assert.equal(A.clean('я'.repeat(200)).length,60);
});
test('Показания не переименовываются, подписи — да',()=>{
 for(const t of ['4,00 мА','0,0 %','45 °','−12.5','≈ 3 бар','12:05'])assert(!A.named(t),t);
 for(const t of ['Пилот','3D','HP · плюс','Ток петли','RN1','4–20 мА'])assert(A.named(t),t);
});
test('Прогон: ступени по модельному времени, своё задание его прекращает',()=>{
 let t=0,v=9;const seen=[],next=A.stepper([[4,2],[8,2]],0);
 for(;;){const r=next(t,v);if(r==='end')break;if(r!==null){v=r;seen.push([t,r])}t++;assert(t<20)}
 assert.deepEqual(seen,[[0,4],[2,8]]);assert.equal(t,4);
 const cut=A.stepper([[4,2],[8,2]],0);cut(0,9);assert.equal(cut(1,5),'stop');
 const reset=A.stepper([[4,2]],5);reset(5,0);assert.equal(reset(0,4),'stop');
});

const gas=id=>H.init(G.init(id)),run=(s,t)=>{for(let i=0;i<Math.round(t*20);i++){G.step(s,.05);H.step(s,.05)}};
for(const id of ['atom','advant','dgs'])test(id+' · команды калибровки сохраняют результат',()=>{
 const s=gas(id);run(s,40);
 for(const [k,v] of [['zero'],['span',50]]){
  assert.equal(H.remote(s,k,v),undefined);assert(H.remote(s,k,v).bad,'вторая команда поверх первой');
  run(s,32);assert.equal(s.h.result,'завершена');assert.equal(s.h.remote,null);assert.equal(s.h.view,'main');
 }
 G.feed(s,'pgs',50);run(s,120);assert(Math.abs(s.channels[0].pv-50)<.1,s.channels[0].pv);
 H.remote(s,'amp',12);run(s,1);assert.equal(+G.observe(s).results[0].current.toFixed(2),12);
 run(s,7);assert.equal(s.channels[0].force,null);
 H.remote(s,'zero');run(s,1);H.power(s,false);assert(s.h.result.bad);assert.equal(s.h.remote,null);
 assert(H.remote(s,'zero').bad,'прибор выключен');
});
test('advant · тест реле включает и отпускает все три реле',()=>{
 const s=gas('advant');run(s,40);H.remote(s,'relay');run(s,1);
 assert.deepEqual({...s.relayTest},{fault:true,p1:true,p2:true});run(s,6);assert.equal(s.relayTest,null);
});
test('Тест дисплея возвращает экран измерения',()=>{
 const s=gas('atom');run(s,40);H.remote(s,'display');assert.equal(s.h.view,'test');run(s,9);assert.equal(s.h.view,'main');
});

// Команды позиционеров идут через те же функции, что и кнопки панели.
const src=['model','hmi','panels'].map(k=>fs.readFileSync(require.resolve('../core/lab/'+k+'.js'),'utf8')).join('\n');
const el=()=>({style:{},firstChild:{style:{}},children:[],dataset:{},classList:{toggle(){}},replaceChildren(...c){this.children=c},setAttribute(){},append(){}});
function rig(dev){
 const nodes=new Map(),document={body:{dataset:{initial:dev}},createElement:el,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){},getElementById(k){if(!nodes.has(k))nodes.set(k,el());return nodes.get(k)}};
 const env=vm.createContext({CISim,document,clearTimeout,setTimeout,addEventListener(){}});
 vm.runInContext(src,env);const r=js=>vm.runInContext(js,env);
 r(dev==='asd'?`startJob('free');var P=null,HH=()=>H,cmds=asdCommands`:`Positioners.active=Positioners.makers['${dev}']();var P=Positioners.active;P.start('free');var HH=()=>P.H,cmds=()=>P.cmds()`);
 r('HH().safe=true');
 return {r,send(t){env.t=t;r(`var c=cmds().find(c=>c.t===t);if(!c)throw Error('нет команды '+t);var n=HH().errors;c.go()`);
  for(let i=0;i<400&&r('!!c.busy&&c.busy()');i++)r(`for(let j=0;j<20;j++){step(.05);${dev==='asd'?'tickPanel()':'P.tick()'}}`);
  return r(`({errors:HH().errors-n,busy:!!c.busy&&c.busy(),end:c.end?c.end():'',mode:HH().mode})`)}};
}
for(const [dev,list] of Object.entries({asd:['Автокалибровка','Калибровка STA/END'],ts800:['Быстрая автокалибровка','Автокалибровка AUTO RN1','Автокалибровка AUTO RN2','Частичный ход PST'],samson:['Инициализация MAX','Коррекция нуля ZP'],maxonic:['Калибровка INIt']}))
 test(dev+' · калибровки и тесты по команде доходят до рабочего режима',()=>{
  const p=rig(dev);
  for(const t of list){const x=p.send(t);assert.equal(x.errors,0,t+': '+p.r('HH().message'));assert.equal(x.busy,false,t);assert.equal(x.mode,'run',t)}
 });
test('Без разрешения хода калибровка не запускается',()=>{
 for(const [dev,t] of [['asd','Автокалибровка'],['ts800','Автокалибровка AUTO RN1'],['samson','Инициализация MAX'],['maxonic','Калибровка INIt']]){
  const p=rig(dev);p.r('HH().safe=false');const x=p.send(t);assert(x.errors>0,dev);assert.equal(x.busy,false,dev)}
});
test('SG-004A: уроки «Подать ток» и «Имитировать датчик»',()=>{
 const page=fs.readFileSync(require.resolve('../units/communicators/sg004a.html'),'utf8');
 assert(page.includes("'Подать ток'")&&page.includes("'Имитировать датчик'"));assert(!/(Активная|Пассивная) подача тока/.test(page));
});
