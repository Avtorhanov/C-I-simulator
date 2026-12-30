// Стенд «Расход»: тепловой массовый расходомер t-mass I 300. Модель — core/flow/model.js, дисплей — menu.js, 3D — parts.js.
(() => {
  const M = FlowModel, H = FlowMenu,
    $ = (id) => document.getElementById(id),
    num = (x, n = 1) => (x == null || !isFinite(x) ? '—' : Number(x).toFixed(n).replace(/^-(0(\.0+)?)$/, '$1').replace('.', ',').replace('-', '−')),
    parse = (v) => (String(v).trim() === '' ? NaN : Number(String(v).trim().replace(',', '.').replace('−', '-')));
  const fresh = (o) => Object.assign(M.init(o), { hmi: H.init(), lid: false, flap: false, near: false, failure: 'ok', pressed: [] });
  let s = fresh(), r = M.read(s), scene = null, two = false, log = [], toastTime;
  function toast(t) {
    $('toast').textContent = t;
    clearTimeout(toastTime);
    toastTime = setTimeout(() => ($('toast').textContent = ''), 3400);
  }
  const say = (k, n = M.VARS[k][3]) => num(M.val(s, k, r), n) + ' ' + ({ 'kg/h': 'кг/ч', 'Nm³/h': 'Нм³/ч', 'm³/h': 'м³/ч', 'l/h': 'л/ч', kg: 'кг', 'm/s': 'м/с', 'kg/m³': 'кг/м³', 'bar a': 'бар' }[M.unit(s, k)] || M.unit(s, k));
  const STATE = {
    ok: ['Прибор работает, сообщений нет', 'ok'], off: ['Питания нет: дисплей погашен', 'bad'], boot: ['Запуск прибора', ''],
    warn: ['Предупреждение: измерение продолжается', 'bad'], alarm: ['Авария: выход в режиме отказа, сумматоры стоят', 'bad'],
  };

  // ---------- Настройка: те же параметры, что в меню прибора
  const GROUPS = [
    ['Среда и труба', ['gas', 'press', 'shape', 'dia', 'h', 'w', 'factor', 'dir']],
    ['Токовый выход 1', ['ovar', 'orange', 'olo', 'ohi', 'odamp', 'ofail', 'ofailv']],
    ['Отсечка малого расхода', ['cvar', 'con', 'coff']],
    ['Дисплей', ['fmt', 'd1', 'd2', 'lang']],
  ];
  const FIELDS = GROUPS.flatMap((g) => g[1]), id = (k) => 'c-' + k;
  function build() {
    $('setBox').innerHTML = GROUPS.map(([t, keys]) => '<h2>' + t + '</h2><div class="fields">' + keys.map((k) => {
      const q = M.PARAMS[k];
      return '<label data-p="' + k + '"><span></span>' + (q[0] === 'o'
        ? '<select id="' + id(k) + '">' + q[1](s).map((o) => '<option value="' + o[0] + '">' + o[1] + '</option>').join('') + '</select>'
        : '<input id="' + id(k) + '" type="text" inputmode="decimal" autocomplete="off">') + '</label>';
    }).join('') + '</div>').join('') + '<p class="err" id="err" role="alert"></p><p class="hint">Те же параметры есть в меню дисплея и в коммуникаторе AMS Trex.</p>';
    $('failure').innerHTML = Object.entries(FlowFaults.LIST).map(([k, q]) => '<option value="' + k + '">' + q.name + '</option>').join('');
    $('gasReal').innerHTML = Object.entries(M.GASES).map(([k, g]) => '<option value="' + k + '">' + g[0] + '</option>').join('');
    sync();
  }
  const SHORT = { dia: 'Внутр. диаметр, мм', con: 'Порог', coff: 'Снятие отсечки, %', odamp: 'Демпфирование, с', ofailv: 'Ток при отказе, мА', press: 'Давление, бар абс.', h: 'Высота короба, мм', w: 'Ширина короба, мм', d1: 'Значение 1', d2: 'Значение 2' };
  function sync() {
    for (const k of FIELDS) {
      const e = $(id(k)), u = M.PARAMS[k][4]?.(s), box = e.closest('label');
      box.hidden = !H.visible(s, k);
      const t = SHORT[k] ? SHORT[k] + (k === 'con' ? ', ' + u : '') : M.PARAMS[k][2] + (u ? ', ' + u : '');
      if (box.firstElementChild.textContent !== t) box.firstElementChild.textContent = t;
      if (document.activeElement !== e || e.tagName === 'SELECT') e.value = e.tagName === 'SELECT' ? s.c[k] : String(s.c[k]).replace('.', ',');
    }
    $('failure').value = s.failure;
    $('gasReal').value = s.gas;
    for (const [i, v] of [['tProc', s.T], ['pProc', s.P], ['supply', s.supply || 24], ['ambient', s.amb]]) if (document.activeElement !== $(i)) $(i).value = String(v).replace('.', ',');
  }
  function setField(k) {
    const e = $(id(k)), res = M.write(s, k, e.value, 'hart');
    $('err').textContent = res.ok ? '' : M.PARAMS[k][2] + ': ' + res.why;
    sync();
    paint();
  }

  // ---------- Показания
  const set = (i, t) => $(i).textContent !== t && ($(i).textContent = t);
  const press = (b, on) => b && b.getAttribute('aria-pressed') !== String(on) && b.setAttribute('aria-pressed', on);
  const lcd = () => $('lcd').getContext('2d');
  let alerts = '', shown = '';
  function readings() {
    r = M.read(s);
    set('vQm', say('qm'));
    set('vQn', say('qn'));
    set('vQv', M.unit(s, 'qv') === 'l/h' ? say('qv', 0) : say('qv'));
    set('vV', say('v'));
    set('vT', say('T'));
    set('vRho', say('rho', 2));
    set('vTot', say('tot1'));
    set('vW', num(r.W, 0) + ' мВт');
    set('vTe', say('Te'));
    set('vAmp', num(r.mA, 2) + ' мА');
    set('vHart', r.hart.ok ? 'есть' : 'нет');
    set('vUp', M.span(s.up));
    const [t, c] = STATE[r.status];
    set('state', r.status === 'off' && s.polarity < 0 && s.supply > 0 ? 'Питание подано с обратной полярностью' : r.status === 'off' && s.supply > 0 ? 'Напряжения питания не хватает' : t);
    if ($('state').className !== c) $('state').className = c;
    const key = r.alerts.map((a) => a.key).join();
    if (key !== alerts) {
      alerts = key;
      $('alerts').innerHTML = r.alerts.map((a) => '<li class="' + a.sev + '">' + a.key + ' ' + a.text + '<small>' + a.fix + '</small></li>').join('');
    }
    for (const [b, on, w] of [['lid', s.lid, s.lid ? 'Закрыть крышку' : 'Снять крышку'], ['lid2', s.lid, s.lid ? 'Закрыть крышку' : 'Снять крышку'], ['flap2', s.flap, s.flap ? 'Закрыть клеммы' : 'Открыть клеммы'], ['power', s.supply > 0, s.supply > 0 ? 'Питание: включено' : 'Питание: снято'], ['wpB', s.wp, 'Защита WP: ' + (s.wp ? 'ON' : 'OFF')]]) {
      const e = $(b);
      if (!e) continue;
      press(e, on);
      if (e.lastChild.textContent !== w) e.lastChild.textContent = w;
    }
    const v = H.view(s, r), q = JSON.stringify(v);
    if (q !== shown) {
      shown = q;
      H.draw(lcd(), 720, 384, v);
      $('lcd').setAttribute('aria-label', v.kind === 'off' ? 'Дисплей погашен' : H.words(v));
    }
  }
  // ---------- График за две минуты: газ, показания, ток
  let plotted = 0;
  function trend() {
    if (!log.length || s.t < log.at(-1).t || s.t - log.at(-1).t >= 0.25) {
      if (log.length && s.t < log.at(-1).t) log = [];
      log.push({ t: s.t, q: s.q, m: r.qm, i: r.mA });
      while (log.length > 520) log.shift();
    }
    if (performance.now() - plotted < 240 || !$('trend').offsetParent) return;
    plotted = performance.now();
    const W = 360, X = (t) => 40 + ((t - s.t + 120) / 120) * (W - 50),
      hi = Math.max(1000, Math.ceil(Math.max(...log.flatMap((q) => [q.q, q.m || 0])) / 1000) * 1000),
      y = (v) => 128 - (v / hi) * 116, yi = (v) => 182 - (Math.max(0, v) / 23) * 42,
      line = (k, f, c, o = '') => {
        let d = '', pen = false;
        for (const q of log) {
          if (q[k] == null || X(q.t) < 40) { pen = false; continue; }
          d += (pen ? 'L' : 'M') + X(q.t).toFixed(1) + ' ' + f(q[k]).toFixed(1);
          pen = true;
        }
        return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="2" ' + o + '/>';
      },
      grid = [0, hi / 2, hi].map((v) => '<path d="M40 ' + y(v) + 'H350" class="g"/><text x="36" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>').join('') + [4, 20].map((v) => '<path d="M40 ' + yi(v) + 'H350" class="g"/><text x="36" y="' + (yi(v) + 4) + '" text-anchor="end">' + v + '</text>').join('');
    $('trend').innerHTML = '<svg viewBox="0 0 ' + W + ' 190" role="img" aria-label="Расход и ток за две минуты">' + grid + line('q', y, '#8fa3b0', 'stroke-dasharray="4 4"') + line('m', y, '#4fd0ff') + line('i', yi, '#5fe0a0') + '</svg><p class="legend"><i style="--c:#8fa3b0">Газ, кг/ч</i><i style="--c:#4fd0ff">Прибор, кг/ч</i><i style="--c:#5fe0a0">Ток, мА</i></p>';
  }
  let drew = '';
  function scheme(box) {
    const t = FlowScheme(s, r, M);
    if (t === drew && box.firstElementChild) return;
    drew = t;
    box.innerHTML = t;
  }
  let ticks = 0, framed = null;
  /** Урок просит кнопку дисплея: раздел прокручен так, чтобы экран и кнопки были видны вместе */
  function frameKeys() {
    const t = course.target?.closest('#hmi') ? course.target : null;
    if (t === framed) return;
    const box = t?.closest('.fSheet'), cap = $('hmi').getBoundingClientRect();
    if (t && box && !cap.height) return;
    if (t && box) box.scrollTop += cap.top - box.getBoundingClientRect().top - 22;
    framed = t;
  }
  function paint() {
    H.tick(s);
    readings();
    scene?.update(0, s);
    if (two) scheme($('scheme'));
    trend();
    if ((ticks = (ticks + 1) % 3) === 0) {
      course.tick();
      frameKeys();
    }
  }
  function adjust(v) {
    $('slider').value = v;
    s.q = +$('slider').value;
    set('val', num(s.q, 0) + ' кг/ч');
    paint();
  }

  // ---------- Действия
  const apart = () => !!window.__dismantle?.taken?.length;
  function lid(open = !s.lid) {
    if (apart()) return toast('Сначала соберите прибор');
    s.lid = s.near = open;
    if (!open) s.flap = false;
    if (open && s.supply > 0) toast('Во взрывоопасной зоне крышку под напряжением не снимают');
    paint();
  }
  function flap(open = !s.flap) {
    if (!s.lid) return toast('Сначала снимите крышку и держатель дисплея');
    s.flap = open;
    if (open && s.supply > 0) toast('Клеммы питания под напряжением');
    paint();
  }
  function wp() {
    if (!s.lid) return toast('Переключатель под дисплеем: снимите крышку');
    M.protect(s, !s.wp);
    toast(s.wp ? 'WP = ON: запись запрещена' : 'WP = OFF: запись разрешена');
    paint();
  }
  function key(k) {
    if (!M.alive(s)) return toast('Дисплей погашен: ' + (r.hart.why || 'нет питания'));
    H.press(s, k);
    s.pressed.push(k);
    sync();
    paint();
  }
  function principle(on = !two) {
    two = on;
    $('scheme').hidden = !on;
    $('two')?.setAttribute('aria-pressed', on);
    drew = '';
    paint();
  }
  function choose(k) {
    FlowFaults.set(s, k, M);
    const f = FlowFaults.LIST[s.failure];
    if (f.open) s.lid = s.near = true;
    else if (f.name !== LISTOK) s.lid = s.near = s.flap = false;
    s.flap = !!f.wire;
    s.snap = true; // камера летит к детали, крышки ждать не должна
    if (!f.open) s.near = f.part === 'Дисплей';
    const rig = window.MachineKit?.viewer?.rig;
    if (rig && f.mode !== 'cut' && $('cut')?.ariaPressed === 'true') $('cut').click();
    sync();
    $('findText').textContent = f.find ? 'Как найти: ' + f.find : '';
    adjust(s.q);
  }
  const LISTOK = FlowFaults.LIST.ok.name;
  function help() {
    $('dialog').innerHTML =
      '<div class="dlgHead"><h2>Как работает стенд</h2><button data-a="close" aria-label="Закрыть">✕</button></div>' +
      '<p>Ползунок задаёт расход воздуха в трубе DN150. Один элемент датчика меряет температуру газа, второй прибор держит теплее газа. Чем больше масса газа, тем больше нужно мощности нагрева: по ней прибор считает расход и выдаёт 4–20 мА.</p>' +
      '<p>Кнопки «−», «+» и E работают и на панели, и на самом дисплее в 3D. Удержание и нажатие двух кнопок вынесены отдельно: «Выход» — «−» и «+» вместе, «E 2 с» — запись числа или справка.</p>' +
      '<p>Крышка снимается кнопкой или двойным касанием. За держателем дисплея — плата со светодиодами и переключателем WP, под откидной крышкой — клеммы.</p>' +
      '<h3>Прибор</h3><p>Proline t-mass I 300 HART, вставной датчик 235 мм, питание 24 В, выход 4–20 мА HART на клеммах 26 и 27. Труба DN150, 6 бар абс., 25 °C, шкала 0…4000 кг/ч. Тег 10-FT-106 вымышленный.</p>' +
      '<h3>Источник</h3><ul class="src"><li>РЭ BA01993D/53/RU/03.23-00, ПО 01.00.zz: конструкция с. 14, монтаж с. 19–33, подключение с. 34–46, дисплей с. 48–62, HART с. 76–80, настройка с. 81–134, диагностика с. 146–167, очистка с. 172, технические характеристики с. 179–205.</li></ul>' +
      '<h3>Где РЭ расходится</h3><p>Тип прибора HART: на с. 76 — 0x1166, на с. 193 — 0x1160. Стенд показывает 0x1160: так же указано в РЭ F 300 (BA01992D, с. 69).</p>' +
      '<h3>Границы модели</h3><p>Условно: перегрев элемента 12 К, мощность нагрева, свойства газов при 25 °C, время отклика, величины отказов, платы в отсеке электроники и размеры деталей. Веб-сервер, WLAN, Heartbeat и дополнительные выходы не показаны. Стенд не заменяет РЭ производителя.</p>';
    $('dialog').showModal();
  }
  function action(x) {
    if (x === 'lid') return lid();
    if (x === 'flap') return flap();
    if (x === 'wp') return wp();
    if (x === 'two') return principle();
    if (x.startsWith('key:')) return key(x.slice(4));
    if (x === 'power') {
      s.supply = s.supply > 0 ? 0 : parse($('supply').value) || 24;
      M.step(s, 0.001);
      return paint();
    }
    if (x === 'settle') {
      if (s.boot > 0 && M.powered(s)) M.step(s, s.boot / 1000);
      M.settle(s);
      return paint();
    }
    if (x === 'trex') {
      // Автономная сборка: каталог сам открывает стенд Trex
      if (document.body.hasAttribute('data-initial')) {
        try {
          localStorage.setItem('cis.trex.open', 'tmass');
        } catch {}
        parent.location.hash = 'trex';
      } else location.href = '../communicators/index.html#tmass';
      return;
    }
    if (x === 'fix') return choose('ok');
    if (x === 'lessons') return course.open();
    if (x === 'help') return help();
    if (x === 'close') return $('dialog').close();
    if (x === 'reset') {
      s = fresh();
      log = [];
      scene?.reset();
      if (two) principle(false);
      $('err').textContent = $('findText').textContent = '';
      sync();
      adjust(s.q);
      toast('Исходные настройки');
    }
  }
  const course = Course({
    id: 'flow',
    title: 'Уроки · Расход',
    lessons: FlowLessons,
    ctx: () => ({
      s, r, M, H,
      v: H.view(s, r),
      look: 'flat' in document.body.dataset ? 'flat' : two ? 'two' : $('cut')?.getAttribute('aria-pressed') === 'true' ? 'cut' : 'solid',
      fresh(o = {}, fault) {
        const { q = 2000, c = {}, lid: open = false, flap: clamps = false, ...rest } = o;
        s = fresh({ q, ...rest });
        Object.assign(s.c, c);
        if (fault) FlowFaults.set(s, fault, M), (s.quiz = true);
        M.settle(s);
        s.lid = s.near = open;
        s.flap = clamps;
        log = [];
        r = M.read(s);
        if (two) principle(false);
        $('findText').textContent = $('err').textContent = '';
        sync();
        adjust(s.q);
        return s;
      },
    }),
    onstart: () => sync(),
  });
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-a]')?.dataset.a;
    if (x && !e.target.closest('.coach,.courseList,.partView')) action(x);
  });
  addEventListener('cis:dismantle', () => {
    if (!s.lid) return;
    s.lid = s.near = s.flap = false;
    s.snap = true;
    paint();
  });
  const LIMITS = { tProc: ['T', -40, 200, 'Температура газа: −40…200 °C'], pProc: ['P', 1, 20, 'Давление: 1–20 бар абс.'], ambient: ['amb', -45, 80, 'Воздух вокруг: −45…80 °C'] };
  const field = (i) => {
    if (i === 'failure') return choose($('failure').value);
    if (i === 'gasReal') return (s.gas = $('gasReal').value), paint();
    if (LIMITS[i]) {
      const [k, lo, hi, t] = LIMITS[i], v = parse($(i).value);
      if (!(v >= lo && v <= hi)) return toast(t);
      s[k] = v;
      return paint();
    }
    if (i === 'supply') {
      const v = parse($('supply').value);
      if (!(v >= 5 && v <= 32)) return toast('Питание стенда: 5–32 В');
      if (s.supply > 0) s.supply = v;
      return paint();
    }
    if (i.startsWith('c-')) return setField(i.slice(2));
  };
  document.addEventListener('change', (e) => field(e.target.id));
  document.addEventListener('input', (e) => {
    if (e.target.id === 'slider') adjust(+e.target.value);
    else if (!e.isTrusted && e.target.tagName === 'INPUT') field(e.target.id);
  });
  $('sub').onclick = () => adjust(s.q - 100);
  $('add').onclick = () => adjust(s.q + 100);
  addEventListener('cis:assemble', () => {
    s.lid = s.near = s.flap = false;
    if (two) principle(false);
    paint();
  });
  for (const [n, f] of [['lid', lid], ['flap', flap], ['wp', wp]]) document.addEventListener('flow:' + n, (e) => (e.target.ciInspector?.clear(), f()));
  document.addEventListener('flow:key', (e) => (e.target.ciInspector?.clear(), key(e.detail)));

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
  const add = (i, icon, name) => {
    const b = document.createElement('button');
    Object.assign(b, { id: i, innerHTML: CIIcons.svg(icon) + '<span>' + name + '</span>' });
    b.dataset.a = i;
    b.setAttribute('aria-pressed', 'false');
    $('tools').append(b);
  };
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (gl)
    try {
      scene = HartView(canvas, gl, $('view'), $('tools'), () => paint(), { base: false, builders: [FlowParts.build] });
      canvas.addEventListener('cis:glgone', () => (scene = diagram()));
      add('lid', 'lid', 'Снять крышку');
      add('two', 'two', 'Принцип');
      for (const k of ['cut', 'solid']) $(k).dataset.a = k;
      $('tools').addEventListener('click', (e) => two && !e.target.closest('#two') && principle(false), true);
    } catch (e) {
      console.warn(e);
    }
  scene ??= diagram();
  try {
    localStorage.setItem('cis.viewed.tmass', '1');
    const own = JSON.parse(localStorage.getItem('cis.catalog') || '{}').items?.tmass;
    if (own?.title) $('title').textContent = own.title;
  } catch {}
  adjust(s.q);
  window.FlowStand = { get state() { return s; }, choose, lid, flap, key };
  let last = performance.now(), drawn = 0;
  (function frame(t) {
    const dt = Math.max(0, Math.min(0.5, (t - last) / 1000));
    last = t;
    M.step(s, dt);
    if (t - drawn > 30) {
      drawn = t;
      paint();
    } else scene?.update(0, s);
    requestAnimationFrame(frame);
  })(last);
})();
