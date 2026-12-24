// Трассы трубок и рукоятки: дуги гладкие, рукоятка догоняет задание, вентиль и винты меняют модель.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const B=require('../core/komoto/esd.js');
function kit(calm=false){
 let now=0;const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,construct:()=>any,set:()=>true}),MachineKit={};
 vm.runInNewContext(fs.readFileSync(require.resolve('../core/komoto/flow.js'),'utf8'),{THREE:any,MachineKit,performance:{now:()=>now},matchMedia:()=>({matches:calm})});
 return {...MachineKit,tick:ms=>now+=ms};
}
const len=a=>Math.hypot(...a),sub=(a,b)=>a.map((v,i)=>v-b[i]);
test('Трасса: концы на месте, касательная единичная, изломов нет, радиус одинаков',()=>{
 const {route}=kit();
 for(const pts of [[[0,0,0],[100,0,0],[100,80,0],[100,80,-60]],[[67,205,0],[41,205,0],[24,188,0],[-2,188,0]],[[0,0,0],[50,0,0]]]){
  const w=route(pts,18);
  assert.ok(len(sub(w.at(0)[0],pts[0]))<1e-9&&len(sub(w.at(w.length)[0],pts.at(-1)))<1e-9);
  let [p,d]=w.at(0);
  for(let s=.25;s<w.length;s+=.25){
   const [q,e]=w.at(s);assert.ok(Math.abs(len(e)-1)<1e-9);assert.ok(Math.abs(len(sub(q,p))-.25)<1e-3,'равномерно по длине');
   assert.ok(len(sub(e,d))<.25/12,'касательная без скачка');p=q;d=e;
  }
 }
 const bends=route([[0,0,0],[100,0,0],[100,80,0],[100,80,-60]],18).segs.filter(g=>g.r);
 assert.equal(bends.map(g=>g.r.toFixed(6)).join(),"18.000000,18.000000");
});
test('Радиус гиба не больше половины короткого участка',()=>{
 const r=kit().route([[0,0,0],[0,-28,0],[0,-28,-20],[0,-90,-20]],30).segs.filter(g=>g.r).map(g=>g.r);
 assert.ok(r.every(v=>v<=10+1e-9),String(r));
});
test('Рукоятка догоняет шаг кнопкой за 0,3–0,6 с при любой частоте кадров, скорость ограничена',()=>{
 for(const ms of [16,40]){
  const k=kit(),go=k.follow({tau:.1,cap:11});assert.equal(go(0),0);let t=0;
  do{k.tick(ms);t+=ms;go(.1875)}while(go.active);
  assert.ok(t>250&&t<620,t);
 }
 const k=kit(),go=k.follow({tau:.1,cap:11});go(0);k.tick(100);assert.ok(go(15)<=1.1+1e-9);
 const c=kit(true).follow();c(0);assert.equal(c(5),5);
});
const run=(s,t)=>{for(let i=0;i<t*100;i++)B.step(s,.01);return s.o};
test('Закрытый вентиль перед ФР снимает питание, открытый возвращает',()=>{
 const s=B.initial();B.command(s,'cmd',1);assert.ok(run(s,12).diOpen);
 B.turn(s,'air',.5);assert.ok(run(s,1).pSup>4,'вполоборота воздух ещё идёт');
 B.turn(s,'air',0);const o=run(s,12);assert.ok(o.pSup<.01&&o.diClosed);
 B.setFault(s,'camShift');assert.ok(run(s,1).pSup<.01,'выбор неисправности не открывает вентиль');
 B.setFault(s,'ok');B.turn(s,'air',1);assert.ok(run(s,12).diOpen);
});
test('Винт ФР задаёт давление питания, сценарий возвращает рукоятки в рабочее положение',()=>{
 const s=B.initial();B.command(s,'cmd',1);run(s,12);
 B.turn(s,'fr',0);assert.ok(run(s,12).diClosed);B.turn(s,'fr',4.5);assert.ok(run(s,12).diOpen);
 B.turn(s,'bypass',0);assert.equal(s.sim.cfg.booster.bypass,0);B.turn(s,'air',0);
 B.prepare(s,'open');assert.ok(s.o.diOpen);assert.equal(s.sim.cfg.booster.bypass,.35);
});
