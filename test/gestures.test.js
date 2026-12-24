// Жесты камеры: одинаковый итог при 30 и 120 кадрах в секунду, инерция затухает, разрешение подстраивается.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(reduce=false){
 let now=0;const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,construct:()=>any,set:()=>true});
 const on={},canvas={addEventListener:(n,f)=>(on[n]??=[]).push(f),setPointerCapture(){}},kit={GEO:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../core/komoto/pcb.js'),'utf8'),{THREE:any,MachineKit:kit,performance:{now:()=>now},matchMedia:()=>({matches:reduce}),devicePixelRatio:3,document:any,window:any});
 const fire=(n,id,x,y=0,isPrimary=id===1)=>on[n].forEach(f=>f({type:n,pointerId:id,isPrimary,clientX:x,clientY:y,button:0,timeStamp:now}));
 return {kit,canvas,fire,tick:ms=>now+=ms};
}
function drag(fps,reduce){
 const s=setup(reduce);let az=0,frames=0;
 const hand=s.kit.hand(s.canvas,{turn:a=>az+=a,zoom(){},pan(){}});
 const run=ms=>{for(let t=0;t<ms;t+=1000/fps){s.tick(1000/fps);hand.step()&&frames++}};
 hand.step();s.fire('pointerdown',1,0);
 for(let i=1;i<=12;i++){run(1000/30);s.fire('pointermove',1,i*10)}
 const held=az;s.fire('pointerup',1,120);frames=0;run(3000);
 return {held,az,frames,rest:hand.step()};
}
test('Поворот следует за пальцем, продолжается по инерции и останавливается',()=>{
 const r=drag(60);
 assert.ok(r.held<-.7&&r.held>-1.26,'камера отстаёт не больше чем на пару кадров');
 assert.ok(r.az<-1.5,'после отпускания вращение продолжается');
 assert.equal(r.rest,false);
});
test('Итог жеста не зависит от частоты кадров',()=>{
 const a=drag(30).az,b=drag(120).az;assert.ok(Math.abs(a-b)<Math.abs(a)*.12,a+' и '+b);
});
test('При уменьшении движения инерции нет',()=>{assert.ok(Math.abs(drag(60,true).az+1.26)<.01)});
test('Щипок меняет масштаб ровно во столько раз, во сколько разошлись пальцы',()=>{
 const s=setup();let z=1,az=0;const hand=s.kit.hand(s.canvas,{turn:a=>az+=a,zoom:k=>z*=k,pan(){}});
 s.fire('pointerdown',1,0);s.fire('pointerdown',2,100);s.fire('pointermove',2,200);
 for(let i=0;i<90;i++){s.tick(16);hand.step()}
 assert.ok(Math.abs(z-2)<1e-6);assert.equal(az,0);
});
test('Разрешение снижается только при медленных кадрах и возвращается в покое',()=>{
 for(const [ms,low] of [[16,false],[30,true]]){
  const s=setup(),q=s.kit.sharp(2);for(let i=0;i<20;i++){s.tick(ms);q.step(true)}
  assert.equal(q.ratio<2,low);s.tick(200);q.step(false);assert.equal(q.ratio,2);
 }
 // Телефон в режиме экономии держит 30 кадров при любом разрешении: чёткость не теряем.
 const s=setup(),q=s.kit.sharp(2);for(let i=0;i<120;i++){s.tick(33);q.step(true)}assert.equal(q.ratio,2);
});
test('Потерянное отпускание не превращает следующий поворот в щипок',()=>{
 const s=setup(true);let z=1,az=0;const hand=s.kit.hand(s.canvas,{turn:a=>az+=a,zoom:k=>z*=k,pan(){}});
 s.fire('pointerdown',1,0);// pointerup не пришёл
 s.fire('pointerdown',2,300,0,true);s.fire('pointermove',2,400);
 for(let i=0;i<90;i++){s.tick(16);hand.step()}
 assert.equal(z,1);assert.ok(az<-1);
 s.fire('pointerup',2,400);assert.equal(hand.held,false);
});
test('Двойное касание: только быстро и в одну точку',()=>{
 const tap=(s,x)=>{s.fire('pointerdown',1,x,0,true);s.tick(40);s.fire('pointerup',1,x)};
 for(const [gap,dx,want] of [[120,4,1],[600,0,0],[120,80,0]]){
  const s=setup();let n=0;s.kit.twice(s.canvas,()=>n++);tap(s,50);s.tick(gap);tap(s,50+dx);assert.equal(n,want);
 }
});
