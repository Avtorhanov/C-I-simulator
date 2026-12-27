/* C&I Simulator — «Наряд»: модель заявки на комплексе 10-XZV-103 поверх CISimESD.
 * Отказ живёт в физике клапана (катушка, адрес прибора), здесь — состояние разборки, АРМ, связь с АСУ ТП, замеры и отчёт.
 * Модель ничего не подсказывает: проверку хода и команды запускает обучаемый, ответы АСУ ТП — только факты.
 * Детерминированно: физика 1 мс, логика АРМ и рук 5 мс, случайность только от seed.
 * Учебная модель, не заменяет РЭ производителя. Договор модулей — docs/naryad.md.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../komoto/esd-model.js'));
  else root.NaryadModel = factory(root.CISimESD);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  const TICK = 0.005;
  // Катушка: 24 В DC, 3,4 Вт — РЭ ESV-31/32, с. 2, табл. 2.2. R = U²/P = 169,4 Ом. Нагрев и допуск не учтены.
  const COIL = { u: 24, p: 3.4 };
  const COIL_OHM = COIL.u * COIL.u / COIL.p;
  // Вход позиционера: 6,8 В при 20 мА без HART и 7,8 В с HART — РЭ ASD-5000, с. 10 и 32. Клеммы 1(+), 2(−) — с. 26 и 28.
  // Напряжение при других токах в РЭ не дано. Условно: 6,8 В постоянно плюс разница 1,0 В / 20 мА = 50 Ом на модеме HART.
  const LOOP = { base: 6.8, r: 0.05 };
  // Датчик NAMUR: источник 8,2 В, 1 кОм (EN 60947-5-6). Токи даёт esd-model.
  const NAMUR = { u: 8.2, r: 1 };
  // Опрос и пороги: времена условные.
  const ARM = {
    period: 1, retry: 4, reply: 0.4, misses: 3,   // с, с, с; столько пропусков подряд — «Нет ответа»
    tMis: 15,                                     // с, контроль хода, как logic.tMis в esd-model
    tDev: 15, dev: 5,                             // с и %, отклонение задание/факт по HART
    steps: [0, 25, 50, 75, 100], tol: 1, hold: 1.5, tStep: 20    // %, %, с, с
  };
  // Омметр в цепи под напряжением (задал user). Позиционер, БКВ: сгорает предохранитель цепи в шкафу АСУ ТП.
  // Соленоид: сгорает катушка, 24 В на клеммах остаётся. В заявке так с самого начала.
  // Питание цепи пропадает, когда в соленоиде стоит исправная катушка: это видно по команде, на которую клапан не отвечает.
  // Предохранитель один на цепь, у трёх датчиков БКВ общий — условно.
  const FUSE_T = 5;                               // с, АСУ ТП проверяет и меняет предохранители
  const ASU_T = 1;                                // с, от просьбы до исполнения
  const TEST_T = 6;                               // с, ожидание хода по команде, условно; полный ход 3,2 с
  const FUSE = { sovR: 'SOV РСУ', sovP: 'SOV ПАЗ', pos: 'позиционер', bkv: 'БКВ' };
  const AIR_T = 0.8;                              // с, четверть оборота вентиля
  const SOV = ['sovR', 'sovP'];
  const NAME = { sovR: 'SOV РСУ', sovP: 'SOV ПАЗ' };
  const UNIT = { V: 'В', ohm: 'Ом', mA: 'мА' };
  const SIG = [4, 8, 12, 16, 20];
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  const num = (x, d) => x.toFixed(d).replace('.', ',');
  const pct = (x) => num(x, Math.abs(x - Math.round(x)) < 0.05 ? 0 : 1) + ' %';

  function random(seed) {   // mulberry32
    let a = (Number(seed) || 0) >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function create(id, opt) {
    if (id !== 'coil') throw new Error('Неизвестная заявка: ' + id);
    const rnd = random(opt && opt.seed != null ? opt.seed : 1);
    const failed = rnd() < 0.5 ? 'sovR' : 'sovP';
    const faults = opt && opt.faults || ['coil', 'address'];   // часть неисправностей оставляют только тесты
    const burnt = faults.includes('coil');
    const wrong = 1 + Math.floor(rnd() * 15);     // короткие адреса HART 1…15
    const esd = E.createEsd({ supply: { p: 4.5 }, booster: { bypass: 0.35 } });   // как BASE в esd.js

    const s = {
      t: 0, n: 0, acc: 0, closed: false,
      address: faults.includes('address') ? wrong : 0,
      fuse: {},                                   // цепь → {state}: ok; hidden — откажет при сборке, пока 24 В есть; coil — то же после замера под напряжением; out — питания нет, команду ещё не подавали; blown — ещё и клапан не ответил; wait — меняют
      wait: null,                                 // команда, ход по которой ещё ждут: {open, at, asu}
      test: null,                                 // null | run — ждём ход | fail — хода нет
      asu: { log: [], unread: 0, nudge: false, todo: [], steps: false, pst: false },
      sov: {}, open: { sovR: false, sovP: false, bkv: false, cover: false },
      screws: [false, false, false, false],
      air: 1, airOpen: true,
      pending: new Set(),
      opened: false,                              // ОТКР приходил после последней разборки
      notes: new Map(), steps: [], meas: [], lastMeas: ''
    };
    for (const k of SOV) s.sov[k] = { stage: 'in', ok: !(burnt && k === failed), oldOk: null, work: false, measOld: false, measNew: false };
    for (const c in FUSE) s.fuse[c] = { state: burnt && c === failed ? 'hidden' : 'ok' };
    const arm = {
      link: 'none', polling: false, pv: null, next: 0, manual: false, misses: 0,
      program: null, sig: null, steps: null, pst: null, points: [],
      mis: 0, dev: 0, was: {}, events: []
    };

    const out = () => esd.state;
    const event = (text, kind) => { arm.events.push({ t: s.t, text, kind: kind || 'info' }); if (arm.events.length > 1000) arm.events.shift(); };
    const note = (key, text) => { if (!s.notes.has(key)) s.notes.set(key, text); };
    const say = (who, text) => { s.asu.log.push({ t: s.t, who, text }); if (who === 'asu') s.asu.unread++; };
    const log = (text) => s.steps.push({ t: s.t, text });
    const signature = () => {
      const f = esd.cfg.posit.char;
      return SIG.map((i) => (typeof f === 'function' ? clamp(+f(i) || 0, 0, 1) : (i - 4) / 16).toFixed(3)).join();
    };

    // ---------- железо ----------
    const intact = (c) => s.fuse[c].state === 'ok';
    const latent = (c) => s.fuse[c].state === 'hidden' || s.fuse[c].state === 'coil';
    const dead = (c) => !intact(c) && !latent(c);
    // Соленоид собран. Под нагрузкой целой катушки негодный предохранитель цепь не держит; со сгоревшей на клеммах те же 24 В.
    function assembled(c) { if (s.sov[c].ok && latent(c)) s.fuse[c].state = 'out'; }
    function apply() {
      esd.cfg.fr.blocked = s.air < 0.15;
      for (const k of SOV) {
        const q = s.sov[k];
        esd.cfg[k].coilBurnt = q.stage === 'out' || !q.ok;   // снята — цепь разомкнута, сердечник отпущен, золотник в сбросе
        esd.cfg[k].noPower = q.stage === 'out' || q.work || dead(k);
      }
      esd.cfg.loop.broken = !intact('pos');
      esd.cfg.bkv.broken = [0, 1, 2].map(() => !intact('bkv'));
    }
    const fitted = (k) => s.sov[k].stage !== 'out' && !s.sov[k].work && s.sov[k].ok;
    // Разборка отменяет прежнюю проверку: ход и пороги подтверждаются заново.
    function invalidate() { s.opened = false; arm.steps = arm.pst = null; arm.points = []; arm.sig = null; }
    const verified = () => arm.steps === 'ok' && arm.pst === 'ok' && arm.sig === signature();
    const fixed = () => arm.link === 'ok' && s.opened && SOV.every(fitted) && Object.keys(FUSE).every(intact);
    const ready = () => fixed() && !arm.program && verified();

    function blow(c, name) {
      const q = s.sov[c], good = q && q.ok;
      s.fuse[c].state = q ? 'coil' : 'blown';
      if (q) q.ok = false;
      note('fuse.' + c + (good ? '.coil' : ''), 'Сопротивление измеряли в цепи под напряжением: ' + name + '. Сгорел предохранитель в шкафу АСУ ТП' + (good ? ' и исправная катушка.' : '.'));
      log(q ? 'Замер под напряжением: ' + (good ? 'сгорела катушка ' : '') + NAME[c] : 'Замер под напряжением: сгорел предохранитель, цепь: ' + FUSE[c]);
      abort(q ? 'клапан закрылся' : 'пропало питание цепи'); invalidate();
      apply(); esd.run(0.001);                    // снимок сразу видит отказ
    }
    // Проверка в шкафу: негодный меняют. Под скрытым дефектом 24 В на выходе есть, поэтому он «цел».
    function fuses() {
      const bad = Object.keys(FUSE).filter(dead);
      for (const c of bad) {
        s.fuse[c].state = 'ok';
        log('АСУ ТП: предохранитель заменён, цепь: ' + FUSE[c]);
        event('Предохранитель заменён, цепь: ' + FUSE[c]);
        say('asu', 'Предохранитель цепи «' + FUSE[c] + '» был сгоревший, заменён.');
      }
      if (!bad.length) { log('АСУ ТП: предохранители целы'); say('asu', 'Предохранители целы, 24 В на выходе есть.'); }
    }
    // Команда клапану. Ответ клапана — ход до концевика, другого признака нет.
    function order(open, asu) {
      abort('команда оператора');
      esd.setMa(null); esd.cmd(open); arm.mis = arm.dev = 0;
      event(open ? 'Команда «Открыть»' : 'Команда «Закрыть»');
      s.wait = { open, at: s.t + TEST_T, asu }; s.test = 'run'; s.asu.nudge = false;
    }
    function forget() { s.wait = null; s.test = null; }
    function answer(o) {
      const w = s.wait;
      if (!w) {   // клапан дошёл позже, например когда вернулось питание
        if (s.test && (o.desired ? o.diOpen : o.diClosed)) { s.test = null; s.asu.nudge = false; }
        return;
      }
      if (w.open ? o.diOpen : o.diClosed) { if (w.asu) say('asu', (w.open ? 'ОТКР' : 'ЗАКР') + ' пришёл.'); forget(); return; }
      if (s.t < w.at) return;
      s.wait = null; s.test = 'fail'; s.asu.nudge = true;
      event('Ход за ' + TEST_T + ' с не подтверждён', 'warn'); log('Ход по команде «' + (w.open ? 'Открыть' : 'Закрыть') + '» не подтверждён');
      if (w.asu) say('asu', 'Команда подана, ход не подтверждён.');
      if (w.open) for (const k of SOV) if (s.fuse[k].state === 'out') s.fuse[k].state = 'blown';
    }
    const REQUEST = {
      'asu.open': 'Подать команду «Открыть»', 'asu.close': 'Подать команду «Закрыть»',
      'asu.fuse': 'Проверить предохранители в шкафу', 'asu.steps': 'Прогнать пороги 0–100 %', 'asu.pst': 'PST 15 %'
    };
    const asked = (id) => s.asu.todo.some((x) => x.id === id) || id === 'asu.steps' && s.asu.steps || id === 'asu.pst' && s.asu.pst;
    function duties(o) {
      const now = s.asu.todo.filter((x) => s.t >= x.at);
      if (!now.length) return;
      s.asu.todo = s.asu.todo.filter((x) => s.t < x.at);
      for (const { id } of now) {
        const what = id.slice(4);
        if (what === 'fuse') { fuses(); continue; }
        if (what === 'open' || what === 'close') {
          if (o.pazTrip) say('asu', 'ПАЗ сработала, команда не принимается.');
          else { order(what === 'open', true); say('asu', 'Команда подана.'); }
          continue;
        }
        const name = what === 'pst' ? 'PST' : 'пороги';
        if (arm.program) say('asu', 'Уже идёт другая проверка.');
        else if (arm.link !== 'ok') say('asu', 'Прибор не отвечает по HART, ' + name + ' не запустить.');
        else if (o.pazTrip) say('asu', 'ПАЗ сработала, ' + name + ' не запустить.');
        else if (what === 'steps') { startSteps(); s.asu.steps = true; say('asu', 'Пороги запущены.'); }
        else if (!o.cmdOpen || !o.diOpen) say('asu', 'Нет сигнала ОТКР, PST не запустить.');
        else if (startPst()) { s.asu.pst = true; say('asu', 'PST запущен.'); }
        else say('asu', 'Прибор не готов, PST не запустить.');
      }
    }
    // Итог проверки сообщают тому, кто просил.
    function reply(name, text) { if (s.asu[name]) { s.asu[name] = false; say('asu', text); } }

    // ---------- АРМ ----------
    function abort(why) {
      const p = arm.program; if (!p) return;
      if (p.name === 'steps') { esd.setMa(null); arm.steps = 'fail'; event('Пороги прерваны: ' + why, 'warn'); reply('steps', 'Пороги прерваны: ' + why + '.'); }
      else { arm.pst = 'fail'; event('PST прерван: ' + why, 'warn'); reply('pst', 'PST прерван: ' + why + '.'); }
      arm.program = null;
    }
    function startSteps() {
      arm.steps = arm.pst = null; arm.points = []; arm.sig = signature(); forget(); s.asu.nudge = false;
      esd.cmd(true);
      arm.program = { name: 'steps', i: 1, n: ARM.steps.length, target: ARM.steps[0], phase: 'move', t: 0, hold: 0 };
      esd.setMa(4 + 0.16 * ARM.steps[0]);
      event('Проверка хода: пороги 0, 25, 50, 75, 100 %');
    }
    function startPst() {
      arm.pst = null;
      if (!esd.startPst()) { arm.pst = 'fail'; event('PST не запущен: прибор не готов', 'warn'); return false; }
      arm.program = { name: 'pst', i: 1, n: 1, target: 100 - esd.cfg.posit.pstSize, phase: 'down' };
      event('PST ' + esd.cfg.posit.pstSize + ' %: запуск');
      return true;
    }
    function program(o, dt) {
      const p = arm.program;
      if (!p) return;
      if (p.name === 'pst') {
        if (o.pst) { p.phase = o.pst.phase; return; }
        const r = o.pstResult;
        arm.program = null;
        arm.pst = r && r.ok ? 'ok' : 'fail';
        if (r && r.ok) event('PST ' + esd.cfg.posit.pstSize + ' % пройден, мин. ' + num(r.minA * 90, 1) + '°', 'ok');
        else event('PST не пройден: ' + ({ NOT_REACHED: 'клапан не дошёл до точки', RETURN_TIMEOUT: 'клапан не вернулся в ОТКР' }[r && r.error] || 'прерван'), 'alarm');
        reply('pst', arm.events[arm.events.length - 1].text + '.');
        return;
      }
      p.t += dt;
      const near = arm.pv != null && Math.abs(arm.pv - p.target) <= ARM.tol &&
        (p.target !== 0 || o.diClosed) && (p.target !== 100 || o.diOpen);
      p.hold = near ? p.hold + dt : 0;
      p.phase = near ? 'hold' : 'move';
      if (p.hold >= ARM.hold) {
        arm.points.push({ target: p.target, fact: arm.pv, ok: true });
        event('Порог ' + p.target + ' %: ' + num(4 + 0.16 * p.target, 0) + ' мА, факт ' + pct(arm.pv), 'ok');
        if (p.i === p.n) {
          arm.program = null; arm.steps = 'ok'; esd.setMa(null);
          event('Пороги пройдены', 'ok');
          reply('steps', 'Пороги пройдены. Факт: ' + arm.points.map((x) => num(x.fact, 1)).join(' / ') + ' %.');
          return;
        }
        p.i++; p.target = ARM.steps[p.i - 1]; p.phase = 'move'; p.t = p.hold = 0;
        esd.setMa(4 + 0.16 * p.target);
      } else if (p.t > ARM.tStep) {
        event('Отклонение задание/факт: ' + p.target + ' % / ' + pct(arm.pv == null ? 0 : arm.pv), 'alarm');
        event('Пороги не пройдены', 'alarm');
        arm.points.push({ target: p.target, fact: arm.pv, ok: false });
        reply('steps', 'Пороги не пройдены: задание ' + p.target + ' %, факт ' + (arm.pv == null ? '—' : pct(arm.pv)) + '.');
        arm.program = null; arm.steps = 'fail'; esd.setMa(null);
      }
    }
    function poll(o) {
      if (!arm.polling) {
        if (s.t < arm.next) return;
        arm.polling = true; arm.next = s.t + ARM.reply;
        return;
      }
      if (s.t < arm.next) return;
      arm.polling = false;
      const manual = arm.manual; arm.manual = false;
      // Отвечает прибор под током, у которого короткий адрес совпал с опрашиваемым.
      if (o.powered && s.address === 0) {
        arm.misses = 0; arm.pv = Math.round(o.a * 1000) / 10;
        if (arm.link !== 'ok') { arm.link = 'ok'; event('Связь восстановлена', 'ok'); }
        else if (manual) event('Опрос адреса 00: ответ получен');
      } else {
        arm.misses++;
        if (manual) event('Опрос адреса 00: нет ответа', 'warn');
        if (arm.link === 'ok' && arm.misses >= ARM.misses) lose();
      }
      arm.next = s.t + (arm.link === 'ok' ? ARM.period : ARM.retry) - ARM.reply;
    }
    function lose() {
      arm.link = 'none'; arm.pv = null;
      event('Нет ответа прибора по HART', 'alarm');
      abort('нет связи с прибором');
      arm.steps = arm.pst = null; arm.points = [];
    }
    // Что АРМ знает: концевики, HART и свои же команды. Давления воздуха и состояния катушек он не видит.
    function alarms(o) {
      const a = [];
      if (o.pazTrip) a.push('ПАЗ сработала');
      if (arm.mis > ARM.tMis) a.push(o.desired ? 'Клапан не открылся за ' + ARM.tMis + ' с' : 'Клапан не закрылся за ' + ARM.tMis + ' с');
      if (o.sensors.every((x) => x.fault)) a.push('БКВ: нет сигнала датчиков');
      if (arm.link === 'none') a.push('HART: нет ответа');
      if (arm.dev > ARM.tDev) a.push('Отклонение задание/факт');
      if (arm.steps === 'fail') a.push('Пороги не пройдены');
      if (arm.pst === 'fail') a.push('PST не пройден');
      if (arm.steps === 'ok' && arm.pst === 'ok' && arm.sig !== signature()) a.push('Настройки прибора изменены после проверки');
      return a;
    }
    function watch(o, dt) {
      const hit = o.desired ? o.diOpen : o.diClosed;
      const before = arm.mis;
      // Пороги держат клапан между упорами, PST сам уводит его с ОТКР: контроль полного хода на это время снят.
      arm.mis = arm.program || hit || arm.was.desired !== o.desired ? 0 : arm.mis + dt;
      if (before <= ARM.tMis && arm.mis > ARM.tMis) event(o.desired ? 'Клапан не открылся за ' + ARM.tMis + ' с' : 'Клапан не закрылся за ' + ARM.tMis + ' с', 'alarm');
      const same = arm.was.desired === o.desired, L = o.lastStroke;
      if (!arm.program && hit && !(o.desired ? arm.was.open : arm.was.closed)) {
        const timed = L && L !== arm.was.stroke && L.time > 0.1 && L.time <= ARM.tMis;   // время хода — только для хода по команде
        event((o.desired ? 'ОТКР: клапан открыт' : 'ЗАКР: клапан закрыт') + (timed ? ', ход ' + num(L.time, 1) + ' с' : ''), 'ok');
      }
      if (!arm.program && !hit && arm.was.hit && same) event((o.desired ? 'ОТКР' : 'ЗАКР') + ' пропал без команды', 'alarm');
      arm.was = { desired: o.desired, hit, open: o.diOpen, closed: o.diClosed, stroke: L };
      const sp = (o.i - 4) / 0.16;
      arm.dev = arm.pv != null && !arm.program && !o.pazTrip && Math.abs(arm.pv - sp) > ARM.dev ? arm.dev + dt : 0;
    }
    function tick(dt) {
      const goal = s.airOpen ? 1 : 0;
      s.air = goal > s.air ? Math.min(goal, s.air + dt / AIR_T) : Math.max(goal, s.air - dt / AIR_T);
      duties(out()); apply();
      const o = esd.run(dt);
      s.t = ++s.n * (TICK * 1000) / 1000;
      if (o.diOpen && SOV.every(fitted) && Object.keys(FUSE).every(intact)) s.opened = true;
      answer(o); poll(o); watch(o, dt); program(o, dt);
    }
    function step(dt) {
      s.acc += Math.max(0, +dt || 0);
      while (s.acc >= TICK - 1e-9) { s.acc -= TICK; tick(TICK); }
      return api;
    }

    // ---------- действия ----------
    const LABEL = {
      'arm.open': 'Открыть', 'arm.close': 'Закрыть', 'arm.trip': 'Испытать ПАЗ', 'arm.reset': 'Сбросить ПАЗ',
      'arm.steps': 'Пороги 0–100 %', 'arm.pst': 'PST 15 %', 'arm.poll': 'Опросить прибор'
    };
    const act = (id, label) => ({ id, label: label || LABEL[id] });
    // Просьбы доступны всегда. Повторить ту же нельзя, пока на неё не ответили.
    const requests = () => s.closed ? [] : Object.keys(REQUEST).map((id) => ({ id, label: REQUEST[id], disabled: asked(id) }));
    const busy = (node) => [...s.pending].some((x) => x.startsWith(node + '.'));
    function actions(node, part) {
      if (s.closed) return [];
      const o = out();
      if (node === 'arm') {
        const a = [], live = arm.link === 'ok' && !arm.program && !o.pazTrip;
        if (!o.pazTrip) a.push(act(o.cmdOpen ? 'arm.close' : 'arm.open'));
        a.push(act(o.pazTrip ? 'arm.reset' : 'arm.trip'));
        if (live) a.push(act('arm.steps'));
        if (live && o.cmdOpen && o.diOpen) a.push(act('arm.pst'));
        if (!arm.polling) a.push(act('arm.poll'));
        return a;
      }
      if (node === 'asu') return requests().filter((x) => !x.disabled).map((x) => act(x.id, x.label));
      if (node === 'air') return busy('air') ? [] : [act('air.toggle', s.airOpen ? 'Закрыть вентиль' : 'Открыть вентиль')];
      if (s.sov[node]) {
        if (busy(node)) return [];
        const q = s.sov[node];
        if (part === 'coil') return q.stage === 'out' ? [act(node + '.coil.fit', 'Заменить катушку'), act(node + '.coil.back', 'Вернуть на место')] : [act(node + '.coil.check', 'Проверить катушку')];
        if (q.stage === 'out') return [];
        if (part === 'head') return [s.open[node] ? act(node + '.box.close', 'Закрыть коробку') : act(node + '.box.open', 'Открыть коробку')];
        return [];
      }
      if (node === 'bkv') return busy('bkv') ? [] : [s.open.bkv ? act('bkv.close', 'Закрыть крышку') : act('bkv.open', 'Открыть крышку')];
      if (node === 'pos') {
        const m = /^screw([0-3])$/.exec(part || '');
        if (m) {
          const id = 'pos.screw.' + m[1];
          if (s.open.cover || s.pending.has(id) || s.pending.has('pos.cover.off')) return [];
          return [act(id, (s.screws[m[1]] ? 'Завернуть винт ' : 'Отвернуть винт ') + (+m[1] + 1))];
        }
        if (s.pending.has('pos.cover.off') || s.pending.has('pos.cover.on')) return [];
        if (s.open.cover) return part === 'lcd' ? [act('pos.panel', 'Клавиши прибора')] : part === 'term' ? [] : [act('pos.cover.on', 'Установить крышку')];
        if (part !== 'term' && s.screws.every(Boolean) && !busy('pos')) return [act('pos.cover.off', 'Снять крышку')];
      }
      return [];
    }
    // Место касания, которому принадлежит действие.
    function place(id) {
      const a = id.split('.');
      if (a[0] === 'arm' || a[0] === 'asu' || a[0] === 'air' || a[0] === 'bkv') return [a[0], 'body'];
      if (a[0] === 'pos') return ['pos', a[1] === 'screw' ? 'screw' + a[2] : a[1] === 'panel' ? 'lcd' : 'cover'];
      return [a[0], a[1] === 'coil' ? 'coil' : 'head'];
    }
    const refuse = (msg) => ({ ok: false, anim: null, node: null, msg });
    function whyNot(id) {
      if (s.closed) return 'Наряд сдан';
      const o = out();
      if (id === 'arm.steps' || id === 'arm.pst') {
        if (arm.program) return 'Программа уже идёт';
        if (o.pazTrip) return 'ПАЗ не сброшена';
        if (arm.link !== 'ok') return 'Нет ответа прибора по HART';
        return 'Клапан не открыт';
      }
      if (id === 'arm.open') return o.pazTrip ? 'ПАЗ не сброшена' : 'Команда «Открыть» уже подана';
      if (id.startsWith('asu.')) return 'Эту просьбу уже выполняют';
      if (id === 'arm.close') return o.pazTrip ? 'ПАЗ сработала' : 'Команда «Закрыть» уже подана';
      if (id === 'arm.reset') return 'ПАЗ в норме';
      return 'Действие сейчас недоступно';
    }
    const moving = () => out().a > 0.05;
    const work = {};   // действие → [узел, анимация, в начале, когда анимация дошла]
    for (const k of SOV) {
      const N = NAME[k], q = s.sov[k];
      const off = () => { if (moving()) note(k + '.drop', 'Работы на ' + N + ' начаты при открытом клапане: клапан закрылся без команды.'); q.work = true; forget(); };
      work[k + '.box.open'] = [k, 'box.open', () => log('Открыта коробка ' + N), () => { s.open[k] = true; }];
      work[k + '.box.close'] = [k, 'box.close', () => log('Закрыта коробка ' + N), () => { s.open[k] = false; }];
      // Порядок «снять питание → разобрать → собрать → подать питание» действие выполняет само. Условно: в РЭ ESV его нет.
      work[k + '.coil.check'] = [k, 'coil.check', () => { off(); log('Снята для проверки катушка ' + N); }, () => {
        q.stage = 'out'; q.oldOk = q.ok; q.measOld = q.ok || !!q.known; q.measNew = false; invalidate();
      }];
      // Прежняя катушка возвращается какой была: сгоревшая остаётся сгоревшей.
      work[k + '.coil.back'] = [k, 'coil.back', () => log('Возвращена прежняя катушка ' + N), () => {
        q.known = !q.ok && q.measOld; q.stage = 'in'; q.oldOk = null; q.work = false; assembled(k);
      }];
      // Новую проверяют до установки. Без замера попадается негодная, об этом никто не сообщает.
      work[k + '.coil.fit'] = [k, 'coil.fit', () => {
        if (q.ok) note(k + '.good', 'На ' + N + ' заменена исправная катушка.');
        if (!q.measOld) note(k + '.old', 'Обрыв снятой катушки ' + N + ' замером не подтверждён.');
        if (!q.measNew) note(k + '.new', 'Новая катушка ' + N + ' установлена без замера сопротивления.');
        log('Установлена новая катушка ' + N);
      }, () => { q.stage = 'new'; q.ok = q.measNew; q.work = false; q.known = false; assembled(k); }];
    }
    work['bkv.open'] = ['bkv', 'bkv.open', () => log('Открыта крышка БКВ'), () => { s.open.bkv = true; }];
    work['bkv.close'] = ['bkv', 'bkv.close', () => log('Закрыта крышка БКВ'), () => { s.open.bkv = false; }];
    work['pos.cover.off'] = ['pos', 'cover.off', () => log('Снята крышка позиционера'), () => { s.open.cover = true; }];
    work['pos.cover.on'] = ['pos', 'cover.on', () => log('Установлена крышка позиционера'), () => { s.open.cover = false; }];
    for (let n = 0; n < 4; n++) work['pos.screw.' + n] = ['pos', () => (s.screws[n] ? 'screw.in.' : 'screw.out.') + n, () => {}, () => { s.screws[n] = !s.screws[n]; }];
    work['air.toggle'] = ['air', () => (s.airOpen ? 'air.off' : 'air.on'), () => {
      if (s.airOpen && moving()) note('air.drop', 'Воздух КИП перекрыт при открытом клапане: клапан закрылся без команды.');
      s.airOpen = !s.airOpen; log(s.airOpen ? 'Открыт вентиль воздуха КИП' : 'Закрыт вентиль воздуха КИП');
    }, () => {}];

    const command = {
      'arm.open'() { order(true, false); },
      'arm.close'() { order(false, false); },
      'arm.trip'() { abort('сработала ПАЗ'); forget(); esd.setMa(null); esd.paz(true); event('ПАЗ сработала', 'alarm'); },
      'arm.reset'() { esd.paz(false); event('ПАЗ сброшена, команда «Открыть» снята'); },
      'arm.steps'() { startSteps(); },
      'arm.pst'() { return startPst(); },
      'arm.poll'() { arm.manual = true; arm.polling = false; arm.next = 0; }
    };

    // Состояние разборки меняется в after(), чтобы 3D успело доиграть. Питание и воздух — сразу.
    function perform(id) {
      if (id === 'asu.read') { s.asu.unread = 0; s.asu.nudge = false; return { ok: true, anim: null, node: 'asu', msg: '' }; }
      const [node, part] = place(String(id));
      if (!actions(node, part).some((a) => a.id === id)) return refuse(whyNot(id));
      if (command[id]) {
        log('АРМ: ' + LABEL[id]);
        const ok = command[id]() !== false;
        apply(); esd.run(0.001);        // снимок сразу видит новую команду
        return { ok, anim: null, node: 'arm', msg: ok ? '' : 'Прибор не готов к PST' };
      }
      if (node === 'asu') {
        if (id === 'asu.fuse') for (const c in FUSE) if (dead(c)) s.fuse[c].state = 'wait';
        s.asu.todo.push({ id, at: s.t + (id === 'asu.fuse' ? FUSE_T : ASU_T) });
        say('me', REQUEST[id]); log('Просьба в АСУ ТП: ' + REQUEST[id]);
        return { ok: true, anim: null, node: 'asu', msg: '' };
      }
      if (id === 'pos.panel') { log('Открыто меню позиционера'); return { ok: true, anim: null, node: 'pos', msg: '' }; }
      const w = work[id], anim = typeof w[1] === 'function' ? w[1]() : w[1];
      w[2](); s.pending.add(id); apply();
      return { ok: true, anim, node: w[0], msg: '' };
    }
    function after(id) {
      if (!s.pending.delete(id)) return false;
      work[id][3](); apply();
      return true;
    }

    // ---------- замеры ----------
    const P = {
      term: (k) => ({ id: k + '.term', label: 'Клеммы катушки', modes: ['V', 'ohm'] }),
      old: (k) => ({ id: k + '.old', label: 'Снятая катушка', modes: ['ohm'] }),
      new: (k) => ({ id: k + '.new', label: 'Новая катушка', modes: ['ohm'] })
    };
    function points(node) {
      if (s.closed) return [];
      if (s.sov[node]) {
        const q = s.sov[node], a = [];
        if (s.open[node] && !busy(node)) a.push(P.term(node));
        if (q.oldOk != null && !busy(node)) a.push(P.old(node));
        if (q.stage === 'out' && !busy(node)) a.push(P.new(node));
        return a;
      }
      if (node === 'pos' && s.open.cover && !s.pending.has('pos.cover.on')) return [{ id: 'pos.loop', label: 'Вход 4–20 мА, клеммы 1 и 2', modes: ['V', 'mA'] }];
      if (node === 'bkv' && s.open.bkv && !busy('bkv')) return ['ЗАКР', 'ОТКР', '№ 3'].map((n, j) => ({ id: 'bkv.' + (j + 1), label: 'Датчик ' + n, modes: ['V', 'mA'] }));
      return [];
    }
    const WHERE = { term: 'клеммы ', old: 'снятая катушка ', new: 'новая катушка ' };
    function measure(point, mode) {
      const none = { value: null, ol: false, unit: UNIT[mode] || '', text: '—' };
      const [node, what] = String(point).split('.');
      const pt = points(node).find((p) => p.id === point);
      if (!pt || !UNIT[mode]) return none;
      const o = out(), q = s.sov[node];
      let v = null, ol = false, live = false, name;
      if (q) {
        name = WHERE[what] + NAME[node];
        live = what === 'term' && o[node].u > 0;
        if (mode === 'V') v = what === 'term' ? o[node].u : 0;
        else if (mode === 'ohm') {
          const good = what === 'term' ? q.stage !== 'out' && q.ok : what === 'old' ? q.oldOk : true;
          if (live || !good) ol = true; else v = COIL_OHM;
          if (!live) {
            if (what === 'new') q.measNew = true;
            if (what === 'old') q.measOld = true;
            if (what === 'term' && q.stage !== 'out' && !q.ok) q.known = true;
          }
        }
      } else if (node === 'pos') {
        name = 'вход позиционера'; live = intact('pos') && o.i > 0;
        if (mode === 'V') v = o.i > 0 ? LOOP.base + LOOP.r * o.i : 0;
        else if (mode === 'mA') v = o.i; else ol = true;
      } else {
        const j = +what - 1, x = o.sensors[j];
        name = pt.label.replace('Датчик', 'датчик БКВ'); live = intact('bkv');
        if (mode === 'V') v = live ? NAMUR.u - NAMUR.r * x.i : 0;
        else if (mode === 'mA') v = x.i; else ol = true;
      }
      if (v == null && !ol) return none;
      const text = ol ? 'OL' : num(v, mode === 'mA' ? 2 : 1) + ' ' + UNIT[mode];
      if (s.lastMeas !== point + mode) { s.lastMeas = point + mode; s.meas.push({ t: s.t, point, mode, text: '' }); }
      s.meas[s.meas.length - 1].text = name[0].toUpperCase() + name.slice(1) + ': ' + text;   // тот же замер продолжается
      if (mode === 'ohm' && live && (intact(node) || s.fuse[node].state === 'hidden')) blow(node, name);
      return { value: v, ol, unit: UNIT[mode], text };
    }

    // ---------- позиционер, отчёт ----------
    function setPanel(p) {
      if (!p) return api;
      if (p.address != null && Number.isFinite(+p.address)) {
        if (+p.address !== s.address) log('HARTADD: ' + String(p.address).padStart(2, '0'));
        s.address = +p.address;
      }
      if ('needTune' in p) s.needTune = !!p.needTune;
      if ('target' in p) esd.cfg.posit.char = typeof p.target === 'function' ? p.target : null;
      return api;
    }
    function panelInput() { const o = out(); return { x: o.a, mA: o.i, supply: o.pSupPos, t: s.t }; }
    // Замечания о том, в каком виде оставлено рабочее место. Считаются при сдаче.
    function leftovers() {
      const a = [], n = s.screws.filter((x) => !x).length;
      for (const k of SOV) if (s.open[k]) a.push('Коробка ' + NAME[k] + ' оставлена открытой.');
      if (s.open.bkv) a.push('Крышка БКВ оставлена открытой.');
      if (s.open.cover) a.push('Крышка позиционера не установлена.');
      else if (n < 4) a.push('Крышка позиционера закреплена винтами не полностью: ' + n + ' из 4.');
      if (s.needTune) a.push('Параметры позиционера сброшены (RESET), автонастройка после сброса не выполнена.');
      if (!s.airOpen) a.push('Коренной вентиль КИП оставлен закрытым.');
      if (out().pazTrip) a.push('ПАЗ не сброшена.');
      return a;
    }
    let final = null;
    function report() {
      if (final) return final;
      // Замечания открываются только вместе с правом сдать наряд.
      const ok = ready() && !s.pending.size, remarks = ok ? [...s.notes.values(), ...leftovers()] : [];
      return { ok, time: s.t, steps: s.steps.map((x) => ({ ...x })), measures: s.meas.map((x) => ({ ...x })), remarks,
        verdict: !ok ? (fixed() ? 'Наряд не сдан: проверка хода с АРМ не пройдена' : 'Наряд не сдан: неисправность не устранена')
          : 'Неисправность устранена. ' + (remarks.length ? 'Замечаний: ' + remarks.length : 'Замечаний нет') };
    }
    function finish() {
      const r = report();
      if (r.ok && !final) { final = r; s.closed = true; }
      return r;
    }

    function view() {
      const o = out(), p = arm.program;
      const coil = {};
      for (const k of SOV) coil[k] = { stage: s.sov[k].stage };
      return {
        t: s.t, id, o, cfg: esd.cfg,
        fuse: Object.fromEntries(Object.keys(FUSE).map((c) => [c, s.fuse[c].state])),
        test: s.test, open: { ...s.open }, screws: s.screws.slice(), coil, air: s.air, pending: [...s.pending],
        arm: {
          link: arm.link, polling: arm.polling, pv: arm.pv, mA: o.i, cmdOpen: o.cmdOpen, paz: o.pazTrip,
          di: { closed: o.diClosed, open: o.diOpen, third: o.diPst }, alarms: alarms(o),
          program: p ? { name: p.name, i: p.i, n: p.n, target: p.target, phase: p.phase } : null,
          results: { steps: arm.steps, pst: arm.pst, points: arm.points.map((x) => ({ ...x })) }, events: arm.events, pollAddress: 0
        },
        asu: { log: s.asu.log, unread: s.asu.unread, nudge: s.asu.nudge },
        fixed: fixed(), ready: ready(), done: ready() || s.closed, closed: s.closed, remarks: final ? final.remarks : []
      };
    }

    const api = {
      id, step, actions, requests, do: perform, after, points, measure, setPanel, panelInput, report, finish,
      get view() { return view(); },
      get air() { return out(); },                // расходы и клапаны для звука
      get address() { return s.address; },
      get done() { return ready() || s.closed; }
    };

    // Предыстория: клапан отработал команду «Открыть» до прихода наладчика, АРМ уже показывает аварию.
    esd.cmd(true); apply();
    if (!s.address) { arm.link = 'ok'; arm.pv = burnt ? 0 : 100; }
    const o0 = esd.run(20);
    arm.was = { desired: true, hit: o0.diOpen, open: o0.diOpen, closed: o0.diClosed, stroke: o0.lastStroke };
    s.opened = o0.diOpen;
    arm.next = 1;
    event('Команда «Открыть»');
    if (s.address) event('Нет ответа прибора по HART', 'alarm');
    if (burnt) {
      arm.mis = ARM.tMis + 1; if (!s.address) arm.dev = ARM.tDev + 1;
      event('Клапан не открылся за ' + ARM.tMis + ' с', 'alarm');
      s.test = 'fail'; s.asu.nudge = true;
    }
    return api;
  }

  return { create, FUSE, FUSE_T, ASU_T, TEST_T, COIL_OHM, ARM, LOOP, NAMUR };
});
