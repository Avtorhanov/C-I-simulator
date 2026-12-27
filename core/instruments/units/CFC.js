/* 3051CFC: 405C, DN100, β = 0,50. Поток идёт вдоль −Z: спереди уравнительный, сзади дренажи.
 * Размеры и ход каналов: tools/bodies/CFC.py. Условно: сверления внутри блока и шейки, скорость меток, профиль потока.
 */
(()=>{
const page=n=>'#page='+parseInt(n);
const CY=-196.2,R=51.13,P=20.4,AX=4,VY=9,D=25.58,ID=102.26,END=204.5;
// Доля Δp вдоль трубы: 1 — перед пластиной, 0 — у отбора за ней. Остаток после восстановления 1−β^1,9 (учебная оценка).
const loss=1-.5**1.9,share=z=>z>=0?1:(t=>t<.6?-.06*Math.sin(Math.PI*t/1.2):-.06+(1-loss+.06)*(1-Math.exp(-3*(t-.6))))(-z/ID);
const swapped=s=>s.fault==='swap',flows=s=>s.input/110;
const EM='https://www.emerson.com/documents/automation/';
const src={
 dwg:n=>['Чертёж 00405-1001, л. '+n,EM+'drawing-rosemount-405-compact-orifice-plate-flowmeter-3051sfc-3051cfc-2051cfc-3095mfc-2d-pdf-en-73430.pdf'+page(n)],
 rm:n=>['РЭ 405 · 00809-0100-4810, с. '+n,EM+'manual-rosemount-compact-flowmeters-en-1260924.pdf'+page(n)],
 th:n=>['Теория 405/1595 · 00821-0100-4810, с. '+n,EM+'manual-rosemount-405-compact-orifice-series-rosemount-1595-conditioning-orifice-plate-en-74374.pdf'+page(n)],
 tn:n=>['Техзаметка 1595_2_01_AA, с. '+n,EM+'technical-note-conditioning-orifice-plate-technology-taking-standard-to-a-new-level-of-capability-rosemount-en-77742.pdf'+page(n)],
 cell:['Описание 3051C, с. 7','https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/dl-rmt-3051-coplanar-pressure-transmitter-76004.pdf#page=7'],
 tr:n=>['РЭ 3051 · 00809-0100-4001, с. '+n]
};
// Перемещения меток внутри каналов, d = −1 HP, +1 LP.
const lineUp=d=>[[0,CY+R-1,-3.25*d],[0,-136,-3.25*d],[5*d,-116,0],[5*d,AX,0],[29*d,AX,0]];
// Переток через открытый блок: линия HP, перемычка, линия LP. В разрезах видны только участки за плоскостью.
const bridge=[[-37.5,AX,0],[-37.5,18,0],[-22,18,10],[-22,AX,10],[0,AX,10],[0,AX,13],[2.9,AX,20],[22,AX,20],[22,AX,9],[22,18,9],[37.5,18,0],[37.5,AX,0]];
const across=(l,c)=>{const cut=c.mode==='cut'?c.cut:'',a=lineUp(-1),b=lineUp(1).reverse(),n=cut==='top'?3:0;
 if(cut==='eq')return bridge.slice(3,6);
 return l===1&&cut!=='main'?cut==='top'?bridge.slice(3,9):bridge:l===2?b.slice(0,5-n):a.slice(n)};
// Профиль скорости в сечении трубы: степенной, после колена с перекосом (учебный вид, без чисел).
const profile=(x,tilt)=>1.12*Math.max(.02,1-Math.abs(x)/R)**(1/7)*(1+tilt*x/R);

(window.RoseUnits??={}).CFC={
 frame:{top:214,bottom:-314,width:440,az:.72,el:.16},
 option:{name:'Профиль потока',list:[['even','Ровный'],['skew','После колена']]},
 cuts:[
  {id:'main',name:'Отсечки',hint:'Каналы HP и LP от шейки через сёдла отсечек к мембранам',note:'block',az:-.2,el:.07,zoom:1.5,dy:56},
  {id:'top',name:'Сверху',hint:'Ось трёх вентилей: отсечки слева и справа, уравнительный спереди',note:'block',n:[0,1,0],at:[0,AX,0],bare:true,az:0,el:1.22,zoom:2.4,dy:54,pz:14},
  {id:'eq',name:'Уравнительный',hint:'Седло уравнительного: у острия иглы HP, вокруг иглы LP',note:'equal',n:[1,0,0],at:[-.7,0,0],az:Math.PI/2+.12,el:.12,zoom:2.5,dy:58,pz:26},
  {id:'vents',name:'Дренажи',hint:'Два дренажа со стороны выхода потока, каналы к камерам HP и LP',note:'vent',n:[0,1,0],at:[0,VY,0],bare:true,az:Math.PI,el:1.2,zoom:2.7,dy:60,pz:-16},
  {id:'vent',name:'Дренаж LP',hint:'Игла закрывает канал из камеры LP',note:'vent',n:[1,0,0],at:[19,0,0],az:Math.PI/2-.12,el:.12,zoom:2.9,dy:62,pz:-12},
  {id:'pipe',name:'Труба',hint:'Угловые отборы вплотную к пластине: слева HP, справа LP',note:'primary',n:[1,0,0],at:[-.7,0,0],az:Math.PI/2+.1,el:.08,zoom:1.55,dy:-105},
  {id:'taps',name:'Отборы',hint:'Два отбора у пластины толщиной 3,2 мм',note:'process',n:[1,0,0],at:[-.7,0,0],az:Math.PI/2+.1,el:.06,zoom:4.2,dy:-86},
  {id:'jets',name:'Струи',hint:'Вид сверху через два отверстия: струи и вихри за пластиной',note:'primary',n:[0,1,0],at:[0,CY+P,0],bare:true,az:Math.PI/2,el:1.3,zoom:1.5,dy:-128},
  {id:'plate',name:'Пластина',hint:'По потоку: отбор HP стоит между двумя верхними отверстиями',note:'primary',n:[0,0,1],at:[0,0,3.25],bare:true,az:-.12,el:.05,zoom:1.75,dy:-110}
 ],
 build(kit){
  const {mats:m,T}=kit,off=[0,-46,0],run=d=>[0,-46,d*70];
  const solid=(name,key,mat,o,shell,note)=>kit.note(kit.solid(name,key,mat,o,shell),note);
  // Среда. При обратной установке отбор HP оказывается за пластиной.
  const tap=i=>kit.fluid('line'+i,(s,r)=>!!i===swapped(s)?r.hp:r.lp);
  solid('Канал отбора HP','tapH',tap(0),off,false,'process');solid('Канал отбора LP','tapL',tap(1),off,false,'process');
  solid('Полость HP за седлом','camH',kit.chamber(0),off,false,'process');solid('Полость LP за седлом','camL',kit.chamber(1),off,false,'process');
  // Блок, шейка и обойма: одна сваренная деталь.
  solid('Блок вентилей','block',m.steel,off,true,'block');
  solid('Шейка','neck',m.steel,off,true,'process');
  kit.label(solid('Обойма 405C','ring',m.steel,off,true,'primary'),'405C · 4 отв.',-1,.78);
  const signs=kit.fuse([...kit.stamp('H',-39,8,33.2),...kit.stamp('L',39,8,33.2)]);
  kit.note(kit.part('Знаки H и L',signs,m.steel,0,0,0,off,true),'block');
  for(const x of [-39,39])for(const z of [-24,24]){
   kit.disc('Шпилька блока',m.dark,3.9,24,x,-11.6,z,'y',off,true);
   kit.part('Гайка блока',kit.cyl(7.6,-17.5,-9.1,6,3.9,.9),m.zinc,x,0,z,off,true);
  }
  for(const x of [-22,22])kit.disc('Заглушка сверления',m.bright,2.9,5,x,AX,30.7,'z',off,true);
  // Вентили: размах рукояток 197 мм закрыты, 210 мм открыты.
  for(const i of [0,1]){
   const d=i*2-1;
   const h=kit.needleValve({at:[d*34,AX,0],dir:[d,0,0],face:17.5,type:'block',i,long:45,grip:56,off:[d*44,-46,0]});
   if(!i)kit.label(h,'Отсечка HP',-1,.6);else kit.label(h,'Отсечка LP',1,.6);
   const v={at:[d*19,VY,-33],dir:[0,0,-1],i,out:Math.PI,off:[0,-46,-44]};
   kit.drainValve(v);
   kit.placed('Выход дренажа',kit.body('out'),kit.spent(i),v.at,v.dir,v.off,false,v.out).userData.note='vent';
   kit.plug(i,[d*22,AX,0],'x',1.95,6);
  }
  kit.label(kit.needleValve({at:[0,AX,15.5],dir:[0,0,1],face:17.5,type:'equal',long:45,grip:56,off:[0,-46,52]}),'Уравнительный',1,.7);
  // Труба: фланцы с выступом, прокладки, шпильки вокруг обоймы, центрирующее кольцо.
  const at=a=>[95.25*Math.sin(a),CY+95.25*Math.cos(a)],eight=Array.from({length:8},(_,j)=>at(Math.PI*(j+.5)/4));
  for(const d of [1,-1]){
   kit.placed(d>0?'Труба до':'Труба после',kit.body('spool'),m.cast,[0,CY,0],[0,0,d],run(d),true).userData.note='primary';
   kit.disc('Прокладка',m.black,78,1.9,0,CY,d*15.3,'z',[0,-46,d*34],true,R+.4);
   for(const [x,y] of eight)kit.disc('Гайка фланца',m.shine,15.6,14,x,y,d*47.4,'z',run(d),true,7.9,6);
  }
  for(const [x,y] of eight)kit.disc('Шпилька фланца',m.dark,7.8,132,x,y,0,'z',[0,-46,0],true);
  solid('Центрирующее кольцо','centering',m.shine,[0,-46,-26],true,'primary');
  kit.note(kit.placed('Заглушка порта Pt100',kit.fuse([kit.cyl(6.5,64.8,81,32,0,.8)]),m.bright,[0,CY,4],[1,0,0],[26,-46,0],true),'primary');
  kit.group(Math.PI/2,()=>kit.pipeEnds(R+1.05,CY,END,[-70,-46,0]));
  // ---------- Поток. Метки условные: видно, где струи быстрее и где стоят вихри.
  const N=30,B=6,gold=2.39996,smooth=t=>t*t*(3-2*t),clamp=t=>Math.max(0,Math.min(1,t));
  const front=c=>c==='plate'||c==='main';
  // Полосы от медленной стенки к быстрой: у каждой свой темп, иначе метки прошли бы трубу за одно время.
  const seeds=Array.from({length:N},(_,l)=>{const q=R*.93*Math.sqrt((l+.5)/N);return [q*Math.cos(l*gold+.4),q*Math.sin(l*gold+.4)]}).sort((a,b)=>a[0]-b[0]);
  const jetPath=(l,g,cut)=>{
   let [x,y]=seeds[l];
   if(cut==='pipe'||cut==='taps')x=-Math.max(1.5,Math.abs(x));if(cut==='jets')y=P-Math.max(1.2,Math.abs(y-P)*.5);
   const sx=x<0?-1:1,sy=y<0?-1:1,near=(v,s)=>s*P+(v-s*23)*.4,jx=near(x,sx);let jy=near(y,sy);if(cut==='jets')jy=Math.min(P-1.2,jy);
   const p=(X,Y,z)=>[X,CY+Y,g*z];
   const up=[p(x,y,END-8),p(x,y,52),p((x+jx)/2,(y+jy)/2,18)],down=[p(jx,jy,-30),p(jx+(x-jx)*.35,jy+(y-jy)*.35,-70),p(x,y,-135),p(x,y,-END+8)];
   // Вид по потоку: передняя половина трубы снята, метки только за плоскостью.
   return front(cut)?g>0?[p(jx,jy,2),...down]:[...up,p(jx,jy,-2)]:[...up,p(jx,jy,4),...down];
  };
  // Перекос после колена: у одной стенки быстрее, у другой медленнее. Остаток перекоса гаснет за пластиной.
  const jetSpeed=(g,skew,x0)=>(x,y,Z)=>{const z=Z*g,tilt=1+(skew?.8*x0/R*(z>8?1:.3*Math.exp(z/60)):0);return tilt*(1+2*smooth(clamp(1-(z-3)/30))*(z>3)+2*Math.exp(-(((Math.min(0,z)+8)/52)**2))*(z<=3))};
  const eddyPath=(l,g,cut)=>{
   // Застойные зоны: за перемычками пластины и у стенки. Обороты направлены к пластине по оси зоны.
   const flat=cut==='jets',k=l%4,[u,w,t]=[[5.4,4.6,1],[-5.4,4.6,-1],[43,4.8,-1],[-43,4.8,1]][k],z0=-(8+(l>>2)*15),pts=[];
   for(let i=0;i<=40;i++){const a=i/20*2*Math.PI*t,c=u+w*Math.cos(a),z=g*(z0-6.5*Math.sin(a)-3);pts.push(flat?[c,CY+P-1,z]:[-2,CY+c*.92,z])}
   return pts;
  };
  kit.group(0,g=>{
   const glow=()=>new T.MeshBasicMaterial({color:0xffffff,transparent:true,toneMapped:false}),paint=[glow(),glow()];
   const jets=Array.from({length:B},(_,b)=>MachineKit.stream(g,{lanes:N/B,per:16,r:1.25,len:9,round:12,seed:7+b,material:paint[0]})),eddy=MachineKit.stream(g,{lanes:8,per:9,r:.75,len:4.5,round:1,seed:3,material:paint[1],color:0xffe08a,fast:0xffe08a});
   for(const v of [...jets,eddy])v.mesh.renderOrder=2;
   const f=(s,r,dt,c)=>{
    const q=c.live?flows(s):0,dir=swapped(s)?-1:1,cut=c.mode==='cut'?c.cut:'',key=[c.mode,c.cut,s.opt,dir].join();
    f.live=q>0;
    const hide=['top','vents'].includes(cut);
    jets.forEach((v,b)=>{
     const from=b*N/B,x0=seeds.slice(from,from+N/B).reduce((a,p)=>a+p[0],0)*B/N,skew=s.opt==='skew';
     v.update(skew?dt*2/(1/(1+.8*x0/R)+1):dt,hide?0:q,l=>jetPath(from+l,dir,cut),{speed:jetSpeed(dir,skew,x0),key});
    });
    eddy.update(dt,['pipe','jets','taps'].includes(cut)?q*.6:0,l=>eddyPath(l,dir,cut),{key});
   };
   f.dispose=()=>{paint.forEach(m=>m.dispose());for(const v of [...jets,eddy])v.mesh.dispose()};kit.tick(f);
   // Поле давления в плоскости разреза: цвет по доле Δp, тот же, что в каналах.
   const quad=(vertical)=>{
    const pos=[],zs=[],idx=[],row=(a,b,z)=>{for(const u of [a,b]){pos.push(...(vertical?[-1.1,CY+u,z]:[u,CY+P-.4,z]));zs.push(z)}},w=vertical?R:Math.sqrt(R*R-P*P);
    const strip=(a,b,list)=>list.forEach((z,i)=>{const n=pos.length/3;row(a,b,z);if(i)idx.push(n-2,n-1,n,n,n-1,n+1)});
    const span=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
    strip(-w,w,span(END,1.7,12));strip(-w,w,span(-1.7,-END,60));
    if(!vertical)for(const h of [-P,P])strip(h-D/2,h+D/2,span(1.7,-1.7,4));
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.length),3));geo.setIndex(idx);
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false,toneMapped:false}));mesh.visible=false;mesh.renderOrder=1;g.add(mesh);
    return {mesh,zs};
   };
   const fields=[[quad(true),['pipe','taps','eq']],[quad(false),['jets']]],hi=new T.Color(0xf0a13a),lo=new T.Color(0x2f86e0),mid=new T.Color(0x8d9390),col=new T.Color();let last='';
   kit.tick((s,r,dt,c)=>{
    const dir=swapped(s)?-1:1,sure=clamp(r.dp/(.02*s.span)),key=[dir,sure.toFixed(2)].join();
    for(const [f,ids] of fields)f.mesh.visible=c.mode==='cut'&&ids.includes(c.cut);
    if(key===last)return;last=key;
    for(const [{mesh,zs}] of fields){const a=mesh.geometry.attributes.color;zs.forEach((z,i)=>{const v=clamp(z*dir>0?1:z*dir>-1.7?.5+z*dir/3.4:share(z*dir));col.lerpColors(lo,hi,v).lerp(mid,1-sure);a.setXYZ(i,col.r,col.g,col.b)});a.needsUpdate=true}
   });
  });
  // Эпюры скорости до и после пластины в разрезе «Струи».
  kit.group(0,g=>{
   const ink=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,toneMapped:false}),W=44,y=CY+P-.6,rows={};
   const rod=(a,b,w)=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1]);return new T.BoxGeometry(L+w,.4,w).rotateY(-Math.atan2(b[1]-a[1],b[0]-a[0])).translate((a[0]+b[0])/2,y,(a[1]+b[1])/2)};
   for(const dir of [1,-1])for(const skew of [0,1]){
    const list=[];for(const [z0,tilt] of [[176,skew*.55],[-132,skew*.07]]){
     const pt=x=>[x,dir*(z0-36*profile(x,tilt))],xs=Array.from({length:23},(_,i)=>-W+i*4);
     list.push(rod([-W,dir*z0],[W,dir*z0],.9));xs.slice(1).forEach((x,i)=>list.push(rod(pt(xs[i]),pt(x),1.5)));
     for(let x=-36;x<=36;x+=12)list.push(rod([x,dir*z0],pt(x),.9));
    }
    const q=new T.Mesh(kit.fuse(list),ink);q.renderOrder=3;q.visible=false;g.add(q);rows[dir+'/'+skew]=q;
   }
   const f=(s,r,dt,c)=>{const on=c.mode==='cut'&&c.cut==='jets'&&s.input>0,k=(swapped(s)?-1:1)+'/'+(s.opt==='skew'?1:0);for(const n in rows)rows[n].visible=on&&n===k};
   f.dispose=()=>ink.dispose();kit.tick(f);
  });
  // Детали модуля окрашены материалами без секущей плоскости: при боковых разрезах они получают материалы со срезом.
  // Для вида на блок сверху труба и фланцы убраны.
  let root,seen='';kit.group(0,g=>root=g.parent);
  kit.tick(s=>root.traverse(o=>{if(o.name==='Направление потока')o.rotation.z=swapped(s)?Math.PI:0}));
  const oil=Object.assign(kit.M.paint({color:0x22b8a4,cap:0x22b8a4}),{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),core=kit.M.stainless({color:[.73,.765,.81]}),pipeline=/^(Труба|Прокладка|Гайка фланца|Шпилька фланца|Кольцо сварного|Пояс|Центрирующее|Направление)/;
  const slice=(s,r,dt,c)=>{
   const key=c.mode+c.cut;if(key===seen)return;seen=key;
   if(c.mode!=='cut'||!c.cut||c.cut==='main')return;
   const bare=['top','vents'].includes(c.cut);
   root.traverse(o=>{
    if(!o.isMesh)return;
    if(bare&&pipeline.test(o.name))o.visible=false;
    if(o.name==='Полость под разделителем')o.material=kit.chamber(+(o.position.x>0));
    else if(/^(Масло|Масляная полость)/.test(o.name))o.material=oil;
    else if(['Разделительная мембрана','Электрод','Чувствительная мембрана'].includes(o.name))o.material=core;
   });
  };
  slice.dispose=()=>{oil.dispose();core.dispose()};kit.tick(slice);
  kit.trickle(across,(s,r,c)=>(c.mode!=='cut'||['main','top','eq'].includes(c.cut))&&s.eq&&!s.block[0]&&!s.block[1]&&!['hp','lp'].includes(s.fault)?Math.min(1,Math.abs(r.dp)/s.span)*(swapped(s)?-1:1):0,{per:26,r:.75,len:3,lanes:3});
  for(const i of [0,1]){
   const d=i*2-1,x=d*19,out=[[x,18,-8],[x,VY,-8],[x,VY,-25.5],[x+2.2,VY-1.4,-31],[x+2.2,VY-1.8,-39.5],[x,VY-4,-40],[x,VY-26,-40]];
   kit.trickle(out,(s,r,c)=>(c.mode!=='cut'||c.cut==='vents'||c.cut===(i?'vent':'eq'))&&s.vent[i]&&(i?r.l:r.h)>Rose.receiver+1?Math.min(1,((i?r.l:r.h)-Rose.receiver)/8000):0,{per:18,r:.8,len:4});
   kit.jet(i,[x,VY-13,-40],[0,-1,0]);
  }
 },
 facts:(s,r)=>'405C, DN100: 4 отв. Ø25,58 мм ≙ одно Ø51,16 мм, β = 0,50. Δp '+(r.dp/1000).toFixed(2).replace('.',',')+' кПа'+(s.input>0?', безвозвратно ≈ '+(r.dp*loss/1000).toFixed(2).replace('.',',')+' кПа (учебная оценка)':'')+'.',
 explain:'Диафрагма 405C зажата между фланцами DN100. Пластина с четырьмя отверстиями Ø25,58 мм заменяет одно отверстие Ø51,16 мм, β = 0,50. Отборы стоят вплотную к пластине: HP до неё, LP после. По шейке давление поднимается в цельный блок с пятью вентилями. Отказ «HP и LP перепутаны» здесь означает, что прибор поставлен против стрелки на блоке.',
 mount:'Газопровод DN100 · диафрагма 405C между фланцами',
 info:'Поток входит со стороны уравнительного вентиля, дренажи стоят на стороне выхода. До и после пластины показаны прямые участки по 2 диаметра. Откройте «Разрез» и переключайте плоскости. На 2D-схеме отверстия и отборы условно совмещены в одной плоскости.',
 notes(s){
  const skew=s.opt==='skew',dp=n=>n.toFixed(2).replace('.',',');
  return {
   membrane:['Мембрана Δp','Прогибается к стороне меньшего давления. При прямом потоке это сторона LP. Прогиб увеличен.',[src.cell]],
   electrode:['Электроды','Прогиб мембраны меняет зазоры и ёмкости. Электроника пересчитывает их в Δp. Геометрия условна.',[src.cell]],
   oil:['Масло сенсора','Две отдельные полости с силиконовым маслом передают давление от разделителей к мембране. Сквозного потока нет.',[src.cell]],
   isolator:['Разделители','Гофрированные мембраны над полостями HP и LP блока. Среда их касается снизу, масло сверху.',[src.cell]],
   process:['Отборы и шейка','Угловые отборы Ø3,2 мм выходят в трубу вплотную к пластине, между двумя верхними отверстиями. HP взят до пластины, LP после. Два канала идут по шейке к отсечкам. В работе среда в каналах стоит, передаётся только давление. Диаметр и ход каналов учебные.',[src.th(5),src.tn('2'),['00813-1000-4485, с. 6 (для 1595)']]],
   block:['Отсечки HP и LP','Канал из шейки подходит к седлу изнутри, за седлом начинается полость под разделителем. '+(s.block.some(Boolean)?'Закрыто: '+['HP','LP'].filter((_,i)=>s.block[i]).join(' и ')+'. Давление в полости заперто.':'Обе открыты: иглы отведены от сёдел.')+' Блок, шейка и обойма сварены в одну деталь.',[src.dwg(2),src.tr('54')]],
   equal:['Уравнительный','Стоит спереди, со стороны входа потока. Соединяет полости HP и LP после отсечек. '+(s.eq?s.block.some(Boolean)?'Открыт при закрытой отсечке: Δp на сенсоре равен нулю.':'Открыт вместе с отсечками: среда перетекает из HP в LP мимо пластины.':'Закрыт: полости разделены иглой.')+' Для проверки нуля закрывают отсечку LP, затем открывают уравнительный.',[src.rm(22),src.tr('54')]],
   vent:['Дренажи HP и LP','Два клапана ¼″ NPT ввёрнуты в блок со стороны выхода потока. Каждый сообщается со своей полостью после отсечки. Через них выпускают газ из жидкости или конденсат из газа. Сброс идёт в атмосферу. Отсечка закрыта — давление в камере падает до нуля. Отсечка открыта — газ идёт насквозь, давление держится между отбором и атмосферой: на стенде около трети давления отбора. На стенде газ: уровня в камере нет, меняется только давление.',[src.dwg(2),src.rm(12),src.rm(22)]],
   primary:['Пластина 405C','Четыре отверстия Ø25,58 мм дают ту же площадь, что одно Ø51,16 мм: dC = 2d, β = dC/D = 0,50. Каждое пропускает свою долю потока, давления струй за пластиной усредняются. Поэтому после колена хватает 2 диаметров прямой трубы до пластины и 2 после. За дисковым затвором при этой β нужно 5. '+(skew?'Сейчас поток входит с перекосом, как после колена: у одной стенки быстрее. За пластиной струи смешиваются и перекос сглаживается.':'Сейчас профиль ровный.')+' За струями стоят вихри: часть Δp не восстанавливается, около '+dp(loss*100).slice(0,2)+' % при β = 0,50 (учебная оценка). Прибор не заменяет РЭ производителя.',[['00813-0107-4485, с. 211, 214–215'],src.th(11),src.th('7–8'),src.tn('2–4')]],
   electronics:['Электроника','Измеряет ёмкости, вычисляет Δp и задаёт ток 4–20 мА. При выходе √Δp ток пропорционален расходу.',[src.cell]]
  };
 },
 share,geometry:{d:D,D:ID,n:4,beta:2*D/ID},
 scheme(c,s,r){
  const {text:t,path:p}=c,sw=swapped(s),dir=sw?-1:1,flow=s.input>0,go=flow&&!s.paused,{cam,feed:line}=c;
  const move=(d,w=2.7,k=c.f)=>go?`<path data-tracer="" d="${d}" stroke="${k}" fill="none" stroke-linecap="round" stroke-width="${w}" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`:'';
  const T=(x,y,v,k=c.ink,z=12)=>t(x,y,v,k,z),mx=(i,x)=>i?400-x:x;
  // Символ вентиля: закрыт — залит, открыт — пустой с цветом среды.
  const bow=(x,y,open,up)=>{const a=up?`M${x-7} ${y-9}H${x+7}L${x-7} ${y+9}H${x+7}Z`:`M${x-9} ${y-7}V${y+7}L${x+9} ${y-7}V${y+7}Z`;return `<circle cx="${x}" cy="${y}" r="17" fill="transparent"/>`+p(a,open?c.f:c.ink,1.8,open?c.bg:c.ink)};
  let o='';
  // Корпус: блок, шейка, обойма.
  o+=`<g data-part="block">${p('M97 166H303V237H97Z',c.muted,1.2,c.b)}</g><g data-part="process">${p('M174 237H226V256H214V276H186V256H174Z',c.muted,1.2,c.b)}</g>`;
  // Труба, фланцы, пластина.
  o+=`<g data-part="primary">${p('M14 278H312V334H14Z','none',0,c.bg)+p('M14 278H198M202 278H312M14 334H198M202 334H312',c.ink,3)+p('M168 256H184V276H168ZM216 256H232V276H216ZM168 336H184V354H168ZM216 336H232V354H216ZM186 336H214V350H186Z',c.muted,1.2,c.b)}`;
  o+=p('M198 276H202V288H198ZM198 302H202V310H198ZM198 324H202V336H198Z',c.ink,1.5,c.ink);
  const X=x=>sw?400-x:x,out=sw?14:312,D=(a,b)=>`M${sw?312:14} ${a}L${X(150)} ${a}C${X(178)} ${a} ${X(178)} ${b} ${X(196)} ${b}L${X(226)} ${b}C${X(262)} ${b} ${X(262)} ${a} ${X(290)} ${a}L${out} ${a}`;
  const skew=s.opt==='skew';
  [[285,292],[299,298],[313,314],[327,320]].forEach(([a,b],i)=>o+=move(D(a,b),skew?[4,3.2,2.2,1.4][i]:2.7));
  // Вихри за перемычками.
  if(flow)for(const [y,q] of [[283,4],[306,4],[329,4]])o+=p(`M${X(208)} ${y-q}a${q} ${q} 0 1 ${sw?0:1} ${sw?-3:3} ${2*q-1}`,c.muted,1.6);
  // Эпюры скорости до и после.
  if(flow)for(const [x0,k] of [[sw?108:34,skew?-.55:0],[sw?336:276,skew?-.07:0]]){const q=Array.from({length:15},(_,i)=>{const u=-1+i/7;return `${(X(x0)+dir*15*profile(u*R,k)).toFixed(1)} ${(306+u*27).toFixed(1)}`});o+=p(`M${X(x0)} 279V333M${X(x0)} 279L${q.join('L')}L${X(x0)} 333`,c.ink,1.3)}
  o+='</g>';
  // Каналы: отбор у пластины, шейка, отсечка, узел с дренажом и уравнительным, камера.
  for(const i of [0,1]){
   const m=x=>mx(i,x),open=!s.block[i],name=i?'LP':'HP',bad=s.fault===(i?'lp':'hp');
   o+=`<g data-part="process">${p(`M${m(195)} 279V262L${m(188)} 252V226H${m(146)}V208`,line[i],5)}</g>`;
   o+=p(`M${m(146)} 208V164M${m(146)} 182H${m(114)}M${m(146)} 182H${m(200)}`,cam[i],5);
   o+=p(`M${m(112)} 182H${m(90)}`,s.vent[i]?cam[i]:c.d,4);
   if(s.vent[i]&&(i?r.l:r.h)>Rose.receiver+500)o+=move(`M${m(146)} 182H${m(90)}`,2.7,c.ink);
   if(bad)o+=`<g data-part="process">${p(`M${m(162)} 221H${m(174)}V231H${m(162)}Z`,'#e2382d',1,'#e2382d')}</g>`;
   o+=`<g data-valve="b${i}"><path d="M${m(0)} 197H${m(166)}V222H${m(0)}Z" fill="transparent"/>${p(`M${m(137)} 208H${m(88)}M${m(88)} 201V215`,c.muted,2.4)+bow(m(146),208,open,true)+T(m(43),206,'Отсечка '+name)+T(m(43),219,open?'открыта':'закрыта',open?c.f:c.ink,11)}</g>`;
   o+=`<g data-valve="v${i}"><path d="M${m(0)} 168H${m(130)}V194H${m(0)}Z" fill="transparent"/>${bow(m(112),182,s.vent[i])+T(m(43),178,'Дренаж '+name)+T(m(43),191,s.vent[i]?'открыт':'закрыт',s.vent[i]?c.f:c.ink,11)}</g>`;
  }
  if(s.eq&&!s.block[0]&&!s.block[1]&&flow&&s.fault!=='hp'&&s.fault!=='lp')o+=move(sw?'M254 226V182H146V226':'M146 226V182H254V226',2.4,c.ink);
  const leak=s.fault==='equal';
  o+=`<g data-valve="eq"><path d="M170 168H230V218H170Z" fill="transparent"/>${bow(200,182,s.eq)+(leak?p('M190 172L210 192M210 172L190 192','#e2382d',2.6):'')+T(200,205,'Уравнит.')+T(200,218,leak?'пропуск':s.eq?'открыт':'закрыт',leak?'#e2382d':s.eq?c.f:c.ink,11)}</g>`;
  // Вид по потоку: четыре отверстия и отбор между верхними.
  o+=`<g data-part="primary"><circle cx="357" cy="298" r="33" fill="${c.b}" stroke="${c.d}" stroke-width="2"/><circle cx="357" cy="298" r="23" fill="${c.muted}" stroke="${c.ink}" stroke-width="1.5"/>${[-1,1].flatMap(a=>[-1,1].map(b=>`<circle cx="${357+a*9.2}" cy="${298+b*9.2}" r="5.8" fill="${c.bg}" stroke="${c.ink}" stroke-width="1"/>`)).join('')}${p('M357 262V275',line[0],3)}${T(357,345,'По потоку',c.ink,11)}</g>`;
  // Давление вдоль трубы, форма кривой учебная.
  const lvl=v=>387-25*v,curve=Array.from({length:75},(_,i)=>{const x=14+i*4+(i===74?2:0),z=(200-x)*dir*ID/56;return x+' '+lvl(flow?share(z):1).toFixed(1)});
  o+=`<g data-part="primary">${p('M14 362H312',c.d,1.2)+(flow?p('M14 387H312',c.d,1.2):'')+p('M'+curve.join('L'),c.f,2.8)}${T(X(100)>250?262:92,378,'Давление в трубе',c.ink,11)}`;
  if(flow)o+=T(X(262),374,'Δp '+c.fmt(r.dp),c.ink,12)+T(357,369,'Потеря',c.ink,11)+T(357,383,'≈ '+c.fmt(r.dp*loss)+' кПа',c.ink,11);
  return o+'</g>';
 }
};
})();
