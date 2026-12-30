/*
 * «Детали» — общий для всех 3D-стендов отдельный экран детали.
 *   partInspector({canvas, scene, camera, root, list, redraw})
 *   root()  — корень стенда, в его осях показывается деталь
 *   list()  — детали: {name, objs, mat?(mesh), rest?(obj), whole?, assembly?}; objs — узлы сцены, rest — смещение в собранное положение,
 *             whole — вместе с вложенными деталями, assembly — сборка из других деталей, касанием не выбирается
 *   stand(item) — если у детали есть свой полный стенд, вернуть функцию, которая его открывает
 *   dismantle() — план разборки текущего прибора или null, формат в core/dismantle.js: в плашке появляется «Снять», у стенда — «Разобрать»
 *   redraw() — попросить стенд перерисовать кадр после смены подсветки
 * Касание детали на стенде на секунду подсвечивает её (дальше о выборе говорит только плашка), «Отдельно» открывает на весь экран: вращение, щипок, сдвиг двумя пальцами и кнопки камеры.
 * Геометрия и материалы общие со стендом, второй контекст WebGL создаётся при первом открытии.
 * Микросхемы и разъёмы плат берутся из MachineKit.board: userData.chips.
 */
(()=>{
 const T=THREE,pi=Math.PI;
 // Назначение типовых узлов платы. Номиналы и расположение на стендах условные.
 const ROLES=[
  [/MCU|^МК/,'Микроконтроллер: обрабатывает сигнал и управляет прибором.'],
  [/EEPROM|FRAM|ПАМЯТЬ/,'Память настроек и калибровки. Данные сохраняются без питания.'],
  [/HART/,'Модем HART: накладывает цифровой обмен на токовую петлю.'],
  [/ЦАП|4–20|4-20/,'Преобразует цифровое значение в ток 4–20 мА.'],
  [/АЦП|ADC/,'Переводит аналоговый сигнал сенсора в цифровой код.'],
  [/RS-?485/,'Приёмопередатчик линии RS-485.'],
  [/ХОЛЛ|HALL/,'Датчик магнитного поля: чувствует ключ через стекло.'],
  [/DC\/DC|ПИТ|СТАБ|LDO|3V3|^РЕГ/,'Питание: формирует напряжения для узлов платы.'],
  [/ОПТО|ИЗОЛ/,'Гальваническая развязка: сигнал проходит без электрической связи.'],
  [/РЕЛЕ/,'Реле: сухой контакт для внешней цепи.'],
  [/БАРЬЕР/,'Искрозащита: ограничивает энергию в цепи сенсора.'],
  [/ПОТЕНЦИОСТАТ/,'Держит потенциал электродов EC-сенсора и измеряет ток.'],
  [/ДРВ|ДРАЙВЕР/,'Драйвер: управляет экраном или светодиодами.'],
  [/^OLED/,'Матричный экран, 128 × 64 точки.'],
  [/ЖКИ|LCD/,'Управляет жидкокристаллическим индикатором.'],
  [/^ОУ$|УСИЛ/,'Операционный усилитель: усиливает слабый сигнал.'],
  [/ОЗУ/,'Оперативная память.'],
  [/^ИОН/,'Источник опорного напряжения для АЦП и ЦАП.'],
  [/^t°$/,'Датчик температуры для компенсации.'],
  [/^VT\d/,'Транзистор: регулирует ток петли.'],
  [/TVS/,'Защита от импульсных перенапряжений.'],
  [/КОММ/,'Коммутатор: выбирает опрашиваемый сенсор.'],
  [/^8\.000|МГц|32\.768|3\.6864/,'Кварцевый резонатор: задаёт тактовую частоту.'],
  [/µF|мкФ|35В|35V/,'Конденсатор: сглаживает питание.'],
 ];
 const title=c=>[].concat(c.lines).join(' ').trim();
 const role=t=>ROLES.find(([r])=>r.test(t))?.[1];
 const skip=m=>!m.isMesh||m.isInstancedMesh||m.userData.flow||m.userData.beam||m.userData.skip||[].concat(m.material).some(x=>x.userData.skip||x.opacity===0);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};

 // Мелочь, которую смотрят вместе с основной деталью.
 const JOIN=[[/^(Обод|Рёбра) крышки$|^Стекло$/,'Крышка'],[/^(Гайка ввода|Проход ввода|Гнездо кабеля|Кабель)$/,'Кабельный ввод'],[/^(Шестигранник заглушки|Пробка|Шестигранник)$/,'Заглушка'],[/^Шлиц|^Винт (таблички|заземления|ЖКИ)$|^(Головка болта|Шайба|Гайка|Гайка фильтра|Стяжка|Стяжная шпилька|Фиксатор)$/,'Крепёж'],[/^Масло|^Полость под разделителем$|^Масляная полость$/,'Силиконовое масло'],[/^Проходной (изолятор|штырь)$|^Гермоввод$/,'Проходные контакты'],[/^(Кольцо линии|Муфта отбора|Импульсная трубка|Метка отбора)$/,'Импульсная линия'],[/^(Панель ЖКИ|Рамка ЖКИ|Индикация)$/,'Корпус ЖКИ']];
 /** Список деталей из узлов с именами: одинаковые имена и мелочь объединены, платы первыми. */
 MachineKit.partList=objs=>{const g=new Map();for(const o of objs){const n=JOIN.find(([r])=>r.test(o.name))?.[1]||o.name;if(n)g.set(n,[...(g.get(n)||[]),o])}
  const first=i=>i.objs[0].userData.chips?0:i.name==='Крепёж'?2:1;return [...g].map(([name,objs])=>({name,objs})).sort((a,b)=>first(a)-first(b))};

 // ---------- Отдельный экран: один на страницу
 let box=null;
 function screen(){
  if(box)return box;
  const dlg=el('dialog','partView');dlg.setAttribute('aria-label','Деталь отдельно');
  dlg.innerHTML='<header><strong></strong><button data-a="cut" aria-pressed="false">Разрез</button><button data-a="close" aria-label="Закрыть">✕</button></header>'+
   '<div class="view"><canvas aria-label="Деталь: вращение пальцем, масштаб щипком, сдвиг двумя пальцами"></canvas><p role="status"></p><button class="openStand" hidden>Открыть стенд ↗</button></div><nav class="chips" aria-label="Узлы платы"></nav><nav class="parts" aria-label="Детали стенда"></nav><small>Модель учебная, состав плат условный. Не заменяет РЭ производителя.</small>';
  document.body.append(dlg);
  const q=s=>dlg.querySelector(s),canvas=q('canvas'),note=q('p'),btn=a=>q('[data-a='+a+']');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.004,8),holder=new T.Group();scene.add(holder);
  scene.environment=MachineKit.studioEnvironment(renderer,'night');
  for(const [c,p,x,y,z] of [[0xfff6e8,2.1,-3,6,5],[0xb5dcff,1.9,4,3,-4]]){const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)}
  scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.6));
  const frame=new T.LineLoop(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffd24d,depthTest:false,toneMapped:false}));frame.renderOrder=9;frame.visible=false;frame.matrixAutoUpdate=false;scene.add(frame);
  const R=.1,target=new T.Vector3(),flat=new T.Vector3();
  let az=0,el0=0,ro=0,reach=1,zoom=1,cut=false,items=[],now=null,chips=[],queued=0,start={az:.5,el:.25},source=null,back=null,hand,W,H,D;const sharp=MachineKit.sharp();
  const draw=()=>{if(!queued)queued=requestAnimationFrame(paint)};
  function paint(){
   queued=0;if(!dlg.open)return;
   const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
   const led=hand.step();sharp.step(led||hand.held||hand.moving);
   if(w!==W||h!==H||D!==sharp.ratio){W=w;H=h;D=sharp.ratio;renderer.setPixelRatio(D);renderer.setSize(w,h,false)}
   camera.aspect=w/h;reach=R/Math.sin(camera.fov*pi/360)/Math.min(1,camera.aspect)*1.04;
   hand.aim(target.x,target.y,target.z,reach/zoom);camera.updateProjectionMatrix();
   // Плоскости сечения общие со стендом: на время кадра ставим свои и возвращаем прежние.
   const restore=MachineKit.holdCuts(cut);
   try{renderer.render(scene,camera)}finally{restore()}
   if(led||hand.held||hand.moving||sharp.coarse)draw();
  }
  function home(){hand.stop();({az,el:el0}=start);ro=0;zoom=1;target.set(0,0,0);draw()}
  // Ракурс лицом к плате: ось +z её системы.
  const facing=c=>{const n=new T.Vector3().setFromMatrixColumn(c.m,2).normalize(),up=Math.abs(n.y)>.95;return {az:(up?0:Math.atan2(n.x,n.z))-.3,el:Math.max(-1.35,Math.min(1.35,Math.asin(n.y)*.94+(up?0:.22)))}};
  function mark(c){
   frame.visible=!!c;for(const b of q('.chips').children)b.setAttribute('aria-pressed',String(b.chip===c));
   note.textContent=c?c.title+(c.role?'. '+c.role:''):'';note.hidden=!c;
   if(c){const {w,h,x,y,z,rot}=c.q,a=rot*pi/180,p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{const l=u*w*.66,m=v*h*.8;return new T.Vector3(x+l*Math.cos(a)-m*Math.sin(a),y+l*Math.sin(a)+m*Math.cos(a),z+.1)});frame.geometry.setFromPoints(p);frame.matrix.copy(c.m);frame.matrixWorldNeedsUpdate=true}
   draw();
  }
  // Снятую деталь показываем в собранном положении.
  const show=item=>source.dm?source.dm.assembled(()=>lay(item)):lay(item);
  function lay(item){
   now=item;holder.clear();chips=[];
   const base=source.root(),inv=base.updateWorldMatrix(true,true)||base.matrixWorld.clone().invert(),bounds=new T.Box3(),t=new T.Vector3(),inside=new T.Matrix4();
   let capped=false;
   for(const obj of item.objs){
    const shift=item.rest?new T.Matrix4().makeTranslation(...item.rest(obj)):new T.Matrix4();
    (function walk(o){
     if(o!==obj&&(!o.visible||!item.whole&&o.userData.part))return;
     const m=inside.multiplyMatrices(inv,o.matrixWorld).premultiply(shift).clone();
     if(!skip(o)){
      const c=new T.Mesh(o.geometry,(item.mat||source.mat)?.(o)||o.material);c.matrixAutoUpdate=false;c.matrix.copy(m);c.renderOrder=o.renderOrder;holder.add(c);
      capped||=[].concat(c.material).some(x=>x.clippingPlanes?.length);
      o.geometry.boundingBox??o.geometry.computeBoundingBox();bounds.union(o.geometry.boundingBox.clone().applyMatrix4(m));
     }
     for(const c of o.userData.chips||[]){const n=title(c);if(n)chips.push({q:c,m:m.clone(),title:n,role:role(n)})}
     o.children.forEach(walk);
    })(obj);
   }
   // Нормируем размер: центр в начале координат, радиус R.
   bounds.getCenter(flat);let r=0;for(const c of holder.children){const p=c.geometry.attributes.position;for(let i=0;i<p.count;i++)r=Math.max(r,t.fromBufferAttribute(p,i).applyMatrix4(c.matrix).distanceToSquared(flat))}
   r=Math.sqrt(r)||1;const k=R/r;
   holder.scale.setScalar(k);holder.position.copy(flat).multiplyScalar(-k);holder.updateMatrixWorld(true);
   for(const c of chips)c.m.premultiply(holder.matrixWorld);
   // Плату показываем лицом к зрителю.
   start={az:.5,el:.25};
   if(chips.length&&/^(Плата|Основная плата|Модуль коммутации|Датчик MPS)/.test(item.name))start=facing(chips[0]);
   const go=source.stand?.(item);q('.openStand').hidden=!go;q('.openStand').onclick=()=>{dlg.close();go()};
   cut&&=capped;btn('cut').hidden=!capped;btn('cut').setAttribute('aria-pressed',String(cut));
   q('strong').textContent=item.name;
   for(const b of q('.parts').children){const on=b.item===item;b.setAttribute('aria-pressed',String(on));if(on)b.scrollIntoView({block:'nearest',inline:'center'})}
   // Одинаковые микросхемы — одной кнопкой: повторное касание ведёт к следующей.
   const groups=new Map();for(const c of chips)if(c.role)groups.set(c.title,[...(groups.get(c.title)||[]),c]);
   q('.chips').replaceChildren(...[...groups].map(([n,list])=>{const b=el('button','',n+(list.length>1?' ×'+list.length:''));let i=-1;b.onclick=()=>{if(list.length===1&&b.ariaPressed==='true')return hand.home();const c=list[i=(i+1)%list.length];b.chip=c;focus(c)};return b}));
   q('.chips').hidden=!groups.size;q('.chips').scrollLeft=0;mark(null);home();
  }
  // Камера подлетает к узлу платы лицом к маркировке.
  function focus(c){const p=new T.Vector3(c.q.x,c.q.y,c.q.z).applyMatrix4(c.m),{az,el}=facing(c),s=new T.Vector3().setFromMatrixColumn(c.m,0).length();mark(c);
   hand.go({x:p.x,y:p.y,z:p.z,az,el,ro:0,zoom:Math.max(1.6,Math.min(9,R/(Math.max(c.q.w,c.q.h)*s*2.6)))})}
  const ray=new T.Raycaster();let tap=null,down=0;
  hand=MachineKit.hand(canvas,{wake:draw,
   rig:{camera,unit:1,seen:.004,root:()=>holder,base:()=>reach,span:()=>R*1.2,home:()=>{mark(null);home()},
    get:()=>({az,el:el0,ro,zoom,x:target.x,y:target.y,z:target.z}),set(p){({az,el:el0,ro,zoom}=p);target.set(p.x,p.y,p.z);draw()}}});
  const bar=MachineKit.viewBar(hand,{back:{name:'Показать целиком',run(){if(cut)btn('cut').click();hand.home()}}});q('.view').append(bar,bar.note);
  canvas.onpointerdown=e=>{if(e.isPrimary)down=0;tap=down++?null:e};
  canvas.onpointermove=e=>{if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)>7)tap=null};
  canvas.onpointercancel=()=>{down=Math.max(0,down-1);tap=null};
  canvas.onpointerup=e=>{down=Math.max(0,down-1);if(!tap||!chips.length)return;tap=null;
   const b=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.x-b.left)/b.width-1,y:1-2*(e.y-b.top)/b.height},camera);
   const hit=ray.intersectObjects(holder.children,false)[0];if(!hit)return mark(null);
   let best=null,near=1e9;
   for(const c of chips){const p=hit.point.clone().applyMatrix4(c.m.clone().invert()),a=-c.q.rot*pi/180,x=p.x-c.q.x,y=p.y-c.q.y,u=Math.abs(x*Math.cos(a)-y*Math.sin(a)),v=Math.abs(x*Math.sin(a)+y*Math.cos(a)),d=Math.hypot(u,v);
    if(u<c.q.w*.72+.4&&v<c.q.h*.95+.4&&Math.abs(p.z-c.q.z)<12&&d<near){near=d;best=c}}
   mark(best)};
  dlg.onkeydown=e=>{const k={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key];if(e.key==='+'||e.key==='=')hand.nudge(1.2);else if(e.key==='-')hand.nudge(1/1.2);else if(k&&document.activeElement===canvas){az+=k[0];el0+=k[1];draw()}else{e.stopPropagation();return}e.preventDefault();e.stopPropagation()};
  canvas.tabIndex=0;MachineKit.guard(canvas,{renderer,scene,light:'night',redraw:draw});
  btn('close').onclick=()=>dlg.close();
  btn('cut').onclick=()=>{cut=!cut;btn('cut').setAttribute('aria-pressed',String(cut));draw()};
  dlg.onclose=()=>{layer?.();layer=null;MachineKit.inspecting=false;holder.clear();hand.stop();down=0;document.documentElement.classList.remove('inspecting');source.redraw();back?.focus?.({preventScroll:true})};
  new ResizeObserver(draw).observe(canvas);
  let layer=null;
  return box={open(src,item){
   source=src;items=src.items();cut=false;back=document.activeElement;
   item=items.find(i=>i.name===item?.name)||items.find(i=>i.objs.some(o=>{let c=false;o.traverse(m=>c||=!!m.userData.chips);return c}))||items[0];if(!item)return;
   q('.parts').replaceChildren(...items.map(i=>{const b=el('button','',i.name);b.item=i;b.onclick=()=>{if(now!==i)show(i)};return b}));
   layer=CILayers.open(()=>dlg.close());
   dlg.showModal();MachineKit.inspecting=true;document.documentElement.classList.add('inspecting');show(item)}};
 }

 // ---------- Выбор детали на стенде
 window.partInspector=({canvas,scene,camera,root,list,mat,stand,dismantle,fit,redraw})=>{
  const host=canvas.parentElement,button=el('button','partsBtn','⧉ Детали'),pick=el('div','partPick'),name=el('b'),open=el('button','','Отдельно ⤢'),full=el('button','','Стенд ↗'),off=el('button','','✕'),near=el('button','near');
  button.type='button';button.title='Рассмотреть плату или деталь отдельно';off.ariaLabel='Снять выделение';pick.hidden=true;pick.setAttribute('role','status');pick.append(name,open,near,off);
  near.innerHTML=CIIcons.svg('plus');near.ariaLabel=near.title='Приблизить деталь';near.onclick=()=>canvas.ciHand?.focus(chosen.objs);canvas.after(button,pick);
  const glow=new T.Group();glow.matrixWorldAutoUpdate=false;glow.name='Выделение';scene.add(glow);
  const paints=new Map(),ray=new T.Raycaster(),v=new T.Vector3();let chosen=null,tap=null,hold=0;
  const items=()=>list().filter(i=>i.objs.length);
  const dm=dismantle&&window.Dismantle?Dismantle.create({canvas,root,plan:dismantle,redraw,fit,change:()=>offer(),quiet:()=>chosen&&clear(),show:s=>choose({name:s.name,objs:typeof s.objs==='function'?s.objs():s.objs},null,s)}):null;
  const src={root,mat,stand,redraw,items,dm};
  // «Снять» в плашке: закрытый шаг говорит, что снять раньше, и снимает всё по порядку.
  let step=null;const grip=el('button','grip'),why=el('span','dmWhy');grip.onclick=()=>dm.off(step.id)?dm.put(step.id):dm.take(step.id);
  function offer(){
   if(!step||pick.hidden)return;
   const off=dm.off(step.id),locks=off?[]:dm.locks(step.id);
   grip.textContent=off?'Вернуть':'Снять';grip.ariaLabel=grip.title=locks.length?'Снять по порядку':'';
   why.textContent=locks.length?'Сначала: '+locks.map(i=>dm.name(i)).join(', '):'';
  }
  // Отказ виден на самом приборе: деталь мигает красным сквозь корпус, рядом стоит метка, камера подлетает.
  //   fault({part:'Название детали'|[...]|objs:[Object3D], text, pad}) — показать;  fault(null) — убрать
  const alarm=new T.Group();alarm.name='Отказ';alarm.matrixWorldAutoUpdate=false;scene.add(alarm);
  const tag=el('div','faultTag'),red=[];tag.hidden=true;tag.setAttribute('role','status');host.append(tag);
  let bad=null,beat=0;const centre=new T.Vector3();
  const redMat=(planes,through)=>{const m=new T.MeshBasicMaterial({color:0xff3b30,transparent:true,opacity:.5,depthWrite:false,depthTest:!through,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});if(planes){m.clippingPlanes=planes;m.clipIntersection=true}m.userData.through=through;red.push(m);return m};
  function place(){
   if(!bad)return;const box=canvas.ciHand?.boxOf(bad.objs);if(!box||box.isEmpty()){tag.style.visibility='hidden';return}
   box.getCenter(centre).project(camera);const w=canvas.clientWidth,h=canvas.clientHeight,a=canvas.getBoundingClientRect(),d=host.getBoundingClientRect(),x=(centre.x+1)/2*w,y=(1-centre.y)/2*h,out=centre.z>1||x<0||x>w||y<0||y>h;
   tag.style.visibility=out?'hidden':'';tag.style.transform='translate('+(x+a.left-d.left-host.clientLeft).toFixed(1)+'px,'+(y+a.top-d.top-host.clientTop).toFixed(1)+'px)';tag.classList.toggle('left',x>w/2);tag.lastChild.style.maxWidth=Math.min(210,Math.max(x,w-x)-30)+'px';
  }
  function pulse(){
   if(!bad)return;const k=matchMedia('(prefers-reduced-motion:reduce)').matches?.7:.5+.5*Math.sin(performance.now()/260);
   for(const m of red)m.opacity=m.userData.through?.3+.35*k:.25+.45*k;
   place();redraw();beat=setTimeout(()=>requestAnimationFrame(pulse),60);
  }
  function fault(f){
   clearTimeout(beat);alarm.clear();red.splice(0).forEach(m=>m.dispose());tag.hidden=true;const was=bad;bad=null;redraw();
   if(!f)return !!was;
   const want=[].concat(f.part||[]),all=items(),objs=f.objs||want.flatMap(n=>all.find(i=>i.name===n)?.objs||[]);
   if(!objs.length){console.error('Отказ: нет детали '+want.join(', '));return false}
   clear();bad={objs};const thin=redMat(null,true),mats=new Map();
   const skin=planes=>{if(!mats.has(planes))mats.set(planes,redMat(planes,false));return mats.get(planes)};
   for(const top of objs)(function walk(o){
    if(!skip(o))for(const m of [skin([].concat(o.material)[0].clippingPlanes||null),thin]){
     const c=new T.Mesh(o.geometry,m);c.frustumCulled=false;c.renderOrder=m===thin?7:6;c.raycast=()=>{};c.onBeforeRender=()=>seen(o)?c.matrixWorld.copy(o.matrixWorld):c.matrixWorld.makeScale(0,0,0);alarm.add(c)}
    o.children.forEach(walk);
   })(top);
   tag.replaceChildren(el('i'),el('span','',f.text||want[0]));tag.hidden=false;
   canvas.ciHand?.focus(objs,f.pad||3);pulse();return true;
  }
  const paint=planes=>{if(!paints.has(planes)){const m=new T.MeshBasicMaterial({color:0x2fb4ff,transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});if(planes){m.clippingPlanes=planes;m.clipIntersection=true}paints.set(planes,m)}return paints.get(planes)};
  const seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
  // Подсветка — вспышка: за секунду плавно сходит на нет и не закрывает прибор. Долгий кадр считаем за 0,1 с, чтобы её успели увидеть.
  const FLASH=1000,BLUE=.55;let lit=0,last=0,fading=0;
  function fade(){
   const now=performance.now(),u=(lit+=Math.min(100,now-last))/FLASH;last=now;fading=0;
   if(u>=1){glow.clear();redraw();return}
   for(const m of paints.values())m.opacity=BLUE*(1-u*u*(3-2*u));redraw();fading=requestAnimationFrame(fade);
  }
  function flash(){lit=0;last=performance.now();for(const m of paints.values())m.opacity=BLUE;if(!fading)fading=requestAnimationFrame(fade)}
  function clear(){dm?.refresh();step=null;glow.clear();chosen=null;pick.hidden=true;button.hidden=false;redraw()}
  function choose(item,obj,known){
   glow.clear();chosen=item;name.textContent=item.name;pick.hidden=false;button.hidden=true;
   const go=stand?.(item);if(go){full.onclick=go;open.before(full)}else full.remove();
   step=known||dm?.stepFor(item,obj)||null;pick.classList.toggle('dm',!!step);if(step){name.after(grip);pick.append(why);offer()}else{grip.remove();why.remove()}
   open.textContent=go||step?'⤢':'Отдельно ⤢';open.ariaLabel=go||step?'Отдельно':null;
   // Второе касание двойного нажатия должно попасть в прибор, а не в появившуюся плашку.
   pick.style.pointerEvents='none';clearTimeout(hold);hold=setTimeout(()=>pick.style.pointerEvents='',400);
   for(const obj of item.objs)(function walk(o){
    if(o!==obj&&!item.whole&&o.userData.part)return;
    if(!skip(o)){const m=new T.Mesh(o.geometry,paint([].concat(o.material)[0].clippingPlanes||null));m.frustumCulled=false;m.renderOrder=5;m.raycast=()=>{};
     m.onBeforeRender=()=>seen(o)?m.matrixWorld.copy(o.matrixWorld):m.matrixWorld.makeScale(0,0,0);glow.add(m)}
    o.children.forEach(walk);
   })(obj);
   flash();redraw();
  }
  // Точка, снятая сечением: при clipIntersection — за всеми плоскостями сразу.
  const cutOff=(m,p)=>{const c=m.clippingPlanes;if(!c?.length)return false;return m.clipIntersection?c.every(a=>a.distanceToPoint(p)<0):c.some(a=>a.distanceToPoint(p)<0)};
  function find(e){
   const b=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},camera);
   const {origin,direction}=ray.ray,hits=[];
   for(const h of ray.intersectObject(root(),true)){
    const o=h.object;if(skip(o)||!seen(o))continue;
    const m=[].concat(o.material)[h.face?.materialIndex||0]||[].concat(o.material)[0];if(cutOff(m,h.point))continue;
    let d=h.distance;
    // Изнанка тела видна как плоскость разреза: берём глубину самой плоскости.
    if(m.clippingPlanes&&h.face&&v.copy(h.face.normal).transformDirection(o.matrixWorld).dot(direction)*Math.sign(o.matrixWorld.determinant())>0)
     for(const p of m.clippingPlanes){const t=-p.distanceToPoint(origin)/p.normal.dot(direction);if(t>0&&t<d&&cutOff(m,v.copy(origin).addScaledVector(direction,t-1e-4)))d=t}
    hits.push({o,d,clear:m.transparent&&!m.map&&m.opacity<.6});
   }
   hits.sort((a,b)=>a.d-b.d);const hit=hits.find(h=>!h.clear)||hits[0];if(!hit)return null;
   const all=items();
   for(let o=hit.o;o;o=o.parent){const i=all.find(i=>!i.assembly&&i.objs.includes(o));if(i)return {i,o:hit.o}}
   return null;
  }
  canvas.addEventListener('pointerdown',e=>{tap=e.button||!e.isPrimary?null:{x:e.clientX,y:e.clientY,t:e.timeStamp}});
  canvas.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>7)tap=null});
  canvas.addEventListener('pointercancel',()=>tap=null);
  canvas.addEventListener('pointerup',e=>{const t=tap;tap=null;if(!t||e.timeStamp-t.t>600)return;const h=find(e);h?choose(h.i,h.o):chosen&&clear()});
  button.onclick=open.onclick=()=>screen().open(src,chosen);
  off.onclick=clear;
  return canvas.ciInspector={get chosen(){return chosen},get flash(){return glow.children.length?glow.children[0].material.opacity:0},dismantle:dm,clear,fault,choose:n=>{const i=items().find(i=>i.name===n);if(i)choose(i)},open:n=>screen().open(src,{name:n}),items};
 };
})();
