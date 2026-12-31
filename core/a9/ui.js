// Стенд уровнемеров колонки: ADL9 (буёк) и AML9 (поплавок с магнитом).
(() => {
  const M = A9Model,
    $ = (id) => document.getElementById(id),
    c = (x, n = 2) => Number(x).toFixed(n).replace('.', ',').replace('-', '−'),
    kinds = Object.keys(M.kinds),
    still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  const paths = { book: 'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15', info: 'M12 3a9 9 0 1 0 .01 0M12 11v5.5M12 7.5v.1' };
  const icon = (k) => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[k] + '"/></svg>';
  const S = Object.fromEntries(kinds.map((k) => [k, M.init(k)]));
  let k = kinds[0], a = S[k], scene = null, toastTime;
  function toast(t) {
    $('toast').textContent = t;
    clearTimeout(toastTime);
    toastTime = setTimeout(() => ($('toast').textContent = ''), 3200);
  }
  const mA = () => M.current(a);
  const opt = (list, on) => list.map(([v, t]) => '<option value="' + v + '"' + (v === on ? ' selected' : '') + '>' + t + '</option>').join('');
  const fields = [
    ['sL', 'Точка 4 мА', 'мм', () => a.l, (v) => v < a.u - 99 && ((a.l = v), true)],
    ['sU', 'Точка 20 мА', 'мм', () => a.u, (v) => v > a.l + 99 && v <= 6000 && ((a.u = v), true)],
    ['sD', 'Демпфирование', 'с', () => a.d, (v) => v >= 0 && v <= 99 && ((a.d = v), true)],
  ];
  function build() {
    const aml = k === 'aml9';
    $('device').innerHTML = aml
      ? '<h2>Дисплей преобразователя</h2><div class="a9Face"><canvas id="lcd" role="img" width="384" height="224"></canvas><button data-a="keyM">M</button><button data-a="keyS">S</button><button data-a="keyZ">Z</button></div><p class="hint">M — следующий пункт, Z — изменить цифру, S — следующая цифра или выбор.</p>'
      : '<h2>Дисплей преобразователя</h2><div class="a9Face flat"><canvas id="lcd" role="img" width="384" height="224"></canvas></div><p class="hint">Клавиши на корпусе есть, но их меню изготовитель в документации не описал. Диапазон и ноль меняют по HART.</p>';
    $('extra').innerHTML = aml
      ? '<h2>Преобразователь на колонке</h2><div class="a9Row" id="probes">' + Object.entries(M.probes).map(([id, p]) => '<button data-a="probe:' + id + '">' + p.name + '</button>').join('') + '</div><p class="hint" id="probeNote"></p>'
      : '<h2>Проверка грузами</h2><div class="a9Row" id="weights">' + M.points.map((p) => '<button data-a="bench:' + p + '">' + p * 100 + ' %</button>').join('') + '<button data-a="bench:off">Буёк</button></div><p class="hint" id="benchNote" role="status"></p>';
    $('config').innerHTML = '<h2>Настройки прибора</h2><div class="fields">' + fields.map(([id, t, u, get]) => '<label>' + t + ', ' + u + '<input id="' + id + '" type="text" inputmode="decimal" autocomplete="off" value="' + get() + '"></label>').join('') + '</div><p class="err" id="err" role="alert"></p><div class="acts"><button class="main" data-a="trex">Подключить AMS Trex</button></div>';
    $('product').innerHTML = opt(Object.entries(M.products).map(([v, p]) => [v, p.name + ' · ' + p.rho + ' кг/м³']), a.product);
    $('failure').innerHTML = opt(Object.entries(M.faults[k]), a.fault);
    $('vA').previousSibling.textContent = aml ? 'Пластины' : 'На подвеске';
    $('vB').previousSibling.textContent = aml ? 'ВПИ / НПИ' : 'Угол трубки';
    $('pulse').querySelector('span').textContent = aml ? 'Импульс' : 'Силы';
  }
  const set = (id, t) => $(id) && $(id).textContent !== t && ($(id).textContent = t);
  const press = (sel, test) => document.querySelectorAll(sel).forEach((b) => b.setAttribute('aria-pressed', test(b.dataset.a)));
  const names = { low: 'Нижний', up: 'Верхний', drain: 'Дренаж' };
  let ticks = 0, lcdKey = '';
  function valves() {
    for (const b of $('valves').querySelectorAll('button')) {
      const v = b.dataset.a.slice(6), { open } = a.valves[v];
      set(b.id, names[v] + ': ' + (open ? 'открыт' : 'закрыт'));
      b.setAttribute('aria-pressed', open);
    }
    const shut = M.locked(a);
    set('valveNote', shut
      ? 'Колонка отсечена: в ней ' + (a.hc < -50 ? 'пусто' : c(a.hc, 0) + ' мм') + ', в ёмкости ' + c(a.h, 0) + ' мм.'
      : 'Вентили открыты: уровень в колонке как в ёмкости.');
    $('valves').classList.toggle('shut', shut);
  }
  function lcd() {
    const v = A9Lcd.of(a), blink = v.on === undefined || v.on < 0 || Math.floor(performance.now() / 450) % 2 === 0, key = k + JSON.stringify(v) + blink;
    if (key === lcdKey) return;
    lcdKey = key;
    A9Lcd.paint($('lcd').getContext('2d'), 384, 224, k, v, blink);
    $('lcd').setAttribute('aria-label', 'Экран: ' + (v.cap ? v.cap + ' ' : '') + v.v + ' ' + v.unit);
  }
  function paint() {
    const [t, cls] = M.state(a), aml = k === 'aml9';
    set('vLevel', a.lost ? '— мм' : c(a.pv, a.probe === 'mlt' ? 0 : 1) + ' мм');
    set('vAmp', c(mA()) + ' мА');
    set('vA', aml ? a.flags.filter(Boolean).length + ' см' : c(M.hung(a), 3) + ' кг');
    set('vB', aml ? (a.gls.hi.on ? 'сраб.' : 'норма') + ' / ' + (a.gls.lo.on ? 'норма' : 'сраб.') : c(M.twist(a)) + '°');
    set('state', t);
    $('state').className = cls;
    if (aml) set('probeNote', M.probes[a.probe].note);
    else set('benchNote', a.bench === null
      ? M.dry(a) && !a.valves.up.open ? 'Колонка отсечена и пуста: буёк можно снять и повесить гири.' : 'Проверка грузами: закройте нижний вентиль, слейте колонку через дренаж и закройте верхний вентиль.'
      : 'На подвеске ' + c(M.hung(a), 3) + ' кг. По методике поверки это ' + a.bench * 100 + ' % диапазона. Ток ' + c(mA(), 3) + ' мА.');
    press('#probes button', (x) => x === 'probe:' + a.probe);
    press('#weights button', (x) => x === 'bench:' + (a.bench ?? 'off'));
    $('failure').value = a.fault;
    $('product').value = a.product;
    for (const [id, , , get] of fields) if (document.activeElement !== $(id)) $(id).value = get();
    valves();
    lcd();
    scene?.update(kinds.indexOf(k), a);
    if ((ticks = (ticks + 1) % 3) === 0) course.tick();
  }
  function adjust(v) {
    const r = $('slider');
    r.value = v;
    a.h = +r.value;
    $('val').textContent = c(a.h, 0) + ' мм';
    paint();
  }
  function choose(j) {
    k = kinds.includes(j) ? j : kinds[0];
    a = S[k];
    document.body.dataset.unit = k;
    press('#models [data-a]', (x) => x === 'pick' + k);
    $('slider').max = M.kinds[k].L * 1.05;
    $('tag').innerHTML = a.tag + '<small>Уровень</small>';
    let custom = {};
    try {
      custom = JSON.parse(localStorage.getItem('cis.catalog') || '{}').items?.[k] || {};
      localStorage.setItem('cis.viewed.' + k, '1');
    } catch {}
    $('title').textContent = custom.title || M.kinds[k].name;
    $('pulse').setAttribute('aria-pressed', !!a.pulse);
    build();
    lcdKey = '';
    adjust(a.h);
    if (!document.body.hasAttribute('data-initial') && location.hash.slice(1) !== k) history.replaceState(null, '', '#' + k);
    window.CIActions?.refresh();
  }
  function help() {
    $('dialog').innerHTML =
      '<div class="dlgHead"><h2>Как работает стенд</h2><button data-a="close" aria-label="Закрыть">✕</button></div>' +
      '<p>Ползунок меняет уровень в ёмкости. Выносная колонка соединена с ней двумя вентилями, поэтому уровень в колонке такой же. «Разрез» открывает колонку и преобразователь. Двойное касание вентиля или ручки дренажа поворачивает их.</p>' +
      '<h3>LevelTors ADL9</h3><p>Источники: <a href="https://a9systems.ru/wp-content/uploads/2026/03/LevelTors-ADL9_ТО.pdf">техническое описание A9 Systems</a>, <a href="https://all-pribors.ru/opisanie/100134-26">описание типа № 100134-26</a> и методика поверки МП-1250-2026. Диапазон исполнений 200–5000 мм, погрешность ±0,5 %, ток ±0,05 %. На стенде 600 мм, плотность 800 кг/м³.</p><p>Меню клавиш в документации не описано, поэтому на стенде показан только экран. Размеры и масса буйка, угол трубки, рычаг и вид плат условные. Поворот трубки увеличен в 3 раза.</p>' +
      '<h3>LevelMag AML9</h3><p>Источники: <a href="https://a9systems.ru/wp-content/uploads/2026/03/LevelMag-AML9_ТО.pdf">техническое описание A9 Systems</a>: меню — с. 20, сигнализаторы — с. 21; <a href="https://all-pribors.ru/opisanie/100133-26">описание типа № 100133-26</a>. На стенде расстояние между патрубками 800 мм, шаг пластин 10 мм.</p><p>Единица чисел ZERO и SPAN в документации не названа: на стенде это сантиметры шкалы.</p>' +
      '<h3>Границы модели</h3><p>Ток насыщения 3,8 и 20,5 мА, ток 22,8 мА при потере магнита, время слива и выравнивания учебные. Температура, давление, пена и граница раздела сред не моделируются. Порядок работ на вашей установке — в РЭ и наряде. Стенд не заменяет РЭ производителя.</p>';
    $('dialog').showModal();
  }
  function setField(id) {
    const [, t, , , put] = fields.find((x) => x[0] === id), raw = $(id).value.trim(), v = Number(raw.replace(',', '.').replace('−', '-'));
    set('err', raw && Number.isFinite(v) && put(v) ? '' : t + ': значение вне пределов, прежнее осталось');
    paint();
  }
  function turn(v) {
    const open = !a.valves[v].open, no = M.why(a, v, open);
    if (no) return toast(no);
    M.setValve(a, v, open, still());
    paint();
  }
  function action(x) {
    if (x.startsWith('pick')) return choose(x.slice(4));
    if (x.startsWith('valve:')) return turn(x.slice(6));
    if (x.startsWith('key')) return (A9Menu.press(a, x.slice(3)), paint());
    if (x.startsWith('probe:')) return ((a.probe = x.slice(6)), paint());
    if (x.startsWith('bench:')) {
      const v = x.slice(6);
      if (!M.setBench(a, v === 'off' ? null : +v)) toast('Сначала отсеките колонку двумя вентилями и слейте её.');
      return paint();
    }
    if (x === 'pulse') {
      a.pulse = !a.pulse;
      $('pulse').setAttribute('aria-pressed', !!a.pulse);
      return paint();
    }
    if (x === 'trex') {
      if (document.body.hasAttribute('data-initial')) {
        // Автономная сборка: каталог сам открывает стенд Trex
        try {
          localStorage.setItem('cis.trex.open', k);
        } catch {}
        parent.location.hash = 'trex';
      } else location.href = '../communicators/index.html#' + k;
      return;
    }
    if (x === 'lessons') return course.open();
    if (x === 'help') return help();
    if (x === 'close') return $('dialog').close();
    if (x === 'reset') {
      S[k] = M.init(k);
      scene?.reset();
      choose(k);
      toast('Исходные настройки');
    }
  }
  const course = Course({
    id: 'a9',
    title: 'Уроки · Уровнемеры колонки',
    lessons: A9Lessons,
    near: () => (k === 'aml9' ? 'AML9' : 'ADL9'),
    ctx: () => ({
      a, k, mA: mA(), cut: !scene?.reset || $('cut')?.getAttribute('aria-pressed') !== 'false',
      fresh(j, f) {
        S[j] = M.init(j);
        if (f) M.setFault(S[j], f);
        scene?.reset?.();
        choose(j);
        return S[j];
      },
    }),
    onstart: () => choose(k),
  });
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-a]')?.dataset.a;
    if (x && x !== 'cut' && !e.target.closest('.coach,.courseList,.partView')) action(x);
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'product') {
      a.product = e.target.value;
      paint();
    } else if (e.target.id === 'failure') {
      M.setFault(a, e.target.value);
      paint();
    } else if (e.target.closest('.fields')) setField(e.target.id);
  });
  document.addEventListener('input', (e) => e.target.id === 'slider' && adjust(+e.target.value));
  $('sub').onclick = () => adjust(a.h - 10);
  $('add').onclick = () => adjust(a.h + 10);
  $('lessons').innerHTML = icon('book');
  $('help').innerHTML = icon('info');
  function diagram() {
    $('tools').replaceChildren(...[...$('tools').children].filter((b) => b.id === 'pulse'));
    let prev = '';
    return {
      reset() {
        prev = '';
      },
      update() {
        const t = A9Scheme(a, c(mA()) + ' мА');
        if (t !== prev) $('view').innerHTML = prev = t;
      },
    };
  }
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (gl)
    try {
      scene = HartView(canvas, gl, $('view'), $('tools'), () => paint(), { base: false, builders: kinds.map(A9Parts.build), onValve: turn });
      $('cut').dataset.a = 'cut';
      canvas.addEventListener('cis:glgone', () => (scene = diagram()));
    } catch (e) {
      console.warn(e);
    }
  const b = document.createElement('button');
  Object.assign(b, { id: 'pulse', innerHTML: CIIcons.svg('pulse') + '<span>Силы</span>' });
  b.setAttribute('aria-pressed', 'false');
  b.dataset.a = 'pulse';
  $('tools').append(b);
  scene ??= diagram();
  addEventListener('hashchange', () => choose(location.hash.slice(1)));
  choose(document.body.dataset.initial || location.hash.slice(1));
  let last = performance.now(), drawn = 0;
  (function frame(t) {
    const dt = Math.max(0, Math.min(0.5, (t - last) / 1000));
    last = t;
    M.advance(a, dt);
    // Сцена обновляется в каждом кадре, цифры — 30 раз в секунду
    if (t - drawn > 30) {
      drawn = t;
      paint();
    } else scene?.update(kinds.indexOf(k), a);
    requestAnimationFrame(frame);
  })(last);
})();
