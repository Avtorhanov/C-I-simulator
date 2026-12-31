// Экран комплекса «Клапан с ручным дублёром». Расчёт — manual-model.js, 3D — buildManual в view3d.js, меню позиционера — core/naryad/panel.js.
(()=>{
'use strict';
const $=id=>document.getElementById(id),M=ManualValve,fmt=(n,d=1)=>n.toFixed(d).replace('.',',');
const put=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t},press=(e,b)=>{if(e.getAttribute('aria-pressed')!==String(b))e.setAttribute('aria-pressed',String(b))};
const esc=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
let s,lab,hint,mode='solid',three=true,labels=false,failed=false,prev=null,drawn=null,tip=0,last=0;
try{localStorage.setItem('cis.viewed.globe-manual','1')}catch{}
const pos=PosDock({dev:'ts800',title:'Tissin TS800',lab:()=>three?lab:null,stage:()=>true,cover:{get:()=>s.cover,set:v=>{s.cover=v;render()}},
 note:()=>s.air<.15?'Коренной вентиль закрыт: воздуха нет. Дважды коснитесь жёлтой ручки перед ФР.':s.set<1.4&&s.fault!=='loop'?'После ФР нет давления: позиционеру нечем двигать клапан.':M.observe(s).held==='stop'?'Клапан прикрыт ручным дублёром, выше он не пойдёт.':'',aside:()=>!!lab?.part}),cover=pos.turn;
const snd=CISound.create(),hear=CISoundFlow.manual();
function fresh(practice){
 pos.reset();s=M.initial();s.posit={target:mA=>pos.panel.target(mA),ctl:()=>pos.panel.ctl()};if(practice)s.task=0;
 $('fault').value='ok';last=s.x;prev=null;pos.panel.sync({x:s.x,mA:s.input,supply:s.pSup,t:s.t});
}
// ---------- штурвал ----------
function wheel(){
 if(lab?.inspector.dismantle?.off('act'))return say('Привод с дублёром снят');
 M.turn(s);if(s.paused)say('Пауза: штурвал повернётся, когда модель пойдёт');render(true);
}
// ---------- крышка БКВ ----------
// Снимается на месте, как крышка позиционера: клапан ходит, под крышкой видны кулачки, выключатели и клеммы.
const strip=()=>lab?.inspector.dismantle;
let studied=false,apart=false,entered=false;
// Снято что-то, кроме крышек.
const opened=()=>!!strip()?.cold&&strip().off('bkvLid');
function bkvLid(on=s.bkvLid<.5){
 if(on===s.bkvLid>.5)return;
 // Снятое из блока сначала возвращают на место.
 if(!on&&opened())return strip().put('bkvLid');
 // Крышку сняли сами, а не в разборке комплекса: «Разобрать» теперь снимает начинку БКВ.
 if(on&&three&&lab&&!strip()?.cold&&!strip()?.open)lab.study('bkv');
 if(three&&lab)lab.twist('bkv',+on);else{s.bkvLid=+on;render(true)}
}
function study(){
 const on=s.bkvLid>.6,d=strip(),loose=!!lab?.part&&!!d?.cold;
 if(on)entered=true;if(entered&&s.bkvLid<.01&&!d?.active){entered=false;lab?.study(null)}
 d?.sync('bkvLid',s.bkvLid>.5);s.box.off=!!d&&['b.wires','b.terminal'].some(d.off);
 if(apart!==loose&&on&&lab?.part)lab.aimBkv(loose);apart=loose;
 if(on!==studied){studied=on;if(three&&lab&&!strip()?.cold){if(on){if(!strip()?.open)CIFrame.open('');lab.aimBkv()}else if(!pos.open)lab.home()}}
}
for(const e of ['cis:cold','cis:whole'])addEventListener(e,()=>{if(studied&&!(e==='cis:cold'&&lab?.part))lab?.home()});
addEventListener('cis:assemble',()=>bkvLid(false));
function say(t){put('wheelTip',t);$('wheelTip').classList.add('on');clearTimeout(tip);tip=setTimeout(()=>$('wheelTip').classList.remove('on'),2200)}
function view(use3d){
 if(use3d&&!lab&&!failed){
  try{lab=makeKomoto3D($('gl'))}catch(e){fallback(e);return}
  lab.turn.fr={get:()=>s.set,set:v=>{s.set=v;render()},shut:0,work:5};
  lab.turn.air={get:()=>s.air,set:v=>{s.air=Math.max(0,v);render()},shut:0,work:1};
  lab.turn.bkv={get:()=>s.bkvLid,set:v=>{s.bkvLid=v;render()},shut:0,work:1,tap:()=>bkvLid()};
  lab.turn.cover={get:()=>s.cover,set:pos.put,shut:0,work:1};
  // Положение дублёра видно, пока выбран штурвал, и бледно — пока он идёт.
  hint=WheelHint({canvas:lab.canvas,camera:()=>lab.camera,wheel:()=>lab.wheel(),value:()=>three&&!lab.inspector.dismantle?.off('act')?s.wheel:null,
   chosen:()=>/^(Штурвал|Обойма дублёра|Колонка ручного дублёра)$/.test(lab.inspector.chosen?.name||'')});
  lab.turn.wheel={tap:wheel};
 }
 three=use3d&&!failed;
 for(const id of ['gl','modes','zoom','home'])$(id).hidden=!three;
 $('scheme').toggleAttribute('hidden',three);press($('two'),!three);press($('three'),three);render(true);
}
function fallback(e){console.warn('3D:',e);failed=true;$('three').disabled=true;view(false)}
function status(o){
 if(s.fault!=='ok')return M.FAULTS[s.fault].n;
 if(o.closed)return o.held==='lift'?'Вентиль закрыт · открыт вручную':'Коренной вентиль закрыт';
 if(o.held==='stop')return 'Прикрыт вручную';if(o.held==='lift')return 'Открыт вручную';
 if(o.weak&&s.x>.02&&Math.abs(s.v)<.01)return 'Не хватает давления';
 if(pos.panel.mode==='cal')return 'Автокалибровка';
 return Math.abs(s.v)>.01?(s.v>0?'Открывается':'Закрывается'):o.open?'Открыт':o.shut?'Закрыт':'На задании';
}
function render(force=false){
 const o=M.observe(s);s.screen=pos.screen;pos.tick();study();
 s.key=[s.air.toFixed(2),s.set.toFixed(2),s.wheel.toFixed(3),JSON.stringify(s.screen),s.bkvLid.toFixed(3),JSON.stringify(s.box),!!lab?.part&&strip()?.taken.join()].join();
 $('marks').hidden=!three||!labels;press($('labels'),labels);
 if(three){try{lab.render(s,o,mode,labels,force);hint.tick()}catch(e){fallback(e);return}}else drawManual($('scheme'),s,o);
 for(const b of $('modes').children)press(b,b.dataset.mode===mode);
 put('actual',fmt(o.value));put('percent',fmt(30*s.x)+' мм');$('travel').style.width=o.value+'%';
 put('status',status(o));put('pressure','Привод '+fmt(s.p,2)+' бар');
 put('loopOut',fmt(M.current(s))+' мА');if(+$('loop').value!==s.input)$('loop').value=s.input;if(+$('drive').value!==+s.set.toFixed(1))$('drive').value=s.set;
 put('lid',s.cover>.5?'Закрыть крышку':'Снять крышку');press($('lid'),s.cover>.5);
 put('lidBkv',s.bkvLid>.5?'Закрыть БКВ':'Открыть БКВ');press($('lidBkv'),s.bkvLid>.5);
 $('bkvRead').hidden=s.bkvLid<.6||pos.open||!!strip()?.open||!!strip()?.cold&&!lab.part;
 $('bkvTune').hidden=s.bkvLid<.6;for(const k of ['camC','camO']){if(+$(k).value!==s.box[k])$(k).value=s.box[k];put(k+'Out',s.box[k]+'°')}
 if($('fault').value!==s.fault)$('fault').value=s.fault;
 if(!$('bkvRead').hidden){const h='<span><b>Вал</b>'+fmt(o.box.shaft,0)+'°</span>'+o.box.pairs.map(([n,v])=>`<span class="${v?'on':''}"><b>${n}</b>${v?'замкнут':'разомкнут'}</span>`).join('');if($('bkvRead').dataset.v!==h){$('bkvRead').dataset.v=h;$('bkvRead').innerHTML=h}}
 const rows=[['Сеть',(s.fault==='air'?'0':String(M.NET))+' бар'],['Коренной вентиль',o.closed?'закрыт':'открыт'],['После ФР',fmt(s.pSup,2)+' бар'],['Сигнал',fmt(M.current(s))+' мА'],['Задание позиционера',fmt(100*o.target)+' %'],['Привод',fmt(s.p,2)+' бар'],['Нужно пружине',fmt(M.spring(s.x),2)+' бар'],['БКВ «Закрыто», 2–3',o.bkv.shut?'замкнут':'разомкнут'],['БКВ «Открыто», 5–6',o.bkv.open?'замкнут':'разомкнут'],['Цепи БКВ',o.box.power?'под питанием':'питание снято']];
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
 const quiet=s.paused||s.slow||document.hidden;
 if(prev!=null&&!document.hidden){
  owed+=Math.min(.25,(t-prev)/1000)*(s.slow?.25:1);const was=s.task;
  // Меню позиционера живёт на том же времени: панель получает ход каждые 20 мс модели.
  s.bare=!!lab?.inspector.dismantle?.cold&&!lab.part;
  while(owed>=.02){owed-=.02;M.step(s,.02);pos.panel.sync({x:s.x,mA:M.current(s),supply:s.pSup,t:s.t})}
  if(was!==s.task&&s.task===M.GOALS.length)try{localStorage.setItem('cis.passed.globe-manual','1')}catch{}
 }
 prev=t;snd.set(hear(s),{quiet});
 if(three||!s.paused)render();requestAnimationFrame(frame);
}
const setAir=v=>{s.set=Math.round(10*Math.min(8,Math.max(0,v)))/10;render()},setLoop=v=>{s.input=Math.round(10*Math.min(20,Math.max(4,v)))/10;render()};
$('fault').innerHTML=Object.entries(M.FAULTS).map(([k,v])=>`<option value="${k}">${v.n}</option>`).join('');
fresh();
const sync=sceneDock({scene:$('studio'),read:()=>({value:'Давление ФР '+fmt(s.set)+' бар',paused:s.paused,low:s.set<=0,high:s.set>=8}),adjust:d=>setAir(s.set+d*.1),pause:()=>$('hold').click()});
$('drive').oninput=e=>setAir(+e.target.value);$('loop').oninput=e=>setLoop(+e.target.value);
for(const [id,d] of [['loopDown',-1],['loopUp',1]]){const b=$(id);let timer,rep=false;b.onpointerdown=e=>{if(e.button)return;b.setPointerCapture(e.pointerId);rep=false;timer=setTimeout(function go(){rep=true;setLoop(s.input+d*.1);timer=setTimeout(go,70)},370)};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>clearTimeout(timer);b.onclick=e=>{if(!rep||!e.detail)setLoop(s.input+d*.4);rep=false};b.oncontextmenu=e=>e.preventDefault()}
$('lid').onclick=()=>cover(s.cover<.5);$('lidBkv').onclick=()=>bkvLid();
$('three').onclick=()=>view(true);$('two').onclick=()=>view(false);$('labels').onclick=()=>{labels=!labels;render(true)};
$('home').onclick=()=>lab.home();$('plus').onclick=()=>lab.scale(1.2);$('minus').onclick=()=>lab.scale(1/1.2);
$('gl').onkeydown=e=>{if(['+','=','-'].includes(e.key))lab.scale(e.key==='-'?.85:1.18);if(e.key.startsWith('Arrow')){e.preventDefault();lab.orbit(e.key)}};
$('gl').addEventListener('cis:glgone',()=>fallback('Контекст WebGL потерян'));
for(const b of $('modes').children)b.onclick=()=>{mode=b.dataset.mode;render(true)};
// Отказ под крышкой БКВ не виден: стенд снимает её сам.
$('fault').onchange=e=>{M.fault(s,e.target.value);if(/^bkv(C|O|Wire|Sw)$/.test(s.fault))bkvLid(true);render()};
for(const k of ['camC','camO'])$(k).oninput=e=>{M.tune(s,k,+e.target.value);render()};
$('info').onclick=()=>$('help').showModal();$('hold').onclick=()=>{s.paused=!s.paused;render()};$('slow').onclick=()=>{s.slow=!s.slow;render()};
const again=p=>{if(s.cover)pos.put(0);const kept=opened()?s.bkvLid:0;fresh(p);s.bkvLid=kept;if(!kept&&lab)lab.twist('bkv',0);render(true)};
$('reset').onclick=()=>again(false);$('practice').onclick=()=>{if(s.task<0||s.task===M.GOALS.length)again(true);else{s.task=-1;render()}};
$('csv').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFFВремя с;Задание %;Ход %;Привод бар\r\n'+s.history.map(r=>r.map((v,i)=>fmt(i===1||i===2?v*100:v,3)).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='10-FV-104.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
window.ManualStand={get s(){return s},get lab(){return lab},get panel(){return pos.panel},sound:snd,wheel,cover,bkvLid};
view(true);requestAnimationFrame(frame);
})();
