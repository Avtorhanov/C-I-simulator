(() => {
  'use strict';
  const $ = id=>document.getElementById(id);
  const model = window.TikVV;
  const steps = [
    ['Подготовка','Осмотрите учебный стенд. Вибростол свободен, питание вибратора отключено.','Установить ключ'],
    ['Фиксация стола','Ключ удерживает стол. Установите датчик в модели при остановленном вибраторе.','Установить датчик'],
    ['Монтаж датчика','Датчик на столе. Снимите фиксатор и подключите канал.','Снять ключ и подключить'],
    ['Подключение','Ключ снят. Выберите тип входа под графиком. Канал показан условно.','К настройке'],
    ['Настройка','Задайте частоту и пиковое ускорение под графиком. Пример для нагрузки 0,25 кг — 80 Гц и 10 м/с².','Запустить'],
    ['Контроль сигнала','Сравните график с расчётом. Движение замедлено. Перед изменением монтажа остановите вибратор.','Остановить'],
    ['Проверка завершена','Вибратор остановлен. Вернитесь к настройке для другой частоты или повторите упражнение.','Повторить']
  ];
  let state=model.state(0), f=80, a=10, signal=model.signal(f,a);
  const fmt=(n,d=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d});
  const canvas=$('plot'),ctx=canvas.getContext('2d');
  try {
    const skin=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');
    if (skin) document.documentElement.dataset.skin=skin; else delete document.documentElement.dataset.skin;
  } catch {}
  function plot(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(w<110 || h<64)return;
    const dpr=Math.min(devicePixelRatio||1,3);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const css=getComputedStyle(canvas), color=k=>css.getPropertyValue('--'+k).trim();
    const left=43,width=w-left-12,mid=(h-17)/2,amp=mid-11;
    ctx.font='11px monospace';ctx.fillStyle=color('muted');ctx.strokeStyle=color('line');
    ctx.beginPath();
    for(let i=-1;i<=1;i++){
      const y=mid-i*amp;
      ctx.moveTo(left,y);ctx.lineTo(left+width,y);
      ctx.textAlign='right';ctx.fillText((i===1?'+':'')+fmt(a*i,1),left-5,y+4);
    }
    for(let i=0;i<=4;i++){
      const x=left+width*i/4;
      ctx.moveTo(x,mid-amp);ctx.lineTo(x,mid+amp);
      ctx.textAlign=i===4?'right':i===0?'left':'center';
      ctx.fillText(fmt(i*signal.periodMs,3),x,h-5);
    }
    ctx.stroke(); ctx.beginPath();ctx.strokeStyle=color('fluid');ctx.lineWidth=2;
    const samples=Math.ceil(width*dpr);
    for(let i=0;i<=samples;i++){
      const acceleration=state.running ? signal.acceleration(i/samples*signal.windowMs) : 0;
      const y=mid-amp*acceleration/a,x=left+width*i/samples;
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  function params(){
    signal=model.signal(f,a);
    $('lcdF').textContent=fmt(f,1)+' Гц';
    $('lcdA').textContent=fmt(a,1)+' м/с²';
    $('velocity').textContent=fmt(signal.velocity,3);
    $('travel').textContent=signal.displacement<0.1?fmt(signal.displacement,5):fmt(signal.displacement,2);
    $('period').textContent=fmt(signal.periodMs,4);
    $('timebase').textContent=fmt(signal.windowMs,3)+' мс';
    $('scale').textContent=state.running?'м/с² · 4 периода · время, мс':'м/с² · стол остановлен · время, мс';
    $('limits').textContent=f===80?'Уставки для 80 Гц · нагрузка 0,25 кг. Шкала по вертикали ±A.':'Только расчёт. Допустимость этой точки на реальном стенде не подтверждена.';
    document.querySelectorAll('[data-hz]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.hz===f));
    plot();
  }
  function update(id,value){
    const field=$(id);
    const clamped=Math.max(+field.min, Math.min(+field.max,value));
    const delta=id==='amp'||clamped<100 ? 0.1 : clamped<1000 ? 1 : 10;
    field.value=Number((Math.round(clamped/delta)*delta).toFixed(1));
    if(id==='amp') a=+field.value; else f=+field.value;
    params();
  }
  for(const id of ['freq','amp']){
    $(id).onchange=e=>{
      const n=e.target.valueAsNumber;
      update(id,Number.isFinite(n)?n:id==='amp'?a:f);
    };
    $(id).onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
  }
  document.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>{
    const id=b.dataset.key,dir=+b.dataset.inc;
    const freq=dir>0?f:f-0.01;
    const delta=id==='amp'||freq<100 ? 0.1 : freq<1000 ? 1 : 10;
    update(id,(id==='amp'?a:f)+dir*delta);
  });
  document.querySelectorAll('[data-hz]').forEach(b=>b.onclick=()=>update('freq',+b.dataset.hz));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0;
  function animate(t){
    const live=state.running && !reduced.matches;
    const dy=live?Math.min(6,Math.sqrt(a))*Math.sin(t*0.008):0;
    $('moving').setAttribute('transform','translate(0 '+dy+')');
    $('cable').setAttribute('d','M60 49 C75 20 280 11 290 '+(45+dy));
    $('feedback').setAttribute('stroke-dashoffset', live ? -t/36 : 0);
    if(live) frame=requestAnimationFrame(animate);
  }
  function render(){
    const {step,key,mounted,connected,running}=state;
    const [title,desc,next]=steps[step];
    $('title').textContent=title;$('desc').textContent=desc;
    $('next').textContent=next;$('count').textContent=(step+1)+' / '+steps.length;
    $('bars').replaceChildren(...steps.map((_,i)=>{
      const bar=document.createElement('i');
      bar.className=i<step?'done':i===step?'current':'';
      return bar;
    }));
    $('status').textContent=running?'Работает':step===6?'Остановлен':connected?'Канал готов':'Остановлен';
    $('sensorLabel').textContent=mounted?'Датчик на столе':'Датчик снят';
    $('prev').disabled=step===0 || running;
    $('input').disabled=running;
    $('channel').textContent=connected?$('input').value:'Нет сигнала';
    document.body.classList.toggle('live',running);
    for(const [id,shown] of Object.entries({key,sensor:mounted,cable:connected,motion:running})){
      $(id).style.display=shown?'':'none';
    }
    cancelAnimationFrame(frame);
    animate(0);
    params();
  }
  function move(action){
    state=model.transition(state.step,action);
    if(action==='reset'){
      $('input').selectedIndex=0;
      $('freq').value=f=80;$('amp').value=a=10;
    }
    if(state.step===6)try{localStorage.setItem('cis.passed.tik-vv','1');}catch{}
    render();
  }
  $('next').onclick=()=>move(state.running?'stop':state.step===6?'reset':'next');
  $('prev').onclick=()=>move('back');
  $('reset').onclick=()=>move('reset');
  $('input').onchange=render;
  function focus(on){
    document.body.classList.toggle('focus',on);
    $('full').textContent=on?'✕ Выйти':'⛶ На весь экран';
    $('full').setAttribute('aria-pressed',on);
    if(on)document.documentElement.requestFullscreen?.().catch(()=>{});
    else if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    window.scrollTo(0,0);
  }
  $('full').onclick=()=>focus(!document.body.classList.contains('focus'));
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)focus(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && document.body.classList.contains('focus'))focus(false);});
  reduced.addEventListener?.('change',render);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',plot);
  if(window.ResizeObserver)new ResizeObserver(plot).observe(canvas);
  else window.addEventListener('resize',plot);
  render();
})();
