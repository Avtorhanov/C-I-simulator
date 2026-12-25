// Блоки концевых выключателей: вал, кулачки, датчики. Шаг 1 мс, без DOM.
//   by2m11  — 2 × SPDT, сухой контакт. Клеммы: 1 НЗ, 2 общий, 3 НО — «Закрыто»; 4 НЗ, 5 общий, 6 НО — «Открыто» (РЭ I.BY.25.1, разд. 10).
//   lsb3060 — 2 × NJ4-12GK-SN, NAMUR НЗ, 8,2 В: металла нет ≥ 3 мА, металл ближе 3,24 мм ≤ 1 мА (паспорт датчика).
// У LSB середина флажка стоит напротив торца датчика в крайнем положении, поэтому угол срабатывания — половина дуги флажка.
// Условно: форма кулачка, углы срабатывания (BY 5° и 85°, LSB 24° и 66°), время хода 3 с, вид кривой ток — зазор между паспортными точками.
(root => {
  const STEP = 1, RATE = 90 / 3000; // 90° за 3 с
  const RAMP = 6;
  // Радиусы кулачка, мм. У LSB выступ — стальной флажок, мишень индуктивного датчика; вне флажка ближайший металл — вал, обод пластиковый.
  const CAM = { by2m11: { base: 11, lobe: 15, far: 60 }, lsb3060: { base: 4.75, lobe: 10.5, far: 45 } };
  const GAP = 2, SAFE = 3.24, ON = 1.2, OFF = 2.1; // зазор исправного датчика; пороги NAMUR
  const PRESS = 13.4, FREE = 12.6;                 // срабатывание и отпускание рычага по радиусу кулачка
  const FAULTS = {
    by2m11: { camC: 'Сбит кулачок «Закрыто»', camO: 'Сбит кулачок «Открыто»', wire: 'Обрыв провода «Закрыто»', sw: 'Неисправен выключатель «Открыто»', disc: 'Диск индикатора не сел на вал', coupling: 'Вал БКВ не связан с приводом' },
    lsb3060: { camC: 'Сбит кулачок «Закрыто»', camO: 'Сбит кулачок «Открыто»', wire: 'Обрыв цепи датчика 1', short: 'Замыкание цепи датчика 2', gap: 'Большой зазор датчика 2', coupling: 'Вал БКВ не связан с приводом' },
  };
  // Настройка и допуск. Для LSB: (far + RAMP / 2) / 2 = 24° — флажок по оси датчика.
  const SET = { by2m11: { camC: 5, camO: 85, camP: 83 }, lsb3060: { camC: 24, camO: 66, camP: 83 } };
  const GOOD = { by2m11: [3, 12], lsb3060: [19, 29] }, LOST = { by2m11: 28, lsb3060: 44 };
  const smooth = u => (u = Math.max(0, Math.min(1, u)), u * u * (3 - 2 * u));
  const wrap = a => ((a + 180) % 360 + 360) % 360 - 180;

  function init(id) {
    if (!CAM[id]) id = 'by2m11';
    return { id, time: 0, angle: 0, target: 0, shaft: 0, disc: 0, paused: false, power: true, open: false,
      ...SET[id], gap: GAP,
      bad: { wire: false, sw: false, short: false, disc: false, coupling: false },
      hold: [true, false], trace: [], hunt: false, solved: false };
  }
  // Радиус кулачка напротив датчика при угле вала a. Середина ската — ровно на угле настройки.
  // k = 2 — третий датчик, он есть только в исполнении комплекса 31-XZV-700: по этой функции body.js строит его флажок.
  function radius(s, k, a = s.shaft) {
    const { base, lobe, far: arc } = CAM[s.id], set = k === 0 ? s.camC : k === 1 ? s.camO : s.camP;
    const u = wrap(k === 1 ? a - set : set - a), far = k === 2 ? 110 : arc; // u > 0: выступ напротив датчика
    return base + (lobe - base) * smooth((u + RAMP / 2) / RAMP) * (1 - smooth((u - far) / RAMP));
  }
  const gapOf = (s, k) => CAM.lsb3060.lobe + (k === 1 ? s.gap : GAP) - radius(s, k);
  const curve = g => 0.7 + 3.5 / (1 + Math.exp(-(g - 4.2) / 0.25));
  function current(s, k) {
    if (!s.power || (k === 0 && s.bad.wire)) return 0;
    if (k === 1 && s.bad.short) return 8.2; // 8,2 В через 1 кОм
    return curve(gapOf(s, k));
  }
  function sense(s) {
    for (let k = 0; k < s.hold.length; k++) {
      const r = radius(s, k);
      if (s.id === 'by2m11') { if (r > PRESS) s.hold[k] = true; else if (r < FREE) s.hold[k] = false; if (k === 1 && s.bad.sw) s.hold[k] = false; }
      else { const i = curve(gapOf(s, k)); if (i <= ON) s.hold[k] = true; else if (i >= OFF) s.hold[k] = false; }
    }
  }
  // Что видно снаружи: контакты или токи, сигналы системе, индикатор.
  function observe(s) {
    const names = ['Закрыто', 'Открыто'];
    const ch = s.hold.map((h, k) => {
      if (s.id === 'by2m11') {
        const no = h && !(k === 0 && s.bad.wire), nc = !h; // обрыв провода от НО к клемме 3
        return { name: names[k], pressed: h, nc, no, signal: s.power && no };
      }
      const ma = current(s, k), fault = !s.power ? 'off' : ma < 0.35 ? 'break' : ma > 6.5 ? 'short' : '';
      return { name: names[k], ma, gap: gapOf(s, k), metal: h, fault, signal: !fault && h };
    });
    const [c, o] = ch, lost = ch.slice(0, 2).some(x => x.fault);
    const state = !s.power ? 'Нет питания' : c.signal && o.signal ? 'Недостоверно' : c.signal ? 'Закрыто' : o.signal ? 'Открыто' : lost ? 'Отказ цепи' : 'Нет сигнала положения';
    return { ch, state, disc: s.disc > 80 ? 'ОТКРЫТО' : s.disc < 10 ? 'ЗАКРЫТО' : 'между положениями' };
  }
  function step(s, ms) {
    if (s.paused) return s;
    for (let n = Math.round(ms / STEP); n > 0; n--) {
      const d = s.target - s.angle, a = s.angle;
      s.angle = Math.abs(d) <= RATE * STEP ? s.target : a + Math.sign(d) * RATE * STEP;
      if (!s.bad.coupling) s.shaft = s.angle;
      if (!s.bad.disc) s.disc = s.shaft;
      sense(s);
      s.time += STEP;
      if (s.time % 100 === 0) { s.trace.push([s.time / 1000, s.angle, ...observe(s).ch.map(x => (s.id === 'by2m11' ? +x.signal : x.ma))]); if (s.trace.length > 300) s.trace.shift(); }
    }
    return s;
  }
  function fault(s, key) {
    clear(s);
    if (key === 'camC') s.camC = LOST[s.id]; else if (key === 'camO') s.camO = 90 - LOST[s.id]; else if (key === 'gap') s.gap = 5.5; else if (key in s.bad) s.bad[key] = true;
    if (key === 'coupling' || key === 'disc') { s.shaft = key === 'coupling' ? 40 : s.shaft; s.disc = key === 'coupling' ? 40 : 40; }
    sense(s);
    return s;
  }
  // Сбитый кулачок «Закрыто» отпускает датчик слишком поздно, «Открыто» — включает слишком рано.
  const camGood = s => { const [a, b] = GOOD[s.id]; return s.camC >= a && s.camC <= b && s.camO >= 90 - b && s.camO <= 90 - a; };
  const healthy = s => camGood(s) && s.gap >= 1 && s.gap <= SAFE && !Object.values(s.bad).some(Boolean);
  function clear(s) {
    Object.assign(s, { camC: SET[s.id].camC, camO: SET[s.id].camO, gap: GAP });
    for (const k in s.bad) s.bad[k] = false;
    s.shaft = s.disc = s.angle; sense(s);
  }
  // Ремонт: вал соединяют снаружи, остальное — при снятом питании и открытой крышке.
  function access(s, key) { return key === 'coupling' ? '' : !s.open ? 'Сначала снимите питание и откройте крышку.' : ''; }
  function repair(s, key) {
    const no = access(s, key); if (no) return no;
    if (!s.bad[key]) return 'Здесь исправно.';
    s.bad[key] = false;
    if (key === 'coupling') s.shaft = s.angle;
    if (key === 'coupling' || key === 'disc') if (!s.bad.disc) s.disc = s.shaft;
    sense(s); return '';
  }
  function tune(s, key, v) { const no = access(s, key); if (no) return no; s[key] = v; sense(s); return ''; }
  function cover(s, on) { if (on && s.power) return 'Крышку открывают только при снятом питании.'; s.open = on; return ''; }
  function power(s, on) { if (on && s.open) return 'Сначала закройте крышку.'; s.power = on; return ''; }
  const api = { init, step, observe, radius, current, curve, fault, healthy, repair, tune, cover, power, FAULTS, CAM, SET, SAFE, GAP, RAMP };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.SwitchBox = api;
})(typeof window === 'object' ? window : globalThis);
