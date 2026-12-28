// 3D-стенд блоков концевых выключателей: режимы, камера, выноски. Геометрия — body.js.
function switchboxView(canvas){
 const T=THREE,{studioEnvironment,section}=MachineKit,pi=Math.PI,rad=pi/180;
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.005,6);
 scene.environment=studioEnvironment(renderer,'night');
 for(const [c,p,x,y,z] of [[0xfff6e8,2.3,-3,6,5],[0xb5dcff,2.2,4,3,-4]]){const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)}
 scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.7));
 const build=id=>switchboxBody(scene,id);

 const models={};let current,mode='solid',az=.5,el=.3,zoom=1,ro=0,ox=0,oy=0,oz=0,reach=.5,dirty=true,last='',fit={},exp=0,up=0,opened=false;
 const spread=MachineKit.tween(),raise=MachineKit.tween(),swing=MachineKit.glide(),aim=MachineKit.glide();
 const home=()=>({az:mode==='explode'?.42:mode==='cut'?.34:.52,// У LSB-3060 клеммник спереди: механизм за ним видно сверху.
  el:current==='lsb3060'&&mode==='cut'?.8:current==='lsb3060'&&mode==='solid'&&opened?.85:mode==='explode'?.3:mode==='cut'?.34:.36,zoom:1,ro:0,ox:0,oy:0,oz:0});
 // Сначала вверх, затем в сторону: детали не проходят сквозь корпус.
 const path=(move,e)=>{const s=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)},v=s(e/.55),h=s((e-.4)/.6);return Math.abs(move[1])>25&&move[0]?[move[0]*h,move[1]*v,move[2]*h]:move.map(x=>x*e)};
 const shiftOf=(p,e,u)=>path(p.move,p.lid?Math.max(e,u):e);
 function frame(){
  const {az,el}=home(),e=mode==='explode'?1:0,u=opened?1:0,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  const axes=[[ca,0,-sa],[-sa*se,ce,-ca*se],[sa*ce,se,ca*ce]].map(v=>new T.Vector3(...v)),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],v=new T.Vector3();
  for(const p of models[current].parts){
   if(!p.box){p.box=new T.Box3();const inv=new T.Matrix4();p.obj.updateMatrixWorld(true);inv.copy(p.obj.matrixWorld).invert();p.obj.traverse(m=>{if(!m.isMesh)return;m.geometry.boundingBox??m.geometry.computeBoundingBox();p.box.union(m.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)))})}
   const s=shiftOf(p,e,u);
   // В разрезе передняя половина снята: кадр ставим по оставшейся.
   const front=mode==='cut'&&/ввод|Шильд/.test(p.name)?null:mode==='cut'?Math.min(12,p.box.max.z):p.box.max.z;if(front===null)continue;
   for(let i=0;i<8;i++){v.set(i&1?p.box.min.x:p.box.max.x,i&2?p.box.min.y:p.box.max.y,i&4?p.box.min.z:front);v.x+=p.home[0]+s[0];v.y+=p.home[1]+s[1];v.z+=p.home[2]+s[2];axes.forEach((a,k)=>{const d=a.dot(v);lo[k]=Math.min(lo[k],d);hi[k]=Math.max(hi[k],d)})}
  }
  const c=new T.Vector3();axes.forEach((a,k)=>c.addScaledVector(a,(lo[k]+hi[k])/2));
  return {cx:c.x,cy:c.y,cz:c.z,hw:(hi[0]-lo[0])/2,hh:(hi[1]-lo[1])/2,hd:(hi[2]-lo[2])/2};
 }
 function reset(){swing.stop();aim.stop();hand.stop();({az,el,zoom,ro,ox,oy,oz}=home());if(models[current])fit=frame();dirty=true}
 const sharp=MachineKit.sharp(),hand=MachineKit.hand(canvas,{
  grab(){swing.stop()},
  // Сдвиг цели — мм в осях прибора от середины кадра fit.
  rig:{camera,unit:.001,free(){if(start){({az,el,ro}=start);zoom=start.zoom*reach;ox=start.x-fit.cx;oy=start.y-fit.cy;oz=start.z-fit.cz}},root:()=>models[current]?.body,base:()=>reach,home:reset,
   get:()=>({az,el,ro,zoom,x:ox,y:oy,z:oz}),set(p){({az,el,ro,zoom,x:ox,y:oy,z:oz}=p);dirty=true}}
 });
 // Деталь показывают сразу после смены режима: кадр считаем по конечному ракурсу, летим из текущего.
 let again=()=>{},start=null;const near=hand.focus;
 hand.focus=(objs,pad)=>{
  if(!swing.active&&!aim.active&&!spread.active&&!raise.active)return near(objs,pad);
  const from={az,el,ro,zoom:zoom/reach,x:fit.cx+ox,y:fit.cy+oy,z:fit.cz+oz};
  spread.set(+(mode==='explode'));raise.set(+opened);reset();again();start=from;near(objs,pad);start=null;again();
 };
 // Общий вид тоже могут попросить посреди смены режима: кадр fit ставим сразу конечный, камера летит из текущего места.
 const main=hand.home;
 hand.home=()=>{
  if(!aim.active)return main();
  const from={az,el,ro,zoom:zoom/reach,x:fit.cx+ox,y:fit.cy+oy,z:fit.cz+oz};
  reset();again();start=from;main();start=null;again();
 };
 new ResizeObserver(()=>dirty=true).observe(canvas);
 MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true}});
 function draw(s,m,labels){
  again=()=>draw(s,m,labels);
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||MachineKit.inspecting)return;
  models[s.id]??=build(s.id);
  if(current!==s.id){if(current)hand.clear();current=s.id;inspector.clear();mode=m;opened=s.open;spread.set(+(m==='explode'));raise.set(+s.open);reset()}
  else if(m!==mode||opened!==s.open){const old={az,el,zoom,ro,ox,oy,oz},turn=m!==mode||!hand.locked;mode=m;opened=s.open;if(turn)swing.start(old,home());aim.start(fit,frame())}
  const pose=swing.step();if(pose){({az,el,zoom,ro,ox,oy,oz}=pose);dirty=true}
  const sight=aim.step();if(sight){fit=sight;dirty=true}
  exp=spread.step(mode==='explode');up=raise.step(s.open);if(spread.active||raise.active)dirty=true;
  const led=hand.step();if(led)dirty=true;
  if(sharp.step(led||!!pose||hand.moving||hand.held||spread.active||raise.active||s.angle!==s.target)){renderer.setPixelRatio(sharp.ratio);dirty=true}
  const key=[s.id,mode,labels,s.angle,s.shaft,s.disc,s.camC,s.camO,s.gap].join();
  if(!dirty&&last===key)return;
  dirty=false;last=key;
  const model=models[current],{body,parts,live}=model,cutting=mode==='cut',xray=mode==='xray';
  for(const o of Object.values(models))o.body.visible=o===model;
  section(cutting);
  for(const p of parts){
   const d=shiftOf(p,exp,up);p.obj.position.set(p.home[0]+d[0],p.home[1]+d[1],p.home[2]+d[2]);
   // Зазор меняют вместе с пластиной: пара отъезжает вдоль оси датчика.
   if(p.sensor===1)for(let i=0;i<3;i+=2)p.obj.position.setComponent(i,p.obj.position.getComponent(i)+p.axis[i]*(s.gap-SwitchBox.GAP));
   if(p.spin)p.obj.rotation.y=(p.spin==='drive'?s.angle:p.spin==='disc'?s.disc:s.shaft)*rad-(p.cam===0?s.camC:p.cam===1?s.camO:p.cam===2?s.camP:0)*rad;
   p.obj.traverse(m=>{if(m.userData.solid)m.material=xray?model.ghost(m.userData.solid):m.userData.solid});
   if(p.name==='Шильд')p.obj.visible=!cutting||!model.lsb;
  }
  live.levers.forEach((l,k)=>{const x=SwitchBox.radius(s,k)+2.3;l.rotation.y=Math.atan2(x-19.7,12)});
  camera.aspect=w/h;
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  body.updateMatrixWorld(true);
  const tan=Math.tan(camera.fov*pi/360);
  reach=(Math.max(fit.hh*1.07,fit.hw*(labels?1.25:1.06)/camera.aspect)/tan+fit.hd*.6)*.001;
  hand.aim((fit.cx+ox)*.001,(fit.cy+oy)*.001,(fit.cz+oz)*.001,reach/zoom);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  const box=document.getElementById('marks');box.replaceChildren();if(!labels)return;
  const busy=[],list=[];
  for(const {text,p,part,right,modes} of model.labels){
   if(!modes.includes(mode))continue;
   const q=parts.find(x=>x.name===part),d=shiftOf(q,exp,up),v=body.localToWorld(new T.Vector3(p[0]+d[0],p[1]+d[1],p[2]+d[2])).project(camera);
   const x=(v.x+1)*w/2,y=(1-v.y)*h/2;if(x<0||y<0||x>w||y>h)continue;list.push({text,x,y,right});
  }
  for(const {text,x,y,right} of list.sort((a,b)=>a.y-b.y)){
   let top=Math.max(2,Math.min(h-30,y-12));while(busy.some(b=>b.right===right&&Math.abs(b.top-top)<27))top+=27;if(top>h-24)continue;busy.push({top,right});
   const e=document.createElement('b');e.textContent=text;e.style.cssText=(right?'right':'left')+':2px;top:'+top+'px;pointer-events:none';box.append(e);
   const start=right?w-e.offsetWidth-2:e.offsetWidth+2,mid=top+e.offsetHeight/2,i=document.createElement('i');
   i.style.cssText='position:absolute;height:1px;background:var(--muted);transform-origin:left;left:'+start+'px;top:'+mid+'px;width:'+Math.hypot(x-start,y-mid)+'px;transform:rotate('+Math.atan2(y-mid,x-start)+'rad)';box.append(i);
  }
 }
 const inspector=partInspector({canvas,scene,camera,root:()=>models[current].body,list:()=>models[current]?.items||[],mat:m=>m.userData.solid,dismantle:()=>models[current]?.plan||null,redraw(){dirty=true}});
 return {draw,reset,scale:k=>hand.nudge(k),refresh(){dirty=true},pose(a,e,z=1,y=0){swing.stop();hand.stop();az=a;el=e;zoom=z;ro=ox=oz=0;oy=y;dirty=true}};
}
