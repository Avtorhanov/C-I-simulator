(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {initial,observe,step,goals}=KomotoModel;
const fmt=(n,d=1)=>n.toFixed(d).replace('.',',');
const put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
const pressed=(el,b)=>{if(el.getAttribute('aria-pressed')!==String(b))el.setAttribute('aria-pressed',String(b))};
const states=[initial(false),initial(true)];
let s,diagram,lab,mode='solid',three=true,labels=false,failed=false,prev,tracking=false;
try{document.documentElement.dataset.skin=JSON.parse(localStorage.getItem('cis.skin')??'"navy"')}catch{}
const doc=(path,txt)=>`<a href="https://www.thaipnb.co.th/wp-content/uploads/2024/01/${path}.pdf" target="_blank" rel="noopener">${txt}</a>`;
function select(rot){
  s=states[+rot];
  $('demand').hidden=rot;
  $('contacts').hidden=!rot;
  pressed($('lv'),!rot);pressed($('xzv'),rot);
  put('type',rot?'KOMOTO   /   AO-3811':'KOMOTO   /   AO-3607');
  put('title',rot?'Дисковый затвор':'Регулирующий клапан');
  put('unit',rot?'°':'мм');
  put('commandTitle',rot?'Команда на SOV':'Ток задания');
  const cmds=rot?[[0,'Закрыть'],[1,'Открыть']]:[4,8,12,16,20].map(v=>[v,v]);
  $('commands').innerHTML=cmds.map(([v,t])=>`<button data-set="${v}">${t}</button>`).join('');
  for(const b of $('commands').children)b.onclick=()=>set(+b.dataset.set);
  $('fault').innerHTML=Object.entries({ok:'Исправно',air:'Потеря воздуха',jam:rot?'Заклинивание диска':'Заклинивание штока',...(rot?{limit:'Обрыв ZSO',sov:'SOV не переключается'}:{loop:'Обрыв петли 4–20 мА'})}).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  $('fault').value=s.fault;
  put('limits',rot?'Учебный БКВ 2 × SPDT. Привязка «Ямала» к тегу по фото не установлена.':'Шкала 30 мм по фото. Линейное задание и закрытие пружиной приняты для упражнения.');
  $('math').innerHTML=rot?
    '<p>В учебной схеме SOV подаёт воздух в цилиндр при команде открытия. При сбросе давления пружина возвращает диск. Доля хода поршня x стремится к (p − 0,8) / 3, где p в барах. Угол симметричной кулисы θ = 45° + atan(2x − 1) · 180°/π. Упоры при 0° и 90° включают ZSC и ZSO. При обрыве ZSO механическое положение не меняется.</p>':
    '<p>Задание u = (I − 4) / 16. Давление под мембраной стремится к 0,4 + 1,6u бар, ход к 30 · (p − 0,4) / 1,6 мм. При обрыве петли модель выпускает воздух. Модель позиционера упрощена, алгоритм конкретного прибора неизвестен.</p>';
  $('refs').innerHTML=rot?
    `IMG_2474, 2475, 2478, 2479 и отдельный БКВ IMG_1805. ${doc('Series-10_Butterfly-Valve','B-100, с. 3–6')}, ${doc('Series-3800_Cylinder-Actuator','A-380, с. 1–2')}, ${doc('Manual_Series-3800_Cylinder-Actuator','серия 3800, с. 9')}, <a href="https://arhimed.tech/files/BKV/Vzryvozashita/i_by_25_1_instrukciya_blok_koncevyh_vyklyuchatelej_yamal.pdf" target="_blank" rel="noopener">«Ямал», I.BY.25.1, с. 6</a>. Типоразмер, тип кулисы и модель БКВ узла не подтверждены.`:
    `IMG_2471–2473. ${doc('Series-07_Globe-Valve','B-070, с. 9')}, ${doc('Manual_Series-3600_Diaphragm-Actuator','серия 3600, с. 7')}, ${doc('Series-3600_Diaphragm-Actuator','A-360, с. 4–5')}. На шкале IMG_2473 указан ход 30 мм. В стандартной таблице A-360 на с. 5 такого значения нет. Модель Power-Genex по фото не установлена.`;
  diagram=makeSection($('scheme'),rot);
  $('marks').innerHTML=(rot?[[3,12,'Пневмоцилиндр'],[66,12,'Пружина'],[4,82,'Дисковый затвор']]:[[2,12,'Мембрана'],[70,42,'Позиционер'],[3,77,'Плунжер']]).map(([x,y,t])=>`<span style="left:${x}%;top:${y}%">${t}</span><i></i>`).join('');
  if(lab)lab.home(rot);
  changeView(three);prev=null;
}
function changeView(use3d){
  if(use3d && !lab && !failed){
    try{lab=makeKomoto3D($('gl'))}catch(err){fallback(err);return}
  }
  three=use3d && !failed;
  for(const id of ['gl','modes','zoom','home'])$(id).hidden=!three;
  $('scheme').toggleAttribute('hidden',three);$('legend').hidden=three;
  pressed($('two'),!three);pressed($('three'),three);
  render(true);
}
function fallback(err){
  console.warn('3D:',err);labels=true;failed=true;$('three').disabled=true;
  $('three').title='WebGL 2 недоступен. Включена схема 2D.';put('legend','WebGL 2 недоступен · включена схема 2D');
  changeView(false);
}
function set(v){s.input=v;render()}
function reason(o){
  if(s.fault==='air')return 'Питание снято. Давление в камере падает, пружина возвращает механизм в закрытое положение.';
  if(s.fault==='jam')return 'Механизм зафиксирован. Измените задание и сравните давление в камере с фактическим ходом.';
  if(s.fault==='limit')return o.fraction===1?'Диск на упоре 90°, но ZSO = 0. В этом упражнении нарушена цепь подтверждения открытия.':'Сигнал ZSO отключён. Откройте затвор до упора, чтобы увидеть расхождение.';
  if(s.fault==='sov')return 'SOV остался в положении сброса. Даже при команде открытия цилиндр не заполняется.';
  if(s.fault==='loop')return 'Ток на входе равен нулю. В этой модели позиционер выпускает воздух из мембранной камеры.';
  if(s.rot)return o.open?'Диск вдоль потока. Кулачок на валу активировал концевик открытия ZSO.':o.shut?'Диск перекрывает проход. Замкнут концевик закрытия ZSC.':'Между упорами оба сигнала равны нулю. Поршень через кулису поворачивает вал и диск.';
  return 'При '+fmt(s.input)+' мА задано '+fmt(o.target*30)+' мм. '+(Math.abs(s.x-o.target)<.001?'Давление под мембраной уравновешивает усилие пружин.':'Положение штока меняется с задержкой относительно задания.');
}
function render(force=false){
  const o=observe(s),rot=s.rot;
  const tag=rot?'Пружина':mode==='cut'||mode==='xray'?'Шток':'Позиционер';
  if($('marks').children[2].textContent!==tag)$('marks').children[2].textContent=tag;
  $('marks').hidden=!three||!labels;
  pressed($('labels'),labels);
  if(three){
    try{lab.render(s,o,mode,labels,force)}catch(e){fallback(e);return}
  }else diagram(s,o,labels);
  for(const b of $('modes').children)pressed(b,b.dataset.mode===mode);
  put('actual',fmt(o.value));put('percent',fmt(o.fraction*100,0)+' %');
  $('travel').style.width=o.fraction*100+'%';
  put('status',s.fault==='jam'?'Заклинивание':rot&&s.x===1&&!o.open?'Нет ZSO':s.x===1?'Открыто':s.x===0?'Закрыто':Math.abs(o.target-o.fraction)<.001?'Установилось':'Между упорами');
  put('pressure','Камера  '+fmt(s.p,2)+' бар');
  put('requested',rot?(s.input?'Открыть':'Закрыть'):fmt(s.fault==='loop'?0:s.input)+' мА');
  if(+$('demand').value!==s.input && !rot)$('demand').value=s.input;
  for(const b of $('commands').children)pressed(b,s.input===+b.dataset.set);
  for(const [id,on,t] of [['closed',o.shut,'ZSC · Закрыт'],['opened',o.open,'ZSO · Открыт']]){
    put(id,t+'  '+Number(on));$(id).classList.toggle('on',on);
  }
  for(const id of ['fault','status'])$(id).classList.toggle('bad',s.fault!=='ok');
  put('miniValue',fmt(o.value)+(rot?'°':' мм'));
  put('miniSet',s.input===(rot?1:20)?'Закрыть':'Открыть');
  for(const id of ['hold','miniPause']){pressed($(id),s.paused);put(id,s.paused?'Продолжить':'Пауза')}
  pressed($('slow'),s.slow);
  put('reason',reason(o));
  put('practice',s.task<0?'Начать практику →':s.task===4?'Повторить практику':'Выйти из практики');
  $('task').hidden=s.task<0;
  if(s.task>=0)put('task',s.task===4?'Практика пройдена. Нажмите «Сброс» для возврата к исправной модели.':(s.task+1)+' / 4 · '+goals(s)[s.task].text);
  if(force||tracking!==s.history.at(-1)){
    tracking=s.history.at(-1);
    for(const [j,id] of [[1,'plan'],[2,'real']])$(id).setAttribute('points',s.history.map(row=>[(610-(s.t-row[0])*610/30).toFixed(1),(88-82*row[j]).toFixed(1)].join(',')).join(' '));
    put('clock',fmt(s.t)+' с');
  }
}
function advance(dt){
  const n=Math.ceil(dt*100),task=s.task;
  for(let i=0;i<n;i++)step(s,dt/n);
  if(task!==4 && s.task===4)try{localStorage.setItem('cis.passed.komoto-'+(s.rot?'xzv':'lv'),'1')}catch{}
}
function frame(t){
  if(prev!=null && !document.hidden)advance(Math.min(.25,(t-prev)/1000)*(s.slow?.25:1));
  prev=t;
  if(three || !s.paused)render();
  requestAnimationFrame(frame);
}
function reset(practice=false){
  states[+s.rot]=initial(s.rot);if(practice)states[+s.rot].task=0;
  select(s.rot);
}
$('lv').onclick=()=>select(false);$('xzv').onclick=()=>select(true);
$('three').onclick=()=>changeView(true);$('two').onclick=()=>{labels=true;changeView(false)};
$('labels').onclick=()=>{labels=!labels;render()};
$('home').onclick=()=>lab.home(s.rot);
$('plus').onclick=()=>lab.scale(1.2);$('minus').onclick=()=>lab.scale(1/1.2);
$('gl').onkeydown=e=>{
  if(['+','=','-'].includes(e.key))lab.scale(e.key==='-'?.85:1.18);
  if(e.key.startsWith('Arrow')){e.preventDefault();lab.orbit(e.key)}
};
$('gl').addEventListener('webglcontextlost',()=>fallback('Контекст WebGL потерян'));
for(const b of $('modes').children)b.onclick=()=>{mode=b.dataset.mode;render(true)};
$('full').onclick=()=>{
  const on=$('studio').classList.toggle('full');
  pressed($('full'),on);$('minimal').hidden=!on;
  $('full').setAttribute('aria-label',on?'Свернуть':'На весь экран');
};
document.addEventListener('keydown',e=>{if(e.key==='Escape' && $('studio').classList.contains('full'))$('full').click()});
$('miniSet').onclick=()=>set(s.rot?+!s.input:s.input===20?4:20);
$('demand').oninput=e=>set(+e.target.value);
$('fault').onchange=e=>{s.fault=e.target.value;render()};
$('info').onclick=()=>$('help').showModal();
$('hold').onclick=$('miniPause').onclick=()=>{s.paused=!s.paused;prev=null;render()};
$('slow').onclick=()=>{s.slow=!s.slow;render()};
$('reset').onclick=()=>reset();
$('practice').onclick=()=>{if(s.task<0||s.task===4)reset(true);else{s.task=-1;render()}};
$('csv').onclick=()=>{
  const rows=s.history.map(r=>r.map((v,i)=>fmt(i===1||i===2?v*100:v,i>3?0:3)).join(';'));
  const content='\uFEFFВремя с;Задание %;Ход %;Камера бар;Закрыт;Открыт\r\n'+rows.join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
  a.download=(s.rot?'2146-XZV-708':'2135-LV-301')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
select(document.querySelector('main').dataset.unit==='xzv');
if(new URLSearchParams(location.search).has('film')){
 window.machine={get state(){return s},get lab(){return lab},select,advance,render,changeView,set,mode(m){mode=m;render(true)}};
}else requestAnimationFrame(frame);
})();
