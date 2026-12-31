// Каждый урок «Уровень по перепаду» проходится по своим подсказкам: шаг закрывается после действия, а не раньше.
const {test}=require('node:test'),A=require('node:assert/strict');
const Rose=require('../core/instruments/model.js');require('../core/instruments/lessonsDL.js');
const Lessons=globalThis.LevelDpLessons;
function bench(){
 let s=Rose.init('DL');
 const put=(a,b)=>{const r=v=>Math.round(v/10)*10;s.lrv=r(a);s.urv=r(b)};
 const fits=()=>{const R=Rose.range(s);return Math.abs(R[0]-s.lrv)<60&&Math.abs(R[1]-s.urv)<60};
 const ctx=()=>({s,r:Rose.read(s),mode:'solid',flat:true,fits:fits(),told:Rose.told(s),fresh(o={}){
  s=Rose.init('DL');Object.assign(s,{...o,fault:'ok'});if(o.lrv===undefined)put(...Rose.range(s,false));if(o.fault)Rose.fault(s,o.fault);
  s.pressure=Rose.source(s);Rose.step(s,6);return s}});
 const press={fitRange:()=>put(...Rose.range(s)),flipRange:()=>put(s.urv,s.lrv),refill:()=>s.refill=true,turnHead:()=>s.head=!s.head,eq:()=>Rose.valve(s,'equal'),
  b0:()=>Rose.valve(s,'block',0),b1:()=>Rose.valve(s,'block',1),zero:()=>Rose.trimZero(s)};
 const field={drive:v=>s.input=+v,base:v=>s.base=+v,drop:v=>s.drop=+v,rho:v=>s.rho=+v,
  opt:v=>{Object.assign(s,{opt:v,miss:0,eq:false,vent:[false,false],block:[false,false]});s.pressure=Rose.source(s)},fault:v=>Rose.fault(s,v)};
 const now={drive:()=>s.input,base:()=>s.base,drop:()=>s.drop,rho:()=>s.rho,opt:()=>s.opt,fault:()=>s.fault};
 // То же правило, что в core/course.js: самый глубокий доступный пункт пути.
 function hint(path){let go=null;for(const p of path){const f=p.match(/^#([\w-]+)[=:](.*)$/);if(f){A.ok(field[f[1]],p);if(String(now[f[1]]())!==f[2])go=()=>field[f[1]](f[2])}else{A.ok(press[p],p);if(p!=='refill'||s.miss>.01)go=press[p]}}return go}
 return {ctx,hint};
}
for(const l of Lessons)test('уровень по Δp · урок «'+l.t+'»',()=>{
 const b=bench();l.init(b.ctx());A.ok(l.goal&&l.end&&l.g);
 l.steps.forEach((q,i)=>{const at=l.id+' · шаг '+(i+1);
  if(q.ask){A.ok(q.ask.o[q.ask.a]&&q.ask.no&&q.ask.o.length>2,at);return}
  A.ok(!q.ok(b.ctx())||!q.path.length,at+' закрыт раньше действия');
  for(let k=0;k<3000&&!q.ok(b.ctx());k++){if(k%60===0)b.hint(q.path)?.();Rose.step(b.ctx().s,.05)}
  A.ok(q.ok(b.ctx()),at+': «'+q.t+'»');
 });
});
test('уровень по Δp · в вопросах названы величины модели',()=>{
 const b=bench(),by=id=>Lessons.find(l=>l.id===id);
 by('d2').init(b.ctx());A.equal(b.ctx().r.i,20.8);
 by('d6').init(b.ctx());A.equal(b.ctx().r.i,20.8);
 by('d7').init(b.ctx());A.equal(b.ctx().r.i,3.9);
 by('d12').init(b.ctx());Rose.fault(b.ctx().s,'ok');b.ctx().s.miss=0;Rose.step(b.ctx().s,6);
 A.ok(Math.abs(b.ctx().r.pv+7830)<10,'Δp '+b.ctx().r.pv);A.equal(b.ctx().r.i,3.9);
});
