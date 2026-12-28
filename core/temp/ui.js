// Стенд «Температура»: преобразователь 644 с термометром 0065. Модель — core/temp/model.js, 3D — parts.js.
(() => {
  const M = TempModel,
    $ = (id) => document.getElementById(id),
    num = (x, n = 1) => (x == null || !isFinite(x) ? '—' : Number(x).toFixed(n).replace(/^-(0(\.0+)?)$/, '$1').replace('.', ',').replace('-', '−')),
    parse = (v) => Number(String(v).trim().replace(',', '.').replace('−', '-'));
  const fresh = () => Object.assign(M.init({ T: 150 }), { lid: false, near: false, ohm: null, failure: 'ok' });
  let s = fresh(),
    r = M.read(s),
    scene = null,
    two = false,
    log = [],
    toastTime;
  M.settle(s);
  function toast(t) {
    $('toast').textContent = t;
    clearTimeout(toastTime);
    toastTime = setTimeout(() => ($('toast').textContent = ''), 3200);
  }
  const unit = () => M.UNITS[s.unit] || '°C',
    temp = (v, n = 1, d) => num(M.toUnit(v, s.unit, d), n) + ' ' + unit();
  const STATE = {
    ok: ['Прибор работает, отказов не видит', 'ok'],
    off: ['Питания нет', 'bad'],
    boot: ['Запуск: до 5 с ток на уровне нижней аварии', ''],
    lowV: ['Напряжения на клеммах не хватает: ток упёрся в предел', 'bad'],
    alarm: ['Авария: выход на уровне переключателя ', 'bad'],
    sat: ['Насыщение: температура за шкалой', 'bad'],
    fixed: ['Токовый выход зафиксирован', ''],
    multidrop: ['Многоточечный режим: ток 4 мА', ''],
  };

  // ---------- Настройка: [id, подпись, варианты | единица, читать, записать]
  const opts = (o) => Object.entries(o);
  const rtd = opts(M.TYPES).filter(([, q]) => q.kind === 'rtd').map(([k, q]) => [k, q.name]);
  const range = (k) => [k === 'lrv' ? 'sLrv' : 'sUrv', k === 'lrv' ? '4 мА, °C' : '20 мА, °C', 'n', () => s[k], (v) => ({ [k]: v })];
  const FIELDS = [
    ['Выход', [
      ['sPv', 'Главная переменная PV', opts(M.PVS), () => s.pv, (v) => ({ pv: v })],
      ['sUnit', 'Единицы', [['C', '°C'], ['F', '°F'], ['K', 'K']], () => s.unit, (v) => ({ unit: v })],
      range('lrv'), range('urv'),
      ['sDamp', 'Демпфирование, с', 'n', () => s.damp, (v) => ({ damp: v })],
      ['sLevels', 'Уровни аварии', [['NAMUR', 'NAMUR'], ['ROSEMOUNT', 'Rosemount']], () => (s.levels.hiA === 21 ? 'NAMUR' : 'ROSEMOUNT'), (v) => ({ levels: M.LEVELS[v] })],
    ]],
    ['Датчики', [0, 1].flatMap((i) => [
      ['sType' + (i + 1), 'Датчик ' + (i + 1), i ? [['OFF', 'Не используется'], ...rtd] : rtd, () => (s.s[i].on ? s.s[i].type : 'OFF'), (v) => ({ ['s' + (i + 1)]: v === 'OFF' ? { on: false } : { on: true, type: v } })],
      ['sWires' + (i + 1), 'Схема датчика ' + (i + 1), [['2', '2 провода'], ['3', '3 провода'], ['4', '4 провода']], () => String(s.s[i].wires), (v) => ({ ['s' + (i + 1)]: { wires: +v } })],
    ]).concat([['sOffset', 'Поправка 2 провода, Ом', 'n', () => s.s[0].offset, (v) => ({ s1: { offset: v } })]])],
    ['Резерв и контроль', [
      ['sBackup', 'Hot Backup', [['0', 'Выключен'], ['1', 'Включён']], () => String(+s.backup), (v) => ({ backup: v === '1' })],
      ['sDrift', 'Контроль расхождения', [['0', 'Выключен'], ['1', 'Включён']], () => String(+s.drift.on), (v) => ({ drift: { on: v === '1' } })],
      ['sLimit', 'Порог, °C', 'n', () => s.drift.limit, (v) => ({ drift: { limit: v } })],
      ['sMode', 'При расхождении', [['WARN', 'Предупреждение'], ['ALARM', 'Авария по току']], () => s.drift.mode, (v) => ({ drift: { mode: v } })],
    ]],
  ];
  const ALL = FIELDS.flatMap((g) => g[1]);
  function build() {
    $('device').innerHTML = FIELDS.map(([t, rows]) => '<h2>' + t + '</h2><div class="fields">' + rows.map(([id, name, kind]) =>
      '<label>' + name + (kind === 'n'
        ? '<input id="' + id + '" type="text" inputmode="decimal" autocomplete="off">'
        : '<select id="' + id + '">' + kind.map(([v, n]) => '<option value="' + v + '">' + n + '</option>').join('') + '</select>') + '</label>').join('') + '</div>').join('') +
      '<p class="err" id="err" role="alert"></p><div class="acts"><button data-a="resetHot">Сбросить Hot Backup</button></div><p class="hint">Эти поля на приборе меняют по HART. Порядок в меню коммуникатора — на стенде AMS Trex.</p>';
    $('failure').innerHTML = opts(TempFaults.LIST).map(([k, q]) => '<option value="' + k + '">' + q.name + '</option>').join('');
    sync();
  }
  function sync() {
    for (const [id, , , get] of ALL) if (document.activeElement !== $(id) || $(id).tagName === 'SELECT') $(id).value = String(get()).replace('.', ',');
    $('failure').value = s.failure;
    if (document.activeElement !== $('lead')) $('lead').value = String(s.s[0].lead[1]).replace('.', ',');
    if (document.activeElement !== $('supply')) $('supply').value = s.power || 24;
  }
  function setField(id) {
    const [, name, kind, , put] = ALL.find((x) => x[0] === id),
      v = kind === 'n' ? parse($(id).value) : $(id).value;
    if (kind === 'n' && ($(id).value.trim() === '' || !isFinite(v))) return ($('err').textContent = name + ': введите число');
    if (s.power <= 0 || !r.hart.ok) {
      $('err').textContent = 'Записать нельзя. ' + (r.hart.why || 'Прибор без питания');
      return sync();
    }
    const res = M.write(s, put(v));
    $('err').textContent = res.ok ? '' : res.why;
    if (res.ok) for (const q of s.s) q.real.wires = Math.max(q.wires, 3); // стенд подключает жилы по выбранной схеме
    sync();
    paint();
  }

  // ---------- Показания
  const set = (id, t) => $(id).textContent !== t && ($(id).textContent = t);
  const press = (b, on) => b.getAttribute('aria-pressed') !== String(on) && b.setAttribute('aria-pressed', on);
  let alerts = '';
  function readings() {
    r = M.read(s);
    set('vPv', temp(r.pv));
    set('vAmp', num(r.mA, 2) + ' мА');
    set('vPct', num(r.pct, 1) + ' %');
    set('vV', num(r.V, 1) + ' В');
    set('vS1', temp(r.S1));
    set('vS2', temp(r.S2));
    set('vDiff', temp(r.DIFF, 1, true));
    set('vTerm', temp(r.terminal));
    set('vR1', num(r.R[0], 2) + ' Ом');
    set('vR2', num(r.R[1], 2) + ' Ом');
    const [t, c] = STATE[r.status] || STATE.ok,
      warn = r.status === 'ok' && r.alerts.some((a) => a.sev !== 'info');
    set('state', r.status === 'alarm' ? t + s.alarm : r.status === 'off' && s.polarity < 0 ? 'Питания нет: перепутаны «+» и «−»' : warn ? 'Прибор работает, есть предупреждение' : t);
    $('state').className = warn ? 'bad' : c;
    const key = r.alerts.map((a) => a.text).join('|');
    if (key !== alerts) {
      alerts = key;
      $('alerts').innerHTML = r.alerts.map((a) => '<li class="' + a.sev + '">' + a.text + '</li>').join('');
    }
    const lidB = $('lid');
    if (lidB) {
      press(lidB, s.lid);
      const w = s.lid ? 'Закрыть крышку' : 'Снять крышку';
      if (lidB.lastChild.textContent !== w) lidB.lastChild.textContent = w;
    }
    const pw = $('power'), dip = $('dip');
    set('power', s.power > 0 ? 'Питание: включено' : 'Питание: снято');
    press(pw, s.power > 0);
    set('dip', 'Авария: ' + (s.alarm === 'H' ? 'H, вверх' : 'L, вниз'));
    press(dip, s.alarm === 'H');
    set('lid2', s.lid ? 'Закрыть крышку' : 'Снять крышку');
    press($('lid2'), s.lid);
    ohmmeter();
  }
  function ohmmeter() {
    document.querySelectorAll('#ohms button').forEach((b) => press(b, b.dataset.a === 'ohm:' + s.ohm));
    let t = 'Выберите пару клемм.';
    if (!s.lid) t = 'Снимите крышку: клеммы под ней.';
    else if (s.power > 0) t = 'Снимите питание: под током не меряют.';
    else if (s.ohm) {
      const [a, b] = s.ohm.split('-').map((v) => (v === 'PE' ? v : +v)),
        v = M.ohms(s, a, b);
      s.meter = v;
      t = (b === 'PE' ? 'Клемма ' + a + ' — корпус: ' : 'Клеммы ' + a + '–' + b + ': ') + (v === Infinity ? 'обрыв (OL)' : v >= 1e9 ? 'больше 1000 МОм' : v >= 1000 ? num(v / 1000, 2) + ' кОм' : num(v, 2) + ' Ом');
    }
    set('ohm', t);
  }
  // ---------- График: температура процесса, датчики, PV и ток за две минуты
  let plotted = 0;
  function trend() {
    if (!log.length || s.t < log.at(-1).t || s.t - log.at(-1).t >= 0.25) {
      if (log.length && s.t < log.at(-1).t) log = [];
      log.push({ t: s.t, T: s.T, a: r.S1, b: r.S2, p: r.pv, i: r.mA });
      while (log.length > 520) log.shift();
    }
    if (performance.now() - plotted < 240 || !$('trend').offsetParent) return;
    plotted = performance.now();
    const W = 360, H = 190, x = (t) => 34 + ((t - s.t + 120) / 120) * (W - 44),
      vs = log.flatMap((q) => [q.T, q.a, q.b, q.p]).filter((v) => v != null),
      lo = Math.floor(Math.min(...vs, s.lrv) / 50) * 50, hi = Math.max(lo + 50, Math.ceil(Math.max(...vs, 100) / 50) * 50),
      y = (v) => 128 - ((v - lo) / (hi - lo)) * 116,
      yi = (v) => 182 - ((v - 3) / 19) * 42,
      line = (k, f, c, o = '') => {
        let d = '', pen = false;
        for (const q of log) {
          if (q[k] == null || x(q.t) < 34) { pen = false; continue; }
          d += (pen ? 'L' : 'M') + x(q.t).toFixed(1) + ' ' + f(q[k]).toFixed(1);
          pen = true;
        }
        return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2" ' + o + '/>';
      },
      grid = [lo, (lo + hi) / 2, hi].map((v) => '<path d="M34 ' + y(v) + 'H350" class="g"/><text x="30" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + [4, 20].map((v) => '<path d="M34 ' + yi(v) + 'H350" class="g"/><text x="30" y="' + (yi(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
    $('trend').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Температура и ток за две минуты">' + grid + line('T', y, '#8fa3b0', 'stroke-dasharray="4 4"') + line('b', y, '#e8c22e') + line('a', y, '#ff7468') + line('p', y, '#4fd0ff') + line('i', yi, '#5fe0a0') + '</svg><p class="legend"><i style="--c:#8fa3b0">Процесс</i><i style="--c:#ff7468">Датчик 1</i><i style="--c:#e8c22e">Датчик 2</i><i style="--c:#4fd0ff">PV</i><i style="--c:#5fe0a0">Ток, мА</i></p>';
  }
  let drew = '';
  function scheme(box) {
    const key = JSON.stringify([s.s, s.power, s.polarity, s.alarm, s.loopR, s.unit, num(r.pv), num(r.mA, 2), num(r.S1), num(r.S2), r.hart.why, r.R.map((v) => num(v)), num(r.terminal)], (k, v) => (k === 'body' || k === 'gone' ? undefined : v));
    if (key === drew && box.firstElementChild) return;
    drew = key;
    box.innerHTML = TempScheme(s, r, M);
  }
  let ticks = 0;
  function paint() {
    readings();
    scene?.update(0, s);
    if (two) scheme($('scheme'));
    trend();
    if ((ticks = (ticks + 1) % 3) === 0) course.tick();
  }
  function adjust(v) {
    $('slider').value = v;
    s.T = +$('slider').value;
    set('val', num(s.T, 0) + ' °C');
    paint();
  }

  // ---------- Действия
  function lid(open = !s.lid) {
    if (window.__dismantle?.taken?.length) return toast('Сначала соберите прибор: крышка уже снята');
    s.lid = s.near = open;
    if (open && s.power > 0) toast('Во взрывоопасной зоне крышку включённого датчика не снимают (РЭ, с. 34)');
    if (!open && s.s.some((q) => q.fault === 'leak')) toast('Внутри осталась влага');
    paint();
  }
  function dip() {
    if (!s.lid) return toast('Переключатель под крышкой: снимите её');
    if (s.power > 0) return toast('Снимите питание: так требует РЭ §3.4.1');
    s.alarm = s.alarm === 'H' ? 'L' : 'H';
    paint();
  }
  function principle(on = !two) {
    two = on;
    $('scheme').hidden = !on;
    $('two')?.setAttribute('aria-pressed', on);
    drew = '';
    paint();
  }
  function choose(id) {
    TempFaults.set(s, id, M);
    const f = TempFaults.LIST[s.failure];
    // Деталь отказа под крышкой: стенд сам её снимает
    if (f.wire || f.terminal || f.part === 'Влага') s.lid = s.near = true;
    // Из разреза возвращаемся в 3D и смотрим на головку с той стороны, где видна деталь
    const rig = window.MachineKit?.viewer?.rig;
    if (rig && f.do && f.mode !== 'cut') {
      if ($('cut')?.ariaPressed === 'true') $('cut').click();
      rig.set({ ...rig.get(), az: /^Наклейка/.test(f.part || '') ? -1.1 : -0.34 });
    }
    sync();
    $('findText').textContent = f.find ? 'Как найти: ' + f.find : '';
    paint();
  }
  function help() {
    $('dialog').innerHTML =
      '<div class="dlgHead"><h2>Как работает стенд</h2><button data-a="close" aria-label="Закрыть">✕</button></div>' +
      '<p>Ползунок меняет температуру процесса. Датчик 0065 с двумя элементами Pt100 догоняет её с постоянной времени 12 с, прибор 644 меряет сопротивление, пересчитывает в температуру и выдаёт 4–20 мА.</p>' +
      '<p>Крышка на резьбе: двойное касание или кнопка «Снять крышку». Под ней клеммы и переключатель аварийного режима. Омметр работает при снятой крышке и снятом питании.</p>' +
      '<h3>Прибор</h3><p>644 S: головной монтаж, два входа, HART 7, корпус J5 с двумя вводами M20 × 1,5, уровни NAMUR (опция A1). Датчик 0065, 2 × Pt100 α385, 3 провода, −196…300 °C. Шкала 0…300 °C. Тег 10-TT-105 вымышленный.</p>' +
      '<h3>Источники</h3><ul class="src">' +
      '<li>12.5323.000.00 РЭ, версия 2.0, датчики температуры 644 и 3144P: устройство с. 21–22, монтаж п. 2.3, с. 32, меры безопасности с. 34, головка J5 рис. Ж.3, схемы клемм рис. И.2, с. 51.</li>' +
      '<li>Лист технических данных 00813-0107-4728, Rev WG: аварии и насыщение табл. 16, с. 27, питание и нагрузка с. 26–27, запуск меньше 6 с.</li>' +
      '<li>РЭ 00809-0200-4728 ред. SF: переключатель §3.4.1, с. 61–62; монтаж с. 65–66; подстройка §5.4–5.5; Hot Backup §2.7.3; расхождение датчиков §2.7.4; неисправности гл. 6, с. 101–108.</li>' +
      '<li>Лист 00813-0100-4728 Rev WH: габариты J5 рис. 9, «таблетка» рис. 11. Краткое руководство 00825-0200-4728 ред. LI: монтаж.</li>' +
      '<li>IEC 60751, ГОСТ 6651: пересчёт Ом в °C.</li></ul>' +
      '<h3>Где документы расходятся</h3><p>Время готовности: РЭ — не более 5 с, лист — менее 6 с. Демпфирование: РЭ 12.5323 и лист — 0,5–32 с, РЭ 00809-0200 — 1–32 с, стенд принимает 0 и 1–32 с. Погрешность Pt100: лист ±0,1 °C, РЭ ±0,15 °C.</p>' +
      '<h3>Границы модели</h3><p>Условно: плата внутри (в приборе она залита), величины отказов, пороги обрыва и замыкания, постоянная времени 12 с, расцветка по МЭК 60751. Удлинитель и погружение на сцене укорочены. Стенд не заменяет РЭ производителя.</p>';
    $('dialog').showModal();
  }
  function action(x) {
    if (x === 'lid') return lid();
    if (x === 'dip') return dip();
    if (x === 'two') return principle();
    if (x === 'power') {
      s.power = s.power > 0 ? 0 : parse($('supply').value) || 24;
      M.step(s, 0.001); // запуск начинается сразу, без мелькнувшей аварии
      return paint();
    }
    if (x.startsWith('ohm:')) {
      s.ohm = x.slice(4);
      return paint();
    }
    if (x === 'resetHot') {
      M.resetBackup(s);
      toast(s.hot ? 'Датчик 1 ещё неисправен: резерв остаётся' : 'Hot Backup сброшен: в работе датчик 1');
      return paint();
    }
    if (x === 'settle') {
      M.settle(s);
      return paint();
    }
    if (x === 'lessons') return course.open();
    if (x === 'help') return help();
    if (x === 'close') return $('dialog').close();
    if (x === 'reset') {
      s = fresh();
      M.settle(s);
      log = [];
      scene?.reset();
      if (two) principle(false);
      $('err').textContent = $('findText').textContent = '';
      sync();
      adjust(s.T);
      toast('Исходные настройки');
    }
  }
  const course = Course({
    id: 'temp',
    title: 'Уроки · Температура',
    lessons: TempLessons,
    ctx: () => ({
      s, r, M,
      fresh(o = {}, fault) {
        const { T = 150, ...rest } = o;
        s = Object.assign(fresh(), rest);
        s.T = T;
        if (fault) {
          TempFaults.set(s, fault, M);
          s.quiz = true;
        }
        M.settle(s);
        log = [];
        r = M.read(s);
        if (two) principle(false);
        $('findText').textContent = $('err').textContent = '';
        sync();
        adjust(s.T);
        return s;
      },
    }),
    onstart: () => sync(),
  });
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-a]')?.dataset.a;
    if (x && !e.target.closest('.coach,.courseList,.partView')) action(x);
  });
  // Разбирают закрытый прибор: первый шаг плана — крышка
  addEventListener('cis:dismantle', () => {
    if (!s.lid) return;
    s.lid = s.near = false;
    s.snap = true;
    paint();
  });
  const field = (id) => {
    if (id === 'failure') return choose($('failure').value);
    if (id === 'lead') {
      const v = parse($('lead').value);
      if (!(v >= 0 && v <= 60)) return toast('Сопротивление жилы: 0–60 Ом');
      for (const q of s.s) q.lead = [v, v, v];
      return paint();
    }
    if (id === 'supply') {
      const v = parse($('supply').value);
      if (!(v >= 10 && v <= 42.4)) return toast('Питание стенда: 10–42,4 В');
      if (s.power > 0) s.power = v;
      return paint();
    }
    if (ALL.some((f) => f[0] === id)) return setField(id);
  };
  document.addEventListener('change', (e) => field(e.target.id));
  document.addEventListener('input', (e) => {
    if (e.target.id === 'slider') adjust(+e.target.value);
    else if (e.target.id === 'amb') {
      s.amb = +e.target.value;
      set('ambVal', num(s.amb, 0) + ' °C');
      paint();
    } else if (!e.isTrusted && e.target.tagName === 'INPUT') field(e.target.id); // подсказка урока вписывает число событием input
  });
  $('sub').onclick = () => adjust(s.T - 10);
  $('add').onclick = () => adjust(s.T + 10);
  addEventListener('cis:assemble', () => {
    s.lid = s.near = false;
    if (two) principle(false);
    paint();
  });
  // Плашка выбранной детали от первого касания больше не нужна
  document.addEventListener('temp:lid', (e) => (e.target.ciInspector?.clear(), lid()));
  document.addEventListener('temp:dip', (e) => (e.target.ciInspector?.clear(), dip()));

  build();
  // ---------- Сцена
  function diagram() {
    two = false;
    $('scheme').hidden = true;
    $('tools').replaceChildren();
    add('lid', 'lid', 'Снять крышку');
    document.body.dataset.flat = '';
    drew = '';
    return { reset() {}, update: () => scheme($('view')) };
  }
  CIIcons.lid ??= 'M4 10v4q8 4 16 0v-4M4 10q8-4 16 0q-8 4-16 0M12 5V2M9.500 4 12 1.500 14.500 4M6 18.500q6 3 12 0';
  const add = (id, icon, name) => {
    const b = document.createElement('button');
    Object.assign(b, { id, innerHTML: CIIcons.svg(icon) + '<span>' + name + '</span>' });
    b.dataset.a = id;
    b.setAttribute('aria-pressed', 'false');
    $('tools').append(b);
  };
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (gl)
    try {
      scene = HartView(canvas, gl, $('view'), $('tools'), () => paint(), { base: false, builders: [TempParts.build] });
      canvas.addEventListener('cis:glgone', () => (scene = diagram()));
      add('lid', 'lid', 'Снять крышку');
      add('two', 'two', 'Принцип');
      // Любой режим 3D убирает схему
      $('tools').addEventListener('click', (e) => two && !e.target.closest('#two') && principle(false), true);
    } catch (e) {
      console.warn(e);
    }
  scene ??= diagram();
  try {
    localStorage.setItem('cis.viewed.tt644', '1');
    const own = JSON.parse(localStorage.getItem('cis.catalog') || '{}').items?.tt644;
    if (own?.title) $('title').textContent = own.title;
  } catch {}
  adjust(s.T);
  window.TempStand = { get state() { return s; }, choose, lid };
  let last = performance.now(),
    drawn = 0;
  (function frame(t) {
    const dt = Math.max(0, Math.min(0.5, (t - last) / 1000));
    last = t;
    M.step(s, dt);
    // Сцена обновляется в каждом кадре, цифры — 30 раз в секунду
    if (t - drawn > 30) {
      drawn = t;
      paint();
    } else scene?.update(0, s);
    requestAnimationFrame(frame);
  })(last);
})();
