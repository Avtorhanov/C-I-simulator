// Панель позиционера в «Наряде»: те же нажатия, что на экране, меню из core/lab/hmi.js, клапан комплекса снаружи.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=['lab/hmi','lab/panels','naryad/panel'].map(k=>fs.readFileSync(path.join(__dirname,'../core',k+'.js'),'utf8'));
const meter=require('../core/naryad/meter.js');

function rig(address=5){
 const ids=new Map(),keys={},shown=new Set();
 const node=()=>{let text='';const cls=new Set(),n={style:{},dataset:{},children:[],hidden:false,
  classList:{toggle(k,on){on?cls.add(k):cls.delete(k)},add(k){cls.add(k)},remove(k){cls.delete(k)},contains:k=>cls.has(k)},
  replaceChildren(...c){this.children=c},setAttribute(k,v){this[k]=v},addEventListener(){},setPointerCapture(){},
  get textContent(){return text},set textContent(v){text=String(v);shown.add(text)}};return n};
 const host={set innerHTML(v){this.html=v;shown.add(v);for(const m of v.matchAll(/id="([\w-]+)"/g))ids.set(m[1],node());
   for(const m of v.matchAll(/data-key="(\w)"/g)){keys[m[1]]=node();keys[m[1]].dataset.key=m[1]}},
  querySelector(q){if(q[0]==='.')return this.back??=node();return ids.get(q.slice(1))||null}};
 const document={createElement:()=>({}),getElementById:()=>null,querySelectorAll:q=>q==='[data-key]'?Object.values(keys):[]};
 const env=vm.createContext({document,host,address,addEventListener(){},setTimeout,clearTimeout,performance,out:[]});
 for(const s of src)vm.runInContext(s,env);
 vm.runInContext('panel=NaryadPanel.create(host,{address,onExit(){out.push("exit")}})',env);
 const p=env.panel,io={x:0,mA:4,supply:4.5,t:100};p.sync(io);// время наряда к открытию панели уже идёт
 return {p,io,ids,shown,host,env,
  press(seq){for(const k of seq)keys[k].onclick({detail:0})},
  // Полный ход комплекса 3,2 с
  wait(sec){for(let j=0;j<sec*50;j++){io.t+=.02;const d=p.target(io.mA)-io.x;io.x+=Math.max(-.02/3.2,Math.min(.02/3.2,d));p.sync(io)}},
  lcd:()=>ids.get('legendLCD').textContent,
  rest:()=>JSON.stringify({...p.params,HARTADD:0})};
}
const D=n=>'D'.repeat(n),HART='MEEDEEUUE'+D(7)+'E';// Mo, LOCK → OFF, PARAMET, SUBPARA, HARTADD

test('HARTADD 05 → 00: каждый шаг виден на ЖК, запись перезапускает прибор',()=>{
 const r=rig(),was=r.rest(),seen=[];
 assert.equal(r.p.address,5);assert.equal(r.lcd(),'IN 4.00');
 for(const k of HART+D(5)+'E'){r.press(k);seen.push(r.lcd())}
 assert.deepEqual(seen,['MODE','LOCK','ON','OFF','PARAMET','INPUT','SAV/RES','SUBPARA','SHUT','FULLOPE','PT R/D','SPLIT','ALARM','IN CALI','PT CALI','HARTADD','05','04','03','02','01','00','REBOOT']);
 assert.equal(r.p.online,false);assert.equal(r.p.address,0);
 r.wait(2.2);assert.equal(r.p.mode,'run');assert.equal(r.p.online,true);assert.equal(r.p.address,0);assert.equal(r.lcd(),'IN 4.00');
 assert.equal(r.rest(),was,'остальные параметры не тронуты');
});
test('Выход без записи и потеря питания до Ent адрес не меняют',()=>{
 const r=rig(17);r.press(HART+D(17));assert.equal(r.lcd(),'00');r.press('MMMM');
 assert.equal(r.p.mode,'run');assert.equal(r.p.address,17);
 r.press(HART+D(17));r.io.mA=0;r.wait(.5);assert.equal(r.p.mode,'off');assert.equal(r.p.screen,null);assert.equal(r.p.target(0),0);
 r.io.mA=4;r.wait(.1);assert.equal(r.p.mode,'boot');r.wait(2);assert.equal(r.p.mode,'run');assert.equal(r.p.address,17);
});
test('LOCK включён: без снятия блокировки в меню не войти, после RUN он включается снова',()=>{
 const r=rig();r.press('MEUUU');assert.equal(r.lcd(),'LOCK');r.press('EE');assert.equal(r.p.mode,'run');
 r.press('MEEDE');assert.equal(r.lcd(),'PARAMET');r.press('MME');assert.equal(r.lcd(),'LOCK');
});
test('Новый адрес, отличный от 00, тоже записывается: прибор не поправляет',()=>{
 const r=rig();r.press(HART+'UE');r.wait(2.2);assert.equal(r.p.address,6);assert.doesNotMatch(r.ids.get('flags').textContent,/♥/);
});
test('INPUT 20-4mA переворачивает target(), при 4 мА клапан идёт на открытие',()=>{
 const r=rig();assert.deepEqual([4,12,20].map(r.p.target),[0,.5,1]);
 r.press('MEEDEEEDE');assert.equal(r.p.params.INPUT,'20-4mA');assert.deepEqual([4,12,20].map(r.p.target),[1,.5,0]);
 r.press('MM');r.wait(4);assert.ok(r.io.x>.99);
});
test('MANUAL ведёт клапан от клавиш, выход возвращает управление петле',()=>{
 const r=rig();r.press('MEEDEUUUE'+'U'.repeat(30));assert.equal(r.p.mode,'manual');r.wait(3);assert.ok(Math.abs(r.io.x-.3)<.01);
 r.press('MM');r.wait(3);assert.ok(r.io.x<.01);
});
test('ST TEST шагает сам, автонастройка проходит полный ход комплекса',()=>{
 const t=rig();t.press('MEEDEDEE');assert.match(t.lcd(),/^CMD/);t.press('EE');t.wait(33);assert.equal(t.p.mode,'test');assert.ok(t.io.x>.45);
 const c=rig();c.press('MEEDEUEEDEDEE');assert.equal(c.p.mode,'cal',c.lcd());let max=0;for(let j=0;j<29;j++){c.wait(1);max=Math.max(max,c.io.x)}
 assert.ok(max>.99);c.wait(4);assert.equal(c.p.mode,'run');assert.equal(c.p.params.HARTADD,5);
});
test('Автонастройка без хода клапана останавливается',()=>{
 const r=rig();r.press('MEEDEUEEDEDEE');assert.equal(r.p.mode,'cal');for(let j=0;j<400;j++){r.io.t+=.02;r.p.sync(r.io)}
 assert.equal(r.p.mode,'error');assert.equal(r.lcd(),'STOP');r.press('M');assert.equal(r.p.mode,'run');
});
test('RESET возвращает заводские значения, кроме адреса HART, и просит автонастройку только признаком needTune',()=>{
 const r=rig();r.press('MEEDEEEDEM');assert.equal(r.p.params.INPUT,'20-4mA');r.press('UEUE');
 assert.equal(r.p.params.INPUT,'4-20mA');assert.notEqual(r.p.address,0);assert.equal(r.p.needTune,true);
});
// Строки журнала hmi.js создаёт, но в страницу они не попадают: считаем только то, что вставлено в панель.
test('На странице нет подсказок, заданий и счёта ошибок',()=>{
 const r=rig();r.press('UDE');r.press('MUMMEU');r.press('M');r.press(HART+D(5)+'E');r.wait(3);r.press('MEEDE'+'EEDE');
 const text=[...r.shown].join("\n").replace(/<svg.*?<\/svg>/gs,"");
 assert.doesNotMatch(text,/разреш|отключите|ошиб|задани|подсказ|адрес|нажмите|выберите|снимите|HART (?!ADD)|учебн|✓|×/i);
 assert.ok(!r.ids.has('guide')&&!r.ids.has('score')&&!r.ids.has('mission')&&!r.ids.has('crumb'));
 r.host.back.onclick();assert.deepEqual([...r.env.out],['exit']);
});
test('Мультиметр: пределы, кОм, OL',()=>{
 const f=(m,v,o)=>{const r=meter.format(m,v,o);return r.digits+' '+r.unit};
 assert.equal(f('V',24.03),'24.03 V');assert.equal(f('V',0),'0.000 V');assert.equal(f('ohm',163.4),'163.4 Ω');assert.equal(f('ohm',1204),'1.204 kΩ');
 assert.equal(f('ohm',0,true),'OL MΩ');assert.equal(f('ohm',9e9),'OL MΩ');assert.equal(f('mA',12),'12.00 mA');assert.equal(meter.format('V',24.03).say,'24,03 В');
});
