/* Звук стендов: шипение воздуха при впуске в привод и выпуске. Других звуков нет. Файлов нет, всё собирается в Web Audio.
   Громкость и тембр берутся из расчёта стенда: нет расхода — нет звука.
     const snd=CISound.create();                     один на страницу
     snd.set({feed:л/с, pos:л/с, …}, {quiet});       каждый кадр, полный снимок: чего в нём нет, то молчит;
                                                     quiet — пауза, замедление, свёрнуто
     snd.levels                                      громкость каждого голоса сейчас, 0 — молчит
     CISound.button()                                кнопка «Звук», запоминается для всех стендов (cis.sound)
   Какие величины модели во что превращаются — core/sound-flow.js.
   Браузер разрешает звук после первого касания. Молчащие голоса удаляются, без звука контекст засыпает. Тембр и громкость условные. */
(function(root){
'use strict';
// [частота, Гц; добротность; громкость; полный расход, л/с]. Белый шум через полосу, одно цельное «пшшш» на весь ход.
const TONE={
 feed:[2100,.7,.26,2.5],    // подача через ФР, бустер или соленоид: мягкое шипение
 relief:[4300,1,.30,.5],    // ФР сбрасывает лишнее давление
 pos:[4600,1,.34,.6],       // выхлоп позиционера
 posIn:[2900,1.1,.28,.6],   // позиционер наполняет привод
 sov:[3400,.8,.42,1.2],     // выхлоп соленоида: резкий
 exhaust:[1250,.5,.55,7]};  // выхлоп бустера: глубокий, самый громкий
const RISE=.02,FALL=.11;   // как быстро голос появляется и гаснет, с
let ctx=null,play=null,idle=false,loud=0;const KEY='cis.sound',list=new Set();
const on=()=>{try{return localStorage.getItem(KEY)!=='0'}catch{return true}};

const random=s=>()=>(s=(s*16807)%2147483647)/1073741823.5-1;// −1…1, детерминированный
// Сжатый воздух: сильный толчок в первые доли секунды, дальше ровное шипение. Толчок звучит один раз: по кругу идёт буфер от LOOP, с.
const LOOP=1;
function hiss(d,rate){const r=random(97);for(let i=0;i<d.length;i++)d[i]=r()*(.34+.5*Math.exp(-7*i/rate))}

// Голоса в одном аудиоконтексте. Проверка тембра даёт сюда OfflineAudioContext.
function rig(c){
 const v={},out=c.createDynamicsCompressor(),master=c.createGain();let buffer=null;
 out.threshold.value=-14;out.knee.value=10;out.ratio.value=12;out.attack.value=.002;master.gain.value=.68;out.connect(master).connect(c.destination);
 function voice(name){
  if(!buffer){buffer=c.createBuffer(1,Math.round(2.6*c.sampleRate),c.sampleRate);hiss(buffer.getChannelData(0),c.sampleRate)}
  const [f,q]=TONE[name],src=c.createBufferSource(),band=c.createBiquadFilter(),g=c.createGain();
  src.buffer=buffer;src.loop=true;src.loopStart=LOOP;src.loopEnd=buffer.duration;g.gain.value=0;band.type='bandpass';band.frequency.value=f;band.Q.value=q;
  src.connect(band).connect(g).connect(out);src.start(0);
  return v[name]={src,band,g,f,a:0,k:0,since:0};
 }
 return {v,
  // a — громкость, k — во сколько раз выше основная частота
  put(name,a,k=1){
   let n=v[name];const t=c.currentTime;
   if(!a){
    if(!n)return;
    if(n.a){n.a=0;n.since=t;n.g.gain.setTargetAtTime(0,t,FALL)}
    else if(t-n.since>9*FALL+.1){n.src.stop();n.g.disconnect();delete v[name]}
    return;
   }
   // Новый впуск или сброс начинается со своего толчка.
   if(n&&!n.a){n.src.stop(t+.3);n=null}
   n||=voice(name);
   // Команды идут, только когда величина заметно изменилась.
   if(Math.abs(a-n.a)>.012*TONE[name][2]||!n.a){n.a=a;n.g.gain.setTargetAtTime(a,t,RISE)}
   if(Math.abs(k-n.k)>.015){n.k=k;n.band.frequency.setTargetAtTime(n.f*k,t,.06)}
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
 const api={levels:last,
  set(flows,{quiet=false}={}){
   const mute=quiet||!on();let any=false;
   for(const name in flows)last[name]??=0;
   for(const name in last){
    // Чем больше расход, тем выше шипение.
    const q=flows[name]??0,a=mute?0:level(name,q);last[name]=a;any||=a>0;
    if(ctx?.state==='running'&&play)play.put(name,a,.82+.36*Math.min(1,Math.abs(q)/TONE[name][3]));
   }
   if(!ctx)return;
   if(any){loud=now();if(idle)resume()}
   // Три секунды тишины на всей странице — контекст засыпает, чтобы не тратить батарею.
   else if(!idle&&ctx.state==='running'&&now()-loud>3000&&![...list].some(a=>Object.values(a.levels).some(Boolean))){idle=true;ctx.suspend().catch(()=>{})}
  }};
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
const api={create,button,level,rig,TONE,get on(){return on()},get levels(){return Object.assign({},...[...list].map(a=>a.levels))},get state(){return ctx?.state||'none'},get voices(){return play?Object.keys(play.v):[]}};
if(typeof module==='object'&&module.exports)module.exports=api;else root.CISound=api;
})(typeof globalThis!=='undefined'?globalThis:this);
