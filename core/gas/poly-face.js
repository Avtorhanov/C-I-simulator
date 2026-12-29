// Лицо Polytron 8310: лицевая панель 1024 × 1024 и ЖКИ 128 × 64 точки, тёмные точки на серо-зелёном фоне.
// Размеры и расположение зон — по фото на обложке и рисунку на с. 11 РЭ Dräger Polytron 8200/8310; вид экранов — с. 12–13, 17.
// Значки — с. 11–12, нарисованы заново. Логотипа нет.
const polyLcd=(()=>{
 const {W,H,buf,dot,fill,frame,text,big,wrap,invert,ink,clear,blit}=gasOled.matrix;
 const pic=(x,y,rows)=>rows.split('/').forEach((r,j)=>[...r].forEach((c,i)=>c==='#'&&dot(x+i,y+j)));
 // Значки списков, с. 11.
 const ROW={
  back:'...#..../..###.../.#####../...#..../...####',dir:'#######/###.###/###.###/#.....#/###.###/###.###/#######',
  fn:'....../....../....../....###/#######/#######',next:'####.../...#.../.#####./..###../...#...',
  on:'#######/#.....#/#.###.#/#.###.#/#.###.#/#.....#/#######',none:'#######/#.....#/#.....#/#.....#/#.....#/#.....#/#######',
  yes:'......#/.....##/#...##./##.##../.###.../..#....',no:'......./......./.#####./......./.......',edit:'...#.../..###../.#####./......./.#####./..###../...#...',dot:'......./......./..###../..###../..###..'};
 // Значки состояния справа на экране измерения, с. 12.
 const STATE={
  fault:'#########/##.###.##/###.#.###/####.####/###.#.###/##.###.##/#########',warn:'#######/#.....#/#..#..#/#..#..#/#..#..#/#.....#/#..#..#/#.....#/#######',
  wrench:'.....##.#/....###.#/....#####/....####./...###.../..###..../.###...../###....../##.......',
  high:'##....#../.....###./##..#####/........./##......./........./##.......',low:'##......./........./##......./........./##..#####/.....###./##....#..',
  fixed:'#######/#.....#/#..#..#/#.###.#/#..#..#/#.....#/#######',
  roll:'...#...../..###..../...#...../...#..#../#..#..#../#.....#../#######../......... '.trim(),stack:'...#.../...#.../.#####./..###../#..#..#/#.....#/#######'};
 const bottom=(t,n)=>{fill(0,52,n?106:122,1);if(n)text(n,125,48,{a:'r'});text(t,2,56,{max:n?104:122})};
 function rows(list,i,y,n,title){
  const first=Math.max(0,Math.min(list.length-n,i-(n>>1)));
  list.slice(first,first+n).forEach((r,j)=>{
   const yy=y+j*10,row=()=>{pic(1,yy+1,ROW[r.icon]||ROW.fn);const w=r.v?GasFont.width(String(r.v))+4:0,tight=r.n===title&&GasFont.width(r.n)>110-w;if(!tight)text(r.n,11,yy+1,{max:110-w});if(r.v)text(r.v,121,yy+1,{a:'r'})};
   first+j===i?invert(0,yy,123,9,row):row();
  });
  // Строка, повторяющая заголовок и не вмещающаяся со значением, показана одним значением.
  // Прокрутка: угол — список кончился, стрелка — есть ещё.
  fill(125,y+4,1,n*10-9);
  first?pic(123,y,'..#../.###./#####'):fill(123,y+3,3,1);
  const e=y+n*10-6;first+n<list.length?pic(123,e+1,'#####/.###./..#..'):fill(123,e+1,3,1);
 }
 function paint(v,s){
  clear();const blink=s.time%1<.6||!!s.h.key;
  if(v.k==='start'){if(v.inv)big(v.text,64,25,13,'c');else text(v.text,64,28,{a:'c'})}
  else if(v.k==='warm'){text(v.text,64,8,{a:'c'});big(v.left,64,24,26,'c');pic(117,3,STATE.wrench)}
  else if(v.k==='note'){const L=wrap(v.text);L.forEach((a,i)=>text(a,64,32-L.length*5+i*10,{a:'c'}))}
  else if(v.k==='main'){
   if(!v.hide){
    if(v.v==='↑↑↑↑')for(let i=0;i<4;i++){const x=18+i*22;fill(x+6,14,3,24);for(let j=0;j<7;j++)fill(x+7-j,14+j,1+2*j,1)}
    else if(v.v==='X')for(let i=0;i<27;i++)fill(45+i,10+i,5,1),fill(71-i,10+i,5,1);
    else if(v.v==='– – – –')for(let i=0;i<4;i++)fill(16+i*23,24,14,3);
    else big(v.v.replace('-','−'),58,8,31,'c');
    text(v.gas,2,55);text(v.unit,113,55,{a:'r'});
   }else text('Polytron 8310',58,29,{a:'c'});
   v.icons.slice(0,4).forEach((n,i)=>pic(118,1+i*11,STATE[n]));if(v.sil)text('SIL',111,46);
  }else if(v.k==='info'){
   v.rows.forEach(([n,a],i)=>{text(n,2,i*10,{max:72});a[0]===':'?(text(':',74,i*10),text(a.slice(2),79,i*10,{max:49})):text(a,120,i*10,{a:'r'})});
   bottom(v.title,v.n+'/3');
  }else if(v.k==='list'){rows(v.rows,v.i,0,5);pic(0,56,v.dir?'########/#......#/#......#/#.####.#/#......#/#......#/########':ROW.fn);fill(0,52,122,1);text(v.title,11,56,{max:112})}
  else if(v.k==='edit'){
   const L=v.edit.segs,k=L.join('').length+(L.length-1)*(v.edit.sep?1:0)>7?1:2,w=t=>GasFont.width(t)*k,sep=v.edit.sep,gap=sep?(GasFont.width(sep)+3)*k:2*k;
   if(v.live)text(v.live,64,2,{a:'c'});
   const all=L.reduce((n,t)=>n+w(t)+gap,-gap),y=24;let x=Math.round(60-all/2-(v.edit.unit?GasFont.width(v.edit.unit)/2:0));
   L.forEach((t,i)=>{const on=i===v.edit.pos;on?blink?invert(x-2,y-2,w(t)+4,7*k+4,()=>text(t,x,y,{k})):text(t,x,y,{k}):text(t,x,y,{k});x+=w(t);if(sep&&i<L.length-1)text(sep,x+k,y,{k});x+=gap});
   if(v.edit.unit)text(v.edit.unit,x-gap+6,y+7*k-7);
   bottom(v.title,v.n);pic(117,56,ROW.edit);
  }else if(v.k==='graph'){
   // Последние 15 минут: 90 точек через 10 с, справа — текущая.
   const y0=43,h=38;text(String(v.range),0,2);text('0',12,37);fill(20,3,1,h+3);fill(20,y0+1,94,1);
   for(let i=0;i<=3;i++)fill(21+i*30,y0+1,1,3);
   let last=null;v.hist.forEach((a,i)=>{const x=112-(v.hist.length-1-i),y=y0-Math.round(h*Math.max(0,Math.min(1,a/v.range)));fill(x,last==null?y:Math.min(y,last),1,last==null?1:Math.abs(y-last)+1);last=y});
   bottom('15 min');invert(66,55,60,9,()=>{pic(67,56,ROW.back);text(v.rows[0].n,77,56,{max:46})});
  }else{
   // Страница функции: текст, затем строки действий.
   const n=v.rows.length,L=v.lines.flatMap(t=>t===''?['']:wrap(t,120)),free=Math.max(0,5-Math.min(n,5)),small=v.small||L.length+(v.live?1:0)>free;
   const max=small?6:free,step=small?Math.min(10,Math.floor((52-Math.min(n,small?2:5)*10)/Math.max(1,L.length+(v.live?1:0)))):10;
   const show=n?Math.max(1,Math.min(n,small?2:5)):0,top=L.slice(0,max);
   top.forEach((t,i)=>text(t,2,1+i*Math.max(8,step),{max:120}));
   if(v.live){const y=1+top.length*Math.max(8,step);text(v.live,120,y,{a:'r'})}
   if(v.wait&&blink){fill(52,40,3,3);fill(60,40,3,3);fill(68,40,3,3)}
   if(show)rows(v.rows,v.i,50-show*10,show,v.title);
   bottom(v.title,v.n);
  }
  if(v.inv)for(let i=0;i<buf.length;i++)buf[i]^=1;ink(1);
 }
 return function(g,x,y,k,s){
  const v=GasHmi.screen(s),off=v.k==='off'?'#8b9382':'#a9b494',a=Math.round(255*Math.min(1,.5+.9*(s.cfg.contrast/100))).toString(16).padStart(2,'0');
  g.fillStyle=off;g.fillRect(x-8,y-8,W*k+16,H*k+16);if(v.k==='off')return;
  paint(v,s);blit(g,x,y,k,'#1c2417'+a,off);
 };
})();
function polyFace(canvas,s,r){
 const g=canvas.getContext('2d'),pi=Math.PI,C=512,B='#4a86d8',K='#20262a';
 g.setTransform(canvas.width/1024,0,0,canvas.height/1024,0,0);g.clearRect(0,0,1024,1024);g.textBaseline='alphabetic';
 const circle=(x,y,q,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,q,0,2*pi);g.fill()};
 const tri=(x,y,q,d,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(x,y-q*d);g.lineTo(x-q*1.02,y+q*.72*d);g.lineTo(x+q*1.02,y+q*.72*d);g.closePath();g.fill()};
 const text=(x,y,t,size,c,gap='0px')=>{g.fillStyle=c;g.textAlign='center';g.font='700 '+size+'px Arial,Helvetica,sans-serif';g.letterSpacing=gap;g.fillText(t,x,y);g.letterSpacing='0px'};
 const bg=g.createLinearGradient(0,0,0,1024);bg.addColorStop(0,'#c3cdd2');bg.addColorStop(1,'#b4bfc5');g.fillStyle=bg;g.fillRect(0,0,1024,1024);
 g.strokeStyle='#93a0a7';g.lineWidth=3;g.beginPath();g.moveTo(420,1000);g.lineTo(420,980);g.lineTo(608,980);g.lineTo(608,1000);g.stroke();
 text(C,240,'Polytron 8310',50,'#59646b','3px');
 // ЖКИ
 g.fillStyle='#5f695c';g.beginPath();g.roundRect(114,287,796,412,12);g.fill();polyLcd(g,128,301,6,s);
 // Зоны магнитного ключа
 circle(219,221,66,B);tri(219,218,30,1,K);circle(224,784,66,B);tri(219,779,30,-1,K);text(258,816,'M',26,K);circle(813,780,66,'#a6d84e');text(813,796,'OK',44,K);
 // Окно светодиодов: красный, жёлтый, зелёный над своими значками; ниже — окно ИК-интерфейса.
 const pill=(y,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(424,y,190,54,24);g.fill()};
 pill(738,'#571b1c');pill(852,'#23282b');
 r.leds.forEach((on,i)=>{const x=456+i*63,c=['#ff2a22','#ffc21f','#35e86a'][i];
  if(on){g.save();g.beginPath();g.roundRect(424,738,190,54,24);g.clip();const b=g.createRadialGradient(x,765,3,x,765,42);b.addColorStop(0,'#fff');b.addColorStop(.3,c);b.addColorStop(1,c+'00');g.fillStyle=b;g.fillRect(x-42,738,84,54);g.restore()}
  else circle(x,765,9,'#7a3a37')});
 g.strokeStyle=g.fillStyle='#5b666c';g.lineWidth=5;g.lineCap=g.lineJoin='round';const line=p=>{g.beginPath();for(const q of p)g.lineTo(...q);g.stroke()};
 // Бегущий человек, треугольник, «включено».
 circle(464,806,5,'#5b666c');line([[461,813],[454,824],[462,830],[457,841]]);line([[454,824],[448,834],[438,834]]);line([[461,813],[450,812],[444,819]]);line([[461,814],[468,820],[476,817]]);
 g.lineWidth=4;line([[519,804],[537,838],[501,838],[519,804]]);line([[519,816],[519,826]]);circle(519,832,2.4,'#5b666c');
 g.lineWidth=5;g.beginPath();g.arc(582,824,15,-pi/2+.6,1.5*pi-.6);g.stroke();line([[582,805],[582,823]]);
}
