// Экран комплекса «Клапан с ручным дублёром». Расчёт — manual-model.js, 3D — buildManual в view3d.js, меню позиционера — core/naryad/panel.js.
(()=>{
'use strict';
const $=id=>document.getElementById(id),M=ManualValve,fmt=(n,d=1)=>n.toFixed(d).replace('.',',');
const put=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t},press=(e,b)=>{if(e.getAttribute('aria-pressed')!==String(b))e.setAttribute('aria-pressed',String(b))};
const esc=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
let s,lab,hint,mode='solid',three=true,labels=false,failed=false,prev=null,drawn=null,tip=0,last=0;
try{localStorage.setItem('cis.viewed.globe-manual','1')}catch{}
const pos=PosDock({dev:'ts800',title:'Tissin TS800',lab:()=>three?lab:null,stage:()=>true,cover:{get:()=>s.cover,set:v=>{s.cover=v;render()}},
 note:()=>s.air<.15?'Коренной вентиль закрыт: воздуха нет. Дважды коснитесь жёлтой ручки перед ФР.':s.set<1.4&&s.fault!=='loop'?'После ФР нет давления: позиционеру нечем двигать клапан.':M.observe(s).held==='stop'?'Штурвал вкручен и держит ход.':''}),cover=pos.turn;
const snd=CISound.create();
function fresh(practice){
 pos.reset();s=M.initial();s.posit={target:mA=>pos.panel.target(mA),ctl:()=>pos.panel.ctl()};if(practice)s.task=0;
 $('fault').value='ok';last=s.x;prev=null;pos.panel.sync({x:s.x,mA:s.input,supply:s.pSup,t:s.t});
}
// ---------- штурвал ----------
function wheel(side){
 if(lab?.inspector.dismantle?.off('act'))return say('Привод с дублёром снят');
 const dir=-side,moved=M.turn(s,dir),h=s.wheelTo,pc=Math.round(100*h),x=Math.round(100*s.x);
 // Упор ещё не дошёл до штока: клапан стоит, и это надо объяснить.
 const idle=h>0&&s.x>h+.01||h<0&&s.x<1+h-.01?'. Сейчас ход '+x+' %, штурвал его не держит':'';
 say(!moved?(dir<0?'Штурвал вкручен до упора':'Штурвал выкручен до упора'):s.paused?'Пауза: штурвал повернётся, когда модель пойдёт':h===0?'Штурвал в нейтрали, ход свободный':(h<0?'Вкручен: ход не больше '+(100+pc)+' %':'Выкручен: ход не меньше '+pc+' %')+idle);
 if(moved)hint?.spin(side);
 render(true);
}
const hold=()=>{const w=s.wheelTo;return Math.abs(w)<.005?'Нейтраль · ход 0–100 %':w<0?'Ход не больше '+Math.round(100+100*w)+' %':'Ход не меньше '+Math.round(100*w)+' %'};
function say(t){put('wheelTip',t);$('wheelTip').classList.add('on');clearTimeout(tip);tip=setTimeout(()=>$('wheelTip').classList.remove('on'),2200)}
function view(use3d){
 if(use3d&&!lab&&!failed){
  try{lab=makeKomoto3D($('gl'))}catch(e){fallback(e);return}
  lab.turn.fr={get:()=>s.set,set:v=>{s.set=v;render()},shut:0,work:5};
  lab.turn.air={get:()=>s.air,set:v=>{s.air=Math.max(0,v);render()},shut:0,work:1};
  lab.turn.cover={get:()=>s.cover,set:pos.put,shut:0,work:1};
  // Стрелки у штурвала видны сразу после открытия, при касании штурвала и колонки и когда он приближен.
  hint=WheelHint({canvas:lab.canvas,camera:()=>lab.camera,wheel:()=>lab.wheel(),
   on:(near,poked)=>three&&!lab.inspector.dismantle?.off('act')&&(poked||/^(Штурвал|Обойма дублёра|Колонка ручного дублёра)$/.test(lab.inspector.chosen?.name||'')||near()),
   text:()=>({mid:hold(),note:'двойное касание — 25 % хода',inOff:s.wheelTo<=-1,outOff:s.wheelTo>=1})});
  lab.turn.wheel={tap:wheel,side:hint.side,at:hint.at};hint.poke(7000);
 }
 three=use3d&&!failed;
 for(const id of ['gl','modes','zoom','home'])$(id).hidden=!three;
 $('scheme').toggleAttribute('hidden',three);press($('two'),!three);press($('three'),three);render(true);
}
function fallback(e){console.warn('3D:',e);failed=true;$('three').disabled=true;view(false)}
function status(o){
 if(s.fault!=='ok')return M.FAULTS[s.fault].n;
 if(o.closed)return o.held==='lift'?'Вентиль закрыт · держит штурвал':'Коренной вентиль закрыт';
 if(o.held==='stop')return 'Держит штурвал';if(o.held==='lift')return 'Открыт штурвалом';
 if(o.weak&&s.x>.02&&Math.abs(s.v)<.01)return 'Не хватает давления';
 if(pos.panel.mode==='cal')return 'Автокалибровка';
 return Math.abs(s.v)>.01?(s.v>0?'Открывается':'Закрывается'):o.open?'Открыт':o.shut?'Закрыт':'На задании';
}
function render(force=false){
 const o=M.observe(s);s.screen=pos.screen;pos.tick();
 s.key=[s.air.toFixed(2),s.set.toFixed(2),s.wheel.toFixed(3),JSON.stringify(s.screen)].join();
 $('marks').hidden=!three||!labels;press($('labels'),labels);
 if(three){try{lab.render(s,o,mode,labels,force);hint.tick()}catch(e){fallback(e);return}}else drawManual($('scheme'),s,o);
 for(const b of $('modes').children)press(b,b.dataset.mode===mode);
 put('actual',fmt(o.value));put('percent',fmt(30*s.x)+' мм');$('travel').style.width=o.value+'%';
 put('status',status(o));put('pressure','Привод '+fmt(s.p,2)+' бар');
 put('loopOut',fmt(M.current(s))+' мА');if(+$('loop').value!==s.input)$('loop').value=s.input;if(+$('drive').value!==+s.set.toFixed(1))$('drive').value=s.set;
 put('wheelState',Math.abs(s.wheel)<.005?'нейтраль':s.wheel<0?'ход до '+Math.round(100+100*s.wheel)+' %':'открыт от '+Math.round(100*s.wheel)+' %');
 put('lid',s.cover>.5?'Закрыть крышку':'Снять крышку');press($('lid'),s.cover>.5);
 const rows=[['Сеть',(s.fault==='air'?'0':String(M.NET))+' бар'],['Коренной вентиль',o.closed?'закрыт':'открыт'],['После ФР',fmt(s.pSup,2)+' бар'],['Сигнал',fmt(M.current(s))+' мА'],['Задание позиционера',fmt(100*o.target)+' %'],['Привод',fmt(s.p,2)+' бар'],['Нужно пружине',fmt(M.spring(s.x),2)+' бар'],['Штурвал',$('wheelState').textContent]];
 const html=rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');if($('esdData').dataset.v!==html){$('esdData').dataset.v=html;$('esdData').innerHTML=html}
 $('fault').classList.toggle('bad',s.fault!=='ok');
 const f=M.FAULTS[s.fault];put('reason',s.fault==='ok'&&o.closed?'Коренной вентиль перед ФР закрыт. Давление упало до нуля, пружина закрыла клапан. Двойное касание вентиля в 3D открывает его.':s.fault==='ok'?'Комплекс исправен. Выберите отказ и найдите его по давлениям и ходу.':f.n+'. '+f.sym);
 const info=s.fault==='ok'?'':`<div class="fi"><b>Что проверить</b><ul>${f.chk.map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><p>${esc(f.note)}</p><small>Действия типовые. Конкретные операции — по РЭ изготовителя.</small></div>`;
 if($('finfo').dataset.v!==info){$('finfo').dataset.v=info;$('finfo').innerHTML=info}
 press($('hold'),s.paused);put('hold',s.paused?'Продолжить':'Пауза');press($('slow'),s.slow);sync();
 const n=M.GOALS.length;put('practice',s.task<0?'Начать практику →':s.task===n?'Повторить практику':'Выйти из практики');$('task').hidden=s.task<0;
 if(s.task>=0)put('task',s.task===n?'Практика пройдена. Нажмите «Сброс» для возврата к исходной модели.':(s.task+1)+' / '+n+' · '+M.GOALS[s.task].text);
 if(force||drawn!==s.history.at(-1)){drawn=s.history.at(-1);
  for(const [j,id] of [[1,'plan'],[2,'real']])$(id).setAttribute('points',s.history.map(r=>[(610-(s.t-r[0])*610/30).toFixed(1),(88-82*r[j]).toFixed(1)].join(',')).join(' '));put('clock',fmt(s.t)+' с')}
}
let owed=0;
function frame(t){
 const quiet=s.paused||document.hidden;
 if(prev!=null&&!document.hidden){
  owed+=Math.min(.25,(t-prev)/1000)*(s.slow?.25:1);const was=s.task;
  // Меню позиционера живёт на том же времени: панель получает ход каждые 20 мс модели.
  while(owed>=.02){owed-=.02;const x=s.x,v=s.v;M.step(s,.02);pos.panel.sync({x:s.x,mA:M.current(s),supply:s.pSup,t:s.t});
   const {lo,hi}=M.limits(s);if(!s.paused&&Math.abs(v)>.12&&(s.x>=hi&&x<hi||s.x<=lo&&x>lo))snd.hit('stop')}
  if(was!==s.task&&s.task===M.GOALS.length)try{localStorage.setItem('cis.passed.globe-manual','1')}catch{}
 }
 prev=t;const q=s.out;
 snd.set({feed:q.qFr,relief:q.qRelief,pos:Math.max(0,-q.qPos),posIn:Math.max(0,q.qPos),leak:q.qLeak,stem:s.v},{quiet});
 if(three||!s.paused)render();requestAnimationFrame(frame);
}
const setAir=v=>{s.set=Math.round(10*Math.min(8,Math.max(0,v)))/10;render()},setLoop=v=>{s.input=Math.round(10*Math.min(20,Math.max(4,v)))/10;render()};
$('fault').innerHTML=Object.entries(M.FAULTS).map(([k,v])=>`<option value="${k}">${v.n}</option>`).join('');
fresh();
const sync=sceneDock({scene:$('studio'),read:()=>({value:'Давление ФР '+fmt(s.set)+' бар',paused:s.paused,low:s.set<=0,high:s.set>=8}),adjust:d=>setAir(s.set+d*.1),pause:()=>$('hold').click()});
$('drive').oninput=e=>setAir(+e.target.value);$('loop').oninput=e=>setLoop(+e.target.value);
for(const [id,d] of [['loopDown',-1],['loopUp',1]]){const b=$(id);let timer,rep=false;b.onpointerdown=e=>{if(e.button)return;b.setPointerCapture(e.pointerId);rep=false;timer=setTimeout(function go(){rep=true;setLoop(s.input+d*.1);timer=setTimeout(go,70)},370)};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>clearTimeout(timer);b.onclick=e=>{if(!rep||!e.detail)setLoop(s.input+d*.4);rep=false};b.oncontextmenu=e=>e.preventDefault()}
$('lid').onclick=()=>cover(s.cover<.5);
$('three').onclick=()=>view(true);$('two').onclick=()=>view(false);$('labels').onclick=()=>{labels=!labels;render(true)};
$('home').onclick=()=>lab.home();$('plus').onclick=()=>lab.scale(1.2);$('minus').onclick=()=>lab.scale(1/1.2);
$('gl').onkeydown=e=>{if(['+','=','-'].includes(e.key))lab.scale(e.key==='-'?.85:1.18);if(e.key.startsWith('Arrow')){e.preventDefault();lab.orbit(e.key)}};
$('gl').addEventListener('cis:glgone',()=>fallback('Контекст WebGL потерян'));
for(const b of $('modes').children)b.onclick=()=>{mode=b.dataset.mode;render(true)};
$('fault').onchange=e=>{s.fault=e.target.value;render()};
$('info').onclick=()=>$('help').showModal();$('hold').onclick=()=>{s.paused=!s.paused;render()};$('slow').onclick=()=>{s.slow=!s.slow;render()};
const again=p=>{if(s.cover)pos.put(0);fresh(p);render(true)};
$('reset').onclick=()=>again(false);$('practice').onclick=()=>{if(s.task<0||s.task===M.GOALS.length)again(true);else{s.task=-1;render()}};
$('csv').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFFВремя с;Задание %;Ход %;Привод бар\r\n'+s.history.map(r=>r.map((v,i)=>fmt(i===1||i===2?v*100:v,3)).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='10-FV-104.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
window.ManualStand={get s(){return s},get lab(){return lab},get panel(){return pos.panel},sound:snd,wheel,cover};
view(true);requestAnimationFrame(frame);
})();
