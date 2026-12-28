/* Звуки стендов: среда в трубе, воздух КИП, ход механизмов. Файлов нет, всё собирается в Web Audio.
   Громкость и тембр берутся из расчёта стенда: нет расхода — нет звука.
     const snd=CISound.create();                     один на страницу
     snd.set({feed:л/с, water:[доля, тембр], …}, {quiet});   каждый кадр, полный снимок: чего в нём нет, то молчит;
                                                     quiet — пауза, замедление, свёрнуто
     snd.hit('click'|'stop'|…);                      разовые звуки, список в HIT
     snd.play({flows, hits}, {quiet});               то и другое сразу: так отдаёт core/sound-flow.js
     snd.levels                                      громкость каждого голоса сейчас, 0 — молчит
     CISound.button()                                кнопка «Звук», запоминается для всех стендов (cis.sound)
   Какие величины модели во что превращаются — core/sound-flow.js.
   Браузер разрешает звук после первого касания. Молчащие голоса удаляются, без звука контекст засыпает. Тембр и громкость условные. */
(function(root){
'use strict';
// Три группы. Воздух КИП звучит выхлопами («пш-пш»), пока воздух впускают или выпускают. Механика — пока узел движется.
// Среда — еле слышный фон: много тише любого устройства, а рядом с работающим ещё тише (DUCK): вместе около 20 дБ и больше.
// [частота, Гц; добротность; громкость; полный расход; как быстро растёт, с; источник; фильтр]. Без последних двух — белый шум через полосу.
const TONE={
 // Воздух КИП, расход в л/с
 feed:[2100,.7,.26,2.5,.006,'puff','bandpass'],    // подача через ФР или бустер: мягкий выхлоп
 relief:[4300,1,.30,.5,.006,'puff','bandpass'],    // ФР сбрасывает лишнее давление
 pos:[4600,1,.34,.6,.006,'puff','bandpass'],       // выхлоп позиционера
 posIn:[2900,1.1,.28,.6,.006,'puff','bandpass'],   // позиционер наполняет привод
 sov:[3400,.8,.42,1.2,.005,'puff','bandpass'],     // выхлоп соленоида: резкий
 exhaust:[1250,.5,.55,7,.006,'puff','bandpass'],   // выхлоп бустера: глубокий, самый громкий
 leak:[5200,1.4,.16,.4,.006,'puff','bandpass'],    // утечка, пока меняется давление
 vent:[3600,.5,.30,1,.006,'puff','bandpass'],      // сброс газа из камеры в атмосферу
 bottle:[4600,.9,.24,1,.006,'puff','bandpass'],    // подали газ из баллона на насадку
 // Среда. Расход — доля от полного 0…1
 water:[470,.4,.022,1,.22,'pink','bandpass'],      // вода: низкий ровный шум потока
 oil:[250,.6,.030,1,.3,'pink','bandpass'],         // нефтепродукт: то же, но глуше
 bubble:[1,0,.012,1,.2,'bubble'],                  // журчание
 rush:[1500,.6,.006,1,.1,'gust','bandpass'],       // струя жидкости в щели
 cav:[1800,.5,.012,1,.08,'crackle','highpass'],    // кавитация: сухой треск
 spray:[2300,.45,.010,1,.05,'gust','bandpass'],    // струя жидкости из дренажа
 gas:[1700,.35,.006,1,.18,'gust','bandpass'],      // газ в трубе: широкое шипение
 jet:[4300,.6,.005,1,.08,'gust','bandpass'],       // газ в щели
 whistle:[2900,16,.010,1,.12,'gust','bandpass'],   // свист при малом открытии
 // Механика. Вместо расхода — скорость, доля хода в секунду. Полоса от 500 Гц: ниже динамик телефона почти не звучит.
 stem:[620,.7,.30,.35,.05,'scrape','bandpass'],    // шорох штока
 rack:[520,.6,.42,.5,.05,'scrape','bandpass'],     // шестерня и рейка, поворот вала
 screw:[1150,1.1,.26,1.3,.03,'scrape','bandpass']};// вентиль или винт идёт по резьбе
const MEDIA=['water','oil','bubble','rush','cav','spray','gas','jet','whistle'],DUCK=.4;
// Разовые звуки: слои [форма, частота в начале, в конце, длина с, громкость, задержка с].
const HIT={
 click:[['square',1500,675,.035,.22]],                                        // соленоид
 stop:[['sine',95,43,.16,.3],['triangle',430,190,.09,.26]],                                                // упор
 seat:[['sine',130,70,.12,.24],['triangle',610,560,.09,.14],['triangle',1490,1430,.05,.07]], // игла села на седло
 micro:[['square',3300,2200,.008,.20],['triangle',1900,1500,.014,.14,.006]],  // микровыключатель
 relay:[['square',1050,700,.014,.18],['sine',420,300,.03,.18,.004]],          // реле
 drop:[['sine',640,1050,.05,.03]]};                                           // капля: частота пузырька растёт
let ctx=null,play=null,idle=false,loud=0;const KEY='cis.sound',list=new Set();
const on=()=>{try{return localStorage.getItem(KEY)!=='0'}catch{return true}};

// ── Источники: закольцованные буферы. Модуляция и отдельные пузырьки записаны в них, поэтому счёта в кадре нет ──
const LOW=24000;// пузырькам, розовому шуму и скрипу хватает половинной частоты
const random=s=>()=>(s=(s*16807)%2147483647)/1073741823.5-1;// −1…1, детерминированный
const scale=(d,k)=>{for(let i=0;i<d.length;i++)d[i]*=k;return d};
const level2=d=>{let s=0;for(const x of d)s+=x*x;return Math.sqrt(s/d.length)},peak=d=>{let m=0;for(const x of d)m=Math.max(m,Math.abs(x));return m};
// Медленная случайная модуляция, период равен длине буфера: стык не слышен.
function sway(d,depth,rnd,n=14){
 const w=Array.from({length:n},(_,k)=>[2*Math.PI*(k+1)/d.length,Math.PI*rnd(),1/Math.sqrt(k+1)]),sum=Math.sqrt(w.reduce((a,q)=>a+q[2]*q[2]/2,0));
 for(let i=0,m=1;i<d.length;i++){if(i%64===0){m=0;for(const [f,p,a] of w)m+=a*Math.sin(f*i+p);m=Math.max(.25,1+depth*m/sum)}d[i]*=m}
 return d;
}
const SOURCE={
 white:[2,0,d=>{const r=random(7);for(let i=0;i<d.length;i++)d[i]=r()}],
 gust:[3.7,0,d=>{const r=random(11);for(let i=0;i<d.length;i++)d[i]=r();sway(d,.14,r)}],
 // Розовый шум (−3 дБ на октаву), два прохода: начало продолжает конец.
 pink:[5.3,LOW,d=>{const r=random(23),w=Float32Array.from(d,r);let a=0,b=0,c=0;
  for(let n=0;n<2;n++)for(let i=0;i<d.length;i++){const x=w[i];a=.99765*a+x*.099046;b=.963*b+x*.2965164;c=.57*c+x*1.0526913;d[i]=a+b+c+x*.1848}
  scale(d,.36/level2(d));sway(d,.2,r)}],
 // Пузырёк радиуса r звучит на частоте Миннаерта f = 3,26/r (м, Гц), гаснет за 1/(0,13/r + 0,0072·r^−1,5) и, всплывая, повышает тон.
 bubble:[4.7,LOW,(d,rate)=>{const r=random(41),u=()=>(r()+1)/2;
  for(let k=0;k<4.7*38;k++){
   const f=300*Math.pow(5,Math.pow(u(),1.25)),a=3.26/f,fade=.13/a+.0072*Math.pow(a,-1.5),rise=.13*fade*u(),vol=(.15+.85*Math.pow(u(),3))*Math.pow(300/f,.35),at=Math.floor(u()*d.length),n=Math.min(d.length,Math.floor(5.5*rate/fade));
   for(let i=0,p=0;i<n;i++){const t=i/rate;p+=2*Math.PI*f*(1+Math.min(.8,rise*t))/rate;d[(at+i)%d.length]+=vol*Math.min(1,t*900)*Math.exp(-fade*t)*Math.sin(p)}
  }
  scale(d,.85/peak(d))}],
 // Схлопывание каверн: редкие широкополосные щелчки по 0,2–0,8 мс.
 crackle:[4.3,0,(d,rate)=>{const r=random(59),u=()=>(r()+1)/2;
  for(let k=0;k<4.3*85;k++){const at=Math.floor(u()*d.length),fade=1/(.0002+.0006*u()),vol=.1+.9*Math.pow(u(),4),n=Math.floor(5*rate/fade);for(let i=0;i<n;i++)d[(at+i)%d.length]+=vol*r()*Math.exp(-fade*i/rate)}
  scale(d,.85/peak(d))}],
 // Выхлопы сжатого воздуха: резкое начало, спад до тишины. Буфер начинается с выхлопа, поэтому первый звучит сразу.
 puff:[2.6,0,(d,rate)=>{const r=random(97),n=8,step=d.length/n;
  for(let k=0;k<n;k++){const at=Math.floor(step*k),end=Math.floor(step*(k+1)),vol=k?.8+.1*(r()+1):1.1,fade=1/(.05+.012*(r()+1));
   for(let i=at;i<end;i++){const t=(i-at)/rate;d[i]=r()*vol*Math.min(1,t*250)*Math.exp(-fade*t)*Math.min(1,(end-i)/rate*100)}}}],
 // Трение в резьбе и зацеплении: шум, рубленный неровными срывами.
 scrape:[2.9,LOW,(d,rate)=>{const r=random(73),u=()=>(r()+1)/2;let next=0,start=0,vol=1,fade=60;
  for(let i=0;i<d.length;i++){if(i>=next){start=i;next=i+Math.floor(rate*(.022+.03*u()));vol=.45+.55*u();fade=40+60*u()}const t=(i-start)/rate;d[i]=r()*(.18+.82*vol*Math.min(1,t*700)*Math.exp(-fade*t))}
  scale(d,.5/level2(d));for(let i=0;i<d.length;i++)d[i]=Math.max(-1,Math.min(1,d[i]))}]};

// Голоса в одном аудиоконтексте. Проверка тембра даёт сюда OfflineAudioContext.
function rig(c){
 const v={},bank={},out=c.createDynamicsCompressor(),master=c.createGain();
 out.threshold.value=-14;out.knee.value=10;out.ratio.value=12;out.attack.value=.002;master.gain.value=.68;out.connect(master).connect(c.destination);
 const sound=name=>{
  if(bank[name])return bank[name];
  const [len,rate,fill]=SOURCE[name],f=rate||c.sampleRate,b=c.createBuffer(1,Math.round(len*f),f);fill(b.getChannelData(0),f);return bank[name]=b;
 };
 function voice(name){
  const [f,q,,,,source='white',type='bandpass']=TONE[name],src=c.createBufferSource(),g=c.createGain();
  src.buffer=sound(source);src.loop=true;g.gain.value=0;
  let band=null;
  if(q){band=c.createBiquadFilter();band.type=type;band.frequency.value=f;band.Q.value=q;src.connect(band).connect(g)}else src.connect(g);
  g.connect(out);src.start(0,source==='puff'?0:(name.length*.37)%src.buffer.duration);
  return v[name]={src,band,g,f,a:0,k:0,since:0};
 }
 return {v,
  // a — громкость, k — во сколько раз выше основная частота
  put(name,a,k=1){
   let n=v[name];const t=c.currentTime,tau=TONE[name][4];
   if(!a){
    if(!n)return;
    if(n.a){n.a=0;n.since=t;n.g.gain.setTargetAtTime(0,t,Math.max(tau,.04))}
    else if(t-n.since>9*Math.max(tau,.04)+.1){n.src.stop();n.g.disconnect();delete v[name]}
    return;
   }
   // Новый впуск или сброс начинается со своего выхлопа, а не с середины прежнего.
   if(n&&!n.a&&TONE[name][5]==='puff'){n.src.stop(t+.3);n=null}
   n||=voice(name);
   // Команды идут, только когда величина заметно изменилась.
   if(Math.abs(a-n.a)>.012*TONE[name][2]||!n.a){n.a=a;n.g.gain.setTargetAtTime(a,t,tau)}
   if(Math.abs(k-n.k)>.015){n.k=k;(n.band?n.band.frequency:n.src.playbackRate).setTargetAtTime(n.f*k,t,.06)}
  },
  hit(kind){
   for(const [type,f,to,len,vol,wait=0] of HIT[kind]||HIT.stop){
    const t=c.currentTime+wait,o=c.createOscillator(),g=c.createGain();
    o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+len);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.0008);g.gain.exponentialRampToValueAtTime(.0004,t+len);g.gain.linearRampToValueAtTime(0,t+len+.004);
    o.connect(g).connect(out);o.start(t);o.stop(t+len+.02);
   }
  }};
}

const now=()=>root.performance?.now()??0;
function resume(){idle=false;loud=now();if(ctx?.state==='suspended'&&!document.hidden)return ctx.resume().catch(()=>{})}
function wake(){
 if(!on())return;
 const A=root.AudioContext||root.webkitAudioContext;if(!A)return;
 if(!ctx){try{ctx=new A();play=rig(ctx)}catch{ctx=null;return}}
 resume();
}
if(root.addEventListener){
 for(const e of ['pointerup','keydown'])root.addEventListener(e,wake,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else if(on())resume()});
}
// Громкость 0…1 по расходу: корень, чтобы слабый сброс тоже был слышен. Ниже порога тишина.
const level=(name,q)=>{const [, , vol,full]=TONE[name],k=Math.abs(q)/full;return k>=.02?vol*Math.min(1,Math.sqrt(k)):0};
function create(){
 const last={};
 const api={levels:last,last:null,
  set(flows,{quiet=false}={}){
   const mute=quiet||!on();let any=false;
   for(const name in flows)last[name]??=0;
   const busy=!mute&&Object.keys(flows).some(n=>!MEDIA.includes(n)&&level(n,Array.isArray(flows[n])?flows[n][0]:flows[n])>0);
   for(const name in last){
    // Чем больше расход, тем выше шипение. Пара [расход, тембр 0…1] задаёт высоту отдельно.
    const x=flows[name]??0,pair=Array.isArray(x),q=pair?x[0]:x,a=mute?0:level(name,q)*(busy&&MEDIA.includes(name)?DUCK:1);last[name]=a;any||=a>0;
    if(ctx?.state==='running'&&play)play.put(name,a,pair?.7+.75*Math.min(1,Math.max(0,x[1])):.82+.36*Math.min(1,Math.abs(q)/TONE[name][3]));
   }
   if(!ctx)return;
   if(any){loud=now();if(idle)resume()}
   // Три секунды тишины на всей странице — контекст засыпает, чтобы не тратить батарею.
   else if(!idle&&ctx.state==='running'&&now()-loud>3000&&![...list].some(a=>Object.values(a.levels).some(Boolean))){idle=true;ctx.suspend().catch(()=>{})}
  },
  hit(kind){
   api.last=kind;if(!ctx||!on()||document.hidden)return;
   if(idle)resume()?.then(()=>play.hit(kind));else if(ctx.state==='running'){loud=now();play.hit(kind)}
  },
  play({flows={},hits=[]}={},opt){api.set(flows,opt);if(!opt?.quiet)for(const h of hits)api.hit(h)}};
 list.add(api);return api;
}
const ICON=['M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11','M4 9v6h4l5 4V5L8 9zM16 9.500l5 5m0-5-5 5'];
function button(){
 const b=document.createElement('button');b.type='button';b.className='soundBtn';
 const draw=()=>{const k=on();b.setAttribute('aria-pressed',String(k));b.setAttribute('aria-label',k?'Звук включён':'Звук выключен');b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+ICON[k?0:1]+'"/></svg>'};
 b.onclick=()=>{try{localStorage.setItem(KEY,on()?'0':'1')}catch{}if(on())wake();else for(const a of list)a.set({});draw()};
 // Настройку сменили в открытом стенде узла или в другой вкладке.
 root.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)draw()});
 draw();return b;
}
const api={create,button,level,rig,TONE,HIT,MEDIA,get on(){return on()},get levels(){return Object.assign({},...[...list].map(a=>a.levels))},get state(){return ctx?.state||'none'},get voices(){return play?Object.keys(play.v):[]}};
if(typeof module==='object'&&module.exports)module.exports=api;else root.CISound=api;
})(typeof globalThis!=='undefined'?globalThis:this);
