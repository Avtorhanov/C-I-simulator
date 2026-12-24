/* Наряд: мультиметр. Собственный рисунок без марки, поле 760 × 560.
   Что показать, решает модель: set({value, ol, unit}). Здесь только вид: предел, установление, живая последняя цифра.
   Шкала 6000 отсчётов, 3 замера в секунду, гнездо мА отдельно — как у обычных ручных приборов (условно). */
(function(root){
'use strict';
const MODES=['off','V','ohm','mA'],ANGLE={off:-72,V:-24,ohm:24,mA:72};
const NAMES={off:'Выключен',V:'Постоянное напряжение',ohm:'Сопротивление',mA:'Постоянный ток, миллиамперы'};
const CX=232,CY=440,R=138,rad=a=>a*Math.PI/180,at=(a,r)=>[CX+r*Math.sin(rad(a)),CY-r*Math.cos(rad(a))];
const OPEN={V:{value:0},ohm:{value:null,ol:true},mA:{value:0}};// щупы ни к чему не подключены
// Пределы: верх, знаков после точки, множитель, обозначение на ЖК и для диктора.
const RANGES={V:[[6,3,1,'V','В'],[60,2,1,'V','В'],[600,1,1,'V','В']],
 ohm:[[600,1,1,'Ω','Ом'],[6e3,3,1e3,'kΩ','кОм'],[6e4,2,1e3,'kΩ','кОм'],[6e5,1,1e3,'kΩ','кОм'],[6e6,3,1e6,'MΩ','МОм'],[4e7,2,1e6,'MΩ','МОм']],
 mA:[[60,2,1,'mA','мА'],[400,1,1,'mA','мА']]};
const TAU=.09,FAST=100,SLOW=330;// постоянная установления, с; период показаний в движении и в покое, мс

/* Показание в пределе прибора. Последний предел превышен — OL. */
function format(mode,value,ol){
 const list=RANGES[mode],r=!ol&&list.find(r=>Math.abs(value)<r[0]*.99995);
 if(!r){const z=list.at(-1);return {digits:'OL',unit:z[3],say:'OL, больше предела измерения',bar:1,step:0}}
 return {digits:(value/r[2]).toFixed(r[1]),unit:r[3],say:(value/r[2]).toFixed(r[1]).replace('.',',')+' '+r[4],bar:Math.abs(value)/r[0],step:r[2]/10**r[1]};
}

/* ── Семисегментные цифры со скошенными концами ── */
const T=15,W=66,H=122,hs=(y)=>`M${T*.62} ${y}l${T/2} ${-T/2}H${W-T*1.12}l${T/2} ${T/2}l${-T/2} ${T/2}H${T*1.12}Z`,vs=(x,y,h)=>`M${x} ${y}l${T/2} ${T/2}V${y+h-T/2}l${-T/2} ${T/2}l${-T/2} ${-T/2}V${y+T/2}Z`;
const M=H/2,SEGS={a:hs(T/2),g:hs(M),d:hs(H-T/2),f:vs(T/2,T*.7,M-T*.9),b:vs(W-T/2,T*.7,M-T*.9),e:vs(T/2,M+T*.2,M-T*.9),c:vs(W-T/2,M+T*.2,M-T*.9)};
const GLYPH={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','-':'g',O:'abcdef',L:'def',' ':''};
const cell=j=>`<g transform="translate(${j*92} 0)">${Object.entries(SEGS).map(([k,d])=>`<path data-s="${j}${k}" d="${d}"/>`).join('')}${j<3?`<circle data-s="${j}." cx="79" cy="${H-7}" r="8"/>`:''}</g>`;

const grad=(id,c,v='x2="1" y2="1"')=>`<linearGradient id="nm-${id}" ${v}>${c.split(' ').map((x,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${x}"/>`).join('')}</linearGradient>`;
const JACK={mA:480,COM:575,V:670},JY=452;
const jack=(x,ring,name)=>`<text x="${x}" y="${JY-54}" class="nmInk" font-size="27" text-anchor="middle">${name}</text><circle cx="${x}" cy="${JY}" r="38" fill="#15181c"/><circle cx="${x}" cy="${JY}" r="34" fill="${ring}"/><circle cx="${x}" cy="${JY}" r="26" fill="#0b0d0f"/><circle cx="${x}" cy="${JY}" r="10" fill="url(#nm-metal)"/><circle cx="${x}" cy="${JY}" r="5.5" fill="#050607"/>`;
// Штекер щупа: изолированная гильза, рёбра, хвостовик и провод вниз за край корпуса.
const lead=(id,x,c,hi,lo)=>`<g class="nmLead" data-lead="${id}"><path d="M${x} ${JY+28}V680" stroke="#0007" stroke-width="27" transform="translate(5 3)"/><path d="M${x} ${JY+40}V680" stroke="${lo}" stroke-width="20"/><path d="M${x-4} ${JY+40}V680" stroke="${hi}" stroke-width="5" opacity=".6"/>
<path d="M${x-17} ${JY+20}h34l-5 46h-24Z" fill="${c}"/><path d="M${x-15} ${JY+37}h30M${x-13} ${JY+48}h26M${x-12} ${JY+58}h24" stroke="${lo}" stroke-width="4"/>
<circle cx="${x+2}" cy="${JY+5}" r="31" fill="#0008"/><circle cx="${x}" cy="${JY}" r="30" fill="${c}"/><circle cx="${x}" cy="${JY}" r="30" fill="url(#nm-round)"/><circle cx="${x}" cy="${JY}" r="21" fill="none" stroke="${lo}" stroke-width="3"/><circle cx="${x}" cy="${JY}" r="18" fill="${c}"/><path d="M${x-13} ${JY-9}a16 16 0 0 1 20 -5" stroke="${hi}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
const tick=a=>{const [x,y]=at(a,92),[u,v]=at(a,104);return `<path data-tick="${a}" d="M${x} ${y}L${u} ${v}"/>`};
const mark={off:'OFF',V:'V<tspan class="nmDC"> ⎓</tspan>',ohm:'Ω',mA:'mA<tspan class="nmDC"> ⎓</tspan>'};
const art=()=>`<svg class="nmArt" viewBox="0 0 760 560" aria-hidden="true"><defs>
${grad('rub','ffb066 ee7c22 d9640f b34a07 8f3903')}${grad('rub2','8f3903 c9590d f08a35','x2="0" y2="1"')}${grad('face','4a515a 343a42 272c33 20252b')}${grad('lip','0b0d10 1b1f24 59626c')}
${grad('metal','8b8e92 f3f3f1 a9abad 6c6f73 d8d8d6')}${grad('glass','a9b3a6 bcc6b6 b6c0b1 a4ae9f','x2="0" y2="1"')}${grad('grip','6b737d 454c55 2b3037 1b1f24','x2="1" y2="0"')}
<radialGradient id="nm-knob" cx=".36" cy=".28" r=".9"><stop stop-color="#5d656f"/><stop offset=".5" stop-color="#333941"/><stop offset="1" stop-color="#14171b"/></radialGradient>
<radialGradient id="nm-round" cx=".35" cy=".28" r=".85"><stop stop-color="#fff" stop-opacity=".45"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<filter id="nm-soft" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="2" dy="7" stdDeviation="6" flood-opacity=".6"/></filter>
<filter id="nm-grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix type="saturate" values="0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<clipPath id="nm-clip"><rect x="3" y="3" width="754" height="554" rx="72"/></clipPath></defs>
<g clip-path="url(#nm-clip)"><rect x="3" y="3" width="754" height="554" rx="72" fill="url(#nm-rub)"/>
${[3,725].map(x=>Array.from({length:9},(_,i)=>`<rect x="${x-6}" y="${150+i*30}" width="38" height="15" rx="7" fill="#7d3202"/><rect x="${x-6}" y="${153+i*30}" width="38" height="13" rx="6" fill="#e77a24"/>`).join('')).join('')}
<rect x="3" y="3" width="754" height="554" rx="72" fill="#000" filter="url(#nm-grain)" opacity=".1"/><rect x="6" y="6" width="748" height="548" rx="69" fill="none" stroke="#ffd2a3" stroke-width="3" opacity=".55"/>
<rect x="31" y="23" width="698" height="514" rx="50" fill="#5b2501"/><rect x="36" y="28" width="688" height="504" rx="46" fill="url(#nm-face)"/><rect x="38" y="30" width="684" height="500" rx="44" fill="none" stroke="#8d98a4" stroke-width="2" opacity=".5"/>
<rect x="36" y="28" width="688" height="504" rx="46" fill="#000" filter="url(#nm-grain)" opacity=".09"/>
<rect x="60" y="46" width="640" height="214" rx="26" fill="url(#nm-lip)"/><rect x="64" y="50" width="632" height="206" rx="22" fill="#0a0c0e"/><rect x="82" y="66" width="596" height="174" rx="8" fill="url(#nm-glass)"/>
<g class="nmLcd"><g class="nmTop" font-size="25"><text x="100" y="98" data-a="auto">AUTO</text><text x="100" y="130" data-a="dc">DC</text></g>
<g transform="translate(192 84) skewX(-5)">${[0,1,2,3].map(cell).join('')}</g><g transform="translate(150 84)"><path data-s="-" d="M0 61h30"/></g>
<text x="664" y="204" text-anchor="end" font-size="54" class="nmUnit"></text>
<g class="nmBar">${Array.from({length:61},(_,i)=>`<path d="M${104+i*9.1} 232v${i%10?-8:-14}"/>`).join('')}</g></g>
<path d="M82 74q0-8 8-8H430L300 240H90q-8 0-8-8Z" fill="#fff" opacity=".1"/><rect x="82" y="66" width="596" height="174" rx="8" fill="none" stroke="#1c211c" stroke-opacity=".45" stroke-width="4"/>
<g class="nmTicks">${MODES.map(m=>tick(ANGLE[m])).join('')}</g>
${MODES.map(m=>{const [x,y]=at(ANGLE[m],R);return `<text data-m="${m}" class="nmMark" x="${m==='off'?CX-110:m==='mA'?CX+108:x}" y="${y+12}" text-anchor="${m==='off'?'end':m==='mA'?'start':'middle'}" font-size="${m==='off'?29:36}">${mark[m]}</text>`}).join('')}
<circle cx="${CX}" cy="${CY}" r="87" fill="#0a0c0f"/><circle cx="${CX}" cy="${CY}" r="87" fill="none" stroke="#6d7781" stroke-width="2" opacity=".45"/>
<g filter="url(#nm-soft)"><g class="nmKnob" transform-origin="${CX} ${CY}"><circle cx="${CX}" cy="${CY}" r="79" fill="url(#nm-knob)"/>
${Array.from({length:30},(_,i)=>`<path d="M${CX} ${CY-78}v7" transform="rotate(${i*12} ${CX} ${CY})" stroke="#0a0c0e" stroke-width="5"/>`).join('')}
<rect x="${CX-24}" y="${CY-76}" width="48" height="150" rx="22" fill="#0b0d10"/><rect x="${CX-20}" y="${CY-74}" width="40" height="146" rx="19" fill="url(#nm-grip)"/><path d="M${CX} ${CY-64}v46" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g></g>
${jack(JACK.mA,'#a82a1f','mA')+jack(JACK.COM,'#33383e','COM')+jack(JACK.V,'#a82a1f','V Ω')}</g>
${lead('com',JACK.COM,'#2a2e33','#8b949d','#101316')+lead('red',JACK.V,'#d5372a','#ff9d8f','#8d1b12')+lead('mA',JACK.mA,'#d5372a','#ff9d8f','#8d1b12')}</svg>`;
const pc=(x,y,w,h)=>`left:${x/7.6}%;top:${y/5.6}%;width:${w/7.6}%;height:${h/5.6}%`;

function create(host,{onMode}={}){
 const box=document.createElement('section');box.className='nMeter';box.hidden=true;box.setAttribute('aria-label','Мультиметр');
 box.innerHTML=art()+`<div class="nmZones" role="radiogroup" aria-label="Режим мультиметра">${MODES.map(m=>{const [x,y]=at(ANGLE[m],R);return `<button type="button" role="radio" data-mode="${m}" aria-label="${NAMES[m]}" style="${pc(x-55,y-50,110,100)}"></button>`}).join('')}</div><div class="nmGrab" style="${pc(CX-85,CY-85,170,175)}"></div><output class="nmSay" aria-live="polite"></output>`;
 host.append(box);
 const q=s=>box.querySelector(s),segs=new Map([...box.querySelectorAll('[data-s]')].map(e=>[e.dataset.s,e])),bar=[...box.querySelectorAll('.nmBar path')];
 const knob=q('.nmKnob'),grab=q('.nmGrab'),unit=q('.nmUnit'),lcd=q('.nmLcd'),say=q('.nmSay'),zones=[...box.querySelectorAll('[data-mode]')];
 let mode='off',goal=null,now=null,wait=0,timer=0,last=0,test=0,modes=[],told='',quiet=0,n=0;
 const target=()=>goal&&mode!=='off'?goal.ol||goal.value==null?(goal.ol||mode==='ohm'?{ol:true}:{value:0}):goal:OPEN[mode];
 // Дрожание последней цифры: повторяемая последовательность, без случайных чисел.
 const jitter=()=>[0,0,1,0,-1,0,0,1,1,0,0,-1][n++%12];
 function lit(text,u,part){
  let k=3;const on=new Set();
  if(text==='all'){for(const id of segs.keys())on.add(id)}
  else{
   if(text[0]==='-'){on.add('-');text=text.slice(1)}
   for(let i=text.length-1;i>=0;i--){if(text[i]==='.'){on.add(k+'.');continue}for(const c of GLYPH[text[i]]||'')on.add(k+c);k--}
  }
  for(const [id,e] of segs)e.classList.toggle('on',on.has(id));
  if(unit.textContent!==u)unit.textContent=u;
  bar.forEach((e,i)=>e.classList.toggle('on',i<=part*60&&part>=0));
 }
 function tell(t){if(told!==t){told=t;say.textContent=t}}
 function tick(){
  clearTimeout(timer);timer=0;if(box.hidden||mode==='off')return;
  const t=performance.now(),dt=Math.min(.4,(t-last)/1000);last=t;
  if(test>t){timer=setTimeout(tick,test-t);return}
  const g=target();let busy=false;
  if(wait>t){lit('','',-1);busy=true}                       // подбор предела перед OL и сопротивлением
  else if(g.ol){now=null;show(format(mode,0,true))}
  else{
   if(now==null)now=mode==='ohm'?g.value*1.06:0;
   now+=(g.value-now)*(1-Math.exp(-dt/TAU));
   const f=format(mode,now);busy=Math.abs(g.value-now)>Math.max(f.step*1.5,Math.abs(g.value)*.004);
   if(!busy)now=g.value;
   const v=busy||!now?now:Math.max(0,now+jitter()*f.step);show(format(mode,now<0?now:v),busy,format(mode,g.value).say);
  }
  timer=setTimeout(tick,busy?FAST:SLOW);
 }
 function show(f,busy=false,text=f.say){lit(f.digits,f.unit,f.bar);if(busy)quiet=0;else if(++quiet===2||f.digits==='OL')tell(NAMES[mode]+': '+text)}
 const wake=()=>{if(timer)clearTimeout(timer);last=performance.now();timer=0;tick()};
 function restart(){now=null;quiet=0;told='';const g=target();wait=mode==='ohm'||g?.ol?performance.now()+320:0}
 function turn(a){knob.style.transform=`rotate(${a}deg)`}
 function setMode(m,from){
  if(!MODES.includes(m))return;const was=mode;mode=m;turn(ANGLE[m]);
  box.dataset.state=m;for(const z of zones){const on=z.dataset.mode===m;z.setAttribute('aria-checked',on);z.tabIndex=on?0:-1}
  if(m===was&&from)return;
  // Показание прошлого режима недействительно, пока страница не даст новое через set().
  goal=null;restart();
  if(m==='off'){clearTimeout(timer);timer=0;lcd.classList.add('off');lit('','',-1);tell(NAMES.off)}
  else{lcd.classList.remove('off');q('[data-a=dc]').style.opacity=m==='ohm'?0:1;if(was==='off'){test=performance.now()+240;lit('all','',1);wait&&=test+200}}
  if(from)onMode?.(m);
  if(m!=='off')wake();
 }
 /* Переключатель: касание отметки, поворот пальцем, стрелки клавиатуры. */
 for(const z of zones){z.onclick=()=>setMode(z.dataset.mode,true);z.onkeydown=e=>{
  const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();
  const m=MODES[Math.max(0,Math.min(3,MODES.indexOf(mode)+d))];setMode(m,true);zones[MODES.indexOf(m)].focus()}}
 let hold=null;
 const angle=e=>{const r=grab.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height*85/175;return Math.atan2(x,-y)*180/Math.PI},near=a=>MODES.reduce((b,m)=>Math.abs(ANGLE[m]-a)<Math.abs(ANGLE[b]-a)?m:b,mode);
 grab.onpointerdown=e=>{if(e.button||hold)return;try{grab.setPointerCapture(e.pointerId)}catch{}hold={id:e.pointerId,a:angle(e),from:ANGLE[mode],turn:0,moved:false}};
 grab.onpointermove=e=>{if(hold?.id!==e.pointerId)return;const a=angle(e);let d=a-hold.a;d-=360*Math.round(d/360);hold.a=a;hold.turn+=d;
  if(!hold.moved&&Math.abs(hold.turn)<6)return;hold.moved=true;box.classList.add('drag');turn(Math.max(-80,Math.min(80,hold.from+hold.turn)))};
 const drop=e=>{if(hold?.id!==e.pointerId)return;const h=hold;hold=null;box.classList.remove('drag');
  if(h.moved)setMode(e.type==='pointerup'?near(h.from+h.turn):mode,true);
  // Касание без поворота: следующее положение по кругу.
  else if(e.type==='pointerup')setMode(MODES[(MODES.indexOf(mode)+1)%4],true)};
 grab.onpointerup=grab.onpointercancel=drop;
 box.oncontextmenu=e=>e.preventDefault();
 setMode('off');
 return {
  el:box,
  show(list=[]){modes=[...list];goal=null;restart();box.hidden=false;if(mode!=='off')wake()},
  hide(){box.hidden=true;hold=null;clearTimeout(timer);timer=0},
  // Можно звать каждый кадр: заново показание устанавливается только при скачке.
  set(m){
   const was=target();goal=m&&{value:m.value??null,ol:!!m.ol};
   const g=target();if(!g||mode==='off')return;
   if(!!was?.ol!==!!g.ol){now=null;quiet=0;wait=Math.max(wait,performance.now()+200)}
   else if(!g.ol&&Math.abs((was.value||0)-g.value)>Math.max(.02,Math.abs(g.value)*.01)){quiet=0;if(now!=null&&timer){clearTimeout(timer);timer=setTimeout(tick,FAST)}}
   if(!timer&&!box.hidden)wake();
  },
  get mode(){return mode},set mode(m){setMode(m)},
  get modes(){return modes},
  get text(){return told}
 };
}
root.NaryadMeter={create,format};
if(typeof module==='object'&&module.exports)module.exports=root.NaryadMeter;
})(globalThis);
