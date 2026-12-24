function drawPneumatic(el,id,s,labels=true){
 const I='var(--ink)',M='var(--muted)',A='var(--air)',B='var(--bg)',C='var(--fluid)',D='var(--line)',Y='var(--wire)',YY=Y,R='var(--alarm)',S='url(#steel)',G='url(#gold)',H='url(#hatch)',P='var(--panel)';
 const f=(v,d=1)=>Number(v).toFixed(d).replace('.',','),b=v=>f(v,2)+' бар',n=Math.min(1,Math.sqrt(Math.abs(s.q||0)/2)),flow=Math.abs(s.q)>.012,fill=s.q>.012,vent=s.q<-.012,x=s.x,p=s.p,r=s.o,off=-s.t*92;
 let a='<defs><linearGradient id="bore" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1c2b3d"/><stop offset=".5" stop-color="#46596e"/><stop offset="1" stop-color="#1c2b3d"/></linearGradient><linearGradient id="steel"><stop stop-color="#637993"/><stop offset=".26" stop-color="#dce8f3"/><stop offset=".56" stop-color="#94a7b9"/><stop offset="1" stop-color="#51677f"/></linearGradient><linearGradient id="gold"><stop stop-color="#bc7128"/><stop offset=".34" stop-color="#ffe29a"/><stop offset="1" stop-color="#ce862f"/></linearGradient><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><rect width="7" height="7" fill="#6c8298"/><path d="M0 0V7" stroke="#bfd3e4" stroke-width="2"/></pattern></defs>';
 function path(d,c,w=2,f='none',attr=''){a+='<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="'+f+'" stroke-linecap="round" stroke-linejoin="round" '+attr+'/>'}
 function rect(x,y,w,h,c,rad=4,st='none'){a+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rad+'" fill="'+c+'" stroke="'+st+'" stroke-width="1.6"/>'}
 function cir(x,y,r,c,st='none'){a+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+st+'" stroke-width="2"/>'}
 function text(x,y,t,c=I,size=17,anchor='middle'){a+='<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" style="font:650 '+size+'px system-ui;fill:'+c+';stroke:none">'+t+'</text>'}
 function call(x,y,tx,ty,t,c=M){if(!labels)return;const left=x<220;path('M'+x+' '+(y+6)+'H'+(left?x+43:x-43)+'L'+tx+' '+ty,c,1.3);cir(tx,ty,3,c);text(x,y,t,c,15,left?'start':'end')}
 function streak(d,c,w=3,sign=1,shift=0){
  if(s.paused||!w)return;
  path(d,c,w,'none','data-tracer="" stroke-dasharray="11 24" stroke-dashoffset="'+((off*sign+shift)%35)+'"')
 }
 function pipe(d,c,v,w=10,sign=1){
  if(id==='chain'){path(d,D,w*.68);if(v)streak(d,c,3.8,sign);return}
  // Просвет трубы и подкраска по давлению в ней; сброс не подкрашиваем.
  const bar={[A]:s.supply,[C]:p,[Y]:s.cmd}[c]||0;
  path(d,'var(--hole)',w+3);if(bar>.05)path(d,c,w-1,'none','opacity="'+(.14+.34*Math.min(1,bar/6)).toFixed(2)+'"');
  if(v)streak(d,c,Math.min(3.6,w*.49),sign)
 }
 function spring(x,y,z,w=24,k=6){let d='M'+x+' '+y;for(let i=0;i<k*2;i++)d+='L'+(x+(i%2?1:-1)*w)+' '+(y+(z-y)*(i+.5)/(2*k));d+='L'+x+' '+z;path(d,B,8);path(d,G,5)}
 function arrow(x,y,ang,c){if(s.paused)return;path('M-7 -6L1 0L-7 6',c,3,'none','transform="translate('+x+' '+y+') rotate('+ang+')"')}
 function node(x,y,w,t,v,c,to){a+='<g data-stand="'+to+'">';rect(x,y,w,59,P,10,c);text(x+w/2,y+22,t,M,15);text(x+w/2,y+46,v,c,16);a+='</g>'}
 function pressure(x,y,w,h,v,c){rect(x,y,w,h,B);a+='<g opacity="'+(.1+.45*Math.min(1,v/6))+'">';rect(x,y,w,h,c);a+='</g>'}
 if(id==='fr'){
  const d=fill?6+8*n:vent?-10*n:0,h=39+s.cmd*3;
  rect(156,27,128,121,H,21);rect(168,36,104,101,B,16);
  rect(146,215,148,136,H,27);pressure(158,220,124,119,s.supply,A);
  rect(211,342,18,26,S);rect(205,357,30,7,G);
  rect(123,135,194,101,H,7);pressure(138,147,164,50,p,C);
  rect(138,208,164,19,B);rect(158,218,124,30,B);
  rect(189,238,62,76,G,6);rect(204,238,32,63,B);rect(187,307,66,8,S);
  for(let i=0;i<9;i++)path('M190 '+(242+i*7)+'h12m36 0h12','#784b24',2);
  pipe('M22 218H170V279H220V237',A,fill,11);
  pipe('M223 185H416',C,fill||s.load&&p>.005,15);if(fill||s.load&&p>.005)arrow(415,185,0,C);if(fill)arrow(99,218,0,A);
  rect(208,192,24,24,B);rect(139,193,65,14,S);rect(236,193,65,14,S);
  rect(209,8+s.cmd*3,22,32,S);rect(191,h-6,58,8,S);
  spring(220,h+3,126+d,30,5);path('M137 136Q165 136 181 '+(136+d)+'H259Q275 136 303 136',B,12);
  path('M137 136Q165 136 181 '+(136+d)+'H259Q275 136 303 136',C,6);
  rect(187,125+d,66,8,S);rect(216,139+Math.max(0,d),8,71,S);
  rect(200,206+Math.max(0,d),40,10,G,3);
  if(fill)streak('M220 237H247V'+(206+d/2)+'H229V185',C,2.7);
  if(vent){pipe('M205 176V135H176V108H113',R,true,7);arrow(113,108,180,R)}
  text(56,196,'IN',A);text(382,164,'OUT',C);text(58,248,b(s.supply),A,16);text(383,215,b(p),C,16);
  call(9,43,196,74,'Пружина',Y);call(430,100,262,135+d,'Мембрана',C);
  call(430,263,233,208+Math.max(0,d),'Седло');call(12,317,195,289,'5 мкм',Y);call(426,351,231,359,'Дренаж');
  text(339,35,f(s.cmd)+' бар',Y,17)
 }else if(id==='booster'){
  const d=fill?7+8*n:vent?-7-8*n:0,h=Math.max(d,0),by=Math.abs(s.qBy)>.01;
  // Open middle gallery leads to EXH. A hollow plunger closes on the poppet.
  rect(96,65,246,245,H,24);rect(108,77,222,221,B,14);
  pressure(108,77,222,27,s.cmd,Y);pressure(108,149,222,79,p,C);pressure(108,241,222,55,s.supply,A);
  pipe('M220 19V90',Y,by,13,s.qBy<0?-1:1);text(246,35,'SIG  '+b(s.cmd),Y,16,'start');
  pipe('M22 273H173Q193 273 192 252',A,fill,14);
  pipe('M262 187H421',C,flow||by,15,s.qBy+s.q<0?-1:1);
  text(45,248,'SUP',A);text(46,302,b(s.supply),A,15);text(387,163,'OUT',C);text(390,217,b(p),C,15);
  rect(108,228,92,13,H,1);rect(240,228,90,13,H,1);
  path('M107 146Q131 146 157 '+(146+d)+'H283Q300 146 331 146',C,6);
  path('M107 102Q131 102 157 '+(102+d)+'H283Q300 102 331 102',Y,6);
  for(const t of [-1,1]){
   rect(t<0?152:225,138+d,63,7,S,2);
   rect(t<0?204:225,140+d,11,54,S,1);rect(t<0?197:225,190+d,18,8,G,2);
  }
  rect(155,105+d,130,7,S);
  spring(220,251+h,296,14,4);rect(216,204+h,8,40,S,2);
  rect(192,241+h,56,10,G,3);rect(196,198+h,48,9,G,3);
  const y=123+d;
  pipe('M220 '+y+'H144Q132 '+y+' 124 124H24',R,vent,8);
  if(vent){
    streak('M262 187H252V'+(198+d/2)+'H220V'+y,R,3);arrow(24,124,180,R);
  }
  if(fill){
   streak('M192 252V'+(241+h/2)+'H232V217Q256 214 262 187',A,3);arrow(421,187,0,C);
  }
  // Needle bypass on the far side of the diaphragms.
  pipe('M220 88H363V187',Y,by,6,s.qBy<0?-1:1);
  path('M354 114L372 128V114L354 128Z',Y,2,B);
  call(426,69,364,119,'Байпас',Y);call(13,54,165,102+d,'Мембраны');
  call(426,334,240,246+h,'Впуск',A);text(47,104,'EXH',vent?R:M);
  text(220,363,'Δp  '+f(s.cmd-p,2)+' бар',I,16);
 }else if(id==='sov'){
  // ESV-31: сердечник открывает сопло, пилотный воздух двигает поршень с золотником. Состав — по РЭ, пропорции условные.
  const X=v=>22+(v+52)*2.18,Y=v=>196-v*2.3,on=s.pass,d=on?-10:0,pull=s.pull??on,k=pull?3:0,hot=s.pull??(s.cmd&&s.fault==='ok'),out=!!s.apart?.plug;
  const slot=(x1,x2,y1,y2,c,rad=0)=>rect(X(x1),Y(y2),(x2-x1)*2.18,(y2-y1)*2.3,c,rad);
  slot(-51,-42,-21,21,S,3);slot(-42,42,-22,22,H,3);slot(42,58,-22,22,H,3);slot(58,110,-22,22,H,5);slot(107,116,-24,24,S,3);
  // Каналы: P и R сверху, A снизу
  slot(-20.5,-13.5,8,24,B);slot(13.5,20.5,8,24,B);slot(-3.5,3.5,-24,-8,B);
  slot(-46,42,-8,8,B);slot(-21,-10,-12,12,B);slot(10,21,-12,12,B);slot(-3.5,3.5,-12,12,B);slot(30.5,52,-13,13,B);
  const tint=(x1,x2,y1,y2,c,v)=>{a+='<g opacity="'+(.12+.42*Math.min(1,v/6)).toFixed(2)+'">';slot(x1,x2,y1,y2,c);a+='</g>'};
  tint(-21,-10,-12,12,A,s.supply);tint(-20.5,-13.5,12,24,A,s.supply);tint(-3.5,3.5,-24,-8,C,p);
  tint(on?-14:-4,on?4:14,-8,8,C,p);tint(-3.5,3.5,8,12,C,p);
  pipe('M'+X(-17)+' 82V'+Y(24),A,fill,14);pipe('M'+X(17)+' 104V'+Y(24),R,vent,14);pipe('M'+X(0)+' '+Y(-24)+'V318H418',C,flow,14,vent?-1:1);
  // Пилотная линия от P к соплу и к поршню
  const pl='M'+X(-17)+' '+Y(-11)+'V'+Y(-17)+'H'+X(54)+'V'+Y(0)+'H'+X(60),man=on&&!pull;
  path(pl,'var(--hole)',7);path(pl,A,4,'none','opacity=".45"');if(pull)streak(pl,A,2.6);
  // Ручной дублёр ведёт воздух к поршню мимо сопла
  if(man){const w='M'+X(-17)+' '+Y(-11)+'V'+Y(-17)+'H'+X(49)+'V'+Y(-11);path('M'+X(49)+' '+Y(-17)+'V'+Y(-11),'var(--hole)',7);streak(w,A,2.6)}
  if(on){tint(37,52,-13,13,A,s.supply);if(pull)streak('M'+X(60)+' '+Y(0)+'V'+Y(8)+'H'+X(50),A,2.6)}
  // Золотник с поршнем, возвратная пружина
  a+='<g transform="translate('+(X(-49)+1)+' '+Y(0)+') rotate(-90)">';spring(0,0,X(-28+d)-X(-49)-1,12,on?4:5);a+='</g>';
  slot(-28+d,42+d,-3.6,3.6,S,1);for(const [x1,x2] of [[-28,-22.4],[-9.6,-4.4],[14.4,19.6]])slot(x1+d,x2+d,-7.8,7.8,S,2);
  slot(42+d,47+d,-12.6,12.6,S,2);for(const [x,q] of [[-26,8.2],[-7,8.2],[17,8.2],[44.5,13.2]])for(const u of [-1,1])rect(X(x+d)-3,Y(u*q)-(u>0?0:4),6,4,'#11161a',1.5);
  if(fill)streak('M'+X(-17)+' '+Y(24)+'V'+Y(9)+'Q'+X(-15)+' '+Y(5.6)+' '+X(-9)+' '+Y(5.6)+'H'+X(1)+'V'+Y(-24),C,3);
  if(vent)streak('M'+X(-1)+' '+Y(-24)+'V'+Y(5.6)+'H'+X(9)+'Q'+X(16)+' '+Y(5.6)+' '+X(17)+' '+Y(12)+'V'+Y(24),R,3);
  // Катушка, сопло и сердечник
  slot(59.5,104,-7.4,7.4,B);
  for(const u of [-1,1]){slot(66,104,u>0?8.6:-19,u>0?19:-8.6,'#e9edf0',2);for(let i=0;i<9;i++)for(let j=0;j<3;j++)cir(X(69.6+i*3.8),Y(u*(11+j*2.9)),2.9,s.cmd&&s.fault==='fail'?R:hot?'#ffb35c':G)}
  slot(55,60,-2.6,2.6,G,1);slot(92,112,-7,7,S,2);slot(91,112,-1.2,1.2,B);
  // Сердечник сквозной: пружина внутри разжимает два уплотнения, наружная прижимает бурт к соплу
  for(const u of [-1,1]){slot(61+k,88+k,u>0?3.4:-6,u>0?6:-3.4,S,1);slot(61+k,63+k,u>0?5:-8.4,u>0?8.4:-5,S,1);slot(69.6,71.4,u>0?6.6:-8.6,u>0?8.6:-6.6,S)}
  slot(60.2+k,67+k,-3,3,'#11161a',1);slot(81+Math.min(2,k),89+Math.min(2,k),-2.7,2.7,'#c9a24a',1);
  for(const u of [-1,1]){a+='<g transform="translate('+X(63+k)+' '+Y(u*7.4)+') rotate(-90)">';spring(0,0,X(69.6)-X(63+k),2.6,3);a+='</g>'}
  a+='<g transform="translate('+X(67+k)+' '+Y(0)+') rotate(-90)">';spring(0,0,X(81+Math.min(2,k))-X(67+k),5,5);a+='</g>';
  // Клеммная коробка и выводы катушки
  slot(74,96,22,46,H,4);slot(77,93,25,43,B,2);slot(78,92,28,35,'#2a7f4c',2);
  for(const [x,c] of [[82,'#d3382c'],[88,'#262b33']]){path('M'+X(x)+' '+Y(28)+'V'+(out?Y(24.6):Y(18)),c,2.6);if(out)path('M'+X(x)+' '+Y(20.6)+'V'+Y(18),c,2.6);cir(X(x),Y(31.5),3.4,S)}
  slot(80,90,out?23.6:21.4,out?25.6:23.4,'#e9edf0',1);slot(79.4,90.6,19.4,21.4,'#11161a',1);
  text(X(-17),70,'P · 1',A);text(X(17),92,'R · 3',on?M:R);text(330,350,'A · 2 · '+b(p),C,16);
  text(X(85),80,s.cmd+' В DC',s.cmd?YY:M,17);text(58,350,on?'P → A':'A → R',on?C:R,24);
  if(vent)arrow(X(17),108,-90,R);if(flow)arrow(fill?412:X(0)+60,318,fill?0:180,C);
  call(9,112,X(-38),Y(5),'Пружина');call(9,292,X(d),Y(-3),'Золотник',YY);call(430,278,X(73+k),Y(-4),'Сердечник',YY);call(430,40,X(90),Y(14),'Катушка',YY);
  call(176,38,X(44.5+d),Y(9),'Поршень');
 }else if(id==='asd'){
  node(10,36,108,'Петля',f(s.cmd,2)+' мА',Y);
  node(166,36,110,'Задание',f(100*s.target)+' %',Y);
  node(321,36,109,'Ошибка',f((s.target-x)*100)+' %',Math.abs(s.target-x)>.01?Y:C);
  for(let z of [120,277]){path('M'+z+' 65h40',Y,2);if(flow)arrow(z+39,65,0,Y)}
  path('M376 96V127H240',Y,2);if(flow)arrow(244,127,180,Y);
  rect(138,110,101,110,H,9);rect(147,118,83,93,B);
  for(let i=0;i<8;i++)rect(153,131+i*7,28,5,G);
  let d=10*Math.tanh(s.q);
  path('M167 123L201 '+(156+d)+'V192',S,8);cir(167,123,6,Y);rect(191,181+d,21,10,G);
  pipe('M24 202H190',A,fill,13);pipe('M218 202H375V265',C,flow,13,vent?-1:1);if(fill)streak('M190 202H220',C,3);
  text(84,181,'SUP '+f(s.supply),A,15);text(313,181,'OUT '+b(p),C,16);
  if(vent)pipe('M218 202V223H160',R,true,7);
  text(82,138,'I/P',Y,20);if(labels)text(307,151,'Пилот',M,15);
  rect(61,235,356,79,H,12);rect(72,246,334,57,B,7);
  const z=320-143*x;pressure(z,246,406-z,57,p,C);rect(z-10,245,21,59,S);
  pipe('M375 240V263',C,flow,13,vent?-1:1);
  a+='<g transform="translate(78 274) rotate(-90)">';spring(0,0,z-90,17,7);a+='</g>';
  rect(21,270,z-20,8,S);cir(40,274,10,G);
  path('M40 264V227H10V106H306V77',M,1.7);if(flow){streak('M40 264V227H10V106H306V77',C,2.7);arrow(306,77,-90,C)}
  text(220,351,'Обратная связь   PV '+f(x*100)+' %',C,20);
 }else if(id==='chain'){
  const sv=(v)=>v.pass?'P → A':'A → R';
  pipe('M118 49H163',A,r.qRelay>.02,8);pipe('M270 49H350V91',C,Math.abs(r.q1)>.01,8,r.q1<0?-1:1);
  pipe('M371 148V181',C,Math.abs(r.q2-r.ex1)>.01,8,r.q2-r.ex1<0?-1:1);
  pipe('M316 211H218V245',Y,Math.abs(r.q2-r.ex2)>.01,8,r.q2-r.ex2<0?-1:1);
  pipe('M65 78V273H155',A,r.qB>.02,9);pipe('M271 273H369V315',C,Math.abs(r.qB+r.qBy)>.01,10,r.qB<0?-1:1);
  node(9,18,110,'ФР',b(r.pSup),A,'fr');node(160,18,112,'PG · ASD',b(r.pPos),C,'pos');
  node(312,90,119,'ESV · РСУ',sv(r.sovR),r.sovR.pass?C:R,'sovR');node(312,181,119,'ESV · ПАЗ',sv(r.sovP),r.sovP.pass?C:R,'sovP');
  node(151,245,129,'AVB · OUT',b(r.pAct),C,'booster');node(310,313,121,'Привод',f(r.deg)+'°',C,'act');
  text(207,121,'После РСУ',M,15);text(207,143,b(r.pMid));text(213,190,'SIG '+b(r.pSig),Y);
  if(r.qB<-.01)pipe('M212 308V354H170',R,true,8);
  text(72,344,r.diOpen?'ОТКР':r.diClosed?'ЗАКР':'ХОД',C);
  text(77,169,'SUP',A,15,'start');text(373,50,f(r.i)+' мА',Y)
 }else if(id==='lsb'){
  for(let j=0;j<3;j++){const v=r.sensors[j],y=65+j*118;cir(113,y,50,S);cir(113,y,40,B);const u=(r.deg-[0,90,0][j])*Math.PI/180;path('M113 '+y+'l'+(40*Math.cos(u))+' '+(40*Math.sin(u)),Y,14);
  rect(173,y-14,70,28,v.fault?R:v.di?C:M);text(331,y-4,['ЗАКР','ОТКР','№ 3'][j]);text(331,y+21,f(v.i)+' мА',v.fault?R:C)}
 }else {
  const globe=id==='plug'||id==='angle',ball=id==='ball',u=id==='angle'?s.angle.x:x,
   t=(1-u)*Math.PI/2,deg=u*90,gap=76-128*Math.sin(t/2),rot=t*180/Math.PI;
  const running=!s.paused&&(globe?u>.002:ball?gap>.1:u>.012);
  const caption=(title,yy)=>{text(220,yy,title,M,16);if(running){arrow(54,globe?245:201,0,C);arrow(411,globe?186:201,0,C)}};
  function flange(x,y,sign){
    for(const k of [-1,1]){
     rect(x-12,y+(k<0?-86:53),24,33,S,3);
     path('M'+x+' '+(y+53*k)+'v'+(33*k),B,2);
     rect(x-19,y+k*73-3,38,6,'#71889b',1);
     for(const j of [-1,1])rect(x+j*16-3,y+73*k-6,7,12,S,1)
    }
  }
  if(globe){
    const y=219-u*54;
    path('M12 152H125Q149 104 178 101V80H262V101Q294 107 315 152H428V279H315C286 341 155 341 125 279H12Z',M,1,H);
    path('M9 164H134C158 106 185 115 205 115V72H235V115C265 116 280 118 306 164H431V267H306C280 327 161 327 134 267H9Z',B,0,B);
    // Среда: полость под седлом под давлением, над седлом — по мере открытия.
    const wet=(d,o)=>path(d,'none',0,C,'opacity="'+o.toFixed(2)+'"');
    wet('M9 164H134L151 140V223H290V287L272 303C235 322 160 315 134 267H9Z',.24);
    wet('M151 140C163 121 189 115 205 115H235C265 116 280 118 306 164H431V267H306L290 287V223H151Z',.04+.2*Math.min(1,Math.max(0,u)));
    for(const xx of [78,362])flange(xx,215);
    path('M151 130V223H186M254 223H290V287',M,12);
    rect(181,219,16,15,G,1);rect(243,219,16,15,G,1);
    rect(211,20,18,y-38,S);rect(177,77,86,10,S,2);rect(177,91,86,9,S,2);
    path('M184 '+y+'v-10l26 -14h20l26 14v10Z',M,1,S);
    if(running)for(let j=-1;j<2;j++){
     const g=219-(219-y)*(.5+j*.23);
     streak('M16 '+(245+j*10)+'H169Q'+(220+j*9)+' '+(245+j*10)+' '+(220+j*9)+' '+(235+j*3)+'V'+g+'H238Q255 '+g+' 274 '+(186+j*11)+'H424',C,Math.min(3.2,u*19),1,j*10);
    }
    call(18,44,220,53,'Шток');call(419,52,237,y-14,'Плунжер',Y);call(420,311,251,226,'Седло',Y);
    caption(id==='angle'?'Сечение по оси седла   ·   '+f(u*100)+' %':'Ход плунжера   ·   '+f(u*30)+' мм',363);
  }else{
    // Single closed wall; the trunnion and fasteners stay outside the wet section.
    if(ball){
    path('M12 137H128Q162 90 220 90T312 137H428V265H312Q278 312 220 312T128 265H12Z',M,1,H);
    cir(220,201,97,B);rect(10,148,420,106,B,0);
    }else{
     path('M12 137H133V123H307V137H428V265H307V279H133V265H12Z',M,1,H);
     rect(10,148,420,106,B,0);
    }
    // Среда: до затвора труба под давлением всегда, после — по мере открытия.
    const open=Math.max(0,Math.min(1,ball?gap/76:u)),wet=(d,o)=>path(d,'none',0,C,'opacity="'+o.toFixed(2)+'"');
    if(ball){wet('M10 148H137V254H10Z',.24);wet('M303 148H430V254H303Z',.04+.2*open)}
    else{const e=52*Math.cos(t),h=52*Math.sin(t);wet('M10 148H'+(220-e)+'V'+(201-h)+'L'+(220+e)+' '+(201+h)+'V254H10Z',.24);wet('M'+(220-e)+' 148H430V254H'+(220+e)+'V'+(201+h)+'L'+(220-e)+' '+(201-h)+'Z',.04+.2*open)}
    for(const xx of [81,359])flange(xx,201);
    if(ball){
     const Rb=89,W=Rb*76/128,dx=Math.sqrt(Rb*Rb-W*W);
     for(const k of [-1,1]){
      rect(220+(k<0?-94:71),134,23,14,G,2);rect(220+(k<0?-94:71),254,23,14,G,2);
     }
     a+='<g transform="translate(220 201) rotate('+rot+')">';
     // Шар цельный: дальняя стенка канала видна за средой и связывает обе «щеки».
     cir(0,0,Rb,S);
     path('M-'+dx+' -'+W+'H'+dx+'A89 89 0 0 1 '+dx+' '+W+'H-'+dx+'A89 89 0 0 1 -'+dx+' -'+W+'Z','none',0,'url(#bore)');
     path('M-'+dx+' -'+W+'H'+dx+'M-'+dx+' '+W+'H'+dx,'#536479',2);
     for(const k of [-1,1])path('M'+k*dx+' -'+W+'Q'+k*(dx-13)+' 0 '+k*dx+' '+W,'#9db2c6',1.4,'none','opacity=".55"');
     path('M-'+dx+' -'+W+'H'+dx+'A89 89 0 0 1 '+dx+' '+W+'H-'+dx+'A89 89 0 0 1 -'+dx+' -'+W+'Z','none',0,C,'opacity="'+(running?.16:.08)+'"');
     cir(0,0,Rb,'none','#c2d3e2');
     a+='</g>';
     if(running){
      const zz=Rb*Math.sin(t/2),ww=Rb*Math.cos(t/2),span=Math.min(W-zz,W);
      for(let j=-2;j<=2;j++){
       const lane=201+j*20,inlet=201-zz+j*span*.4,outlet=201+zz+j*span*.4;
       streak('M15 '+lane+'H70C104 '+lane+' 115 '+inlet+' '+(220-ww)+' '+inlet+'L'+(220+ww)+' '+outlet+'C328 '+outlet+' 337 '+lane+' 377 '+lane+'H425',C,Math.min(3.2,span*.36),1,j*13);
      }
     }
     call(16,54,220+71*Math.sin(t),201-71*Math.cos(t),'Шар',Y);
     call(423,54,301,141,'Седло',Y);
    }else{
     rect(136,136,168,12,S,2);rect(136,254,168,12,S,2);
     const z=Math.cos(t)*52,tip=Math.sin(t)*52;
     if(running)for(const k of [-1,1])for(const j of [0,1]){
       const slot=Math.max(0,53-tip),dy=k*(tip+slot*(.32+.38*j)),lane=201+k*(14+25*j),X=220+k*z;
       streak('M14 '+lane+'H113C'+(X-50)+' '+lane+' '+(X-34)+' '+(201+dy)+' '+X+' '+(201+dy)+'S'+(X+70)+' '+lane+' '+(X+100)+' '+lane+'H425',C,Math.min(3.2,slot*.3),1,k*8+j*15);
     }
     a+='<g transform="translate(220 201) rotate('+rot+')">';
     path('M-53 0Q-25 -14 0 -12Q25 -14 53 0Q25 14 0 12Q-25 14 -53 0',M,1,G);
     cir(0,0,13,S);cir(0,0,5,B);a+='</g>';
     call(16,54,220-z*.66,201-tip*.66,'Диск',Y);call(423,54,279,138,'Седло');
    }
    caption('Вид сверху   ·   '+f(deg)+'°',360)
  }
 }
 if(el._draw!==a){el.innerHTML=a;el._draw=a}
}
