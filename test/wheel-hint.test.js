const test=require('node:test'),assert=require('node:assert/strict');
const {frame,arc,open}=require('../core/komoto/wheelhint.js');
// Оси кадра, как MachineKit.hand: r — вправо, u — вверх, f — к зрителю.
const basis=(az,el,ro=0)=>{const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el),c=Math.cos(ro),s=Math.sin(ro),r=[ca,0,-sa],u=[-se*sa,ce,-se*ca];
 return {f:[ce*sa,se,ce*ca],r:r.map((v,i)=>v*c+u[i]*s),u:u.map((v,i)=>v*c-r[i]*s)}};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],Y=[0,1,0];
// Знак поворота вокруг +Y на дуге: + против часовой, если смотреть сверху.
const spin=(d,e,side)=>{const p=arc(side).map(([a,b])=>d.map((x,i)=>x*a+e[i]*b)),z=p.at(-1),q=p[0];return Math.sign(q[2]*z[0]-q[0]*z[2])};
test('Стрелки штурвала: с любой стороны «Вкрутить» справа и по часовой стрелке сверху, «Выкрутить» слева и против',()=>{
 for(let az=-6;az<=6;az+=.5)for(const el of [-1.2,-.5,0,.13,.8,1.4]){
  const {r,u}=basis(az,el),{d,e}=frame(r,u,Y),at=side=>dot(arc(side)[10][0]>0?d:d.map(x=>-x),r);
  assert.ok(at(1)>.9&&at(-1)<-.9,az+' '+el);assert.equal(spin(d,e,1),-1);assert.equal(spin(d,e,-1),1);
 }
});
test('Стрелки штурвала: наклонённый кадр и вид вдоль оси не теряют направление',()=>{
 for(const ro of [-2,-Math.PI/2,-.4,.4,Math.PI/2,2,3])for(const el of [0,.3,1.57]){
  const {r,u}=basis(.7,el,ro),{d,e}=frame(r,u,Y);
  assert.ok([...d,...e].every(Number.isFinite));assert.ok(Math.abs(dot(d,Y))<1e-9&&Math.abs(Math.hypot(...d)-1)<1e-9);assert.equal(spin(d,e,1),-1);
 }
});
test('Стрелки штурвала: обод с ребра раскрыт как при взгляде сверху',()=>{
 // y экрана вниз: дальняя сторона обода выше ближней.
 for(const b of [{x:0,y:0},{x:0,y:3},{x:4,y:-2}]){const w=open({x:60,y:0},b);assert.ok(Math.abs(w.y+18)<1e-9&&w.x===b.x)}
 assert.deepEqual(open({x:60,y:0},{x:0,y:-40}),{x:0,y:-40});assert.deepEqual(open({x:60,y:0},{x:0,y:40}),{x:0,y:40},'снизу — как есть');
});
