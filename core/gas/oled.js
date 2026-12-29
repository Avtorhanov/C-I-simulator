// Экран и лицевые панели газоанализаторов. Расположение надписей — РЭ АТОМ v1.7, рис. 34–37 и разд. 13–14,
// панель ДГС ЭРИС-210 — РЭ v8.6, рис. 6. Нарисовано заново, без логотипов.
// OLED: матрица 128 × 64 точки, знак 5 × 7. Строка шрифта — семь рядов по пять бит, ряд = цифра 0…V (основание 32).
const GasFont=(()=>{
 const g={};const set=t=>t.trim().split(/\s+/).forEach(x=>{const [c,r]=[[...x][0],[...x].slice(1).join('')];g[c]=[...r].map(q=>parseInt(q,32))});
 set(`АEHHVHHH БVGGUHHU ВUHHUHHU ГVGGGGGG Д6AAAIVH ЕVGGUGGV ЖLLE4ELL ЗEH161HE ИHHJLPHH ЙLHJLPHH КHIKOKIH ЛF99999H МHRLLHHH НHHHVHHH ОEHHHHHE
 ПVHHHHHH РUHHUGGG СEHGGGHE ТV444444 УHHHF1HE Ф4ELLLE4 ХHHA4AHH ЦIIIIIV1 ЧHHHF111 ШLLLLLLV ЩLLLLLV1 ЪO8E999E ЫHHHPLLP ЬGGGUHHU ЭEH171HE ЮILLTLLI ЯFHHF59H
 а00E1FHF б3GEHHHE в00UHUHU г00VGGGG д006AAVH е00EHVGE ж00LE4EL з00EH6HE и00HJLPH й40HJLPH к00IKOKI л00F999H м00HRLHH н00HHVHH о00EHHHE п00VHHHH р00UHUGG
 с00EGGHE т00V4444 у00HHF1E ф004ELE4 х00HA4AH ц00IIIV1 ч00HHF11 ш00LLLLV щ00LLLV1 ы00HHPLP ь00GGUHU э00E171E ю00ILTLI я00FHF9H
 DSIHHHIS FVGGUGGG GEHGNHHF IE44444E J72222IC LGGGGGGV NHHPLJHH QEHHHLID RUHHUKIH SFGGE11U UHHHHHHE VHHHHHA4 WHHHLLLA YHHHA444 ZV1248GV
 b"GGMPHHU d11DJHHF f698S888 g00FHF1E hGGMPHHH i4 kGGIKOKI l m00QLLHH n00MPHHH r00MPGGG s00FGE1U t88S8896 u00HHHJD v00HHHA4 w00HLLLA z00V248V
 0EHJLPHE 14C4444E 2EH1248V 3V2421HE 426AIV22 5VGU11HE 668GUHHE 7V124888 8EHHEHHE 9EHHF12C
 .00000CC ,0000C48 :0CC0CC0 %OP248J3 /01248G0 -000V000 +044V440 *04LEL40 (2488842 )8422248 ?EH12404 !4444004 °CIIC000 >8421248 <248G842 =00V0V00
 ₁008O88S ₂00O48GS ₃00O484O ₄00KKS44 ₆00CGOK8 ₈008K8K8 ³O484O00 ►GOSUSOG ◄137F731
 q00DJF11 j20622IC äA0E1FHF öA0EHHHE üA0HHHJD ÄA0EHVHH ÖAEHHHHE ÜA0HHHHE ßEHUHHUG _000000V #AAVAVAA &CIK8LID ↑4EL4444 ↓4444LE4`.replace('b"','b'));
 g.i=[4,0,12,4,4,4,14];g.l=[12,4,4,4,4,4,14];g['№']=[18,26,26,22,22,18,19];
 for(const [a,b] of ['AА','BВ','CС','EЕ','HН','KК','MМ','OО','PР','TТ','XХ','ЁЕ','aа','cс','eе','oо','pр','xх','yу','ёе','ъь','—-','−-','–-'])g[a]=g[b];
 const space=[0,0,0,0,0,0,0],step=c=>'₁₂₃₄₆₈³'.includes(c)?4:6;
 return {glyph:c=>g[c]||(c===' '||c==='\u00a0'?space:g['?']),has:c=>c===' '||c==='\u00a0'||!!g[c],step,width:t=>[...t].reduce((n,c)=>n+step(c),0)-1};
})();
const gasOled=(()=>{
 const W=128,H=64,buf=new Uint8Array(W*H);let ink=1,pad;
 const dot=(x,y)=>{x|=0;y|=0;if(x>=0&&x<W&&y>=0&&y<H)buf[y*W+x]=ink};
 const fill=(x,y,w,h)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j)};
 const frame=(x,y,w,h,q=1)=>{fill(x,y,w,q);fill(x,y+h-q,w,q);fill(x,y,q,h);fill(x+w-q,y,q,h)};
 // Строка знаками 5 × 7: k — масштаб, a — выравнивание, max — предел ширины, лишнее отрезается.
 function text(t,x,y,{a='l',k=1,max=W}={}){
  t=String(t);let L=[...t];while(L.length>1&&GasFont.width(L.join(''))*k>max)L.pop();
  const w=GasFont.width(L.join(''))*k;x=Math.round(a==='r'?x-w+1:a==='c'?x-w/2:x);
  for(const c of L){GasFont.glyph(c).forEach((row,j)=>{for(let i=0;i<5;i++)if(row>>4-i&1)fill(x+i*k,y+j*k,k,k)});x+=GasFont.step(c)*k}
 }
 // Крупные цифры: гладкий шрифт, разложенный на точки той же матрицы. cap — высота цифры в точках.
 const cache=new Map();
 function digits(t,cap){
  const key=t+cap;if(cache.has(key))return cache.get(key);
  pad??=Object.assign(document.createElement('canvas'),{width:160,height:64}).getContext('2d',{willReadFrequently:true});
  pad.clearRect(0,0,160,64);pad.font='400 '+cap/.716+'px Arial,Helvetica,Roboto,sans-serif';pad.textBaseline='alphabetic';pad.fillStyle='#fff';pad.fillText(t,4,cap+4);
  const d=pad.getImageData(0,0,160,64).data,pts=[];let x0=160,x1=0;
  for(let y=0;y<64;y++)for(let x=0;x<160;x++)if(d[(y*160+x)*4+3]>118){pts.push([x,y-4]);x0=Math.min(x0,x);x1=Math.max(x1,x)}
  const r={pts:pts.map(([x,y])=>[x-x0,y]),w:pts.length?x1-x0+1:0};if(cache.size>200)cache.clear();cache.set(key,r);return r;
 }
 function big(t,x,y,cap,a='r'){const g=digits(t,cap),x0=Math.round(a==='r'?x-g.w+1:a==='c'?x-g.w/2:x);for(const [i,j] of g.pts)dot(x0+i,y+j);return g.w}
 function wrap(t,max=120){const L=[''];for(const w of t.split(' ')){const n=L.length-1,a=L[n]?L[n]+' '+w:w;if(L[n]&&GasFont.width(a)>max)L.push(w);else L[n]=a}return L}
 const lines=(t,y,step=9)=>{const L=wrap(t);L.forEach((a,i)=>text(a,64,y+i*step,{a:'c'}));return L.length};
 const invert=(x,y,w,h,f)=>{ink=1;fill(x,y,w,h);ink=0;f();ink=1};
 const lock=(x,y)=>{fill(x,y+3,5,4);fill(x+1,y,3,1);fill(x,y+1,1,2);fill(x+4,y+1,1,2)};
 const head=(t,v)=>{text(t,2,0,{max:v.magnet?98:124});fill(0,8,W,1)};
 const scale=(x,y,w,h,q,part,marks)=>{frame(x,y,w,h,q);fill(x+q,y+q,Math.round((w-2*q)*part),h-2*q);for(const m of marks){const px=x+Math.round((w-1)*m);fill(px,y,q,h);if(part>m){ink=0;fill(px,y+q,q,h-2*q);ink=1}}};
 const titles={zero:'КАЛИБРОВКА НУЛЯ',span:'КАЛИБРОВКА ДИАПАЗОНА',i4:'КАЛИБРОВКА т.4 мА',i20:'КАЛИБРОВКА т.20 мА',factory:'ЗАВОД.НАСТРОЙКИ'};

 function paint(v,s){
  buf.fill(0);ink=1;const blink=s.time%1<.6||!!s.h.key;
  if(v.k==='start')big(v.text,64,20,22,'c');
  else if(v.k==='warm'){text(v.text,64,18,{a:'c'});frame(14,36,100,9);fill(16,38,Math.round(96*Math.min(1,v.p)),5)}
  else if(v.k==='note'){const n=wrap(v.text).length,y=Math.round(32-(n*9-2)/2);frame(2,Math.min(12,y-6),124,Math.max(40,n*9+10));lines(v.text,y)}
  else if(v.k==='test'){
   const n=Math.floor(v.p*5);
   if(n===0)fill(0,0,W,H);
   else if(n===1){for(let i=0;i<8;i++)for(let j=0;j<4;j++)if((i+j)%2)fill(i*16,j*16,16,16)}
   else if(n===2){for(let i=0;i<W;i+=4)fill(i,0,2,H)}
   else if(n===3){for(let j=0;j<H;j+=4)fill(0,j,W,2)}
   else ['0123456789','АБВГДЕЖЗИКЛМНОП','РСТУФХЦЧШЩЫЬЭЮЯ'].forEach((t,i)=>text(t,64,14+i*14,{a:'c'}));
  }else if(v.k==='main'&&v.rows.length===1){
   const r=v.rows[0],state=r.lost?'ОБРЫВ ДАТЧИКА':r.over?'ВЫШЕ ШКАЛЫ':r.alarm?'ПОРОГ '+r.alarm:'';
   const left=v.service||state||v.info,right=v.service||!r.second?'':r.second.v+' '+r.second.unit,low=!!(left||right);
   text(r.gas,5,3);text(r.unit,68,3,{a:'c'});
   big(r.lost?'– –':r.over?'>100':r.v,121,14,low?25:31);
   if(left)text(left,5,42);if(right)text(right,122,42,{a:'r'});
   scale(5,52,118,9,2,r.lost?0:r.part,r.marks);
  }else if(v.k==='main')v.rows.forEach((r,i)=>{
   const y=i*32;if(i)for(let x=0;x<W;x+=3)dot(x,31);
   text(r.gas,3,y+2);big(r.lost?'– –':r.over?'>100':r.v,94,y+2,17);text(r.unit,126,y+12,{a:'r',max:30});
   const state=r.lost?'ОБРЫВ':r.over?'ШКАЛА':r.alarm?'ПОРОГ'+r.alarm:'';if(state)text(state,3,y+12,{max:36});
   if(r.second)text(r.second.v+' '+r.second.unit,126,y+22,{a:'r'});
   else scale(3,y+22,122,6,1,r.lost?0:r.part,r.marks);
  });
  else if(v.k==='graph'){
   const c=s.channels[0];text(s.dual?'CH₄   CO, %':(v.now||'')+' '+c.gas,2,0);if(!s.dual)text(c.unit,80,0);
   for(let x=12;x<W;x+=19)for(let y=10;y<59;y+=3)dot(x,y);fill(0,60,W,2);
   v.hist.forEach((h,k)=>{let last=null;h.forEach((a,i)=>{if(a==null){last=null;return}
    const x=125-(h.length-1-i)*2,y=58-Math.round(47*Math.min(1,a/100));
    if(!k||i%2===0){fill(x,y,2,1);if(last!=null&&!k)fill(x,Math.min(y,last),1,Math.abs(y-last)+1)}last=y})});
  }else if(v.k==='info'){
   const h=Math.min(10,Math.floor(64/v.rows.length));v.rows.forEach(([n,a],i)=>{text(n,2,1+i*h,{max:84});text(a,125,1+i*h,{a:'r'})});
  }else if(v.k==='ask'){
   head(titles[v.q.split('-')[0]]||'',v);frame(2,11,124,52);const sel=(o,i)=>i===v.i?'►'+o+'◄':' '+o+' ';let rows=false;
   if(v.live){
    if(v.live.length===1){const l=v.live[0];text(l.gas,7,15);text(l.unit,7,25);big(l.v,121,15,17)}
    else v.live.forEach((l,i)=>{text(l.gas,7,15+i*10);text(l.v,72,15+i*10,{a:'r'});text(l.unit,121,15+i*10,{a:'r'})});
    text(v.t+' сек',7,38);text(v.live.map(l=>l.mv).join('/')+' мВ',121,38,{a:'r'});
   }else{lines(v.text,15);rows=v.q==='span-conc'}
   if(rows)v.opts.forEach((o,i)=>text(sel(o,i),64,53-(v.opts.length-1-i)*9,{a:'c'}));
   else{text(sel(v.opts[0],0),5,52);text(sel(v.opts[1],1),123,52,{a:'r'})}
  }else if(v.k==='edit'){
   const L=wrap(v.title);if(L.length===1)head(v.title,v);else{L.forEach((a,i)=>text(a,2,i*9));fill(0,18,W,1)}
   if(v.kind==='pick'){if(blink){const k=GasFont.width(v.chars)*2<=124?2:1;text(v.chars,64,34-3*k,{a:'c',k})}}
   else{
    const L=[...v.chars],w=c=>c==='.'?7:16;let x=64-L.reduce((n,c)=>n+w(c),0)/2;
    L.forEach((c,i)=>{if(i!==v.pos||blink)big(c,x+w(c)/2,26,20,'c');if(i===v.pos)fill(x+2,50,12,1);x+=w(c)});
   }
  }else if(v.k==='list'){
   head(v.title,v);const n=v.rows.length,first=Math.max(0,Math.min(n-5,v.i-2)),dx=Math.round(v.slide*24);
   v.rows.slice(first,first+5).forEach((r,i)=>{
    const y=11+i*11,row=()=>{if(r.lock)lock(1+dx,y+1);const w=r.v?GasFont.width(String(r.v))+3:0;text(r.n,8+dx,y+1,{max:119-w});if(r.v)text(r.v,123+dx,y+1,{a:'r'})};
    first+i===v.i?invert(0,y,n>5?125:W,9,row):row();
   });
   if(n>5)fill(126,11+Math.round(53*first/n),2,Math.round(53*5/n));
  }
  // Ключ у магнитной зоны: отрезки отсчёта и подкова.
  if(v.magnet){ink=0;fill(101,0,27,8);ink=1;for(let i=0;i<v.bars;i++)fill(103+i*2,6-i,1,i+1);fill(115,0,2,5);fill(122,0,2,5);fill(116,5,7,1);fill(117,6,5,1)}
 }
 function show(g,x,y,k,s,on,off){
  const v=GasHmi.screen(s);if(v.k==='graph'){const a=s.channels[0];v.now=a.fault==='sensor'?'—':a.pv.toFixed(1)}
  g.fillStyle=off;g.fillRect(x,y,W*k,H*k);if(v.k==='off')return;
  paint(v,s);blit(g,x,y,k,on,off);
 }
 // Точки матрицы на холст.
 function blit(g,x,y,k,on,off){
  g.fillStyle=on;
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){if(!buf[j*W+i])continue;let n=i;while(n<W&&buf[j*W+n])n++;g.fillRect(x+i*k,y+j*k,(n-i)*k,k);i=n}
  // Едва заметная сетка между точками матрицы.
  g.fillStyle=off+'48';for(let i=1;i<W;i++)g.fillRect(x+i*k-.5,y,1,H*k);for(let j=1;j<H;j++)g.fillRect(x,y+j*k-.5,W*k,1);
 }
 return Object.assign(show,{matrix:{W,H,buf,dot,fill,frame,text,big,wrap,invert,ink(v){ink=v},clear(){buf.fill(0);ink=1},blit}});
})();
// Лицевая панель 1024 × 1024: одна и та же картинка на 3D-модели и на вкладке «Панель».
// Контур маски АТОМ с боковыми вырезами: доли радиуса. Нужен и панели, и 3D-модели.
const GAS_MASK={angle:.4,neck:.74};
function gasFace(canvas,s,r){
 if(s.poly)return polyFace(canvas,s,r);
 const g=canvas.getContext('2d'),pi=Math.PI,C=512,lit=r.light!=='#183137';
 g.setTransform(canvas.width/1024,0,0,canvas.height/1024,0,0);g.clearRect(0,0,1024,1024);g.textBaseline='alphabetic';
 const text=(x,y,t,size,color,{w=700,sx=1,gap='0px'}={})=>{g.save();g.translate(x,y);g.scale(sx,1);g.fillStyle=color;g.textAlign='center';g.font=w+' '+size+'px Arial,Helvetica,sans-serif';g.letterSpacing=gap;g.fillText(t,0,0);g.restore()};
 const circle=(x,y,q,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,q,0,2*pi);g.fill()};
 const poly=(c,pts)=>{g.fillStyle=c;g.beginPath();for(const p of pts)g.lineTo(...p);g.closePath();g.fill()};
 const line=(c,w,pts)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.beginPath();for(const p of pts)g.lineTo(...p);g.stroke()};
 const glow=(x,y,c,on,q)=>{if(on){const a=g.createRadialGradient(x,y,q*.6,x,y,q*2.2);a.addColorStop(0,c+'aa');a.addColorStop(1,c+'00');g.fillStyle=a;g.fillRect(x-3*q,y-3*q,6*q,6*q)}circle(x,y,q,on?c:'#5b3036');if(on)circle(x,y,q*.45,'#ffffffb0')};
 const tick=(x,y,k,c,w=9)=>line(c,w*k,[[x-20*k,y],[x-5*k,y+15*k],[x+22*k,y-14*k]]);
 // Наконечник с выемкой: d = 1 — вниз, −1 — вверх.
 const dart=(x,y,d,q,c)=>poly(c,[[x,y+q*d],[x-q*.86,y-q*.8*d],[x,y-q*.42*d],[x+q*.86,y-q*.8*d]]);
 if(s.led){
  // Без экрана: кольцо с восемью окнами красных светодиодов, «Статус» и три зоны ключа внутри кольца.
  circle(C,C,512,'#0c0d0f');circle(C,C,498,'#232427');
  g.lineWidth=88;g.strokeStyle='#1c2a25';g.beginPath();g.arc(C,C,412,0,2*pi);g.stroke();
  r.leds.forEach((on,i)=>{const a=i*pi/4;g.save();g.translate(C,C);g.rotate(a);
   const w=74,b=g.createLinearGradient(-w/2,0,w/2,0),c=on?['#ff2a20','#ff8a78']:['#66716c','#a3aeaa'];b.addColorStop(0,c[0]);b.addColorStop(.5,c[1]);b.addColorStop(1,c[0]);
   if(on){g.shadowColor='#ff3a2c';g.shadowBlur=46}g.fillStyle=b;g.fillRect(-w/2,-456,w,88);g.restore()});
  g.lineWidth=5;g.strokeStyle='#d3dad9';for(const q of [456,367]){g.beginPath();g.arc(C,C,q,0,2*pi);g.stroke()}
  for(const [x,y,d] of [[C,196,0],[263,667,1],[761,667,-1]]){circle(x,y,37,'#f3f4f4');d?dart(x,y,d,21,'#c62430'):tick(x,y,1,'#c62430')}
  text(C,366,s.channels[0].gas+' · IR',68,'#e9eef1');
  g.strokeStyle='#80888d';g.lineWidth=4;g.beginPath();g.roundRect(404,452,216,82,8);g.stroke();
  if(lit)glow(450,493,r.light,true,27);else circle(450,493,27,'#4b5356');text(540,505,'Статус',34,'#d5dbdf',{w:600});
  g.fillStyle='#1d64a6';g.beginPath();g.moveTo(253,757);g.lineTo(334,680);g.lineTo(690,680);g.lineTo(771,757);g.arc(C,C,364,Math.atan2(245,259),Math.atan2(245,-259));g.closePath();g.fill();
  g.lineWidth=4;g.strokeStyle='#d3dad9';g.stroke();
  text(C,785,'ДГС ЭРИС-210',60,'#fff',{sx:.92});
  return;
 }
 if(s.dual){
  g.fillStyle='#11161f';g.fillRect(0,0,1024,1024);
  g.fillStyle='#000';g.beginPath();g.roundRect(118,270,788,404,8);g.fill();gasOled(g,128,280,6,s,'#ffe9a6','#06090c');
  const Y='#ffe11a',K='#11161f';
  poly(Y,[[349,46],[675,46],[786,244],[238,244]]);g.fillStyle='#1b2128';g.beginPath();g.roundRect(349,76,326,56,28);g.fill();
  r.leds.forEach((on,i)=>glow(421+i*91,104,'#ff4539',on,17));tick(C,194,1.7,K);
  poly(Y,[[130,716],[334,716],[430,946],[268,902]]);poly(Y,[[894,716],[690,716],[594,946],[756,902]]);
  for(const [x,d] of [[288,1],[736,-1]]){line(K,14,[[x,768],[x,856]]);line(K,14,[[x-27,812+16*d],[x,812+44*d],[x+27,812+16*d]])}
  text(C,784,'Advant 2',54,Y);if(lit)glow(C,852,r.light,true,22);else circle(C,852,22,'#29403c');text(C,926,'Статус',32,Y);
  return;
 }
 // АТОМ. В боковых вырезах маски виден корпус электронного модуля.
 g.fillStyle='#30363d';g.fillRect(0,0,1024,1024);
 const {angle:a,neck}=GAS_MASK,cx=C*Math.cos(a),cy=C*Math.sin(a);
 g.fillStyle='#17181a';g.beginPath();g.arc(C,C,C,-pi+a,-a);g.quadraticCurveTo(C+C*neck,C,C+cx,C+cy);g.arc(C,C,C,a,pi-a);g.quadraticCurveTo(C-C*neck,C,C-cx,C-cy);g.closePath();g.fill();
 g.lineWidth=3;g.strokeStyle='#000';g.stroke();circle(C,34,10,'#dfe3e6');
 const O='#f08a2c',N='#eef1f3',ring=(x,y,q,a0,a1)=>{g.strokeStyle=N;g.lineWidth=5;g.lineCap='round';g.beginPath();g.arc(x,y,q,a0,a1);g.stroke()};
 // Зона 1 «Ввод»
 text(452,206,'1',74,N,{w:400,sx:.6});ring(C,180,36,.1,2*pi-.75);tick(C+4,178,1.45,O,11);
 // Окно «STATUS»: светодиод состояния и два усиливающих за общим рассеивателем.
 const rr=()=>{g.beginPath();g.roundRect(346,226,332,68,34)};
 if(lit){g.save();g.shadowColor=r.light;g.shadowBlur=50;g.fillStyle=r.light;rr();g.fill();g.restore()}
 rr();const w=g.createLinearGradient(0,226,0,294);w.addColorStop(0,lit?r.light:'#c9d0d3');w.addColorStop(.5,lit?'#ffffff':'#eef2f3');w.addColorStop(1,lit?r.light:'#bcc4c8');g.fillStyle=w;g.globalAlpha=lit?.85:1;g.fill();g.globalAlpha=1;
 if(r.leds.some(Boolean)){g.save();rr();g.clip();r.leds.forEach((on,i)=>{if(!on)return;const x=412+i*100,b=g.createRadialGradient(x,260,4,x,260,62);b.addColorStop(0,'#ff1d12');b.addColorStop(.45,'#ff3a2edd');b.addColorStop(1,'#ff3a2e00');g.fillStyle=b;g.fillRect(x-64,226,128,68)});g.restore()}
 text(C+3,334,'STATUS',29,N,{gap:'4px'});
 // Дисплей
 g.fillStyle='#000';g.fillRect(184,348,656,336);gasOled(g,192,356,5,s,'#ffe94a','#202124');
 // Зоны 2 «Вниз» и 3 «Вверх»
 ring(122,516,31,.45,2*pi-.45);dart(122,518,1,22,O);text(163,543,'2',74,N,{w:400,sx:.55});
 ring(902,516,31,pi+.45,3*pi-.45);dart(902,514,-1,22,O);text(861,543,'3',74,N,{w:400,sx:.55});
 text(C,800,'ATOM',112,N,{w:400,sx:.68,gap:'4px'});
 // Замок: поворот модуля при установке.
 const padlock=(x,y,k,open)=>{g.strokeStyle=N;g.lineWidth=8*k;g.lineCap='butt';g.beginPath();g.moveTo(x-15*k,y);g.lineTo(x-15*k,y-14*k);g.arc(x,y-14*k,15*k,pi,open?1.75*pi:2*pi);if(!open)g.lineTo(x+15*k,y);g.stroke();g.fillStyle=N;g.fillRect(x-25*k,y-2*k,50*k,40*k);circle(x,y+14*k,6*k,'#17181a');g.fillStyle='#17181a';g.fillRect(x-2.5*k,y+14*k,5*k,13*k)};
 padlock(C,918,1.05);padlock(700,858,.6,true);g.strokeStyle=N;g.lineWidth=14;g.lineCap='butt';g.beginPath();g.moveTo(560,946);g.quadraticCurveTo(636,944,670,902);g.stroke();line(N,8,[[648,898],[676,892],[680,920]]);
}
if(typeof module==='object')module.exports={GasFont};
