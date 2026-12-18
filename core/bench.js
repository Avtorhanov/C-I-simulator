// Общие инструменты двух стендов. Модели и органы управления остаются в соответствующих scene.js.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = window.__ci;
  const esd = !!$('sc');
  const id = esd ? 'esd-ball-rp' : 'ctl-globe-diaph';
  const names = {pos:'Позиционер',bkv:'Блок концевиков',act:'Привод',fr:'Фильтр-регулятор',
    tee:'Тройник',booster:'Бустер',sovP:'SOV ПАЗ',sovR:'SOV РСУ',shaft:'Вал',
    valve:'Клапан',loop:'Токовая петля',supply:'Питание',sov:'Соленоид'};
  document.querySelectorAll('.node-hit').forEach(node => {
    const key = node.dataset.node;
    node.setAttribute('tabindex','0');
    node.setAttribute('role','button');
    node.setAttribute('aria-label',names[key]);
    node.addEventListener('keydown', e => {
      if (!['Enter',' '].includes(e.key)) return;
      e.preventDefault();
      if (esd) api.openCard(key); else api.openNode(key);
    });
  });
  const dock = document.querySelector('.dock');
  const measure = () => document.documentElement.style.setProperty('--dockH', dock.offsetHeight+'px');
  if (window.ResizeObserver) new ResizeObserver(measure).observe(dock);
  function expand(on) {
    if (esd) return api.setFs(on);
    document.body.classList.toggle('fs',on);
    $('expand').textContent = on ? '✕' : '⛶';
    $('expand').setAttribute('aria-label',on ? 'Выйти из полноэкранного режима' : 'На весь экран');
    measure();
    if (on) document.documentElement.requestFullscreen?.().catch(()=>{});
    else if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  }
  const isFull = () => document.body.classList.contains('fs');
  $('expand')?.addEventListener('click',()=>expand(!isFull()));
  document.addEventListener('fullscreenchange',()=>{ if (!document.fullscreenElement && isFull()) expand(false); });
  document.addEventListener('keydown',e=>{ if (e.key==='Escape' && isFull()) expand(false); });
  if (!esd) {
    $('cut').addEventListener('click', e => {
      if (!e.target.closest('[data-node]') || $('detail').hidden) return;
      if (isFull()) expand(false);
      $('detail').scrollIntoView({block:'nearest'});
    });
  }
  function syncPause() {
    const paused = $('btnPause').getAttribute('aria-pressed');
    $('hold').setAttribute('aria-pressed',paused);
    $('hold').textContent = paused === 'true' ? 'Продолжить' : 'Пауза';
  }
  $('hold').onclick = () => $('btnPause').click();
  $('btnPause').addEventListener('click',syncPause);
  $('reset').onclick = () => $('btnReset').click();
  $('btnReset').addEventListener('click',()=>{syncPause(); end();});
  const unit = () => window.CISim.UNITS[$('selUnit').value] || window.CISim.UNITS.bar;
  const legend = () => $('pressureUnit').textContent = 'Правая шкала · '+unit().label;
  legend();
  $('selUnit').addEventListener('change',legend);
  $('csv').onclick = () => {
    const rows = api.samples();
    if (!rows.length) return;
    const u = unit(), t = rows.at(-1)[0];
    const lines = [esd ? 'Время, с;Угол, °;P привода, '+u.label+';P сигнала, '+u.label
      : 'Время, с;Уставка, %;Ход, %;P привода, '+u.label];
    for (const [time,a,b,c] of rows) {
      if (time < t - 30) continue;
      const row = esd ? [time,a*90,b*u.k,c*u.k] : [time,a*100,b*100,c*u.k];
      lines.push(row.map(x=>Number.isFinite(x) ? x.toFixed(4).replace('.',',') : '').join(';'));
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    a.download = id+'-trend.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  };

  // Проверяем фактический отклик, включая обратную связь, а не последовательность нажатий.
  const at = (ma,h) => s => api.ui().iSet === ma && s.powered && Math.abs(s.h-h)<0.01;
  const tasks = esd ? [
    ['Откройте кран по РСУ. Дождитесь 90° и сигнала ОТКР.', s=>s.cmdOpen && s.diOpen && s.deg>=89.9],
    ['Запустите PST и дождитесь возврата в открытое положение.', s=>s.pstResult?.ok && s.diOpen],
    ['Нажмите ПАЗ. Дождитесь сигнала ЗАКР.', s=>s.pazTrip && s.diClosed && s.deg<=0.1],
    ['Подайте ЗАКРЫТЬ, затем снимите ПАЗ. Кран должен остаться закрытым.', s=>!s.cmdOpen && !s.pazTrip && s.diClosed]
  ] : [
    ['Задайте 4 мА. Дождитесь закрытия клапана.', at(4,0)],
    ['Установите 12 мА. Проверьте ход 50 %.', at(12,0.5)],
    ['Подайте 20 мА. Дождитесь полного открытия.', at(20,1)],
    ['Выберите 3,5 мА. Проследите за NE43 и закрытием клапана.', s=>api.ui().iSet===3.5 && s.h<0.005 && $('alarms').textContent.includes('NE43')]
  ];
  let index = -1;
  function end() {
    index = -1;
    $('practice').setAttribute('aria-pressed','false');
    $('task').hidden = true;
  }
  function advance() {
    index++;
    if (index===tasks.length) {
      $('goal').textContent='✓ Практика пройдена · '+tasks.length+' из '+tasks.length;
      try { localStorage.setItem('cis.passed.'+id,'1'); } catch {}
    } else {
      const count = document.createElement('strong');
      count.textContent = (index+1)+' / '+tasks.length;
      $('goal').replaceChildren(count,tasks[index][0]);
    }
  }
  $('finish').onclick=end;
  $('practice').title='Начать упражнение с исходными настройками стенда';
  $('practice').onclick=()=>{
    if (index>=0) return end();
    $('btnReset').click();
    $('practice').setAttribute('aria-pressed','true');
    $('task').hidden=false;
    advance();
  };
  let lastCurrent;
  setInterval(()=>{
    if (document.hidden) return;
    if (!esd && lastCurrent!==api.ui().iSet) {
      lastCurrent=api.ui().iSet;
      document.querySelectorAll('[data-ma]').forEach(b=>b.setAttribute('aria-pressed', +b.dataset.ma===lastCurrent));
    }
    if (tasks[index] && tasks[index][1](api.sim.state)) advance();
  },150);
})();
