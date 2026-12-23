/* Working section in the assembly's XY plane, mm. The cut face and the
 * schematic share the exact same chamber boundaries, stem and fluid states.
 * No particles cross a diaphragm. Display displacement is exaggerated.
 */
const RoseCell=(()=>{
 const ink='#16222b',white='#f4f8fa';
 // Среда: тело, тень у стенки и блик. Тона приглушены под металл сечения.
 const OIL=['#2fae9c','#14655b','#8fe6d8'],HP=['#e59a3a','#8f520f','#ffd9a0'],LP=['#4794d6','#174f86','#b4dcff'],SEAL=['#9a7fd0','#4d3585','#d9caff'];
 // Equal swept volumes: ∫w·2πr dr = πR²w₀/3 for this profile.
 const isolate=(u,d,w)=>25+Rose.profile(u)*(-d*5.6*(13/14)**2*w+.48*Math.cos(8*Math.PI*u));
 const center=(u,w)=>5.6*w*Rose.profile(u);
 function pick(x,y,k){
  const a=Math.abs(x);
  if(a>94||y>68||y< -25)return null;
  if(y<0)return !Rose.flow(k)?'primary':a>=19?'block':a<12&&y>-22?'equal':'primary';
  if(a>42&&y<24&&!(k==='L'&&x<0))return 'vent';
  if(y<20)return 'process';
  if(y<30&&a>10)return 'isolator';
  if(y>32&&a<8)return 'membrane';
  if(y>33&&a<=12)return 'electrode';
  return 'oil';
 }
 function stamp(s,r){
  const draining=s.vent.some((v,i)=>v&&[r.h,r.l][i]>Rose.receiver+1);
  return [s.k,s.paused,s.focus,s.fault,s.vent,s.block,s.eq,Math.round(r.h),Math.round(r.l),draining?Math.floor(s.clock*24):0].join();
 }
 function draw(g,s,r){
  const w=Rose.bow(r.cell,s.span),flow=Rose.flow(s.k),focus=s.focus;
  const scale=g.canvas.width/192;
  g.setTransform(scale,0,0,-scale,96*scale,70*scale);
  g.clearRect(-96,-26,192,96);
  g.lineJoin='round';g.lineCap='round';
  const cd=s.k==='CD',wide=cd?80:51.5,low=cd?-10:flow?-22.6:0;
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
  const CAST=['#747f87','#89949b','#98a2a9'],STEEL=['#8a959d','#a3aeb6','#b7c0c7'],BAR=['#66727b','#e6ebee','#fbfcfd','#aeb7bd','#5c6770'];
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
  solid([[-wide,low],[-wide,25],[wide,25],[wide,low]],s.k==='L'?CAST:STEEL,{dir:-1});
  // Обойма ёмкостной ячейки вварена в модуль.
  solid([[-15.5,35.5],[-15.5,62.5],[-12.5,65],[12.5,65],[15.5,62.5],[15.5,35.5],[12.5,33],[-12.5,33]],['#a9b3ba','#cbd3d8','#b3bcc2'],{dir:-1,hatch:.1});
  const boundary=curve(u=>[center(u,w),49+13*u]),face=u=>1.5+6.4*(1-u*u);
  for(let i=0;i<2;i++){
   const d=i*2-1,seal=s.k==='L'&&!i,c=seal?SEAL:i?LP:HP;
   const pressure=i?r.l:r.h,vent=s.vent[i],stop=s.block[i];
   g.save();g.scale(d,1);
   // Вентиль в сечении: корпус, сальник, шпиндель с конусом на седле.
   function needle(y,seat,open,key){
    const venting=key==='vent',shift=open?9:0,tip=seat+shift,outlet=seat+4,far=venting&&cd,box=far?80:51.5;
    // Выход стоит за седлом: при закрытом конусе среда до него не доходит.
    const after=venting&&!open?hollow:c;
    if(venting)solid(far?[[80,y-9],[80,y+9],[93,y+9],[93,y-9]]:[[51.5,y-8.4],[51.5,y+8.4],[64,y+8.4],[64,y+6.4],[70,y+6.4],[70,y-6.4],[64,y-6.4],[64,y-8.4]],STEEL,{key,round:.8});
    else{
     solid([[51.5,y-11.4],[51.5,y+11.4],[66,y+11.4],[66,y+9.2],[75,y+9.2],[75,y+7.4],[81,y+7.4],[81,y-7.4],[75,y-7.4],[75,y-9.2],[66,y-9.2],[66,y-11.4]],STEEL,{key,round:.8});
     path([[81,y-8.2],[86.5,y-8.2],[86.5,y+8.2],[81,y+8.2]],ramp(0,y-8,0,y+8,'#071f70','#2f5ce8','#0a2a95'),ink,.4);
    }
    const end=venting?(far?84:76):85;
    // Расточка под шпиндель, резьба и набивка сальника.
    path([[seat-.5,y+1.6],[seat+3,y+3.7],[end,y+3.7],[end,y-3.7],[seat+3,y-3.7],[seat-.5,y-1.6]],'#2a3740');
    if(venting)bore([[outlet,y],[outlet,far?-9.6:y-9.6]],after,3.4,'butt');
    else bore([[outlet,y],[outlet,y+6],[27,y+6],[27,1]],c,3.8);
    bore([[seat+1,y],[outlet+1.5,y]],after,4.6);
    const start=venting?31:20;
    bore([[start,y],[seat-.4,y]],c,3.6);
    const pack=box+(far?4:venting?6:13);
    return ()=>{
    for(const e of [-1,1]){
     path([[pack,y+e*2.5],[pack+5.5,y+e*2.5],[pack+5.5,y+e*5],[pack,y+e*5]],'#e4e1d4',ink,.3);
     for(let q=pack-6;q<pack-.8;q+=1.1)path([[q,y+e*2.5],[q+.55,y+e*3.6],[q+1.1,y+e*2.5]],'#7b868d');
    }
    path([[tip-1.1,y],[tip+3.6,y+2.5],[end+shift,y+2.5],[end+shift,y-2.5],[tip+3.6,y-2.5]],ramp(0,y-2.6,0,y+2.6,...BAR),ink,.42);
    path([[end-4+shift,y-3.6],[end+shift,y-3.6],[end+shift,y+3.6],[end-4+shift,y+3.6]],open?'#4fd1a5':'#46535c',ink,.4);
    };
   }
   const v=cd?9:13;
   const stems=[];
   if(!seal)stems.push(needle(v,cd?66:50,vent,'vent'));
   if(flow){
    stems.push(needle(-11,28,!stop,'block'));
    bore([[27,-24],[20,-17],[20,-11],[24,-11]],c,3.8);
   }
   bore([[27,flow?-5:low-.4],[27,16]],c,5.2,flow?'round':'butt');
   if(flow)bore([[27,-1],[27,-5],[32,-5]],c,3.8);
   if(!seal)bore([[27,v],[cd?60:46,v]],c,3.6);
   flush();stems.forEach(f=>f());
   // Приварная обойма разделителя и уплотнение по стыку с фланцем.
   for(const x of [10.6,43.4]){g.beginPath();g.arc(x,24.2,1.5,0,7);g.fillStyle='#11181d';g.fill();g.strokeStyle='#55626b';g.lineWidth=.3;g.stroke()}
   const p=curve(u=>[27+14*u,isolate(u,d,w)]),back=p.slice().reverse();
   // Камера процесса под мембраной и масло над ней.
   const bowl=curve(u=>[27+14*u,25-11.4*Math.pow(1-u*u,.72)]),cup=curve(u=>[27+14*u,25.5+7.6*(1-u*u)]);
   path([...bowl,...back],ramp(0,13.6,0,28,c[1],c[0],c[2]),ink,.5);
   path([...cup,...back],ramp(0,23,0,33,OIL[0],OIL[0],OIL[1]),ink,.5);
   path([[27,10],[27,16.6]],null,c[0],3.9);
   if(!seal){
    if(!s.paused&&vent&&pressure>Rose.receiver+1){
     const speed=2+10*Math.min(1,(pressure-Rose.receiver)/10000),x=cd?70:54;
     arrow(x,(cd?6:10)-(s.clock*speed)%7,0,-5,white,1.5);
     arrow(cd?44:37,v,8,0,white,1.4);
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
   if(s.fault===(i?'lp':'hp')){path([[23.6,2.5],[30.4,2.5]],null,'#e2382d',2.6)}
   g.restore();
  }
  if(flow){
   // Уравнительный вентиль: ось направлена к зрителю, между камерами после отсечных вентилей.
   for(const d of [-1,1])bore([[d*20,-14],[d*5,-14]],d<0?HP:LP,3.2);
   flush();
   g.beginPath();g.arc(0,-14,6.4,0,7);g.fillStyle=ramp(-5,-20,5,-8,'#7d8890','#eef2f4');g.fill();g.strokeStyle=focus==='equal'?'#ffe98a':ink;g.lineWidth=focus==='equal'?.9:.45;g.stroke();
   g.beginPath();g.arc(0,-14,4,0,7);g.fillStyle=s.eq?'#4fd1a5':'#3a4750';g.fill();g.lineWidth=.35;g.strokeStyle=ink;g.stroke();
   if(s.eq)path([[-6,-14],[6,-14]],null,r.h>=r.l?HP[0]:LP[0],2.6);else path([[0,-17.4],[0,-10.6]],null,white,1.2);
  }
  g.setLineDash([1.1,1.5]);path([[0,36.5],[0,61.5]],null,'#e6fffaa0',.4);g.setLineDash([]);
  membrane(boundary,'membrane');
  for(const y of [35,63])path([[-2,y-1.4],[2,y-1.4],[2,y+1.4],[-2,y+1.4]],'#e3e8eb',ink,.35);
  if(Math.abs(w)>.002){
   const sign=Math.sign(w);
   arrow(-sign*6.6,49,sign*(5.6+Math.abs(center(0,w))),0,'#ffe37a',1.5);
  }
 }
 return {draw,stamp,pick,center,isolate};
})();
