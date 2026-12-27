/* Звуки пневматики: воздух, ход клапана, щелчок соленоида. Файлов нет, звук собирается из шума в Web Audio.
   Громкость и тембр берутся из расчёта стенда: нет расхода — нет звука.
     const snd=CISound.create();                     один на страницу
     snd.set({feed:л/с, relief:л/с, …}, {quiet});    каждый кадр; quiet — пауза или замедление
     snd.hit('click'|'stop');                        разовые звуки
     CISound.button()                                кнопка «Звук», запоминается для всех стендов (cis.sound)
   Браузер разрешает звук после первого касания. Тембр и громкость условные. */
(function(root){
'use strict';
// [частота полосы, Гц; добротность; громкость; расход полной громкости, л/с; как быстро растёт, с]
const TONE={
 feed:[2100,.7,.05,2.5,.09],     // подача через ФР или бустер: мягкое шипение в трубе
 relief:[4300,1,.13,.5,.04],     // ФР сбрасывает лишнее давление
 pos:[5200,1.2,.10,.6,.03],      // выхлоп позиционера
 posIn:[3000,1.4,.035,.6,.03],   // позиционер наполняет привод
 sov:[3400,.8,.2,1.2,.015],      // выхлоп соленоида: резкий
 exhaust:[1250,.5,.34,7,.03],    // выхлоп бустера: глубокий, самый громкий
 leak:[6100,1.6,.12,.4,.12],     // утечка: ровный свист
 stem:[190,.9,.16,.35,.06]};     // ход: низкий шорох штока, вместо расхода — скорость, доля хода в секунду
let ctx=null,noise=null,out=null;const KEY='cis.sound',list=new Set();
const on=()=>{try{return localStorage.getItem(KEY)!=='0'}catch{return true}};
function wake(){
 if(!on())return;
 const A=root.AudioContext||root.webkitAudioContext;if(!A)return;
 if(!ctx){
  try{ctx=new A()}catch{return}
  noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const d=noise.getChannelData(0);let s=7;
  for(let i=0;i<d.length;i++){s=(s*16807)%2147483647;d[i]=s/1073741823.5-1}
  out=ctx.createDynamicsCompressor();const g=ctx.createGain();g.gain.value=.9;out.connect(g).connect(ctx.destination);
 }
 if(ctx.state==='suspended'&&!document.hidden)ctx.resume().catch(()=>{});
}
if(root.addEventListener){
 for(const e of ['pointerup','keydown'])root.addEventListener(e,wake,{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else if(on())ctx.resume().catch(()=>{})});
}
// Громкость 0…1 по расходу: корень, чтобы слабый сброс тоже был слышен. Ниже порога тишина.
const level=(name,q)=>{const [, , vol,full]=TONE[name],k=Math.abs(q)/full;return k<.02?0:vol*Math.min(1,Math.sqrt(k))};
function create(){
 const v={},last={};
 function voice(name){
  if(v[name])return v[name];
  const [f,q]=TONE[name],src=ctx.createBufferSource(),band=ctx.createBiquadFilter(),g=ctx.createGain();
  src.buffer=noise;src.loop=true;band.type='bandpass';band.frequency.value=f;band.Q.value=q;g.gain.value=0;
  src.connect(band).connect(g).connect(out);src.start(0,Math.random()*1.5);return v[name]={band,g,f};
 }
 const api={levels:last,
  set(flows,{quiet=false}={}){
   for(const name in flows){
    const a=quiet||!on()?0:level(name,flows[name]);last[name]=a;
    if(!ctx||ctx.state!=='running'||!a&&!v[name])continue;
    const n=voice(name),t=ctx.currentTime;n.g.gain.setTargetAtTime(a,t,TONE[name][4]);
    // Чем больше расход, тем выше шипение.
    n.band.frequency.setTargetAtTime(n.f*(.82+.36*Math.min(1,Math.abs(flows[name])/TONE[name][3])),t,.06);
   }
  },
  hit(kind){
   api.last=kind;if(!ctx||ctx.state!=='running'||!on())return;
   const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain(),[f,len,vol]=kind==='click'?[1500,.035,.13]:[95,.16,.3];
   o.type=kind==='click'?'square':'sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.45,t+len);
   g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g).connect(out);o.start(t);o.stop(t+len+.02);
  }};
 list.add(api);return api;
}
const ICON=['M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11','M4 9v6h4l5 4V5L8 9zM16 9.500l5 5m0-5-5 5'];
function button(){
 const b=document.createElement('button');b.type='button';b.className='soundBtn';
 const draw=()=>{const k=on();b.setAttribute('aria-pressed',String(k));b.setAttribute('aria-label',k?'Звук включён':'Звук выключен');b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+ICON[k?0:1]+'"/></svg>'};
 b.onclick=()=>{try{localStorage.setItem(KEY,on()?'0':'1')}catch{}if(on())wake();else for(const a of list)a.set(Object.fromEntries(Object.keys(TONE).map(k=>[k,0])));draw()};
 draw();return b;
}
// Комплекс 10-XZV-103 (стенд и «Наряд»): снимок esd-model.js → звуки. x — доля хода, t — время модели, с.
function esd(snd){
 let x0=null,t0=0,on=null;
 return (r,x,t,quiet)=>{
  const v=x0==null||t<=t0?0:(x-x0)/(t-t0),valves=r.sovR.pass+'|'+r.sovP.pass,pos=q=>Math.max(0,q||0);
  if(on!==null&&on!==valves&&!quiet)snd.hit('click');on=valves;
  if(x0!=null&&!quiet&&(x>=.999&&x0<.999||x<=.001&&x0>.001)&&Math.abs(v)>.08)snd.hit('stop');
  if(t!==t0||quiet)snd.set({feed:Math.max(pos(r.qB),pos(r.frFlow)*.5),exhaust:pos(-r.qB),sov:pos(r.ex1)+pos(r.ex2),pos:pos(-r.qRelay),posIn:pos(r.qRelay),leak:pos(Math.abs(r.qLeak||0)),stem:v},{quiet});
  x0=x;t0=t;
 };
}
const api={create,button,esd,level,TONE,get on(){return on()},get state(){return ctx?.state||'none'}};
if(typeof module==='object'&&module.exports)module.exports=api;else root.CISound=api;
})(typeof globalThis!=='undefined'?globalThis:this);
