/* Working section in the assembly's XY plane, mm. The cut face and the
 * schematic share the exact same chamber boundaries, stem and fluid states.
 * No particles cross a diaphragm. Display displacement is exaggerated.
 */
const RoseCell=(()=>{
 const oil='#27ddc1',hp='#ffb440',lp='#52b7ff',ink='#081a2b',white='#f6fbff';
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
  function path(points,fill,stroke,width=1){
   g.beginPath();
   for(const [x,y] of points)g.lineTo(x,y);
   if(fill){g.closePath();g.fillStyle=fill;g.fill()}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  function grad(y0,y1,...colors){
   const f=g.createLinearGradient(0,y0,0,y1);
   colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
   return f;
  }
  function shell(points,key){
   const ys=points.map(p=>p[1]),a=Math.min(...ys),b=Math.max(...ys);
   path(points,grad(a,b,'#425469','#879aaa','#c2d0db'),ink,1);
   g.save();g.clip();
   for(let j=-150;j<130;j+=3.8)path([[j,a],[j+100,a+100]],null,'#192a4060',.38);
   g.restore();
   if(key&&focus===key)path([...points,points[0]],null,white,.8);
  }
  function bore(pts,c,width){
   path(pts,null,ink,width+2);path(pts,null,c,width);
  }
  function arrow(x,y,dx,dy,c=white,size=1.65){
   g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
   const len=Math.hypot(dx,dy);
   path([[0,0],[len-size,0]],null,c,size*.65);
   path([[len,0],[len-1.6*size,size],[len-1.6*size,-size]],c);
   g.restore();
  }
  const curve=fn=>Array.from({length:81},(_,i)=>fn(i/40-1));
  function membrane(pts,key){
   path(pts,null,ink,2.7);
   path(pts,null,focus===key?'#ffeb79':white,1.42);
  }
  shell([[-47,25],[-47,42],[-38,46],[-32,66],[32,66],[38,46],[47,42],[47,25]]);
  shell([[-51,0],[-51,25],[51,25],[51,0]]);
  if(flow)shell([[-51,-22],[-51,0],[51,0],[51,-22]]);
  const boundary=curve(u=>[center(u,w),49+13*u]);
  for(let i=0;i<2;i++){
   const d=i*2-1,seal=s.k==='L'&&!i,c=seal?'#bc9cff':i?lp:hp;
   const shade=seal?'#5c4099':i?'#075297':'#94500c';
   const pressure=i?r.l:r.h,vent=s.vent[i],stop=s.block[i];
   g.save();g.scale(d,1);
   function needle(y,x,open,key){
    const shift=open?9:0,tip=x+shift;
    shell([[49,y-7],[67,y-7],[70,y-4],[70,y+4],[67,y+7],[49,y+7]],key);
    const venting=key==='vent',outlet=x+4;
    // The outlet is downstream of the seat. The inlet cannot pass the closed cone.
    const downstream=venting&&!open?ink:c;
    bore([[x,y],[outlet+3,y]],downstream,5.3);
    if(venting){
     bore([[outlet,y],[outlet,y-10]],downstream,3.8);
    }else{
     bore([[outlet,y],[outlet,y+6],[27,y+6],[27,1]],c,4.2);
    }
    const start=venting?32:20;
    bore([[start,y],[x-1,y]],c,3.8);
    if(!venting)path([[20,-16],[20,y],[25,y]],null,c,3.8);
    if(open)path([[start,y],[outlet,y],[outlet,y+(venting?-9:6)]],null,c,3.8);
    for(const dir of [-1,1])path([[x-1,y+dir*1.35],[x+2.2,y+dir*3.6],[x-1,y+dir*3.6]],ink);
    const end=key==='vent'?78:81;
    path([[tip-1,y],[tip+4,y+2.6],[end+shift,y+2.6],[end+shift,y-2.6],[tip+4,y-2.6]],
     grad(y-3,y+3,'#334860','#f5fbff','#8d9eb3'),ink,.72);
    path([[end-5+shift,y-4.3],[end+shift,y-4.3],[end+shift,y+4.3],[end-5+shift,y+4.3]],open?'#56e4b7':'#26394e',ink,.65);
   }
   if(flow){
    bore([[27,-23],[20,-17],[20,-11],[29,-11]],c,4.2);
    path([[20,-16],[20,-11],[27,-11]],null,c,4.2);
    needle(-11,28,!stop,'block');
   }
   bore([[27,flow?-3:-.2],[27,16]],c,6);
   if(flow)path([[27,-1],[27,-5],[32,-5]],null,c,4.2);
   if(!seal){
    needle(13,50,vent,'vent');
   }
   // The two oil volumes end at the moving centre and isolating diaphragms.
   bore([[27,29],[27,41],[20,49],[8,49]],'#118c86',5.6);
   path([[27,29],[27,41],[20,49],[8,49]],null,oil,2.7);
   const p=curve(u=>[27+14*u,isolate(u,d,w)]);
   path([[13,25],[18,33],[24,34],[30,34],[36,33],[41,25],...p.slice().reverse()],grad(23,34,'#0c625d',oil),ink,1);
   path([[13,25],[16,18],[22,13],[32,13],[38,18],[41,25],...p.slice().reverse()],grad(13,25,c,shade),ink,1);
   path([[27,10],[27,16]],null,c,6);
   if(!seal){
    path([[28,13],[47,13]],null,c,3.8);
    if(!s.paused&&vent&&pressure>Rose.receiver+1){
     const speed=2+10*Math.min(1,(pressure-Rose.receiver)/10000);
     arrow(54,10-(s.clock*speed)%7,0,-5,white,1.7);
     arrow(38,13,9,0,white,1.56);
    }
   }
   membrane(p,'isolator');
   for(const x of [13,41])path([[x-1.3,23],[x+1.3,23],[x+1.3,27],[x-1.3,27]],ink);
   const edge=boundary.map(([x,y])=>[d*x,y]);
   path([...edge,[8,62],[12,58],[12,40],[8,36]],grad(36,62,'#11645f','#1ab4a3','#0e635f'),ink,1);
   for(const sign of [-1,1]){
    const p0=[[9,49+sign*2],[9,49+sign*9],[7,49+sign*12]];
    path(p0,null,ink,2.8);path(p0,null,focus==='electrode'?'#ffeb79':'#d0deec',1.45);
   }

   if(focus==='process')path([[18,18],[22,13],[32,13],[37,18]],null,white,.85);
   path([[27,32],[27,36]],null,oil,2.7);
   path([[10,49],[15,49]],null,oil,2.7);
   if(focus==='oil')path([[27,32],[27,41],[20,49],[11,49]],null,white,1.2);
   arrow(27,14,0,5,white,1.48);
   arrow(27,35,0,6,white,1.42);
   arrow(21,48,-7,1,white,1.5);
   if(s.fault===(i?'lp':'hp'))path([[22,2],[32,2]],null,'#ff453b',3);
   g.restore();
  }
  if(flow){
   // Уравнительный вентиль: ось направлена к зрителю, между камерами после отсечных вентилей.
   const c=s.eq?(r.h>=r.l?hp:lp):ink;
   for(const d of [-1,1]){bore([[d*20,-14],[d*5,-14]],d<0?hp:lp,3.6)}
   g.beginPath();g.arc(0,-14,6.2,0,7);g.fillStyle=focus==='equal'?'#ffeb79':'#d5dfe8';g.fill();g.strokeStyle=ink;g.lineWidth=.8;g.stroke();
   g.beginPath();g.arc(0,-14,4.2,0,7);g.fillStyle=s.eq?'#56e4b7':'#26394e';g.fill();
   if(s.eq)path([[-6,-14],[6,-14]],null,c,3);else path([[0,-18],[0,-10]],null,white,1.6);
  }
  if(Math.abs(w)<.002)path([[-7,49],[7,49]],null,'#1ab4a3',.52);
  g.setLineDash([1.2,1.4]);path([[0,36],[0,62]],null,'#dbfff9b0',.55);g.setLineDash([]);
  membrane(boundary,'membrane');
  for(const y of [35.5,62.5])path([[-2,y],[2,y]],null,ink,2.5);
  if(Math.abs(w)>.002){
   const sign=Math.sign(w);
   arrow(-sign*7,49,sign*(6+Math.abs(center(0,w))),0,'#ffef8f',1.6);
  }
 }
 return {draw,stamp,pick,center,isolate};
})();
