/* C&I Simulator — «Наряд»: заявка на комплексе 10-FV-104 (клапан с ручным дублёром) поверх ManualValve.
 * Отказы живут в физике клапана и в калибровке позиционера, здесь — состояние разборки, АСУ ТП, замеры и отчёт.
 * Факт на АРМ даёт отдельный датчик положения (условно): PV самого прибора при сбитой калибровке совпадает с заданием.
 * Детерминированно: физика 1 мс, логика АРМ и рук 5 мс, случайность только от seed.
 * Учебная модель, не заменяет РЭ производителя. Договор модулей — docs/naryad.md.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../komoto/manual-model.js'));
  else root.NaryadFvModel = factory(root.ManualValve);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const TICK = 0.005;
  const NORM = M.NEED;                            // бар, рабочее давление после ФР
  const TURN = 4;                                 // оборотов штурвала на полный ход: один оборот — 25 %
  // Вход TS800: в источниках стенда падения напряжения нет. Условно: 7,4 В плюс 90 Ом.
  const LOOP = { base: 7.4, r: 0.09 };
  // Пороги и ответы АСУ ТП: времена условные.
  const STEPS = { list: [0, 25, 50, 75, 100], tol: 1, hold: 1.5, min: 4, still: 2.5, max: 30 };   // %, %, с, с, с, с
  const REPLY = 1.2, WAIT = 14, FUSE_T = 5;       // с: ответ, ожидание хода, проверка предохранителей
  const DEV = { t: 15, x: 2 };                    // с и %, отклонение задание/факт на АРМ
  const FUSE = { pos: 'позиционер', bkv: 'БКВ' };
  // Дискретные входы от сухих контактов БКВ: 24 В на разомкнутом контакте (условно), сопротивление замкнутого.
  const DI = { u: 24, r: 0.2 };
  const DRY = { 'bkv.1': ['«Закрыто», 2–3', 'shut'], 'bkv.2': ['«Открыто», 5–6', 'open'] };
  const UNIT = { V: 'В', ohm: 'Ом', mA: 'мА' };
  const SIG = [4, 8, 12, 16, 20];
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
  const num = (x, d) => x.toFixed(d).replace('.', ',').replace(/^-(0(?:,0+)?)$/, '$1');
  const glue = (t) => t.replace(/ /g, '\u00a0');   // пара «задание → факт» и число с единицей не рвутся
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
    if (id !== 'travel') throw new Error('Неизвестная заявка: ' + id);
    const rnd = random(opt && opt.seed != null ? opt.seed : 1);
    const set0 = rnd() < 0.5 ? 4.1 : 4.2, turns0 = rnd() < 0.5 ? 0.75 : 1;   // на столько оборотов дублёр прикрыт
    // Память позиционера о концах хода, доли хода: датчик показывает 0…1, а записаны сдвинутые точки. Факт уходит от задания на 3–4 %.
    const up = rnd() < 0.5, zero = up ? 0.034 + 0.005 * rnd() : -0.030 - 0.006 * rnd(), end = 1 + zero + 0.004 * (rnd() - 0.5);
    const calibration = { vz: +zero.toFixed(4), ve: +end.toFixed(4) };
    // Пока панель не подключена, позиционер считает по этой памяти сам.
    const stored = { target: (mA) => { const w = clamp((mA - 4) / 16, 0, 1); return w <= 0.003 ? 0 : calibration.vz + (calibration.ve - calibration.vz) * w; } };

    const v = M.initial();
    Object.assign(v, { input: 20, set: set0, air: 0, wheel: 1 - turns0 / TURN, wheelTo: 1 - turns0 / TURN, wheelDir: 1, pSup: 0, p: 0, x: 0, posit: { ...M.linear, ...stored } });
    const s = {
      t: 0, n: 0, acc: 0, closed: false, airOpen: false,
      open: { cover: false, bkv: false }, screws: [false, false, false, false], pending: new Set(),
      fuse: { pos: 'ok', bkv: 'ok' }, mode: null, was: 'run', needTune: false,
      asu: { log: [], unread: 0, nudge: false, todo: [], steps: false }, wait: null,
      notes: new Map(), steps: [], meas: [], lastMeas: '', adjusted: {}
    };
    const arm = { pv: 0, next: 0, program: null, steps: null, points: [], sig: null, dev: DEV.t + 1, events: [], rest: 0, x: 0 };

    const event = (text, kind) => { arm.events.push({ t: s.t, text, kind: kind || 'info' }); if (arm.events.length > 1000) arm.events.shift(); };
    const note = (key, text) => { if (!s.notes.has(key)) s.notes.set(key, text); };
    const log = (text) => s.steps.push({ t: s.t, text });
    const say = (who, text) => { s.asu.log.push({ t: s.t, who, text }); if (who === 'asu') s.asu.unread++; };
    const mode = () => (typeof s.mode === 'function' ? s.mode() : 'run') || 'run';
    const live = () => s.fuse.pos === 'ok';
    const pv = () => Math.round(v.x * 1000) / 10;
    const sp = () => (v.input - 4) / 0.16;
    const signature = () => [...SIG.map((i) => clamp(+v.posit.target(i) || 0, 0, 1).toFixed(3)), v.set.toFixed(1), v.wheelTo.toFixed(3), v.air > 0.5].join();
    const verified = () => arm.steps === 'ok' && arm.sig === signature();
    const ready = () => verified() && !arm.program && Object.values(s.fuse).every((x) => x === 'ok') && mode() === 'run';

    // ---------- АСУ ТП ----------
    const place = () => 'положение ' + pct(pv());
    function feed(mA, asu) {
      abort('команда оператора');
      v.input = mA; arm.dev = 0; arm.rest = 0; s.asu.nudge = false;
      event('Задание ' + pct(sp()) + ', ' + num(mA, 0) + ' мА');
      s.wait = { at: s.t + WAIT, from: s.t, asu };
    }
    // Ход по команде: клапан дошёл или встал. АСУ ТП называет только то, что видно на АРМ.
    function watch() {
      const w = s.wait;
      if (!w || s.t - w.from < 1) return;
      const near = Math.abs(pv() - sp()) <= STEPS.tol, still = arm.rest > STEPS.still && s.t - w.from > STEPS.min;
      if (!(near && arm.rest > 0.5) && !still && s.t < w.at) return;
      s.wait = null;
      if (near) { if (w.asu) say('asu', 'Клапан на задании, ' + place() + '.'); return; }
      s.asu.nudge = true;
      event('Отклонение задание/факт: ' + pct(sp()) + ' / ' + pct(pv()), 'alarm');
      if (w.asu) say('asu', pv() < 1 && sp() > 1 ? 'Ход не подтверждён, ' + place() + '.' : 'Задание ' + pct(sp()) + ', ' + place() + '.');
    }
    function abort(why) {
      if (!arm.program) return;
      arm.program = null; arm.steps = 'fail'; event('Пороги прерваны: ' + why, 'warn');
      if (s.asu.steps) { s.asu.steps = false; say('asu', 'Пороги прерваны: ' + why + '.'); }
    }
    function startSteps() {
      s.wait = null; s.asu.nudge = false; arm.steps = null; arm.points = []; arm.sig = signature(); arm.dev = 0; arm.rest = 0;
      arm.program = { name: 'steps', i: 1, n: STEPS.list.length, target: STEPS.list[0], phase: 'move', t: 0, hold: 0 };
      v.input = 4; event('Проверка хода: пороги ' + STEPS.list.join(', ') + ' %');
    }
    // Порог записывается, когда клапан стоит на нём или встал в другом месте. Идут все пять.
    function program(dt) {
      const p = arm.program;
      if (!p) return;
      if (arm.sig !== signature()) { abort('настройки изменены'); return; }
      p.t += dt;
      const near = Math.abs(v.x * 100 - p.target) <= STEPS.tol;
      p.hold = near ? p.hold + dt : 0; p.phase = near ? 'hold' : 'move';
      if (!(p.hold >= STEPS.hold && arm.rest > 0.3) && !(p.t > STEPS.min && arm.rest > STEPS.still) && p.t < STEPS.max) return;
      const fact = pv(), ok = Math.abs(fact - p.target) <= STEPS.tol;
      arm.points.push({ target: p.target, fact, ok });
      event('Порог ' + p.target + ' %: ' + num(v.input, 0) + ' мА, факт ' + pct(fact), ok ? 'ok' : 'alarm');
      if (p.i < p.n) { p.i++; p.target = STEPS.list[p.i - 1]; p.phase = 'move'; p.t = p.hold = 0; arm.rest = 0; v.input = 4 + 0.16 * p.target; return; }
      arm.program = null; arm.steps = arm.points.every((x) => x.ok) ? 'ok' : 'fail'; arm.dev = 0;
      event(arm.steps === 'ok' ? 'Пороги пройдены' : 'Пороги не пройдены', arm.steps === 'ok' ? 'ok' : 'alarm');
      s.asu.nudge = arm.steps !== 'ok';
      if (s.asu.steps) { s.asu.steps = false; say('asu', 'Пороги: ' + arm.points.map((x) => glue(pct(x.target) + ' → ' + pct(x.fact))).join(', ') + '. Допуск ±' + STEPS.tol + ' %' + (arm.steps === 'ok' ? ', пройдены.' : ', не пройдены.')); }
    }
    const ORDER = {
      'asu.open': [20, 'Открыть клапан, 20\u00a0мА'], 'asu.close': [4, 'Закрыть клапан, 4\u00a0мА'],
      'asu.ma12': [12, 'Подать 12 мА'], 'asu.ma18': [18, 'Подать 18 мА']
    };
    const ASU = { ...Object.fromEntries(Object.entries(ORDER).map(([k, x]) => [k, x[1]])), 'asu.steps': 'Прогнать пороги 0–100\u00a0%', 'asu.fuse': 'Проверить предохранители в шкафу' };
    const asked = (k) => s.asu.todo.some((x) => x.id === k) || k === 'asu.steps' && s.asu.steps;
    function requests() { return s.closed ? [] : Object.keys(ASU).map((k) => ({ id: k, label: ASU[k], disabled: asked(k) })); }
    function answer() {
      const now = s.asu.todo.filter((x) => s.t >= x.at);
      if (!now.length) return;
      s.asu.todo = s.asu.todo.filter((x) => s.t < x.at);
      for (const { id: k } of now) {
        if (ORDER[k]) { feed(ORDER[k][0], true); say('asu', 'Команда подана, ' + ORDER[k][0] + ' мА.'); }
        else if (k === 'asu.steps') { if (arm.program) say('asu', 'Пороги уже идут.'); else { startSteps(); s.asu.steps = true; say('asu', 'Пороги запущены.'); } }
        else if (Object.values(s.fuse).some((x) => x !== 'ok')) {
          for (const c in FUSE) if (s.fuse[c] !== 'ok') {
            s.fuse[c] = 'ok'; if (c === 'pos') v.fault = 'ok';
            log('АСУ ТП: предохранитель заменён, цепь: ' + FUSE[c]); event('Предохранитель заменён, цепь: ' + FUSE[c], 'ok'); say('asu', 'Предохранитель цепи «' + FUSE[c] + '» был сгоревший, заменён.');
          }
        }
        else { log('АСУ ТП: предохранители целы'); say('asu', 'Предохранители целы, ток в петле ' + num(v.input, 0) + ' мА.'); }
      }
    }
    // Что АРМ знает: задание, положение и ток в петле. Давлений и штурвала он не видит.
    function alarms() {
      const a = [];
      if (!live()) a.push('Обрыв петли 4–20 мА');
      if (s.fuse.bkv !== 'ok') a.push('Нет питания цепей БКВ');
      if (arm.dev > DEV.t) a.push('Отклонение задание/факт');
      if (arm.steps === 'fail') a.push('Пороги не пройдены');
      if (arm.steps === 'ok' && arm.sig !== signature()) a.push('Настройки изменены после проверки');
      return a;
    }

    // Калибровка при неисправной механике записывает не тот ход: замечание, если её пришлось повторять.
    function tuning() {
      const m = mode();
      if (m === 'cal' && s.was !== 'cal') {
        log('Запущена автокалибровка позиционера');
        if (v.air > 0.5 && (v.set < NORM - 0.01 || v.wheelTo < 0.99)) note('cal', 'Автокалибровка запускалась до того, как клапан получил полный ход: ' + [v.set < NORM - 0.01 && 'после ФР было ' + num(v.set, 1) + ' бар', v.wheelTo < 0.99 && 'штурвал дублёра был прикрыт'].filter(Boolean).join(', ') + '.');
      }
      if (m === 'cal' && arm.program) abort('позиционер занят');
      s.was = m;
    }
    function tick(dt) {
      M.step(v, dt);
      s.t = ++s.n * (TICK * 1000) / 1000;
      arm.rest = Math.abs(v.x - arm.x) < 0.0008 ? arm.rest + dt : 0; if (!arm.rest) arm.x = v.x;
      if (s.t >= arm.next) { arm.pv = pv(); arm.next = s.t + 0.5; }
      arm.dev = !arm.program && Math.abs(v.x * 100 - sp()) > DEV.x ? arm.dev + dt : 0;
      tuning(); answer(); watch(); program(dt);
    }
    function step(dt) {
      s.acc += Math.max(0, +dt || 0);
      while (s.acc >= TICK - 1e-9) { s.acc -= TICK; tick(TICK); }
      return api;
    }

    // ---------- действия ----------
    const act = (k, label) => ({ id: k, label });
    const SET = () => ({ id: 'fr.set', label: 'Винт ФР', kind: 'range', min: 0, max: 8, step: 0.1, value: v.set, unit: 'бар' });
    const WHEEL = () => ({ id: 'wheel.turn', label: 'Штурвал дублёра', kind: 'range', min: 0, max: 100, step: 5, value: Math.round(100 * v.wheelTo), unit: '%' });
    function actions(node, part) {
      if (s.closed) return [];
      if (node === 'asu') return requests().filter((x) => !x.disabled).map((x) => act(x.id, x.label));
      if (node === 'arm') return [v.input > 12 ? act('arm.close', 'Закрыть') : act('arm.open', 'Открыть'), ...(arm.program ? [] : [act('arm.steps', 'Пороги 0–100 %')])];
      if (node === 'air') return s.pending.has('air.toggle') ? [] : [act('air.toggle', s.airOpen ? 'Закрыть вентиль' : 'Открыть вентиль')];
      if (node === 'fr') return [SET()];
      if (node === 'wheel') return [WHEEL()];
      if (node === 'bkv') return s.pending.has('bkv.open') || s.pending.has('bkv.close') ? [] : [s.open.bkv ? act('bkv.close', 'Закрыть крышку') : act('bkv.open', 'Открыть крышку')];
      if (node === 'pos') {
        const m = /^screw([0-3])$/.exec(part || ''), lid = s.pending.has('pos.cover.off') || s.pending.has('pos.cover.on');
        if (m) return s.open.cover || lid || s.pending.has('pos.screw.' + m[1]) ? [] : [act('pos.screw.' + m[1], (s.screws[m[1]] ? 'Завернуть винт ' : 'Отвернуть винт ') + (+m[1] + 1))];
        if (lid) return [];
        if (s.open.cover) return part === 'lcd' ? [act('pos.panel', 'Клавиши прибора')] : part === 'term' ? [] : [act('pos.cover.on', 'Установить крышку')];
        if (part !== 'term' && s.screws.every(Boolean) && ![...s.pending].some((x) => x.startsWith('pos.'))) return [act('pos.cover.off', 'Снять крышку')];
      }
      return [];
    }
    function where(k) {
      const a = k.split('.');
      return a[0] !== 'pos' ? [a[0], 'body'] : ['pos', a[1] === 'screw' ? 'screw' + a[2] : a[1] === 'panel' ? 'lcd' : 'cover'];
    }
    const refuse = (msg) => ({ ok: false, anim: null, node: null, msg });
    const done = (node, anim) => ({ ok: true, anim: anim || null, node, msg: '' });
    // Ползунок тянут непрерывно: в журнале остаётся одно действие с последним значением.
    function adjust(key, text) {
      const last = s.adjusted[key];
      if (last && s.steps[s.steps.length - 1] === last) last.text = text; else { log(text); s.adjusted[key] = s.steps[s.steps.length - 1]; }
    }
    // o.value — новое значение. Штурвал без него делает один поворот, как на стенде: 25 % до упора, затем обратно.
    function range(k, o) {
      if (k === 'wheel.turn' && o && o.turn) M.turn(v);
      else {
        const a = k === 'fr.set' ? SET() : WHEEL(), raw = o && o.value != null ? +o.value : NaN;
        if (!Number.isFinite(raw)) return refuse('Не задано значение');
        const x = +(Math.round(clamp(raw, a.min, a.max) / a.step) * a.step).toFixed(2);
        if (k === 'fr.set') v.set = x; else v.wheelTo = x / 100;
      }
      adjust(k, k === 'fr.set' ? 'Винтом ФР выставлено ' + num(v.set, 1) + ' бар' : 'Штурвал дублёра: ' + num(100 * v.wheelTo, 0) + ' %');
      return done(where(k)[0]);
    }
    function perform(k, o) {
      k = String(k);
      if (k === 'asu.read') { s.asu.unread = 0; s.asu.nudge = false; return done('asu'); }
      const [node, part] = where(k);
      if (!actions(node, part).some((a) => a.id === k)) return refuse(s.closed ? 'Наряд сдан' : node === 'asu' ? 'Эту просьбу уже выполняют' : node === 'arm' && arm.program && k === 'arm.steps' ? 'Программа уже идёт' : 'Действие сейчас недоступно');
      if (k === 'fr.set' || k === 'wheel.turn') return range(k, o);
      if (node === 'asu') {
        if (k === 'asu.fuse') for (const c in FUSE) if (s.fuse[c] !== 'ok') s.fuse[c] = 'wait';
        s.asu.todo.push({ id: k, at: s.t + (k === 'asu.fuse' ? FUSE_T : REPLY) });
        say('me', ASU[k] + '.'); log('Просьба в АСУ ТП: ' + ASU[k][0].toLowerCase() + ASU[k].slice(1));
        return done('asu');
      }
      if (node === 'arm') {
        if (k === 'arm.steps') { log('АРМ: пороги 0–100 %'); startSteps(); } else { log(k === 'arm.open' ? 'АРМ: открыть' : 'АРМ: закрыть'); feed(k === 'arm.open' ? 20 : 4); }
        return done('arm');
      }
      if (k === 'pos.panel') { log('Открыто меню позиционера'); return done('pos'); }
      if (k === 'air.toggle') {
        if (s.airOpen && v.x > 0.05) note('air.drop', 'Воздух КИП перекрыт при открытом клапане: клапан закрылся без команды.');
        s.airOpen = !s.airOpen; v.air = s.airOpen ? 1 : 0; s.pending.add(k); log(s.airOpen ? 'Открыт вентиль воздуха КИП' : 'Закрыт вентиль воздуха КИП');
        return done('air', s.airOpen ? 'air.on' : 'air.off');
      }
      s.pending.add(k);
      if (node === 'bkv') { log(k === 'bkv.open' ? 'Открыта крышка БКВ' : 'Закрыта крышка БКВ'); return done('bkv', k); }
      if (k === 'pos.cover.off') { log('Снята крышка позиционера'); return done('pos', 'cover.off'); }
      if (k === 'pos.cover.on') { log('Установлена крышка позиционера'); return done('pos', 'cover.on'); }
      const n = +k.slice(10);
      return done('pos', (s.screws[n] ? 'screw.in.' : 'screw.out.') + n);
    }
    // Состояние разборки меняется, когда 3D доиграла. Воздух, винт ФР и штурвал — сразу.
    function after(k) {
      if (!s.pending.delete(k)) return false;
      if (k === 'pos.cover.off') s.open.cover = true;
      else if (k === 'pos.cover.on') s.open.cover = false;
      else if (k === 'bkv.open' || k === 'bkv.close') s.open.bkv = k === 'bkv.open';
      else if (/^pos\.screw/.test(k)) s.screws[k.slice(10)] = !s.screws[k.slice(10)];
      return true;
    }

    // ---------- замеры ----------
    const points = (node) => {
      if (s.closed) return [];
      if (node === 'pos' && s.open.cover && !s.pending.has('pos.cover.on')) return [{ id: 'pos.loop', label: 'Вход 4–20 мА, IN+ и IN−', modes: ['V', 'mA'] }];
      if (node === 'bkv' && s.open.bkv && !s.pending.has('bkv.close')) return Object.keys(DRY).map((id) => ({ id, label: DRY[id][0], modes: ['V', 'ohm'] }));
      return [];
    };
    function measure(point, how) {
      const c = String(point).split('.')[0], pt = points(c).find((p) => p.id === point);
      if (!pt || !UNIT[how] || c === 'bkv' && how === 'mA') return { value: null, ol: false, unit: UNIT[how] || '', text: '—' };
      const ok = s.fuse[c] === 'ok';
      let value = null, name = 'Вход позиционера';
      if (c === 'pos') { const i = live() ? v.input : 0; value = how === 'ohm' ? null : how === 'V' ? (i ? LOOP.base + LOOP.r * i : 0) : i; }
      else {
        // На замкнутом контакте напряжения нет, на разомкнутом стоит всё питание входа. Омметр честно работает только без питания.
        const on = M.switches(v.x)[DRY[point][1]]; name = 'Контакт БКВ ' + DRY[point][0];
        value = how === 'V' ? (ok && !on ? DI.u : 0) : ok || !on ? null : DI.r;
      }
      const ol = value == null, text = ol ? 'OL' : num(value, how === 'mA' ? 2 : 1) + ' ' + UNIT[how];
      if (s.lastMeas !== point + how) { s.lastMeas = point + how; s.meas.push({ t: s.t, point, mode: how, text: '' }); }
      s.meas[s.meas.length - 1].text = name + ': ' + text;
      // Омметр в цепи под напряжением: сгорает предохранитель цепи, как в первой заявке.
      if (how === 'ohm' && ok) {
        s.fuse[c] = 'blown'; if (c === 'pos') { v.fault = 'loop'; abort('пропало питание цепи'); }
        note(c === 'pos' ? 'fuse' : 'fuse.bkv', 'Сопротивление измеряли в цепи под напряжением: ' + (c === 'pos' ? 'вход позиционера' : 'контакт БКВ') + '. Сгорел предохранитель в шкафу АСУ ТП.');
        log('Замер под напряжением: сгорел предохранитель, цепь: ' + FUSE[c]);
      }
      return { value, ol, unit: UNIT[how], text };
    }

    // ---------- позиционер, отчёт ----------
    // target(мА) → 0…1, ctl() → коэффициенты регулятора, panel — сама панель: из неё нужен режим меню. mode() — он же без панели.
    function setPanel(p) {
      if (!p) return api;
      if (typeof p.target === 'function') v.posit = { ...v.posit, target: p.target };
      if (typeof p.ctl === 'function') v.posit = { ...v.posit, ctl: p.ctl };
      if (p.panel) s.mode = () => p.panel.mode;
      if ('mode' in p) s.mode = p.mode;
      return api;
    }
    const panelInput = () => ({ x: v.x, mA: live() ? v.input : 0, supply: v.pSup, t: s.t });
    function leftovers() {
      const a = [], n = s.screws.filter((x) => !x).length;
      if (s.open.bkv) a.push('Крышка БКВ оставлена открытой.');
      if (s.open.cover) a.push('Крышка позиционера не установлена.');
      else if (n < 4) a.push('Крышка позиционера закреплена винтами не полностью: ' + n + ' из 4.');
      if (v.wheelTo < 0.99) a.push('Штурвал ручного дублёра оставлен на ' + num(100 * v.wheelTo, 0) + ' %, рабочее положение 100 %.');
      if (v.set > NORM + 0.05) a.push('После ФР ' + num(v.set, 1) + ' бар, рабочее давление ' + num(NORM, 1) + ' бар.');
      return a;
    }
    let final = null;
    function report() {
      if (final) return final;
      const ok = ready() && !s.pending.size, remarks = ok ? [...s.notes.values(), ...leftovers()] : [];
      return { ok, time: s.t, steps: s.steps.map((x) => ({ ...x })), measures: s.meas.map((x) => ({ ...x })), remarks,
        verdict: !ok ? 'Наряд не сдан: пороги с АРМ не пройдены' : 'Неисправность устранена. ' + (remarks.length ? 'Замечаний: ' + remarks.length : 'Замечаний нет') };
    }
    function finish() {
      const r = report();
      if (r.ok && !final) { final = r; s.closed = true; }
      return r;
    }

    function view() {
      const p = arm.program, o = v.out, ok = ready(), di = M.switches(v.x);   // дискретные сигналы — от БКВ, своя цепь
      return {
        t: s.t, id, set: v.set, wheel: v.wheel, lift: v.lift, x: v.x, p: v.p, pSup: v.pSup,
        o: { a: v.x, i: live() ? v.input : 0, powered: live(), pSup: v.pSup, pAct: v.p, qFr: o.qFr, qRelief: o.qRelief, qPos: o.qPos },
        fuse: { ...s.fuse }, test: s.wait && v.input === 20 ? 'run' : null, open: { ...s.open }, screws: s.screws.slice(), coil: {}, air: v.air, pending: [...s.pending],
        arm: {
          link: live() ? 'ok' : 'none', polling: false, pv: live() ? arm.pv : null, sp: sp(), mA: v.input, cmdOpen: v.input > 12, cmdText: 'ЗАДАНИЕ ' + pct(sp()),
          di: { closed: di.shut && s.fuse.bkv === 'ok', open: di.open && s.fuse.bkv === 'ok' }, alarms: alarms(),
          program: p ? { name: p.name, i: p.i, n: p.n, target: p.target, phase: p.phase } : null,
          results: { steps: arm.steps, pst: null, points: arm.points.map((x) => ({ ...x })) }, events: arm.events, pollAddress: 0
        },
        asu: { log: s.asu.log, unread: s.asu.unread, nudge: s.asu.nudge },
        fixed: verified(), ready: ok, done: ok || s.closed, closed: s.closed, remarks: final ? final.remarks : []
      };
    }

    const api = {
      id, step, actions, requests, do: perform, after, points, measure, setPanel, panelInput, report, finish,
      calibration,                                // с чем позиционер пришёл в работу: { vz, ve }
      get view() { return view(); },
      // Расходы воздуха для звука: CISoundFlow.fv.
      get air() {
        const o = v.out;
        return { feed: o.qFr, relief: o.qRelief, pos: Math.max(0, -o.qPos), posIn: Math.max(0, o.qPos) };
      },
      get address() { return 0; },
      get done() { return ready() || s.closed; }
    };
    event('Задание 100 %, 20 мА');
    event('Отклонение задание/факт: 100 % / 0 %', 'alarm');
    return api;
  }

  return { create, STEPS, NORM, LOOP, TURN };
});
