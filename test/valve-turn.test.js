// Ход вентилей: резьба, момент переключения среды, соответствие имени вентиля кнопке и действию модели.
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {ValveTurn:V}=require('../core/instruments/shell'),R=require('../core/instruments/model'),H=require('../core/communicators/model');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function run(t,id,open,dt=1/60){const log=[];t.go(id,open);let time=0;while(t.active&&time<5){t.step(dt);time+=dt;log.push([time,t.at(id)])}return {log,time}}
test('Угол пропорционален осевому ходу, полный ход — целое число оборотов',()=>{
 A.equal(V.angle(0),0);A.ok(Math.abs(V.angle(.5)*2-V.angle(1))<1e-12);
 A.ok(Number.isInteger(V.TURNS)&&V.TURNS>=2);A.ok(Math.abs(V.angle(1)-2*Math.PI*V.TURNS)<1e-12);
 A.ok(V.angle(.3)>0,'открытие — против часовой, если смотреть снаружи: положительный угол вокруг наружной оси');
});
test('Ход около секунды, плавный, без выхода за упоры и не зависит от частоты кадров',()=>{
 for(const open of [true,false]){
  const ends=[];
  for(const dt of [1/30,1/60,1/144]){
   const t=V({a:!open}),{log,time}=run(t,'a',open,dt);ends.push(time);
   A.equal(t.at('a'),+open);let last=+!open;
   for(const [,x] of log){A.ok(x>=0&&x<=1&&(open?x>=last:x<=last));A.ok(Math.abs(x-last)<=1.35*dt+.004);last=x}
  }
  for(const e of ends)A.ok(e>.8&&e<1.2,String(e));A.ok(Math.max(...ends)-Math.min(...ends)<.05);
 }
});
test('Среда открывается в начале хода и перекрывается в конце, по одному разу',()=>{
 for(const open of [true,false]){
  const calls=[],t=V({a:!open},{apply:(id,v)=>calls.push([id,v,t.at('a')])}),{time}=run(t,'a',open);let at=0;
  A.equal(calls.length,1);A.deepEqual(calls[0].slice(0,2),['a',open]);A.ok(Math.abs(calls[0][2]-V.LIP)<.01);
  const q=V({a:!open},{apply:()=>at=now});let now=0;q.go('a');while(q.active){now+=.002;q.step(.002)}
  A.ok(open?at<.25*time:at>.75*time,open+' '+at+' '+time);
 }
});
test('Направление меняется на ходу, без скачка; среда не дёргается, если игла не села',()=>{
 const calls=[],t=V({a:true},{apply:(...v)=>calls.push(v)});t.go('a');for(let i=0;i<25;i++)t.step(1/60);
 const mid=t.at('a');A.ok(mid>.1&&mid<.9);t.go('a');t.step(1/60);A.ok(Math.abs(t.at('a')-mid)<.03);
 while(t.active)t.step(1/60);A.equal(t.at('a'),1);A.deepEqual(calls,[]);A.equal(t.want('a'),true);
});
test('Без анимации: показ прибора, 2D и уменьшение движения',()=>{
 const calls=[],t=V({a:true,b:false},{apply:(...v)=>calls.push(v)});A.equal(t.at('a'),1);A.equal(t.at('b'),0);A.equal(t.active,false);A.equal(t.step(1),false);
 t.go('a');t.settle();A.equal(t.at('a'),0);A.deepEqual(calls,[['a',false]]);
 const s=V({a:true},{still:true,apply:(...v)=>calls.push(v)});s.go('a');A.equal(s.active,false);A.equal(s.at('a'),0);A.equal(calls.length,2);
 A.equal(t.go('нет'),false);A.equal(t.has('нет'),false);
});
test('Имя вентиля в 3D, кнопка и действие модели — одно и то же',()=>{
 const view=read('core/instruments/view.js'),ui=read('core/instruments/ui.js');
 const valveId=eval(view.match(/const valveId=(.+);/)[1]);
 const s0=R.fit(R.init('CD'),'g5',true),taps=new Function('s','return {'+ui.match(/const taps=\{([\s\S]*?)\n\};/)[1]+'}');
 for(const [type,i,id] of [['vent',0,'v0'],['vent',1,'v1'],['block',0,'b0'],['block',1,'b1'],['equal',0,'eq'],['equal0',0,'eq'],['equal1',0,'eq2'],['mid',0,'vm']])A.equal(valveId(type,i),id);
 for(const s of [s0,R.init('CD')])for(const [id,[type,i]] of Object.entries(taps(s))){
  if(!s.gas&&/eq2|vm/.test(id))continue;
  const open=()=>Object.fromEntries(Object.entries(taps(s)).map(([k,v])=>[k,!!v[2]()])),before=open();
  R.valve(s,type,i);const after=open();A.deepEqual(Object.keys(after).filter(k=>after[k]!==before[k]),[id]);R.valve(s,type,i);
 }
 for(const page of ['units/instruments/index.html','units/level/3051l.html'])for(const id of Object.keys(taps(s0)))A.ok(read(page).includes(`id="${id}"`),id);
 const b=read('core/communicators/block306.js');for(const id of ['iso','bleed']){A.ok(id in H.init(0));A.ok(b.includes(`'${id}'`));A.ok(read('units/communicators/index.html').includes(`id="${id}"`))}
});
test('Практика «Ноль под давлением» проходит при вращении вентилей',()=>{
 const s=R.init('CFA'),t=V({b1:true,eq:false},{apply:id=>R.valve(s,id==='eq'?'equal':'block',id==='eq'?0:1)});
 const wait=n=>{let r;for(let i=0;i<n*60;i++){t.step(1/60);r=R.step(s,1/60)}return r};
 t.go('b1');wait(.4);A.equal(s.block[1],false,'на ходу вход ещё открыт');wait(1);A.equal(s.block[1],true);
 t.go('eq');A.equal(s.eq,false);const r=wait(6);A.equal(s.eq,true);A.ok(Math.abs(r.h-r.l)<1);
 t.go('eq');t.go('b1');const q=wait(12);A.ok(Math.abs(q.pv-q.dp)<2);
});
