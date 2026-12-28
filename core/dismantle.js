/*
 * «Разобрать» — пошаговая разборка прибора на 3D-стенде: винты крутятся, крышки свинчиваются, фишки выдёргиваются,
 * снятое лежит рядом с прибором или убрано с экрана и возвращается в обратном порядке.
 * Стенд даёт план: partInspector({…, dismantle:()=>план|null}).
 *   план = {id, source:'РЭ …, с. N', prep:'снять питание…', steps:[шаг…], scope?:()=>[узлы для кадра]}
 *   шаг  = {id, name, objs:[узлы]|()=>[…], kind, axis, pivot?, turns, out, move, away, turn?, needs:[id…], text, also?:[узлы]|()=>[…], on?, ride?, ms?}
 *   kind: screw — каждый узел крутится вокруг своей оси и выходит, по очереди; thread — резьбовая крышка или модуль целиком;
 *         plug — фишка: рывок вдоль оси; lift, slide — деталь выходит по move.
 *   Все смещения — полные, от собранного места, в осях root и его единицах. move — точка или ломаная [[…],[…]].
 *   axis — наружу. axis, pivot, move и away у screw можно дать списком по винтам: [[…],[…]]. pivot по умолчанию — середина габарита узла.
 *   turn:[rx,ry,rz] — поворот к концу пути вокруг середины детали, рад (крышка внутренней стороной к зрителю).
 *   also — едет вместе с шагом. Узел может быть в also одного шага и в objs другого: плата на крышке, которую потом снимают с крышки.
 *   Узел может лежать внутри узла другого шага или повторяться в двух шагах подряд.
 *   on(t, поза) — ход шага от 0 до 1 для стенда: например, провода тянутся за модулем. Дано on — смещения можно не давать.
 *   live:true — прибор работает и без этой детали (крышка с окном): ход ведёт стенд через on, режим вида и модель не меняются, «Разнести» её не возвращает.
 *     Стенд двигает деталь и сам, тогда сообщает об этом: sync(id, снята). where — что писать в списке вместо «отсоединено».
 *   Гнущиеся провода: Dismantle.flex([группа0, группа1, …]) с одинаковым числом точек, set(1.4) — форма между второй и третьей.
 *   Шаг, который зависит (needs) от снятия своего носителя, отсчитывает смещения от носителя, а не от прибора.
 *   Без такой зависимости место на столе — от прибора. ride:false — то же принудительно (плату выдвинули, потом убрали тем же узлом).
 *   ride:true — деталь остаётся на носителе и уезжает с ним: невыпадающий винт, отвёрнутый перед снятием блока.
 * Узлы вкладываются в обёртки только на время разборки: всё, что стенд пишет в obj.position, работает как прежде.
 * Чистая часть (порядок, поза) — в начале файла, без THREE, проверяется в test/dismantle.test.js.
 */
(function(global){
 const pi2=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)};
 const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],len=a=>Math.hypot(...a);
 const nested=v=>Array.isArray(v?.[0]);
 const TURNING=['screw','thread'],KINDS=[...TURNING,'plug','lift','slide'];

 /** Ошибки плана: повтор id, неизвестная зависимость, цикл, нет оси. Пустой список — план годен. */
 function validate(plan){
  const bad=[],ids=new Set();
  for(const s of plan.steps){
   if(ids.has(s.id))bad.push('повтор '+s.id);ids.add(s.id);
   if(!KINDS.includes(s.kind))bad.push(s.id+': вид '+s.kind);
   if(!s.name||!s.text)bad.push(s.id+': нет названия или текста');
   if([...TURNING,'plug'].includes(s.kind)&&!s.axis)bad.push(s.id+': нет оси');
   if(!s.away&&!s.move&&!s.out&&!s.on)bad.push(s.id+': некуда снимать');
  }
  for(const s of plan.steps)for(const n of s.needs||[])if(!ids.has(n))bad.push(s.id+': нет шага '+n);
  if(!plan.source)bad.push('нет источника');
  const state={};
  const walk=s=>{if(state[s.id]===2)return;if(state[s.id]===1){bad.push('цикл '+s.id);return}state[s.id]=1;for(const n of s.needs||[]){const d=plan.steps.find(x=>x.id===n);if(d)walk(d)}state[s.id]=2};
  plan.steps.forEach(walk);
  return bad;
 }
 /** Порядок разборки. off — снятые в порядке снятия. */
 function order(steps){
  const by=new Map(steps.map(s=>[s.id,s])),off=[];
  const is=id=>off.includes(id);
  // Все шаги, которые должны быть сняты раньше, включая косвенные.
  const under=(id,seen=new Set())=>{for(const n of by.get(id)?.needs||[])if(!seen.has(n)){seen.add(n);under(n,seen)}return seen};
  return {off,is,
   depends:(id,on)=>under(id).has(on),
   locks:id=>(by.get(id).needs||[]).filter(n=>!is(n)),
   /** Что снять, чтобы снять id: сначала крепёж, последним сам шаг. */
   toTake(id){const list=[];(function walk(i){if(is(i)||list.includes(i))return;for(const n of by.get(i).needs||[])walk(n);list.push(i)})(id);return list},
   /** Что вернуть, чтобы вернуть id: снятое позже и мешающее — первым. */
   toPut(id){return is(id)?off.filter(i=>i===id||under(i).has(id)).reverse():[]},
   next:()=>steps.find(s=>!is(s.id)&&(s.needs||[]).every(is))?.id,
   take(id){if(!is(id))off.push(id)},
   put(id){const i=off.indexOf(id);if(i>=0)off.splice(i,1)}};
 }
 const LAG=.32;
 /** Длительность шага, мс. */
 const lasts=(s,n=1)=>s.ms||({screw:850+Math.min(5,n-1)*230,thread:1500,plug:850}[s.kind]||950);
 /** Поза узла i из n в момент t от 0 (на месте) до 1 (снят): смещение, угол вокруг оси, доля поворота turn. */
 function pose(s,i=0,n=1,t=1){
  const own=v=>nested(v)?v[Math.min(i,v.length-1)]:v,screw=s.kind==='screw',turning=TURNING.includes(s.kind);
  const axis=s.axis?own(s.axis):[0,0,0],k=1/(len(axis)||1),exit=add([0,0,0],axis,(s.out||0)*k);
  const away=s.away&&own(s.away),move=!s.move?[]:screw?[own(s.move)]:nested(s.move)?s.move:[s.move];
  const u=screw?clamp(t*(1+LAG*(n-1))-LAG*i):clamp(t);
  const first=turning?.55:s.kind==='plug'?.42:0,spin=turning?pi2*(s.turns??3):0;
  if(first&&u<first){
   const q=u/first,g=turning?ease(q):q*q*q;
   // Фишку раскачивают и вынимают.
   return {shift:add([0,0,0],exit,g),spin:turning?spin*g:Math.sin(q*pi2*1.5)*.035*(1-q),turn:0};
  }
  const pts=[first?exit:[0,0,0],...move,...(away?[away]:[])],hops=[];
  for(let j=1;j<pts.length;j++){const l=len(add(pts[j],pts[j-1],-1));if(l>1e-9)hops.push([pts[j-1],pts[j],l])}
  if(!hops.length)return {shift:pts.at(-1),spin,turn:u<1?0:1};
  // Ломаная проходится с плавным началом и концом; короткие звенья занимают не меньше четверти пути.
  const total=hops.reduce((a,h)=>a+h[2],0),w=hops.map(h=>Math.max(h[2],total*.25)),sum=w.reduce((a,b)=>a+b,0);
  let q=ease((u-first)/(1-first))*sum,j=0;
  while(j<hops.length-1&&q>w[j])q-=w[j++];
  const [a,b]=hops[j],f=u===1?1:clamp(q/w[j]);
  return {shift:f===1?b:add(a,add(b,a,-1),f),spin,turn:j===hops.length-1?ease(f):0};
 }
 const api={validate,order,pose,lasts,KINDS};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 global.Dismantle=api;

 // ================= 3D и панель =================
 const T=THREE,el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const low=s=>/^[А-ЯЁ][а-яё]/.test(s)?s[0].toLowerCase()+s.slice(1):s;
 const PRESSED='[aria-pressed=true]',SPLIT='[data-mode=explode],[data-v=explode],[data-q=explode],#tools #explode',CUT='[data-mode=cut],[data-v=cut],#tools #cut',SOLID='[data-mode=solid],[data-v=solid],#tools #solid';
 const pressed=sel=>!!document.querySelector(sel.split(',').map(s=>s+PRESSED).join());
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const skip=m=>m.userData.flow||m.userData.beam||m.userData.skip||m.name==='Выделение';

 /** Гнущаяся деталь из групп одинакового строения: obj ставят в сцену, set(k) — форма между соседними группами. */
 api.flex=shapes=>{
  const flat=g=>{const l=[];g.traverse(m=>{if(m.isMesh)l.push(m.geometry)});return l},all=shapes.map(flat),geo=all[0].map((g,j)=>({g,at:['position','normal'].map(k=>[g.attributes[k],all.map(l=>l[j].attributes[k].array.slice())])}));
  shapes.slice(1).forEach(g=>g.traverse(m=>m.isMesh&&m.geometry.dispose()));let was=0;
  return {obj:shapes[0],set(k){
   if(k===was)return;was=k;const i=Math.min(shapes.length-2,Math.floor(k)),f=k-i;
   for(const {g,at} of geo){for(const [a,v] of at){const A=v[i],B=v[i+1],o=a.array;for(let n=0;n<o.length;n++)o[n]=A[n]+(B[n]-A[n])*f;a.needsUpdate=true}g.computeBoundingBox();g.computeBoundingSphere()}}};
 };

 /** Разборка одного стенда. show(шаг) — подсветить деталь, quiet() — убрать плашку касания, fit(box) — необязательный кадр стенда. */
 api.create=({canvas,root,plan:source,redraw,show,quiet,fit,change})=>{
  let plan=null,ord=order([]),wraps=[],base=null,whole=null,open=false,flat=false,hurry=false,running=0,line=Promise.resolve(),era=0,cutAt=0,cutNow=false,split=-1e4,hideAll=false,checked=null;
  const gone=new Set(),m1=new T.Matrix4(),v=new T.Vector3();let time={};
  const by=id=>plan.steps.find(s=>s.id===id),alive=id=>!!by(id)?.live,cold=()=>ord.off.some(id=>!alive(id)),get=f=>(typeof f==='function'?f():f||[]).filter(Boolean);

  // ---------- Обёртки
  // В режиме «Разрез» снятое не показываем: секущая плоскость оставляла бы от него обрезки.
  const cutting=()=>{const n=performance.now();if(n-cutAt>40){cutAt=n;cutNow=pressed(CUT)}return cutNow};
  function poseOf(w){
   const t=time[w.step.id]||0;if(w.t===t)return w.D;w.t=t;
   const s=w.step,{shift,spin,turn}=pose(s,w.i,w.n,t),D=w.D.identity();if(!t)return D;
   const axis=nested(s.axis)?s.axis[Math.min(w.i,s.axis.length-1)]:s.axis;
   const about=(c,q)=>D.premultiply(m1.makeTranslation(-c.x,-c.y,-c.z)).premultiply(m1.makeRotationFromQuaternion(q)).premultiply(m1.makeTranslation(c.x,c.y,c.z));
   if(spin&&axis)about(w.pivot,new T.Quaternion().setFromAxisAngle(v.fromArray(axis).normalize(),spin));
   if(turn&&s.turn)about(w.center,new T.Quaternion().slerp(new T.Quaternion().setFromEuler(new T.Euler(...s.turn)),turn));
   return D.premultiply(m1.makeTranslation(...shift));
  }
  // Полное смещение обёртки в осях root с учётом носителя.
  function delta(w){
   const on=w.rides||w.inside,C=on?delta(on):null;
   if(!w.step||!(time[w.step.id]>0))return C||new T.Matrix4();
   const D=poseOf(w).clone(),s=w.step;if(!C)return D;
   if(s.ride===true)return D.premultiply(C);
   // Место на столе — от ближайшего носителя, снятого раньше по плану, иначе от прибора.
   let up=on;while(up&&(s.ride===false||!(up.lead&&ord.depends(s.id,up.lead))))up=up.rides||up.inside;
   if(up===on)return D.premultiply(C);
   const base=up?delta(up):new T.Matrix4(),f=ease((time[s.id]-.55)/.45);if(f===1)return D.premultiply(base);
   // Узел сидел на другом носителе: деталь плавно уходит с него на своё место.
   const a=[C,base].map(m=>{const x=[new T.Vector3(),new T.Quaternion(),new T.Vector3()];m.decompose(...x);return x});
   return D.premultiply(C.compose(a[0][0].lerp(a[1][0],f),a[0][1].slerp(a[1][1],f),a[0][2]));
  }
  // Провода остаются в приборе: у шага только on, убирать нечего.
  const stays=id=>{const s=by(id);return !!s&&(s.ride===true||!s.away&&!s.move&&!s.out)};
  // Снята ли деталь и каким шагом: своим или вместе с носителем.
  const offBy=w=>w.step?.ride===true&&carried(w)||(w.step&&time[w.step.id]>0?w.step.id:w.rides?offBy(w.rides):w.inside?offBy(w.inside):null),carried=w=>(w.rides||w.inside)?offBy(w.rides||w.inside):null;
  function wrapper(obj){
   const g=new T.Group(),p=obj.parent,at=p.children.indexOf(obj);g.name='Снято';g.matrixAutoUpdate=false;
   p.add(g);g.add(obj);p.children.splice(p.children.indexOf(g),1);p.children.splice(at,0,g);
   const w={g,obj,base,D:new T.Matrix4(),t:0,i:0,n:1,step:null,rides:null,inside:null,lead:null},inv=new T.Matrix4();
   function place(){
    const P=g.parent.matrixWorld;
    if(flat){g.matrix.identity();g.matrixWorld.copy(P);g.visible=true;return}
    // Мир = R · M · Mносителя⁻¹ · R⁻¹ · P
    const M=delta(w);if(w.inside)M.multiply(delta(w.inside).invert());
    g.matrixWorld.copy(P).premultiply(inv.copy(base.matrixWorld).invert()).premultiply(M).premultiply(base.matrixWorld);
    g.matrix.copy(inv.copy(P).invert()).multiply(g.matrixWorld);
    const id=offBy(w);g.visible=!(id&&time[id]===1&&!stays(id)&&(gone.has(id)||cutting()));
   }
   g.updateMatrixWorld=()=>{place();for(const c of g.children)c.updateMatrixWorld(true)};
   g.updateWorldMatrix=(up,down)=>{if(up)g.parent.updateWorldMatrix(true,false);place();if(down)for(const c of g.children)c.updateWorldMatrix(false,true)};
   return w;
  }
  const extent=(obj,inv,box=new T.Box3())=>{(function walk(o){
    if(!o.visible||skip(o))return;
    if(o.geometry){const g=o.isInstancedMesh?o:o.geometry;if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingBox.isEmpty())box.union(new T.Box3().copy(g.boundingBox).applyMatrix4(m1.multiplyMatrices(inv,o.matrixWorld)))}
    o.children.forEach(walk)})(obj);return box};
  function wrapAll(){
   if(wraps.length||!plan)return;
   base=root();const map=new Map(),leads={},groups=[];flat=true;
   // Повтор узла в следующем шаге — вторая обёртка внутри первой.
   const own=(o,s,i,n)=>{const w=wrapper(o);wraps.push(w);map.set(o,w);Object.assign(w,{step:s,i,n,lead:s.id});leads[s.id]??=w;return w};
   for(const s of plan.steps){const list=get(s.objs);groups.push([s,list.map((o,i)=>own(o,s,i,list.length))])}
   for(const s of plan.steps)for(const o of get(s.also)){
    // У узла двух шагов носитель тянет внешнюю обёртку: выдвинутая плата уезжает с корпусом выдвинутой. Обёртку общего с носителем шага не трогаем.
    const lead=leads[s.id],has=x=>groups.some(([q,l])=>q===x&&l.some(a=>a.obj===lead?.obj));
    let w=wraps.find(x=>x.obj===o&&x.step&&x.step!==s&&!has(x.step))||map.get(o);if(!w){w=wrapper(o);wraps.push(w);map.set(o,w);w.lead=s.id}
    if(w.step!==s&&leads[s.id]!==w)w.rides=leads[s.id]||null;
   }
   base.updateWorldMatrix(true,true);const inv=base.matrixWorld.clone().invert();
   for(const w of wraps){
    for(let p=w.g.parent;p&&p!==base;p=p.parent){const a=wraps.find(x=>x.g===p);if(a){w.inside=a;break}}
    if(w.rides===w.inside)w.rides=null;
    w.box=extent(w.obj,inv);w.pivot=w.box.getCenter(new T.Vector3());
   }
   for(const [s,list] of groups){
    const all=new T.Box3();for(const w of list)all.union(w.box);const c=all.getCenter(new T.Vector3());
    for(const w of list){
     w.center=s.kind==='screw'?w.pivot:c;
     if(s.pivot)w.pivot=new T.Vector3(...(nested(s.pivot)?s.pivot[Math.min(w.i,s.pivot.length-1)]:s.pivot));else if(s.kind!=='screw')w.pivot=c;
    }
   }
   whole=new T.Box3();for(const o of plan.scope?get(plan.scope):[base])extent(o,inv,whole);
   flat=false;
  }
  function unwrap(){
   for(const w of wraps.reverse()){const p=w.g.parent;if(!p)continue;const at=p.children.indexOf(w.g);
    if(w.obj.parent===w.g){p.add(w.obj);p.children.splice(p.children.indexOf(w.obj),1);p.children.splice(at,0,w.obj)}p.remove(w.g)}
   wraps=[];
  }
  /** Выполнить f так, будто прибор собран: экран «Детали» и измерения. */
  function assembled(f){
   if(!wraps.length)return f();
   flat=true;base.updateWorldMatrix(true,true);
   try{return f()}finally{flat=false;base.updateWorldMatrix(true,true)}
  }
  // Кадр: прибор вместе со снятыми видимыми деталями в конечных местах, в осях root.
  function frame(){
   let box=null;
   if(plan&&cold()&&wraps.length){
    const now=time;time=Object.fromEntries(ord.off.map(id=>[id,1]));box=whole.clone();
    for(const w of wraps){const id=offBy(w);if(id&&!gone.has(id)&&!w.box.isEmpty())box.union(w.box.clone().applyMatrix4(delta(w)))}
    time=now;
   }
   fit?.(box);canvas.dispatchEvent(new CustomEvent('cis:fit',{detail:{box,root:base}}));
  }

  // ---------- Движение
  const tell=s=>s.on?.(time[s.id]||0,pose(s,0,1,time[s.id]||0));
  function glide(id,to,ms){
   const s=by(id),from=time[id]||0,mine=era;ms??=lasts(s,get(s.objs).length||1)*(to?1:.8);
   return new Promise(done=>{
    const start=performance.now();
    (function step(){
     if(mine!==era)return done();
     const q=hurry||still.matches||document.hidden?1:clamp((performance.now()-start)/ms);
     time[id]=q===1?to:from+(to-from)*q;tell(s);redraw();
     q<1?requestAnimationFrame(step):done();
    })();
   });
  }
  // Действия идут друг за другом; новое нажатие сразу доводит текущее движение до конца.
  // free — шаги, которые не требуют ни целого прибора, ни вида 3D.
  function queue(make,free=false){
   const mine=era;if(running)hurry=true;running++;
   return line=line.then(async()=>{
    if(mine!==era)return;
    if(running===1)hurry=false;
    if(!free)await settle();
    if(mine===era)await make();
   }).catch(e=>console.warn('Разборка',e)).finally(()=>{
    if(mine!==era)return;
    if(!--running){hurry=false;if(!cold())unwrap()}
    redraw();draw();change?.();
   });
  }
  // Разборка идёт на целом приборе: из «Разреза» и «Разнести» выходим в 3D и ждём, пока детали сойдутся.
  function solid(){if(pressed(SPLIT))split=performance.now();else if(!pressed(CUT))return;document.querySelector(SOLID)?.click();cutAt=0}
  async function settle(){
   solid();
   const left=800-(performance.now()-split);if(left>0&&!wraps.length)await wait(left);
   wrapAll();
  }
  async function takeAll(ids){const mine=era;for(const id of ids)if(!ord.is(id)){
    // Прибор теряет воздух и питание: открытая панель с кнопками закрывается, камера отходит.
    if(!alive(id)&&!cold())dispatchEvent(new Event('cis:cold'));
    ord.take(id);gone.delete(id);if(!alive(id))frame();draw();change?.();await glide(id,1);if(mine!==era)return;if(hideAll){gone.add(id);frame()}}}
  async function putAll(ids){const mine=era;for(const id of ids)if(ord.is(id)){gone.delete(id);draw();await glide(id,0);if(mine!==era)return;ord.put(id);if(!alive(id))frame();draw();change?.()}}
  // Быстрая сборка: всё снятое разом едет на место, панель закрывается.
  function assemble(){
   toggle(false);if(!wraps.length&&!running&&!ord.off.length)return;
   // Камера могла стоять у прибора со снятой крышкой: стенд отводит её.
   dispatchEvent(new Event('cis:whole'));
   era++;running=0;hurry=hideAll=false;line=Promise.resolve();ord.off.length=0;gone.clear();frame();draw();change?.();
   queue(()=>Promise.all(Object.keys(time).filter(id=>time[id]>0).map(id=>glide(id,0,600))));
  }
  function reset(){
   if(!wraps.length&&!running&&!cold())return;
   const kept=plan?ord.off.filter(alive):[];
   era++;running=0;hurry=hideAll=false;line=Promise.resolve();ord.off.length=0;ord.off.push(...kept);gone.clear();time=Object.fromEntries(kept.map(id=>[id,1]));plan?.steps.forEach(s=>s.live||tell(s));unwrap();frame();redraw();draw();change?.();
  }
  // План меняется вместе с прибором.
  function refresh(){
   let p=null;try{p=source?.()||null}catch{}
   if(p===plan)return plan;
   if(p?.id===plan?.id&&(wraps.length||running))return plan;
   if(p?.id!==plan?.id)reset();
   plan=p;ord=order(p?.steps||[]);
   if(p&&checked!==p.id){checked=p.id;const bad=validate(p);if(bad.length)console.warn('План разборки '+p.id+': '+bad.join('; '))}
   if(!p)toggle(false);draw();return plan;
  }
  addEventListener('click',e=>{if(e.target.closest?.(SPLIT)){split=performance.now();reset()}else if(wraps.length&&e.target.closest?.('button'))setTimeout(()=>{cutAt=0;redraw()})},true);

  // ---------- Панель
  const button=el('button','dismantleBtn','Разобрать');button.type='button';button.hidden=true;canvas.after(button);
  const box=el('section','dmPanel');box.hidden=true;box.setAttribute('aria-label','Разборка прибора');
  box.innerHTML='<div class="dmHead"><b></b><span class="n" role="status"></span><button data-d="close" aria-label="Закрыть разборку">✕</button></div><p aria-live="polite"></p>'+
   '<div class="act"><button data-d="back">Вернуть</button><button data-d="next" class="main">Снять дальше</button></div>'+
   '<div class="act more"><button data-d="all">Вернуть всё</button><button data-d="hide" aria-pressed="false">Убрать снятое</button><button data-d="list" aria-expanded="false">Список</button></div>'+
   '<ol hidden></ol><small></small>';
  const q=s=>box.querySelector(s),b=a=>q('[data-d='+a+']');
  const stage=canvas.closest('#stage')||canvas.closest('#scene')||canvas.parentElement;stage.after(box);
  // Строка миниатюр уровнемеров собирается стендом: кнопку добавляем в неё сами.
  const rail=document.querySelector('#tools.modeRail');let railBtn=null;
  if(rail&&global.CIIcons){railBtn=el('button');railBtn.id='dismantle';railBtn.innerHTML=CIIcons.svg('dismantle')+'<span>Разобрать</span>';railBtn.onclick=()=>button.click();rail.append(railBtn)}
  const set=(e,k,v)=>{if(e[k]!==v)e[k]=v},attr=(e,k,v)=>{if(e.getAttribute(k)!==String(v))e.setAttribute(k,v)};
  function draw(){
   const none=!plan;set(button,'hidden',none);attr(button,'aria-pressed',open);
   if(railBtn){set(railBtn,'hidden',none);attr(railBtn,'aria-pressed',open)}
   if(none||!open)return;
   const n=plan.steps.length,k=ord.off.length,next=by(ord.next())||null,last=k?by(ord.off.at(-1)):null;
   set(q('b'),'textContent',next?next.name:'Прибор разобран');set(q('.n'),'textContent',k+' из '+n);
   set(q('p'),'textContent',next?(!cold()&&!next.live&&plan.prep?'Перед началом: '+low(plan.prep).replace(/\.?\s*$/,'. '):'')+next.text:'Сборка идёт в обратном порядке: «Вернуть» ставит последнюю снятую деталь.');
   b('next').disabled=!next;b('back').disabled=b('all').disabled=b('hide').disabled=!k;set(b('back'),'textContent',last?'Вернуть: '+low(last.name):'Вернуть');
   attr(b('hide'),'aria-pressed',hideAll);set(b('hide'),'textContent',hideAll?'Показать снятое':'Убрать снятое');
   set(q('small'),'textContent',plan.source.replace(/\.?$/,'.')+' Учебный порядок. Не заменяет РЭ производителя.');
   const list=q('ol');if(list.hidden)return;
   if(list.plan!==plan){list.plan=plan;list.replaceChildren(...plan.steps.map(s=>{const li=el('li'),name=el('button','name'),eye=el('button','eye'),act=el('button','do');name.append(el('b','',s.name),el('span'));
     name.onclick=()=>show?.(s);act.onclick=()=>ord.is(s.id)?me.put(s.id):me.take(s.id);eye.onclick=()=>me.hide(s.id,!gone.has(s.id));li.append(name,eye,act);li.step=s;return li}))}
   for(const li of list.children){const s=li.step,off=ord.is(s.id),locks=ord.locks(s.id),[name,eye,act]=li.children;
    li.classList.toggle('off',off);
    set(name.lastChild,'textContent',off?s.where?s.where:stays(s.id)?s.ride?'отвёрнуто, остаётся на детали':'отсоединено':gone.has(s.id)?'снято, убрано с экрана':'снято, лежит рядом':locks.length?'сначала: '+locks.map(i=>low(by(i).name)).join(', '):'можно снять');
    set(act,'textContent',off?'Вернуть':'Снять');set(eye,'hidden',!off||stays(s.id));set(eye,'textContent',gone.has(s.id)?'Показать':'Убрать')}
  }
  function toggle(on){
   on=on&&!!plan;if(on===open)return;open=on;box.hidden=!on;document.body.classList.toggle('dmOpen',on);if(on)dispatchEvent(new Event('cis:dismantle'));
   if(on){quiet?.();solid()}
   draw();redraw();dispatchEvent(new Event('resize'));
  }
  const ready=f=>(...a)=>refresh()?f(...a):Promise.resolve();
  const seen=()=>{frame();redraw();draw();change?.()};
  const me={
   get plan(){return plan},get steps(){return plan?.steps||[]},get active(){return running>0},get open(){return open},get taken(){return [...ord.off]},
   /** Снято то, без чего прибор не работает. */
   get cold(){return !!plan&&cold()},
   /** Стенд сам снял или вернул деталь шага live. */
   sync(id,on){if(!plan||running||!alive(id)||ord.is(id)===on)return;on?ord.take(id):ord.put(id);time[id]=+on;draw();change?.()},
   off:id=>ord.is(id),hidden:id=>gone.has(id),locks:id=>ord.locks(id),name:id=>by(id)?.name,
   /** Снять шаг и всё, что мешает его снять. */
   take:ready(id=>{const l=ord.toTake(id);return queue(()=>takeAll(ord.toTake(id)),l.every(alive))}),
   /** Вернуть шаг, а перед ним — снятое позже, что мешает. */
   put:ready(id=>{const l=ord.toPut(id);return queue(()=>putAll(ord.toPut(id)),l.every(alive))}),
   next:ready(()=>queue(async()=>{const id=ord.next();if(id)await takeAll([id])},alive(ord.next()))),
   back:ready(()=>queue(async()=>{const id=ord.off.at(-1);if(id)await putAll([id])},alive(ord.off.at(-1)))),
   /** Вернуть всё. */
   all:ready(()=>queue(()=>putAll([...ord.off].reverse()),!cold())),
   hide(id,on=true){if(on&&ord.is(id))gone.add(id);else{gone.delete(id);hideAll=false}seen()},
   hideAll(on=true){hideAll=on;gone.clear();if(on)for(const id of ord.off)gone.add(id);seen()},
   assemble,reset,refresh,assembled,show(){refresh();toggle(true)},close:()=>toggle(false),
   /** Шаг, которому принадлежит узел сцены или деталь списка. */
   stepFor(item,obj){
    if(!refresh())return null;
    const lists=plan.steps.map(s=>[s,get(s.objs)]).reverse();
    for(let o=obj;o;o=o.parent){const hit=lists.find(([,l])=>l.includes(o));if(hit)return hit[0]}
    if(obj)for(const s of plan.steps)for(const a of get(s.also))for(let o=obj;o;o=o.parent)if(o===a)return s;
    return plan.steps.find(s=>s.name===item?.name)||!obj&&lists.find(([,l])=>l.some(o=>item?.objs?.includes(o)))?.[0]||null;
   }
  };
  button.onclick=()=>{refresh();open?assemble():toggle(true)};
  b('close').onclick=()=>toggle(false);b('next').onclick=()=>{quiet?.();me.next()};b('back').onclick=()=>{quiet?.();me.back()};b('all').onclick=()=>{quiet?.();me.all()};b('hide').onclick=()=>me.hideAll(!hideAll);
  b('list').onclick=()=>{const l=q('ol');l.hidden=!l.hidden;attr(b('list'),'aria-expanded',!l.hidden);draw()};
  setInterval(()=>{if(!document.hidden)refresh()},700);
  global.__dismantle=me;
  return me;
 };
})(typeof window!=='undefined'?window:globalThis);
