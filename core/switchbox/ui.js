(()=>{
const B=SwitchBox,$=id=>document.getElementById(id),all=q=>document.querySelectorAll(q);
const put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t},press=(b,v)=>{if(b.getAttribute('aria-pressed')!==String(v))b.setAttribute('aria-pressed',String(v))},ru=(x,n=0)=>x.toFixed(n).replace('.',',');
const TITLE={lsb3060:'LSB-3060',by2m11:'Ямал BY-2M11'};
const FIX={coupling:'Соединить вал с приводом',disc:'Посадить диск индикатора',wire:{by2m11:'Восстановить провод «Закрыто»',lsb3060:'Восстановить цепь датчика 1'},sw:'Заменить выключатель «Открыто»',short:'Устранить замыкание датчика 2'};
let s,view,three=true,labels=false,mode='solid',old=0,stamp='',traced=-1;
function fallback(e){console.warn('2D',e);view=null;three=false;$('three').disabled=true;$('three').title='WebGL 2 недоступен'}
try{view=switchboxView($('gl'))}catch(e){fallback(e)}
$('gl').addEventListener('cis:glgone',()=>{fallback('WebGL');display(false)});
function display(on){
 three=!!(view&&on);$('gl').hidden=$('modes').hidden=document.querySelector('.zoom').hidden=!three;$('scheme').toggleAttribute('hidden',three);$('marks').hidden=!three||!labels;
 $('home').disabled=$('labels').disabled=!three;press($('three'),three);press($('two'),!three);press($('labels'),labels);stamp='';view?.refresh();
}
function setMode(m){mode=m;for(const b of all('[data-mode]'))press(b,b.dataset.mode===m);stamp='';view?.refresh()}
function select(id){
 s=B.init(id);id=s.id;
 for(const b of all('[data-id]'))press(b,b.dataset.id===id);
 put('title',TITLE[id]);$('gapRow').hidden=id!=='lsb3060';
 $('fault').replaceChildren(new Option('Исправно','ok'),...Object.entries(B.FAULTS[id]).map(([k,t])=>new Option(t,k)),Object.assign(new Option('Скрыта','hidden'),{hidden:true}));
 $('repairs').replaceChildren(...Object.keys(s.bad).filter(k=>k in B.FAULTS[id]).map(k=>{const b=document.createElement('button');b.type='button';b.dataset.fix=k;b.textContent=FIX[k][id]||FIX[k];b.onclick=()=>act(B.repair(s,k),true);return b}));
 $('drive').value=0;traced=-1;say('');display(three);update(0);
}
const say=t=>put('msg',t||'');
// Результат действия: текст отказа или пусто. После ремонта сразу проверяем, исправен ли блок.
function act(text){
 say(text);
 if(!B.healthy(s))return sync();
 if($('fault').value!=='ok'){$('fault').value='ok';$('fault').dispatchEvent(new Event('change',{bubbles:true}))}
 if(s.hunt){s.hunt=false;s.solved=true;try{localStorage.setItem('cis.passed.'+s.id,'1')}catch{}navigator.vibrate?.(40)}
 sync();
}
const sync=()=>{stamp='';view?.refresh();update(0)};
function reads(o){
 const rows=o.ch.map((c,k)=>s.id==='by2m11'
  ?['«'+c.name+'»',(1+k*3)+'–'+(2+k*3)+(c.nc?' замкнут':' разомкнут')+' · '+(2+k*3)+'–'+(3+k*3)+(c.no?' замкнут':' разомкнут'),c.no?'on':'']
  :[k===2?'Датчик 3':'Датчик '+(k+1)+' «'+c.name+'»',ru(c.ma,2)+' мА · '+({off:'нет питания',break:'обрыв',short:'замыкание'}[c.fault]||(c.metal?'металл есть':'металла нет')),c.fault&&c.fault!=='off'?'bad':c.signal?'on':'']);
 const box=$('reads');
 while(box.children.length<rows.length){const d=document.createElement('div');d.append(document.createElement('b'),document.createElement('span'));box.append(d)}
 while(box.children.length>rows.length)box.lastChild.remove();
 rows.forEach(([a,b,c],i)=>{const d=box.children[i];if(d.className!==c)d.className=c;if(d.firstChild.textContent!==a)d.firstChild.textContent=a;if(d.lastChild.textContent!==b)d.lastChild.textContent=b});
}
function trend(){
 const n=s.trace.at(-1)?.[0];if(traced===n)return;traced=n;const now=s.time/1000,top=s.id==='by2m11'?1:9;
 for(const [id,i,max] of [['trA',1,90],['tr0',2,top],['tr1',3,top]])$(id).setAttribute('d',s.trace.map((r,j)=>(j?'L':'M')+(319-(now-r[0])*10.6).toFixed(1)+' '+(82-74*r[i]/max).toFixed(1)).join(''));
}
function update(ms){
 if(ms)B.step(s,ms);
 const o=B.observe(s),key=[s.angle,s.power,s.open,s.hunt,s.camC,s.camO,s.gap,Object.values(s.bad)].join();
 if(three)try{view.draw(s,mode,labels)}catch(e){fallback(e);display(false)}
 if(!three&&key!==stamp)switchboxDiagram($('scheme'),s,o);
 stamp=key;reads(o);
 put('state','Сигнал: '+o.state);put('flag','Индикатор: '+o.disc);
 put('power',s.power?'Снять питание':'Подать питание');put('cover',s.open?'Закрыть крышку':'Открыть крышку');
 for(const [k,out,u,n] of [['camC','camCOut','°',0],['camO','camOOut','°',0],['gap','gapOut',' мм',1]]){if(+$(k).value!==s[k])$(k).value=s[k];if($(k).disabled===s.open)$(k).disabled=!s.open;put(out,ru(s[k],n)+u)}
 $('task').hidden=!s.hunt&&!s.solved;$('task').classList.toggle('done',s.solved);put('task',s.solved?'Неисправность устранена':'В блоке одна неисправность. Найдите и устраните её.');
 put('practice',s.hunt?'Закончить поиск':'Найти неисправность');$('fault').disabled=s.hunt;
 $('tune').hidden=!s.open;
 put('note',s.id==='by2m11'?'Контакты показаны на клеммах, как при прозвонке.':'Ток показан в цепи каждого датчика.');
 put('hold',s.paused?'Пуск':'Пауза');put('clock',ru(s.time/1000,1)+' с');syncDock();trend();
}
const syncDock=sceneDock({scene:$('scene'),read:()=>({value:'Привод '+Math.round(s.angle)+'°\n'+(s.target===s.angle?'стоит':s.target>s.angle?'открывается':'закрывается'),paused:s.paused,low:s.target===0,high:s.target===90}),adjust(d){aimAt(s.target+d*5)},pause:()=>$('hold').click()});
function aimAt(v){s.target=Math.max(0,Math.min(90,Math.round(v)));$('drive').value=s.target;update(0)}
for(const b of all('[data-id]'))b.onclick=()=>{if(!document.body.dataset.initial)location.hash=b.dataset.id;select(b.dataset.id)};
addEventListener('hashchange',()=>{if(!document.body.dataset.initial&&s.id!==location.hash.slice(1))select(location.hash.slice(1))});
for(const b of all('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
$('three').onclick=()=>{display(true);update(0)};$('two').onclick=()=>{display(false);update(0)};
$('labels').onclick=()=>{labels=!labels;display(three)};$('home').onclick=()=>view.reset();$('plus').onclick=()=>view.scale(1.2);$('minus').onclick=()=>view.scale(1/1.2);
$('drive').oninput=()=>aimAt(+$('drive').value);
$('power').onclick=()=>{say(B.power(s,!s.power));sync()};$('cover').onclick=()=>{say(B.cover(s,!s.open));sync()};
for(const k of ['camC','camO','gap']){$(k).oninput=()=>{B.tune(s,k,+$(k).value);s.hunt?sync():act('')};$(k).onchange=()=>act('')}
$('fault').onchange=()=>{const k=$('fault').value;if(k==='hidden'||k==='ok'&&B.healthy(s))return;s.solved=false;B.fault(s,k);say('');sync()};
$('practice').onclick=()=>{
 const id=s.id;if(s.hunt){select(id);return}
 const list=Object.keys(B.FAULTS[id]),k=list[Math.floor(Math.random()*list.length)];
 select(id);B.fault(s,k);s.hunt=true;$('fault').value='hidden';$('fault').dispatchEvent(new Event('change',{bubbles:true}));sync();
};
$('hold').onclick=()=>{s.paused=!s.paused;update(0)};$('reset').onclick=()=>select(s.id);$('info').onclick=()=>$('methods').showModal();
$('csv').onclick=()=>{
 const rows=[['time_s','angle_deg',...B.observe(s).ch.map((c,i)=>s.id==='by2m11'?['closed','open'][i]:'sensor'+(i+1)+'_mA')],...s.trace.map(r=>r.map(x=>+x.toFixed(3)))];
 const a=document.createElement('a');a.download=s.id+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(';')).join('\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
new ResizeObserver(()=>{stamp='';view?.refresh()}).observe($('stage'));
window.__switchbox={get state(){return s},view};
select(document.body.dataset.initial||location.hash.slice(1)||'lsb3060');setMode('solid');
function tick(now){const ms=old?Math.min(500,Math.round(now-old)):0;old=now;if(!document.hidden)update(ms);requestAnimationFrame(tick)}
requestAnimationFrame(tick);
})();
