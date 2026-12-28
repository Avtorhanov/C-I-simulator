/* Working section in the assembly's XY plane, mm. The cut face and the
 * schematic share the exact same chamber boundaries, stem and fluid states.
 * No particles cross a diaphragm. Display displacement is exaggerated.
 */
const RoseCell=(()=>{
 const ink='#16222b',white='#f4f8fa';
 // Среда: тело, тень у стенки и блик. Тона приглушены под металл сечения.
 const OIL=['#2fae9c','#14655b','#8fe6d8'];
 const mix=(a,b,x)=>'#'+[1,3,5].map(j=>Math.round(parseInt(a.substr(j,2),16)*(1-x)+parseInt(b.substr(j,2),16)*x).toString(16).padStart(2,'0')).join('');
 /* Одна шкала цвета на 3D, сечение, схему и легенду: место на шкале → цвет.
  * 0 — атмосфера, KNEE — меньшее из давлений процесса, 1 — большее. Участок между ними растянут:
  * перепад мал рядом со статическим давлением, иначе разницы HP и LP не было бы видно. */
 const KNEE=.45,STOPS=[[0,'#41597a'],[KNEE,'#2f86e0'],[.725,'#b3c26a'],[1,'#f0a13a']];
 function place(p,s,r){
  const mid=(r.hp+r.lp)/2,half=Math.max(Math.abs(r.hp-r.lp),.02*s.span)/2,low=mid-half;
  return p<low?KNEE*Math.max(0,p-Rose.receiver)/(low-Rose.receiver):KNEE+(1-KNEE)*Math.min(1,(p-low)/(2*half));
 }
 function hue(x){let i=1;while(i<STOPS.length-1&&x>STOPS[i][0])i++;const [a,c]=STOPS[i-1],[b,d]=STOPS[i];return mix(c,d,Math.max(0,Math.min(1,(x-a)/(b-a))))}
 const tone=(p,s,r)=>hue(place(p,s,r)),shades=c=>[c,mix(c,'#0a141c',.6),mix(c,'#ffffff',.6)];
 const tint=(s,r,i,p=i?r.l:r.h)=>shades(tone(p,s,r));
 // Заполнение разделителя 3051L — своя краска, чтобы не путать с процессом; тускнеет вместе с давлением.
 const seal=(p,s,r)=>mix('#4b4460','#a98be0',Math.max(0,Math.min(1,(p-Rose.receiver)/Math.max(r.hp,r.lp,1))));
 // Ход дренажной иглы 3051L, мм.
 const TRAVEL=6;
 // Equal swept volumes: ∫w·2πr dr = πR²w₀/3 for this profile.
 const isolate=(u,d,w)=>25+Rose.profile(u)*(-d*5.6*(13/14)**2*w+.48*Math.cos(8*Math.PI*u));
 const center=(u,w)=>5.6*w*Rose.profile(u);
 function pick(x,y,k){
  const a=Math.abs(x);
  // У узлов со своим файлом всё ниже камеры процесса рисует узел.
  if(globalThis.RoseUnits?.[k]&&(y<13.4||y<25&&Math.abs(a-27)>14||y<33&&a>47.5))return null;
  if(a>94||y>68||y< -25)return null;
  if(y<0)return 'primary';
  if(a>42&&y<24&&!(k==='L'&&x<0))return 'vent';
  if(y<20)return 'process';
  if(y<30&&a>10)return 'isolator';
  if(y>32&&a<8)return 'membrane';
  if(y>33&&a<=12)return 'electrode';
  return 'oil';
 }
 function stamp(s,r){
  const draining=s.vent.some((v,i)=>v&&[r.h,r.l][i]>Rose.receiver+1);
  return [s.k,s.paused,s.focus,s.fault,s.vent,s.block,s.eq,Math.round(r.h),Math.round(r.l),Math.round(r.hp),Math.round(r.lp),s.opt,s.wet,s.ring,s.top,s.drip,Math.round(s.fill*200),Math.round(s.cond*200),draining?Math.floor(s.clock*24):0,s.k==='L'&&s.turn?s.turn.at('v1').toFixed(3):0].join();
 }
 // band — полоса фланца под модулем для 2D-схемы: в 3D на её месте настоящее тело узла.
 function draw(g,s,r,band=false){
  const w=Rose.bow(r.cell,s.span),unit=!!globalThis.RoseUnits?.[s.k],focus=s.focus;
  const scale=g.canvas.width/192;
  g.setTransform(scale,0,0,-scale,96*scale,70*scale);
  g.clearRect(-96,-26,192,96);
  g.lineJoin='round';g.lineCap='round';
  function trace(points,close){g.beginPath();for(const [x,y] of points)g.lineTo(x,y);if(close)g.closePath()}
  function path(points,fill,stroke,width=1){
   trace(points,!!fill);
   if(fill){g.fillStyle=fill;g.fill()}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  function ramp(x0,y0,x1,y1,...colors){
   const f=g.createLinearGradient(x0,y0,x1,y1);
   colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
   return f;
  }
  // Сечение металла: ровный тон со светом сверху, тонкая штриховка, своя сторона у каждой детали.
  function solid(points,tone,{dir=1,key,round=1.2,hatch=.17}={}){
   const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),a=Math.min(...ys),b=Math.max(...ys),l=Math.min(...xs),r=Math.max(...xs),n=points.length;
   const o=new Path2D();
   const m=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];o.moveTo(...m(points[n-1],points[0]));
   for(let i=0;i<n;i++)o.arcTo(...points[i],...m(points[i],points[(i+1)%n]),round);
   o.closePath();g.fillStyle=ramp(0,a,0,b,...tone);g.fill(o);
   g.save();g.clip(o);g.beginPath();
   const h=b-a;for(let x=l-h;x<r+h;x+=2.3){g.moveTo(x,a);g.lineTo(x+dir*h,b)}
   g.strokeStyle=ink;g.globalAlpha=hatch;g.lineWidth=.26;g.stroke();g.restore();
   g.strokeStyle=key&&focus===key?'#ffe98a':ink;g.lineWidth=key&&focus===key?.9:.5;g.stroke(o);
  }
  // Стенки того же белого, что срез в 3D (MachineKit.WALL).
  const CAST=['#dcdedd','#e2e3e1','#e8e9e8'],STEEL=CAST,BAR=['#66727b','#e6ebee','#fbfcfd','#aeb7bd','#5c6770'];
  // Канал: расточка с тенью у стенок и мягким бликом по оси.
  // Участки копятся и рисуются слоями, чтобы на стыках не было внутренних контуров.
  let runs=[];
  function bore(pts,c,width,cap='round'){runs.push([pts,c,width,cap])}
  function flush(){
   for(const [tone,k,add,alpha] of [[-1,1,.9,1],[1,1,0,1],[0,.74,0,1],[2,.24,0,.38]])for(const [pts,c,width,cap] of runs){
    g.lineCap=cap;g.globalAlpha=alpha;path(pts,null,tone<0?ink:c[tone],width*k+add);
   }
   g.globalAlpha=1;g.lineCap='round';runs=[];
  }
  const hollow=['#26323b','#1a242c','#3a4751'];
  function arrow(x,y,dx,dy,c=white,size=1.5){
   g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
   const len=Math.hypot(dx,dy);
   path([[0,0],[len-size,0]],null,c,size*.5);
   path([[len,0],[len-1.7*size,size*.85],[len-1.7*size,-size*.85]],c);
   g.restore();
  }
  const curve=fn=>Array.from({length:81},(_,i)=>fn(i/40-1));
  function membrane(pts,key){
   path(pts,null,ink,1.9);
   path(pts,null,focus===key?'#ffe98a':'#e9eef1',1.05);
  }
  solid([[-47.5,25],[-47.5,54],[-36,66.6],[36,66.6],[47.5,54],[47.5,25]],CAST);
  if(!unit)solid([[-51.5,0],[-51.5,25],[51.5,25],[51.5,0]],CAST,{dir:-1});
  else if(band)solid([[-51.5,11],[-51.5,25],[51.5,25],[51.5,11]],STEEL,{dir:-1});
  // Обойма ёмкостной ячейки вварена в модуль.
  solid([[-15.5,35.5],[-15.5,62.5],[-12.5,65],[12.5,65],[15.5,62.5],[15.5,35.5],[12.5,33],[-12.5,33]],CAST,{dir:-1,hatch:.1});
  const boundary=curve(u=>[center(u,w),49+13*u]),face=u=>1.5+6.4*(1-u*u);
  for(let i=0;i<2;i++){
   const d=i*2-1,seal=s.k==='L'&&!i,c=seal?shades(RoseCell.seal(r.h,s,r)):tint(s,r,i);
   const pressure=i?r.l:r.h,vent=s.vent[i];
   g.save();g.scale(d,1);
   // Вентиль в сечении: корпус, сальник, шпиндель с конусом на седле.
   function needle(y,seat,open){
    const key='vent',x=s.turn?s.turn.at('v'+i):+open,shift=TRAVEL*x,tip=seat+shift,outlet=seat+4,end=76,pack=57.5;
    // Выход стоит за седлом: при закрытом конусе среда до него не доходит.
    const after=open?c:hollow;
    solid([[51.5,y-8.4],[51.5,y+8.4],[64,y+8.4],[64,y+6.4],[70,y+6.4],[70,y-6.4],[64,y-6.4],[64,y-8.4]],STEEL,{key,round:.8});
    // Расточка под шпиндель, резьба и набивка сальника.
    path([[seat-.5,y+1.6],[seat+3,y+3.7],[end,y+3.7],[end,y-3.7],[seat+3,y-3.7],[seat-.5,y-1.6]],'#2a3740');
    bore([[outlet,y],[outlet,y-9.6]],after,3.4,'butt');
    bore([[seat+1,y],[outlet+1.5,y]],after,4.6);
    bore([[31,y],[seat-.4,y]],c,3.6);
    return ()=>{
    for(const e of [-1,1]){
     path([[pack,y+e*2.5],[pack+5.5,y+e*2.5],[pack+5.5,y+e*5],[pack,y+e*5]],'#e4e1d4',ink,.3);
     for(let q=pack-6;q<pack-.8;q+=1.1)path([[q,y+e*2.5],[q+.55,y+e*3.6],[q+1.1,y+e*2.5]],'#7b868d');
    }
    path([[tip-1.1,y],[tip+3.6,y+2.5],[end+shift,y+2.5],[end+shift,y-2.5],[tip+3.6,y-2.5]],ramp(0,y-2.6,0,y+2.6,...BAR),ink,.42);
    path([[end-4+shift,y-3.6],[end+shift,y-3.6],[end+shift,y+3.6],[end-4+shift,y+3.6]],open?'#4fd1a5':'#46535c',ink,.4);
    // Рёбра шестигранника идут поперёк вида: видно, что игла вращается.
    for(let q=0;q<6;q++){const a=ValveTurn.angle(x)+q*Math.PI/3;if(Math.cos(a)>0)path([[end-4+shift,y+3.6*Math.sin(a)],[end+shift,y+3.6*Math.sin(a)]],null,ink,.3)}
    };
   }
   const stems=[];
   if(!seal&&!unit)stems.push(needle(13,50,vent));
   if(!unit||band)bore([[27,unit?10.8:-.4],[27,16]],c,5.2,'butt');
   if(!seal&&!unit)bore([[27,13],[46,13]],c,3.6);
   flush();stems.forEach(f=>f());
   // Приварная обойма разделителя и уплотнение по стыку с фланцем.
   for(const x of [10.6,43.4]){g.beginPath();g.arc(x,24.2,1.5,0,7);g.fillStyle='#11181d';g.fill();g.strokeStyle='#55626b';g.lineWidth=.3;g.stroke()}
   const p=curve(u=>[27+14*u,isolate(u,d,w)]),back=p.slice().reverse();
   // Камера процесса под мембраной и масло над ней.
   const bowl=curve(u=>[27+14*u,25-11.4*Math.pow(1-u*u,.72)]),cup=curve(u=>[27+14*u,25.5+7.6*(1-u*u)]);
   path([...bowl,...back],ramp(0,13.6,0,28,c[1],c[0],c[2]),ink,.5);
   path([...cup,...back],ramp(0,23,0,33,OIL[0],OIL[0],OIL[1]),ink,.5);
   if(!unit||band)path([[27,unit?12:10],[27,16.6]],null,c[0],3.9);
   if(!seal&&!unit){
    if(!s.paused&&vent&&pressure>Rose.receiver+1){
     const speed=2+10*Math.min(1,(pressure-Rose.receiver)/50000);
     arrow(54,10-(s.clock*speed)%7,0,-5,white,1.5);
     arrow(37,13,8,0,white,1.4);
    }
   }
   // Капилляр с маслом до измерительной ячейки.
   bore([[27,32],[27,41],[20,49],[8,49]],OIL,3);flush();
   membrane(p,'isolator');
   for(const x of [13,41]){path([[x-1.5,23.4],[x+1.5,23.4],[x+1.5,26.8],[x-1.5,26.8]],'#cdd5da',ink,.35);g.beginPath();g.arc(x,25.1,.75,0,7);g.fillStyle='#8d7d66';g.fill()}
   // Стеклянная изоляция, напылённый электрод и масло у мембраны.
   const cupE=curve(u=>[face(u),49+13*u]);
   path([[13.2,36],[13.2,62],...cupE.slice().reverse()],ramp(3,0,13,0,'#eef0dc','#c9d0b4'),ink,.45);
   path([...cupE,...boundary.slice().reverse().map(([x,y])=>[d*x,y])],ramp(0,36,0,62,OIL[1],OIL[0],OIL[1]),ink,.35);
   bore([[14,49],[8.6,49]],OIL,1.9,'butt');flush();
   for(const e of [-1,1])path(cupE.filter(([,y])=>(y-49)*e>1.5&&(y-49)*e<10),null,focus==='electrode'?'#ffe98a':'#d8a24a',1);
   path([[10,56],[13.2,58.6],[24,61],[24,66]],null,'#d8a24a',.5);
   if(focus==='process')path(bowl,null,'#ffe98a',.8);
   if(focus==='oil')path([[27,33],[27,41],[20,49],[9,49]],null,'#ffe98a',.8);
   arrow(27,14.5,0,5,white,1.35);
   arrow(27,34.4,0,5.6,white,1.2);
   arrow(20,49,-6.4,0,white,1.2);
   if(!unit&&s.fault===(i?'lp':'hp')){path([[23.6,2.5],[30.4,2.5]],null,'#e2382d',2.6)}
   g.restore();
  }
  g.setLineDash([1.1,1.5]);path([[0,36.5],[0,61.5]],null,'#e6fffaa0',.4);g.setLineDash([]);
  membrane(boundary,'membrane');
  for(const y of [35,63])path([[-2,y-1.4],[2,y-1.4],[2,y+1.4],[-2,y+1.4]],'#e3e8eb',ink,.35);
  if(Math.abs(w)>.002){
   const sign=Math.sign(w);
   arrow(-sign*6.6,49,sign*(5.6+Math.abs(center(0,w))),0,'#ffe37a',1.5);
  }
 }
 return {TRAVEL,KNEE,STOPS,draw,stamp,tint,tone,hue,place,seal,pick,center,isolate};
})();
