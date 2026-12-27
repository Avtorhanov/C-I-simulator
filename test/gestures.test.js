// Жесты камеры: одинаковый итог при 30 и 120 кадрах в секунду, инерция затухает, разрешение подстраивается.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(reduce=false){
 let now=0;const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:any,apply:()=>any,construct:()=>any,set:()=>true});
 const on={},canvas={addEventListener:(n,f)=>(on[n]??=[]).push(f),setPointerCapture(){}},kit={GEO:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../core/komoto/pcb.js'),'utf8'),{THREE:any,MachineKit:kit,performance:{now:()=>now},matchMedia:()=>({matches:reduce}),requestAnimationFrame:f=>f(),dispatchEvent(){},Event:class{},devicePixelRatio:3,document:any,window:any});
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
// ---------- камера стенда: rig
function rigged(reduce=true,size=400){
 const s=setup(reduce);Object.assign(s.canvas,{clientWidth:size,clientHeight:size,getBoundingClientRect:()=>({left:0,top:0,width:size,height:size})});
 let p={az:.3,el:.2,ro:0,zoom:1,x:0,y:0,z:0};
 const hand=s.kit.hand(s.canvas,{rig:{camera:{fov:29,aspect:1},unit:.001,base:()=>1,home(){p={az:.3,el:.2,ro:0,zoom:1,x:0,y:0,z:0}},get:()=>({...p}),set(q){p={...q}}}});
 const run=(n=90)=>{for(let i=0;i<n;i++){s.tick(16);hand.step()}};
 // Точка на плоскости цели: где она на экране, пикс. от середины кадра.
 const spot=v=>{const b=s.kit.basis(p.az,p.el,p.ro),k=size/2/Math.tan(14.5*Math.PI/180)*p.zoom,d=[v[0]-p.x/1000,v[1]-p.y/1000,v[2]-p.z/1000],dot=a=>a.reduce((n,x,i)=>n+x*d[i],0);return [dot(b.r)*k,-dot(b.u)*k]};
 return {...s,hand,run,spot,get pose(){return p}};
}
test('Щипок приближает к точке между пальцами',()=>{
 const s=rigged(),b=s.kit.basis(.3,.2),v=[0,1,2].map(i=>.08*b.r[i]+.05*b.u[i]),[x,y]=s.spot(v).map(q=>q+200);
 s.fire('pointerdown',1,x-20,y);s.fire('pointerdown',2,x+20,y);s.fire('pointermove',1,x-60,y);s.fire('pointermove',2,x+60,y);s.run();
 assert.ok(Math.abs(s.pose.zoom-3)<1e-6);const [u,w]=s.spot(v);assert.ok(Math.hypot(u+200-x,w+200-y)<.5,'точка осталась под пальцами');
});
test('Фиксация: один палец сдвигает кадр, ракурс и наклон не меняются',()=>{
 const s=rigged();s.hand.locked=true;s.fire('pointerdown',1,200,200);s.fire('pointermove',1,240,170);s.run();
 assert.deepEqual([s.pose.az,s.pose.el],[.3,.2]);const [x,y]=s.spot([0,0,0]);assert.ok(Math.abs(x-40)<.01&&Math.abs(y+30)<.01);
 s.fire('pointerup',1,240,170);s.fire('pointerdown',1,150,200);s.fire('pointerdown',2,250,200);s.fire('pointermove',1,200,150);s.fire('pointermove',2,200,250);s.run();
 assert.equal(s.pose.ro,0);assert.deepEqual([s.pose.az,s.pose.el],[.3,.2]);
});
test('Через верхний полюс вид проходит без скачка осей',()=>{
 const s=rigged();let last=null,over=false;s.fire('pointerdown',1,200,0);
 for(let i=1;i<=60;i++){s.fire('pointermove',1,200,i*8);s.run(4);const b=s.kit.basis(s.pose.az,s.pose.el,s.pose.ro);over||=b.u[1]<0;
  if(last)assert.ok(b.u.reduce((n,x,k)=>n+x*last[k],0)>.95);last=b.u}
 assert.ok(over,'камера перешла через верх');
});
test('Поворот двух пальцев наклоняет кадр, мелкая дрожь — нет',()=>{
 const turn=a=>{const s=rigged(),P=w=>[[200-80*Math.cos(w),200-80*Math.sin(w)],[200+80*Math.cos(w),200+80*Math.sin(w)]];const [p,q]=P(0);s.fire('pointerdown',1,...p);s.fire('pointerdown',2,...q);
  for(let i=1;i<=20;i++){const [p,q]=P(a*i/20);s.fire('pointermove',1,...p);s.fire('pointermove',2,...q)}s.run();return s.pose.ro};
 assert.equal(turn(.15),0);assert.ok(turn(1)>.7);
});
test('Стрелка быстро собирает прибор и ставит главный ракурс',()=>{
 const s=rigged(false),spread=s.kit.tween();spread.set(1);
 s.fire('pointerdown',1,200,200);s.fire('pointermove',1,260,220);s.run();s.fire('pointerup',1,260,220);s.hand.nudge(2);s.run(200);
 assert.ok(Math.abs(s.pose.zoom-2)<1e-6&&s.pose.az!==.3);
 s.kit.whole(s.hand);let left=0;
 for(let t=0;t<700;t+=16){s.tick(16);s.hand.step();if(spread.step(false)>0)left=t}
 assert.ok(left>300&&left<=620,'разнос сошёлся за 0,6 с: '+left);
 for(const [k,v] of [['az',.3],['el',.2],['zoom',1],['x',0]])assert.ok(Math.abs(s.pose[k]-v)<1e-9,k);
 // Обычное движение идёт прежним темпом.
 s.tick(1000);spread.step(false);let n=0;while(spread.step(true)<1){s.tick(16);n++}
 assert.ok(n*16>1000);
});
