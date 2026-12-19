(()=>{
const $=id=>document.getElementById(id), num=(x,n=2)=>x.toFixed(n).replace('.',','),fmt=x=>num(x/1000);
try{const theme=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');if(theme)document.documentElement.dataset.skin=theme;else delete document.documentElement.dataset.skin}catch{}
const codes=Object.keys(Rose.specs),states={},isFilm=new URLSearchParams(location.search).has('film');
let view,s,three=true,mode='solid',labels=false,big=false,dirty=true,lastScheme='';
const press=(node,on)=>{if(node.getAttribute('aria-pressed')!==String(on))node.setAttribute('aria-pressed',String(on))};
const explanations={
 CD:'Два независимых входа. Установите HP = 120 кПа и LP = 100 кПа. На шкале 0–40 кПа это 50 %, ток 12 мА.',
 L:'Закрытый сосуд с сухой линией LP. HP = Pгаза + ρgh, LP = Pгаза. Вода 998 кг/м³, g = 9,80665 м/с². Уровень от 0 до 3 м отсчитывается от оси разделителя. Принята компенсация постоянного смещения нуля. Сосуд в 3D показан в сокращённом масштабе.',
 CFA:'Зонд Annubar усредняет давления по сечению трубы. Показаны напорная и тыльная стороны зонда.',
 CFC:'Вариант с диафрагмой 405C. Четыре отверстия Ø25 мм в проходе 100 мм дают эквивалентное β = 0,50. Отборы расположены до и после пластины.',
 CFP:'Встроенная диафрагма с отверстием 12,70 мм для линии 1 дюйм, код 0500. Поток проходит через одно отверстие.'
};
try{if(!$('gl').getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:isFilm,powerPreference:'low-power'}))throw Error('WebGL 2');view=makeRose($('gl'))}catch(err){console.warn('2D',err);three=false;$('three').disabled=true}
$('gl').addEventListener('webglcontextlost',e=>{
 e.preventDefault();view=null;$('three').disabled=true;display(false);
});
function scheme(r){
 const id=[s.k,s.fault,s.input,r.cell.toFixed(2),r.i.toFixed(3)].join();if(id===lastScheme)return;lastScheme=id;
 const h='var(--wire)',l='var(--air)',f='var(--fluid)',d='var(--line)',b='var(--chip)',ink='var(--ink)';
 const text=(x,y,t,c=ink,z=14)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${z}" text-anchor="middle" stroke="none">${t}</text>`;
 const path=(p,c,w=3,fill='none')=>`<path d="${p}" stroke="${c}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round"/>`;
 const x=200+Math.max(-1,Math.min(1,r.cell/s.span))*56;
 const flow=Rose.flow(s.k), level=s.k==='L';
 let lower='';
 if(flow){
  const a=s.k==='CFA',c=s.k==='CFC';
  lower=path('M26 278H374M26 352H374',ink,4)+path('M120 239V278H181',h,3)+path('M280 239V278H219',l,3);
  if(a)lower+=path('M191 279V349M192 316H211',ink,8)+path('M186 294V300M186 310V316M186 326V332',h,3);
  else lower+=path(c?'M200 278V292M200 306V324M200 338V352':'M200 278V307M200 323V352',ink,9);
  if(s.input>0)lower+=path('M51 315H112l-12 -9M112 315l-12 9M288 315H349l-12 -9M349 315l-12 9',f,3);
  if(!a){
   const holes=c?[[148,305],[168,305],[148,325],[168,325]]:[[158,315]];
   lower+='<circle cx="158" cy="315" r="28" fill="var(--chip)" stroke="var(--muted)" stroke-width="2"/>';
   for(const [x,y] of holes)lower+='<circle cx="'+x+'" cy="'+y+'" r="'+(c?6:11)+'" fill="var(--fluid)"/>';
  }
  lower+=text(200,383,Rose.specs[s.k][1]);
 }else if(level){
  const y=351-87*s.input/3;
  lower=path('M80 252H320V365H80Z',ink,3,b)+path(`M82 ${y}H318V363H82Z`,'none',0,'#1db5b955')+path('M120 241H60V350H80',h)+path('M280 241V252',l)+text(200,312,num(s.input,2)+' м',ink,20)+text(200,385,'Закрытый сосуд · сухая линия LP');
 }else{
  lower=path('M120 240V307M280 240V307',d,12)+text(120,331,fmt(r.hp)+' кПа',h,16)+text(280,331,fmt(r.lp)+' кПа',l,16)+text(200,373,'Давление в точках отбора');
 }
 const pipe=(a,c,t)=>s.fault==='swap'?'':path(`M${a} 205V${s.fault===t?217:242}`,c,5)+(s.fault===t?path(`M${a-11} 222h22m-22 8h22`,'var(--alarm)',5):'');
 $('scheme').innerHTML=`<g font-family="system-ui" font-weight="550">
 ${text(200,27,'Ток петли  '+num(r.i)+' мА',f,18)}
 ${path('M200 80V66M200 47V39',f,2)}${text(200,60,'АЦП',ink,12)}
 ${path('M71 80H329V204H71Z',d,3,b)}
 ${path(`M200 80Q${x} 142 200 204H71V80Z`,'none',0,'#eeaa3326')}
 ${path(`M200 80Q${x} 142 200 204H329V80Z`,'none',0,'#268bed30')}
 ${path('M160 94V190M240 94V190',d,5)}
 ${path(`M200 80Q${x} 142 200 204`,f,5)}
 ${text(117,123,'HP',h,21)}${text(283,123,'LP',l,21)}
 ${text(117,152,fmt(r.h),h,15)}${text(283,152,fmt(r.l),l,15)}
 ${text(117,171,'кПа',h,12)}${text(283,171,'кПа',l,12)}
 ${path('M90 204l6 -5 8 10 8 -10 8 10 8 -10 8 10 8 -10 6 5',h)}
 ${path('M250 204l6 -5 8 10 8 -10 8 10 8 -10 8 10 8 -10 6 5',l)}
 ${pipe(120,h,'hp')}${pipe(280,l,'lp')}
 ${s.fault==='equal'?path('M120 225H280',f):s.fault==='swap'?path('M120 240L280 208',h)+path('M280 240L120 208',l):''}
 ${lower}</g>`;
}
function setMode(m){
 mode=m;view?.setMode(m);dirty=true;
 document.querySelectorAll('[data-mode]').forEach(n=>press(n,n.dataset.mode===m));
}
function display(on){
 three=!!(view&&on);dirty=true;
 $('gl').hidden=$('modes').hidden=document.querySelector('.zoom').hidden=!three;
 $('scheme').toggleAttribute('hidden',three);$('home').disabled=!three;$('labels').disabled=!three;
 $('marks').hidden=!three||!labels;$('leaders').toggleAttribute('hidden',!three||!labels);
 press($('three'),three);press($('two'),!three);press($('labels'),labels);
 $('caption').textContent=three?Rose.specs[s.k][1]:(view?'Прогиб мембраны увеличен':'WebGL 2 недоступен · схема');
}
function select(k,reset=false){
 if(!codes.includes(k))k='CD';
 if(reset||!states[k])states[k]=Object.assign(Rose.init(k),{paused:false,slow:false,task:0,travel:0});
 s=states[k];const flow=Rose.flow(k),level=k==='L';
 $('title').textContent='Rosemount 3051'+k;$('kind').textContent=Rose.specs[k][0];$('scale').textContent='0–'+fmt(s.span)+' кПа';
 $('explain').textContent=explanations[k]+(flow?' При постоянных плотности и коэффициенте расхода Δp = Δp₁₀₀ · (Q/Q₁₀₀)². Расход задан в % от Q₁₀₀, шкала '+fmt(s.span)+' кПа выбрана для занятия. Абсолютный расход без расчётного листа не определяется.':'');
 $('driveName').textContent=flow?'Расход Q':level?'Уровень h':'Давление HP';
 $('baseName').textContent=level?'Давление газа':flow?'Давление LP':'Давление LP';
 Object.assign($('drive'),{min:k==='CD'?90:0,max:level?3:flow?110:150,step:level?.01:flow?1:.5,value:s.input});
 $('base').value=s.base;$('fault').value=s.fault;$('tf').hidden=!flow;$('transfer').value=s.root?'sqrt':'linear';
 $('presets').replaceChildren(...[0,25,50,75,100].map(p=>{
  const n=document.createElement('button');n.textContent=p+'%';n.dataset.p=p;n.onclick=()=>{
   s.input=k==='CD'?s.base+.4*p:level?p*.03:p;$('drive').value=s.input;dirty=true
  };return n;
 }));
 for(const n of $('models').children)press(n,n.dataset.k===k);
 s.prevLen=-1;view?.build(k);setMode('solid');display(three);update(0);
}
function advance(dt){
 if(s.paused)dt=0;if(s.slow)dt*=.1;
 s.travel+=dt*s.input/240;
 const r=Rose.step(s,dt);
 if(s.task>0&&s.task<5&&dt){
  if(s.task===1&&s.fault==='ok'&&Math.abs(r.dp)<1&&Math.abs(r.i-4)<.02)s.task++;
  else if(s.task===2&&s.fault==='ok'&&Math.abs(r.i-12)<.02&&Math.abs(r.dp/s.span-(Rose.flow(s.k)?.25:.5))<.001&&(!Rose.flow(s.k)||s.root))s.task++;
  else if(s.task===3&&s.fault==='hp'&&Math.abs(r.dp/s.span-1)<.001&&Math.abs(r.cell/s.span-(Rose.flow(s.k)?.25:.5))<.001)s.task++;
  else if(s.task===4&&s.fault==='ok'&&Math.abs(r.dp/s.span-1)<.001&&Math.abs(r.i-20)<.02){
   s.task=5;try{localStorage.setItem('cis.passed.3051'+s.k,'1')}catch{}
  }
 }
 return r;
}
function update(dt){
 const r=advance(dt);
 const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
 set('amps',num(r.i));set('pv','Δp '+fmt(r.pv)+' кПа');set('mini',num(r.i)+' мА');
 set('actual','Процесс Δp '+fmt(r.dp)+' кПа');
 set('hp','HP '+fmt(r.h)+' кПа');set('lp','LP '+fmt(r.l)+' кПа');
 set('out',num(s.input,s.k==='L'?2:1)+(s.k==='L'?' м':s.k==='CD'?' кПа':' %'));set('baseOut',num(s.base,1)+' кПа');
 set('hold',s.paused?'Пуск':'Пауза');press($('hold'),s.paused);press($('slow'),s.slow);
 $('fill').style.width=Math.max(0,Math.min(100,(r.i-4)*6.25))+'%';
 const warning=s.fault!=='ok'||r.i<4-.001||r.i>20.001;
 $('note').classList.toggle('warn',warning);
 set('note',({
 ok:warning?'Выход за шкалу. Проверьте знак и величину Δp.':Rose.flow(s.k)?'Перепад составляет '+num(r.dp/s.span*100,1)+' % шкалы. Сравните линейный выход и √Δp.':s.k==='L'?'Измените давление газа. В исправной схеме оно действует на обе стороны.':'Установите одинаковое давление на входах и проверьте ноль.',
 hp:'HP заперт на '+fmt(r.h)+' кПа. Измените процесс и сравните с показанием.',
 lp:'LP заперт на '+fmt(r.l)+' кПа. Измените '+(s.k==='L'?'давление газа.':'давление LP.'),
 equal:'Давления на сенсоре уравнены. Перепад процесса '+fmt(r.dp)+' кПа.',
 swap:'Стороны поменяны местами. Знак перепада инвертирован.',
 open:'Петля обесточена. Ток равен нулю, Δp показан по расчёту стенда.'
 })[s.fault]);
 $('task').hidden=!s.task;set('practice',s.task?'Завершить':'Практика');
 if(s.task)set('task',['','1 / 4 · Выберите 0 % и дождитесь 4 мА.','2 / 4 · Задайте 50 %'+(Rose.flow(s.k)?' при выходе √Δp':'')+' и дождитесь 12 мА.','3 / 4 · При 50 % включите закупорку HP, затем задайте 100 %.','4 / 4 · Оставьте 100 % и снимите отказ. Дождитесь 20 мА.','Практика пройдена. При заблокированной HP ток не следовал за процессом.'][s.task]);
 if(three)view.draw(s,r,dt,dirty);else scheme(r);
 dirty=false;
 if(s.trace.length!==s.prevLen||s.prevTime!==s.trace.at(-1)?.[0]){
  s.prevLen=s.trace.length;s.prevTime=s.trace.at(-1)?.[0];
  $('curve').setAttribute('d',s.trace.slice(-264).map((a,i)=>(i?'L':'M')+(336-(s.clock-a[0])*26).toFixed(1)+' '+(67-3*a[6]).toFixed(1)).join(' '));
 }
}
for(const k of codes){
 const button=document.createElement('button');button.textContent='3051'+k;button.dataset.k=k;
 button.onclick=()=>{if(s.k!==k){if(!document.body.dataset.initial)location.hash=k;select(k)}};$('models').append(button);
}
onhashchange=()=>{if(location.hash.slice(1)!==s.k)select(location.hash.slice(1))};
$('drive').oninput=e=>{s.input=+e.target.value;dirty=true};
$('base').oninput=e=>{s.base=+e.target.value;dirty=true};
$('fault').onchange=e=>{Rose.fault(s,e.target.value);dirty=true};
$('transfer').onchange=e=>s.root=e.target.value==='sqrt';
$('hold').onclick=()=>s.paused=!s.paused;$('slow').onclick=()=>s.slow=!s.slow;
$('practice').onclick=()=>{if(s.task)s.task=0;else{select(s.k,true);s.task=1}};
$('reset').onclick=()=>select(s.k,true);
$('three').onclick=()=>display(true);$('two').onclick=()=>display(false);
$('labels').onclick=()=>{labels=!labels;display(three)};
$('home').onclick=()=>view?.reset();
$('plus').onclick=()=>view.scale(1.23);$('minus').onclick=()=>view.scale(1/1.23);
$('full').onclick=()=>{
 big=!big;$('full').setAttribute('aria-label',big?'Свернуть':'На весь экран');document.body.classList.toggle('big',big);press($('full'),big);
 if(big)$('scene').append($('live'));else document.querySelector('.second').before($('live'));
 dirty=true;
};
$('info').onclick=()=>$('help').showModal();
document.querySelectorAll('[data-mode]').forEach(n=>n.onclick=()=>setMode(n.dataset.mode));
$('csv').onclick=()=>{
 const link=document.createElement('a');link.download='3051'+s.k+'.csv';
 link.href=URL.createObjectURL(new Blob(['\ufefftime_s;process_HP_Pa;process_LP_Pa;sensor_HP_Pa;sensor_LP_Pa;PV_Pa;loop_mA\n'+s.trace.map(a=>a.map(v=>v.toFixed(5)).join(';')).join('\n')],{type:'text/csv'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
};
addEventListener('keydown',e=>{
 if($('help').open||e.target.matches('input,button,select'))return;
 if(e.key==='Escape'&&big)$('full').click();
 if(e.code==='Space'){e.preventDefault();$('hold').click()}
 if(e.code==='KeyL')$('labels').click();if(e.code==='KeyS')$('slow').click();
});
select(document.body.dataset.initial||location.hash.slice(1));
let prev=performance.now();
document.addEventListener('visibilitychange',()=>{prev=performance.now();dirty=true});
function loop(t){const dt=Math.max(0,Math.min(.25,(t-prev)/1000));prev=t;update(dt);requestAnimationFrame(loop)}
if(!isFilm)requestAnimationFrame(loop);
else window.film={view,select,setMode,update,advance,state:()=>s,labels(v){labels=v;display(three)}};
})();
