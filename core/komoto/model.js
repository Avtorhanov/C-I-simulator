// Signals are idealized. All pressures are gauge pressures in bar. Time in seconds.
// x is the normalized translation of the diaphragm (LV) or piston (XZV).
(function(root) {
  const clamp = x => Math.max(0, Math.min(1,x));
  const approach = (v,goal,tau,dt) => goal + (v-goal)*Math.exp(-dt/tau);
  function initial(rot) {
    return {rot, t:0, input:rot?0:12, fault:'ok', air:5,
      x:rot?0:.5, p:rot?0:1.2, paused:false, slow:false, task:-1, history:[]};
  }
  function observe(s) {
    const {rot,input,fault,x}=s;
    const valid = rot || (fault!=="loop" && input>=4 && input<=20);
    const target = rot ? Number(!!input) : valid ? (input-4)/16 : 0;
    const supply = fault==='air'?0:s.air;
    const feed = rot ? (input && fault!=='sov' ? supply:0)
      : valid ? Math.min(supply,.4+1.6*target):0;
    // Symmetric slotted yoke, offset e. Pin travel -e … +e.
    const fraction = rot ? .5+2*Math.atan(2*x-1)/Math.PI : x;
    const open = x===1 && fault!=='limit', shut=x===0;
    return {valid,target,supply,feed,fraction,value:fraction*(rot?90:30),open,shut};
  }
  function step(s,dt) {
    if(s.paused) return;
    const {feed}=observe(s);
    s.p=approach(s.p,feed,.24,dt);
    const equilibrium=clamp(s.rot?(s.p-.8)/3:(s.p-.4)/1.6);
    if (s.fault!=='jam') {
      s.x=approach(s.x,equilibrium,s.rot?.38:.23,dt);
      if (s.x<.0005 && equilibrium<.0001) s.x=0;
      if (s.x>.9995 && equilibrium>.9999) s.x=1;
    }
    const last=Math.floor(s.t*10);
    s.t+=dt;
    const o=observe(s);
    if(Math.floor(s.t*10)!==last){
      s.history.push([s.t,o.target,o.fraction,s.p,Number(o.shut),Number(o.open)]);
      if(s.history.length>300)s.history.shift();
    }
    if(s.task>=0 && s.task<4 && goals(s)[s.task].test(s,o))s.task++;
  }
  function goals(s){
    const at=(i,x)=>({test:s=>s.input===i && s.fault==='ok' && Math.abs(s.x-x)<.001});
    return s.rot ? [
      {text:'Подайте команду «Открыть». Дождитесь сигнала ZSO.',test:(s,o)=>s.input && o.open && s.fault==='ok'},
      {text:'Включите «Обрыв ZSO». Сравните угол диска и сигнал открытия.',test:(s,o)=>s.input && s.fault==='limit' && s.x===1 && !o.open},
      {text:'Верните «Исправно» и закройте затвор. Дождитесь ZSC.',...at(0,0)},
      {text:'Откройте затвор с отказом «SOV не переключается». Проверьте давление в цилиндре.',test:s=>s.fault==='sov' && s.input && s.x===0 && s.p<.02}
    ] : [
      {text:'Установите 4 мА и дождитесь посадки плунжера на седло.',...at(4,0)},
      {text:'Задайте 12 мА. Проверьте, что шток поднялся на 15 мм.',...at(12,.5)},
      {text:'Установите 20 мА. Дождитесь полного хода 30 мм.',...at(20,1)},
      {text:'Оставьте 20 мА и включите «Потеря воздуха». Проследите за возвратом штока.',test:s=>s.fault==='air' && s.input===20 && s.x===0}
    ];
  }
  const api={initial,observe,step,goals};
  if(typeof module==='object')module.exports=api;else root.KomotoModel=api;
})(globalThis);
