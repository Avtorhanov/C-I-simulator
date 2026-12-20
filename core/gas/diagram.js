function gasFace(canvas,s,r){
 const g=canvas.getContext('2d'),dual=s.dual;
 const text=(x,y,t,size,color)=>{g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px Arial,sans-serif';g.fillText(t,x,y)};
 const dot=(x,y,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,16,0,Math.PI*2);g.fill()};
 const accent=dual?'#e7dc38':'#dcf2ff';
 g.fillStyle='#11161f';g.fillRect(0,0,768,768);
 g.fillStyle='#060b10';g.fillRect(60,200,648,365);
 text(384,100,dual?'ЭРИС':'АТОМ',51,accent);
 for(const x of [308,384,460])dot(x,138,!dual&&x===384?r.light:r.flash&&(!r.lost||x!==384)?'#ff4539':'#493436');
 text(384,193,dual?'▼':'STATUS',26,accent);
 s.channels.forEach((c,i)=>{
  const o=r.results[i],y=dual?304+i*155:412;
  const col=o.lost||o.over?'#ffcd32':o.alarm?'#ff6655':'#e0fffa';
  text(199,y,c.gas,49,'white');
  text(408,y,o.lost?'—':o.over?'>100':c.pv.toFixed(1),dual?76:98,col);
  text(589,y,c.unit,31,'#c7e4f8');
  g.fillStyle='#26303a';g.fillRect(117,y+28,534,14);
  g.fillStyle=col;if(!o.lost)g.fillRect(117,y+28,534*Math.min(1,c.pv/100),14);
  for(const p of [c.p1,c.p2]){g.fillStyle='#ffae3c';g.fillRect(117+5.34*p,y+19,5,32)}
 });
 if(!dual)text(384,284,r.results[0].status,38,accent);
 text(384,630,dual?'Advant 2':'IR',54,accent);
 text(181,613,'↓',59,accent);text(587,613,'↑',59,accent);
 if(dual)dot(384,694,r.light);else text(384,674,'↵',46,accent);
}
function gasDiagram(canvas,s,r,labels){
 const g=canvas.getContext('2d'),dual=s.dual,style=getComputedStyle(canvas);
 const color=k=>style.getPropertyValue('--'+k).trim();
 const ink=color('ink'),line=color('muted'),signal=color('fluid'),primary=dual?'#f9be27':'#378dd7',metal='#adbecd',black='#0a1e2d';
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
 label(8,154,'Электроника',160,153);label(408,148,'OLED',260,130);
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
  text(208,y,c.gas+'  '+(o.lost?'×':o.over?'>100':c.pv.toFixed(1)),k,dual?16:18);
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
