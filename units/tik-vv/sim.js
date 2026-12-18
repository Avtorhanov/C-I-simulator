// Синусоида. Физическое время графика не зависит от частоты кадров анимации.
(function (root) {
  function signal(f, a) {
    if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(a) || a < 0) throw new RangeError('Неверные параметры синусоиды');
    const omega = 2 * Math.PI * f;
    return {periodMs:1000/f, windowMs:4000/f, peak:a,
      velocity:a*1000/(omega*Math.SQRT2), displacement:2e6*a/(omega*omega),
      acceleration:ms=>a*Math.sin(omega*ms/1000)};
  }
  // Положение датчика, ключа и кабеля однозначно определяется этапом.
  function state(step) {
    if (!Number.isInteger(step) || step<0 || step>6) throw new RangeError('Неверный этап');
    return {step, key:step===1 || step===2, mounted:step>=2, connected:step>=3, running:step===5};
  }
  function transition(step, action) {
    const s=state(step);
    if (action==='reset') return state(0);
    if (s.running) return action==='stop' ? state(6) : s;
    if (action==='back') return state(step===6 ? 4 : Math.max(0,step-1));
    if (action==='next' && step<5) return state(step+1);
    return s;
  }
  const api={signal,state,transition};
  if (typeof module==='object' && module.exports) module.exports=api;
  else root.TikVV=api;
})(globalThis);
