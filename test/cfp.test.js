const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=require('../core/instruments/model'),dir=path.join(__dirname,'../core/instruments/');
const box={window:{},Rose:R};vm.createContext(box);
for(const f of ['bodies/CFP.js','units/CFP.js'])vm.runInContext(fs.readFileSync(dir+f,'utf8'),box);
const U=box.window.RoseUnits.CFP,B=box.window.RoseBodies.CFP;
const mesh=k=>{const [n,len,blob]=B[k],b=Buffer.from(blob,'base64');A.equal(b.length,n*6+len*2);
 const v=i=>[0,1,2].map(j=>b.readInt16LE(i*6+j*2)/50),idx=Array.from({length:len},(_,i)=>b.readUInt16LE(n*6+i*2));return{n,v,tri:Array.from({length:len/3},(_,i)=>[v(idx[3*i]),v(idx[3*i+1]),v(idx[3*i+2])])}};
const span=(k,j)=>{const {n,v}=mesh(k),a=Array.from({length:n},(_,i)=>v(i)[j]);return[Math.min(...a),Math.max(...a)]};
// Точка внутри замкнутой сетки: чётность пересечений луча (косого, чтобы не попадать на рёбра).
const inside=(m,p)=>{const d=[.5713,.6181,.5399];let c=0;for(const [a,b,e] of m.tri){
 const sub=(x,y)=>x.map((q,i)=>q-y[i]),cr=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2];
 const u=sub(b,a),v=sub(e,a),h=cr(d,v),q=dot(u,h);if(Math.abs(q)<1e-9)continue;const s=sub(p,a),x=dot(s,h)/q,w=cr(s,u),y=dot(d,w)/q;if(x>=0&&y>=0&&x+y<=1&&dot(v,w)/q>0)c++}return c%2===1};
test('CFP · β и возврат давления',()=>{
 A.ok(Math.abs(U.beta-12.7/27.86)<1e-9);A.equal(U.beta.toFixed(3),'0.456');
 A.ok(U.drop(-60)===1&&Math.abs(U.drop(5))<.03&&U.drop(15)<0);
 A.ok(Math.abs(U.drop(150)-U.beta**1.9)<1e-6);
});
test('CFP · разрезы, пояснения, источники',()=>{
 A.equal(new Set(U.cuts.map(c=>c.id)).size,U.cuts.length);A.ok(!U.cuts[0].n);
 const notes=U.notes({});
 for(const k of ['membrane','electrode','oil','isolator','process','vent','equal','block','electronics','primary']){A.ok(notes[k][0]&&notes[k][1].length>40&&notes[k][2].length,k)}
 for(const c of U.cuts)A.ok(c.name.length<=14&&notes[c.note],c.id);
});
test('CFP · среда лежит в сверлениях, каналы непрерывны',()=>{
 for(const k of ['block','bodyH','bodyL','plate','pipeH','pipeL','leadH','leadL','tapH','tapL','camH','camL','outH','outL'])A.ok(B[k],k);
 const block=mesh('block');
 for(const [h,d] of [['H',-1],['L',1]]){
  const lead=mesh('lead'+h),tap=mesh('tap'+h),cam=mesh('cam'+h),body=mesh('body'+h);
  // Угловой отбор начинается у пластины, проходит руку и встречается с каналом блока на стыке z = −52.
  A.ok(inside(lead,[3.9*d,5.05,-121]));A.ok(!inside(body,[15*d,5.05,-94.05]));A.ok(inside(body,[15*d,12,-94]));
  A.ok(span('lead'+h,2)[1]>-52.6&&span('tap'+h,2)[0]<-51.9);
  for(const p of [[27*d,5.05,-30],[30*d,5.05,.05]]){A.ok(inside(tap,p),p+'');A.ok(!inside(block,p))}
  // За седлом: камера вентиля, подъём к разделителю, дренаж. В проток process они не заходят.
  for(const p of [[36*d,7.2,.05],[38*d,14,.05],[27*d,5.05,30]]){A.ok(inside(cam,p),p+'');A.ok(!inside(block,p));A.ok(!inside(tap,p))}
 }
 // Уравнительный: HP приходит к седлу сверху, LP стоит вокруг иглы ниже седла.
 A.ok(inside(mesh('camH'),[0,5.05,12.05]));A.ok(inside(mesh('camL'),[8.05+3,-6,12.05]));A.ok(!inside(mesh('camH'),[8.05,-6,12.05]));
 A.ok(!inside(mesh('plate'),[0,5+6,-135])&&inside(mesh('plate'),[-1.5,5+7,-135]));
});
test('CFP · схема без NaN при любых состояниях',()=>{
 const c={h:'h',l:'l',cam:['h','l'],feed:['h','l'],f:'f',d:'d',b:'b',ink:'i',bg:'g',muted:'m',dash:-3,num:(x,n=2)=>x.toFixed(n),fmt:x=>(x/1000).toFixed(2),text:(x,y,t,q,z=14)=>{A.ok(z>=11);return`<text x="${x}" y="${y}">${t}</text>`},path:(p,q,w=3,f='none')=>`<path d="${p}" stroke="${q}" stroke-width="${w}" fill="${f}"/>`};
 for(const fault of ['ok','hp','lp','equal','swap','open'])for(let m=0;m<32;m++)for(const input of [0,50,110]){
  const s=R.init('CFP');Object.assign(s,{input,paused:false,travel:0});R.fault(s,fault);s.vent=[!!(m&1),!!(m&2)];s.block=[!!(m&4),!!(m&8)];s.eq=!!(m&16);s.dynamic=[true,true];
  const r=R.step(s,.02),svg=U.scheme(c,s,r);
  A.ok(!/NaN|undefined|Infinity/.test(svg+U.facts(s,r)));
  for(const v of ['b0','b1','v0','v1','eq'])A.equal(svg.split(`data-valve="${v}"`).length,2);
  A.equal((svg.match(/<g/g)||[]).length,(svg.match(/<\/g>/g)||[]).length);
  A.equal(svg.includes('#e2382d'),fault==='hp'||fault==='lp');
 }
});
