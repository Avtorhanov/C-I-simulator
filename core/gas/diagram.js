// Экран прибора: холст 256 × 128 условных точек, вписан в прямоугольник x, y, w, h.
function gasOled(g,x,y,w,h,s){
 const v=GasHmi.screen(s),on=s.dual?'#ffe9a6':'#ffd23c',off='#05080b',Z=256;
 g.save();g.translate(x,y);g.scale(w/Z,h/128);g.beginPath();g.rect(0,0,Z,128);g.clip();g.fillStyle=off;g.fillRect(0,0,Z,128);
 const text=(t,px,py,size,{c=on,align='left',max=0,w=600}={})=>{g.fillStyle=c;g.textAlign=align;g.font=w+' '+size+'px system-ui,sans-serif';g.fillText(t,px,py,max||undefined)};
 const width=(t,size)=>{g.font='600 '+size+'px system-ui,sans-serif';return g.measureText(t).width};
 function wrap(t,size,max){const L=[''];for(const word of t.split(' ')){const n=L.length-1,a=L[n]?L[n]+' '+word:word;if(width(a,size)>max&&L[n])L.push(word);else L[n]=a}return L}
 const middle=(t,size,cy)=>{const L=wrap(t,size,240),k=size*1.2;L.forEach((a,i)=>text(a,128,cy+(i-(L.length-1)/2)*k+size*.35,size,{align:'center'}))};
 const lock=(px,py)=>{g.fillStyle=g.strokeStyle=on;g.fillRect(px,py,9,7);g.lineWidth=1.5;g.beginPath();g.arc(px+4.5,py,3,Math.PI,0);g.stroke()};
 const blink=s.time%1<.6||!!s.h.key;
 if(v.k==='start')middle(v.text,34,64);
 else if(v.k==='warm'){middle(v.text,21,50);g.strokeStyle=on;g.strokeRect(38,78,180,12);g.fillStyle=on;g.fillRect(41,81,174*v.p,6)}
 else if(v.k==='note')middle(v.text,19,64);
 else if(v.k==='test'){
  const n=Math.floor(v.p*5);g.fillStyle=on;
  if(n===0)g.fillRect(0,0,Z,128);
  else if(n===1)for(let i=0;i<8;i++)for(let j=0;j<4;j++){if((i+j)%2)g.fillRect(i*32,j*32,32,32)}
  else if(n===2)for(let i=0;i<Z;i+=8)g.fillRect(i,0,4,128);
  else if(n===3)for(let j=0;j<128;j+=8)g.fillRect(0,j,Z,4);
  else middle('0123456789 АБВГД',26,64);
 }else if(v.k==='main'){
  const many=v.rows.length>1,H=many?56:v.info||v.service?100:118;
  v.rows.forEach((r,i)=>{
   const y0=(v.service||v.info?14:4)+i*H,big=many?35:v.rows[0].second?40:52,value=r.lost?'—':r.over?'>100':r.v;
   text(r.gas,8,y0+(many?22:25),many?20:23);text(r.unit,248,y0+(many?22:25),many?15:18,{align:'right'});
   text(value,many?132:128,y0+(many?35:62),big,{align:'center',w:700});
   if(r.second)text(r.second.v+' '+r.second.unit,many?248:128,y0+(many?40:83),many?13:18,{align:many?'right':'center'});
   if(r.lost)text(s.dual?'НЕТ СВЯЗИ':'ОБРЫВ ДАТЧИКА',many?248:128,y0+(many?40:84),many?13:17,{align:many?'right':'center'});
   else if(r.alarm||r.over)text(r.over?'ВЫШЕ ШКАЛЫ':'ПОРОГ '+r.alarm,8,y0+(many?40:84),many?13:17);
   const yb=y0+(many?44:92);g.strokeStyle=on;g.lineWidth=1;g.strokeRect(8.5,yb,239,6);g.fillStyle=on;if(!r.lost)g.fillRect(9,yb,238*r.part,6);
   for(const m of r.marks)g.fillRect(8+239*m,yb-3,2,12);
  });
  if(v.service||v.info)text(v.service||v.info,8,12,12);
 }else if(v.k==='graph'){
  text('ГРАФИК, %',6,14,12);text('−'+60*v.sec+' с',26,125,11);text('0',248,125,11,{align:'right'});
  g.strokeStyle=on;g.lineWidth=1;g.beginPath();g.moveTo(24,18);g.lineTo(24,112);g.lineTo(250,112);g.stroke();text('100',2,26,10);text('0',12,112,10);
  v.hist.forEach((h,k)=>{g.setLineDash(k?[3,3]:[]);g.lineWidth=2;g.beginPath();let pen=false;h.forEach((a,i)=>{if(a==null){pen=false;return}const px=250-(h.length-1-i)*3.8,py=112-92*Math.min(1,a/100);pen?g.lineTo(px,py):g.moveTo(px,py);pen=true});g.stroke()});g.setLineDash([]);
 }else if(v.k==='info'){v.rows.forEach(([n,a],i)=>{const k=Math.min(24,120/v.rows.length);text(n,6,k*(i+.75),15);text(a,250,k*(i+.75),15,{align:'right'})})}
 else if(v.k==='ask'){
  if(v.live){
   v.live.forEach((l,i)=>{const y0=v.live.length>1?i*30:8;text(l.gas,6,y0+26,17);text(l.v,132,y0+28,v.live.length>1?26:34,{align:'center',w:700});text(l.unit,222,y0+26,13,{align:'right'})});
   text(v.t+' с',6,82,16);text(v.live.map(l=>l.mv).join(' / ')+' мВ',250,82,16,{align:'right'});
  }else{const L=wrap(v.text,16,212);L.forEach((a,i)=>text(a,6,18+i*19,16))}
  const n=v.opts.length,ow=(250-(n-1)*4)/n;
  v.opts.forEach((o,i)=>{const px=3+i*(ow+4),sel=i===v.i;g.fillStyle=on;if(sel)g.fillRect(px,96,ow,28);else{g.strokeStyle=on;g.lineWidth=1;g.strokeRect(px+.5,96.5,ow-1,27)}text(o,px+ow/2,115,n>2?13:16,{c:sel?off:on,align:'center',max:ow-6,w:700})});
 }else if(v.k==='edit'){
  const L=wrap(v.title,15,210);L.forEach((a,i)=>text(a,6,17+i*17,15));
  if(v.kind==='pick'){g.font='700 32px system-ui,sans-serif';if(blink)text(v.chars,128,78,32,{align:'center',w:700,max:240})}
  else{const n=v.chars.length,k=26;[...v.chars].forEach((ch,i)=>{const px=128+(i-(n-1)/2)*k;if(i!==v.pos||blink)text(ch,px,80,38,{align:'center',w:700});if(i===v.pos)g.fillRect(px-11,88,22,3)})}
  text(v.quick?'✓ принять   ✓ 2 с отмена':'✓ '+v.hold+' с сохранить   ✓ отмена',128,119,13,{align:'center',max:248});
 }else if(v.k==='list'){
  text(v.title,6,15,14,{max:v.magnet?190:244,w:700});g.fillRect(0,19,Z,1.5);
  const n=v.rows.length,first=Math.max(0,Math.min(n-5,v.i-2)),dx=v.slide*40;
  v.rows.slice(first,first+5).forEach((r,i)=>{
   const y0=22+i*21,sel=first+i===v.i,c=sel?off:on;if(sel){g.fillStyle=on;g.fillRect(0,y0,250,20)}
   const vw=r.v?Math.min(110,width(r.v,14)):0;
   text(r.n,(r.lock?20:6)+dx,y0+15,14,{c,max:244-vw-(r.lock?20:6)-(vw?8:0)});if(r.v)text(r.v,246+dx,y0+15,14,{c,align:'right',max:110});
   if(r.lock){g.save();g.fillStyle=g.strokeStyle=c;g.fillRect(6,y0+9,9,7);g.lineWidth=1.5;g.beginPath();g.arc(10.5,y0+9,3,Math.PI,0);g.stroke();g.restore()}
  });
  if(n>5){g.fillStyle=on;g.fillRect(253,22+104*first/n,3,104*5/n)}
 }
 // Ключ у магнитной зоны: значок и отсчёт секунд.
 if(v.magnet){g.fillStyle=off;g.fillRect(198,0,58,18);const c=on;g.strokeStyle=g.fillStyle=c;g.lineWidth=4;g.beginPath();g.moveTo(204,4);g.lineTo(204,9);g.arc(209,9,5,Math.PI,0,true);g.lineTo(214,4);g.stroke();for(let i=0;i<v.bars;i++)g.fillRect(223+i*6,4,3,12)}
 g.restore();
}
// Лицевая панель 768 × 768: одна и та же картинка на 3D-модели и на вкладке «Панель».
function gasFace(canvas,s,r){
 const g=canvas.getContext('2d'),dual=s.dual,dgs=s.led,pi=Math.PI;
 const text=(x,y,t,size,color)=>{g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px Arial,sans-serif';g.fillText(t,x,y)};
 const glow=(x,y,c,lit,q=14)=>{if(lit){g.fillStyle=c+'44';g.beginPath();g.arc(x,y,q*1.9,0,2*pi);g.fill()}g.fillStyle=c;g.beginPath();g.arc(x,y,q,0,2*pi);g.fill()};
 const poly=(c,pts)=>{g.fillStyle=c;g.beginPath();for(const p of pts)g.lineTo(...p);g.closePath();g.fill()};
 const line=(c,w,pts)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();for(const p of pts)g.lineTo(...p);g.stroke()};
 const lit=r.light!=='#183137',red=on=>on?'#ff4539':'#5b3036';
 const tick=(x,y,k,c)=>line(c,9*k,[[x-20*k,y],[x-5*k,y+15*k],[x+22*k,y-14*k]]);
 const arrow=(x,y,d,c)=>line(c,10,[[x,y-32],[x,y+32]])||line(c,10,[[x-20,y+12*d],[x,y+32*d],[x+20,y+12*d]]);
 g.fillStyle='#11161f';g.fillRect(0,0,768,768);
 if(dgs){
  // Без экрана: кольцо из восьми красных светодиодов, «Статус» и три зоны ключа.
  g.lineWidth=74;g.strokeStyle='#8c969e';g.beginPath();g.arc(384,372,196,0,2*pi);g.stroke();
  g.lineWidth=3;g.strokeStyle='#5c666e';for(const q of [159,233]){g.beginPath();g.arc(384,372,q,0,2*pi);g.stroke()}
  r.leds.forEach((on,i)=>{const a=pi/8+i*pi/4;glow(384+196*Math.sin(a),372-196*Math.cos(a),red(on),on,19)});
  g.fillStyle='#ffe11a';for(const [x,y] of [[384,84],[168,628],[600,628]]){g.beginPath();g.arc(x,y,58,0,2*pi);g.fill()}
  tick(384,84,1.2,'#11161f');arrow(168,628,1,'#11161f');arrow(600,628,-1,'#11161f');
  text(384,345,'ДГС',58,'#eef3f6');text(384,400,'ЭРИС-210',34,'#eef3f6');
  glow(448,448,r.light,lit,17);text(368,459,'Статус',27,'#c9d4db');
  g.fillStyle='#1c5fa8';g.beginPath();g.roundRect(268,650,232,66,10);g.fill();text(384,695,'CH₄ · IR',34,'#fff');
  return;
 }
 g.fillStyle='#000';g.beginPath();g.roundRect(76,196,616,316,8);g.fill();gasOled(g,84,204,600,300,s);
 if(dual){
  poly('#ffe11a',[[262,36],[506,36],[590,184],[178,184]]);g.fillStyle='#1b2128';g.beginPath();g.roundRect(262,58,244,42,21);g.fill();
  r.leds.forEach((on,i)=>glow(316+i*68,79,red(on),on,13));tick(384,146,1.25,'#11161f');
  poly('#ffe11a',[[96,540],[250,540],[322,712],[200,678]]);poly('#ffe11a',[[672,540],[518,540],[446,712],[568,678]]);
  arrow(220,612,1,'#11161f');arrow(548,612,-1,'#11161f');
  text(384,590,'Advant 2',40,'#ffe11a');glow(384,640,r.light,lit,17);text(384,694,'Статус',24,'#ffe11a');
 }else{
  const c='#dcf2ff';
  r.leds.forEach((on,i)=>glow(308+i*76,48,red(on),on,14));
  g.fillStyle='#26323d';g.beginPath();g.roundRect(292,78,184,30,15);g.fill();g.fillStyle=lit?r.light:'#39454f';g.beginPath();g.roundRect(300,83,168,20,10);g.fill();
  tick(384,152,1.4,c);text(462,166,'1',38,c);
  arrow(196,604,1,c);text(246,620,'2',38,c);arrow(572,604,-1,c);text(522,620,'3',38,c);
  text(384,604,'АТОМ',50,c);text(384,650,'IR',30,'#8fb0c4');
 }
}
function gasDiagram(canvas,s,r,labels){
 const g=canvas.getContext('2d'),dual=s.dual,style=getComputedStyle(canvas);
 const color=k=>style.getPropertyValue('--'+k).trim();
 const ink=color('ink'),line=color('muted'),signal=color('fluid'),primary=s.id==='atom'?'#378dd7':'#f9be27',metal='#adbecd',black='#0a1e2d';
 const drawSize=Math.min(canvas.clientWidth/416,canvas.clientHeight/400);
 const w=Math.round(canvas.clientWidth*2),h=Math.round(canvas.clientHeight*2);
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);
 g.translate(w/2,h/2);g.scale(drawSize*2,drawSize*2);g.translate(-208,-200);
 function box(x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
 function text(x,y,t,k=ink,size=14,align='center'){g.font='600 '+size+'px system-ui';g.fillStyle=k;g.textAlign=align;g.fillText(t,x,y)}
 function path(points,c,width=2){g.strokeStyle=c;g.lineWidth=width;g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.stroke()}
 function label(x,y,t,x2,y2){
  if(!labels)return;
  const left=x<200;
  path([[x2,y2],[left?111:306,y],[x,y]],line,1.3);
  text(x,y-6,t,ink,13,left?'left':'right');
 }
 box(110,56,196,42,6,primary);box(113,64,190,26,4,black);
 box(174,158,68,dual?83:100,7,primary);box(184,167,48,107,3,black);
 box(126,21,164,166,68,primary);box(136,31,144,146,60,black);
 box(148,68,120,75,8,'#114c4a');
 box(156,74,104,63,5,'#04181e');
 box(160,148,96,10,3,metal);
 box(176,48,64,9,4,r.light);
 label(8,41,'Корпус',146,57);label(408,51,'Статус',240,52);
 label(8,154,'Электроника',160,153);label(408,148,s.led?'Светодиоды':'OLED',260,130);
 const y0=dual?258:238;
 if(dual){
  box(149,219,118,52,7,metal);box(147,264,122,82,12,'#63798d');box(156,247,104,89,6,black);
  box(166,341,84,12,4,metal);
  for(let i=0;i<5;i++)box(171+16*i,340,9,14,3,black);
  label(408,231,'Модуль',267,231);label(408,348,'Насадка',264,338);
 }else{
  box(166,227,84,81,8,metal);box(176,227,64,68,4,black);
  for(let i=0;i<12;i++)box(180+5*i,296,2,12,0,black);
  label(408,303,'Фильтр',251,301);
 }
 s.channels.forEach((c,i)=>{
  const o=r.results[i],x=dual?184+48*i:208,k=o.lost?color('alarm'):i?color('wire'):signal;
  const y=dual?97+i*26:114;
  text(208,y,c.gas+'  '+(o.lost?'×':o.off||o.warm?'—':o.over?'>100':c.pv.toFixed(1)),k,dual?16:18);
  const x1=dual?198+20*i:208;
  path([[x,y0],[x,dual?232:228],[x1,210],[x1,158]],k,4);
  if(o.lost){box(x1-4,188,8,15,0,black);text(x1,202,'×',k,19)}
  else path([[x1-5,181],[x1,173],[x1+5,181]],k,3);
  box(x-20,y0,40,47,5,metal);box(x-17,y0+10,34,25,3,black);text(x,y0+28,i?'EC':'IR',k,16);
  for(let n=0;n<3;n++){
   const height=dual?337:350;
   const offset=(s.time*18+n*13)%39;
   const cx=x+(n-1)*11;
   if(c.input>0&&!s.paused)box(cx-2,height-offset+(dual?10:0),4,5,2,k);
  }
  if(c.input>0&&!s.paused)path([[x-6,dual?322:326],[x,dual?314:318],[x+6,dual?322:326]],k,2);
 });
 label(8,dual?286:265,'Сенсор',dual?164:188,y0+22);
 label(8,214,'Сигнал',dual?198:208,203);
 path([[265,106],[318,106]],signal,3);
 text(409,111,r.results[s.chosen].current.toFixed(2).replace('.',',')+' мА',signal,16,'right');
 text(208,384,'Диффузия газа',line,15);
}
