// Стенд «Уровнемеры»: резервуар, эхограмма, настройки и меню местного индикатора.
(() => {
  const M = LevelModel,
    $ = (id) => document.getElementById(id),
    c = (x, n = 2) => Number(x).toFixed(n).replace('.', ',').replace('-', '−');
  const kinds = ['5300', 'tekflex'],
    names = { 5300: 'Rosemount 5300', tekflex: 'ТЭКФЛЕКС' };
  const paths = {
    reset: 'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6',
    cut: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 22V12m3-2v10m3-12v10',
    explode: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    xray: 'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    labels: 'M3 4h9l10 10-8 8L3 11ZM7 8h1',
    pulse: 'M12 2v20M7 6q5 4 10 0M7 11q5 4 10 0M7 16q5 4 10 0',
    book: 'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
    info: 'M12 3a9 9 0 1 0 .01 0M12 11v5.5M12 7.5v.1',
  };
  const icon = (k, z = 20) =>
    '<svg width="' + z + '" height="' + z + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[k] + '"/></svg>';
  const fresh = (k) => (k === 'tekflex' ? TekMenu.prepare(M.init(k)) : M.init(k));
  const S = Object.fromEntries(kinds.map((k) => [k, fresh(k)]));
  let k = kinds[0],
    a = S[k],
    scene = null,
    toastTime;
  function toast(t) {
    $('toast').textContent = t;
    clearTimeout(toastTime);
    toastTime = setTimeout(() => ($('toast').textContent = ''), 2200);
  }
  const mA = () => a.dac.z + a.dac.g * M.output(a);
  const text = {
    ok: ['Прибор отказов не видит', 'ok'],
    lost: ['Поверхность не найдена: эхо ниже порога', 'bad'],
    probe: ['Зонд не обнаружен: проверьте крепление и подключение', 'bad'],
    empty: ['Резервуар пуст: поверхность ниже конца зонда', ''],
    full: ['Полный резервуар: поверхность в мёртвой зоне', ''],
  };
  // Поля настройки 5300. На приборе их записывают коммуникатором
  const fields = [
    ['sH', 'Высота резервуара', 'м', 'Tank Height', 1, 5, (v) => (a.H = v), () => a.H],
    ['sHold', 'Мёртвая зона UNZ', 'м', 'Hold Off / UNZ', 0, 2, (v) => (a.hold = v), () => a.hold],
    ['sThr', 'Порог', 'мВ', 'Surface Threshold', 100, 8000, (v) => Object.assign(a, { thr: v, auto: false }), () => a.thr],
    ['sCd', 'Поправка дальности', 'м', 'Calibration Distance', -0.5, 0.5, (v) => (a.cd = v), () => a.cd],
  ];
  const opt = (list, on) => list.map(([v, t]) => '<option value="' + v + '"' + (v === on ? ' selected' : '') + '>' + t + '</option>').join('');
  function build() {
    const tek = k === 'tekflex';
    $('device').innerHTML = tek
      ? '<h2>Индикатор прибора</h2><div id="lcd" role="img"></div><div id="keys">' +
        [['ESC', 'ESC'], ['M', '−'], ['P', '+'], ['ENT', 'ENT']].map(([v, t]) => '<button data-a="key' + v + '" aria-label="' + { ESC: 'Выход', M: 'Минус, вниз', P: 'Плюс, вверх', ENT: 'Ввод' }[v] + '">' + t + '</button>').join('') +
        '</div><p class="hint">ENT — вход, ESC — выход. «−» вниз, «+» вверх. В числе «−» выбирает разряд, «+» меняет цифру.</p>'
      : '<h2>Настройки прибора</h2><div class="fields">' +
        fields.map(([id, t, u, , , , , get]) => '<label>' + t + ', ' + u + '<input id="' + id + '" type="text" inputmode="decimal" autocomplete="off" value="' + get() + '"></label>').join('') +
        '</div><p class="err" id="err" role="alert"></p><div class="acts"><button data-a="learn">Обучить порог</button><button class="main" data-a="trex">Настроить через AMS Trex</button></div><p class="hint">На приборе эти параметры записывают коммуникатором или программой. Полный порядок — в уроках AMS Trex.</p>';
    $('product').innerHTML = opt(Object.entries(M.products).map(([v, p]) => [v, p.name + ' · ε ' + String(p.eps).replace('.', ',')]), a.product);
    $('failure').innerHTML = opt(Object.entries(M.faults), a.fault);
  }
  function sync() {
    $('mounts').hidden = k !== '5300';
    $('mountNote').hidden = k !== '5300';
    document.body.dataset.mount = k === '5300' ? a.mount : '';
    if (k === '5300') {
      document.querySelectorAll('#mounts button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.a === 'mount:' + a.mount));
      $('mountNote').textContent = M.mounts[a.mount].note + (a.mount === 'coax' && a.obstacle ? ' Поэтому помеха от патрубка не видна на эхограмме.' : '');
    }
    $('product').value = a.product;
    $('failure').value = a.fault;
    for (const [id, , , , , , , get] of fields) if ($(id) && document.activeElement !== $(id)) $(id).value = get();
  }
  function lcd() {
    const v = TekMenu.view(a),
      key = JSON.stringify(v) + (v.screen === 'echo' || v.screen === 'graph' ? a.level + a.thr + a.hold + a.product + a.filter.mask.length : ''),
      box = $('lcd');
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    const plot = () => EchoPlot(a, { ink: '#122019', muted: '#33463a', line: '#8fa392', wave: '#0b1a12', thr: '#3d5a45', good: '#0b1a12' });
    let t = '';
    if (v.screen === 'main') t = v.rows.map(([n, x]) => '<small>' + n + '</small><strong>' + x + '</strong>').join('') + '<p>' + v.status + '</p>';
    else if (v.screen === 'echo') t = plot();
    else if (v.screen === 'menu') t = '<h3>' + v.title + '</h3><ul>' + v.lines.map((l) => '<li' + (l.on ? ' class="on"' : '') + '><span>' + l.t + '</span><i>' + l.v + '</i></li>').join('') + '</ul>' + (v.msg ? '<p>' + v.msg + '</p>' : '');
    else if (v.screen === 'num') t = '<h3>' + v.title + '</h3><div class="digits">' + v.ds.map((d, i) => '<b' + (i === v.i ? ' class="on"' : '') + '>' + d + '</b>').join('') + '</div><p>' + (v.msg || 'ESC — сохранить') + '</p>';
    else if (v.screen === 'list') t = '<h3>' + v.title + '</h3><div class="pickv">' + v.v + '</div><p>«+» «−» выбор, ESC — сохранить</p>';
    else if (v.screen === 'graph') {
      const x = 34 + ((v.d + 0.15) / 3.55) * 320;
      t = '<h3>' + v.title + ' · ' + c(v.d) + ' м' + (v.zoom ? ' · точно' : '') + '</h3>' + plot().replace('</svg>', '<path d="M' + x + ' 8V168" stroke="#0b1a12" stroke-width="2.5"/></svg>');
    } else t = '<h3>' + v.title + '</h3><div class="pickv">' + v.t + '</div><div class="digits"><b class="' + (v.yes ? 'on' : '') + '">Да</b><b class="' + (v.yes ? '' : 'on') + '">Нет</b></div>';
    box.innerHTML = t;
    box.querySelector('.on')?.scrollIntoView?.({ block: 'nearest' });
    box.setAttribute('aria-label', box.textContent.slice(0, 160));
  }
  function valves() {
    const box = $('valves'), on = k === '5300' && a.mount === 'chamber', set = (el, t) => el.textContent !== t && (el.textContent = t);
    if (box.hidden === on) box.hidden = !on;
    if (!on) return;
    for (const b of box.querySelectorAll('button')) {
      const v = b.dataset.a.slice(6), { open } = a.valves[v];
      set(b, (v === 'up' ? 'Верхний' : 'Нижний') + ': ' + (open ? 'открыт' : 'закрыт'));
      b.setAttribute('aria-pressed', open);
      b.setAttribute('aria-label', (v === 'up' ? 'Верхний' : 'Нижний') + ' вентиль камеры ' + (open ? 'открыт. Закрыть' : 'закрыт. Открыть'));
    }
    const { low, up } = a.valves;
    set($('valveNote'), M.locked(a)
      ? (low.open || up.open ? 'Вентиль камеры закрыт' : 'Вентили камеры закрыты') + ': уровень заперт. В камере ' + c(a.cl) + ' м, в ёмкости ' + c(a.level) + ' м.'
      : 'Вентили камеры открыты: уровень как в ёмкости.');
    box.classList.toggle('shut', M.locked(a));
  }
  let echoKey = '',
    ticks = 0;
  function paint() {
    const st = a.r?.status || 'ok',
      bad = st === 'lost' || st === 'probe',
      set = (id, t) => $(id).textContent !== t && ($(id).textContent = t);
    set('vLevel', bad ? '— м' : c(a.pv, 3) + ' м');
    set('vDist', a.r?.d === undefined ? '— м' : c(a.r.d, 3) + ' м');
    set('vSig', a.r?.hit ? c(a.r.hit.mv, 0) + ' мВ' : '— мВ');
    set('vAmp', c(mA()) + ' мА');
    set('state', text[st][0] + (k === 'tekflex' ? ' · код ' + M.code(a) : ''));
    $('state').className = text[st][1];
    const r = c(mA());
    if ($('readout').dataset.key !== r) {
      $('readout').dataset.key = r;
      $('readout').innerHTML = 'Ток петли<b>' + r + ' <i>мА</i></b>';
    }
    a.view = bad ? 'Err|' + (k === 'tekflex' ? 'код ' + M.code(a) : 'NO ECHO') : k === 'tekflex' ? Math.round(a.pv * 1000) + '|мм' : a.pv.toFixed(3) + '|m';
    const key = [k, a.mount, a.r?.d, st, a.thr, a.hold, M.seen(a).toFixed(3), a.product, a.atc?.length, a.filter.mask.length, a.obstacle?.d, a.noProbe].join();
    if (key !== echoKey) {
      echoKey = key;
      $('echo').innerHTML = EchoPlot(a);
      sync();
    }
    valves();
    if (k === 'tekflex') lcd();
    scene?.update(kinds.indexOf(k), a);
    if ((ticks = (ticks + 1) % 3) === 0) course.tick();
  }
  function adjust(v) {
    const r = $('slider');
    r.value = v;
    a.level = Math.round(r.value * 100) / 100;
    $('val').textContent = c(a.level) + ' м';
    paint();
  }
  function choose(j) {
    k = kinds.includes(j) ? j : kinds[0];
    a = S[k];
    document.body.dataset.unit = k;
    document.querySelectorAll('#models [data-a]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.a === 'pick' + k));
    $('tag').innerHTML = a.tag + '<small>Уровень</small>';
    let custom = {};
    try {
      custom = JSON.parse(localStorage.getItem('cis.catalog') || '{}').items?.[k] || {};
      localStorage.setItem('cis.viewed.' + k, '1');
    } catch {}
    $('title').textContent = custom.title || names[k];
    build();
    sync();
    adjust(a.level);
    if (!document.body.hasAttribute('data-initial') && location.hash.slice(1) !== k) history.replaceState(null, '', '#' + k);
    window.CIActions?.refresh();
  }
  function help() {
    $('dialog').innerHTML =
      '<div class="dlgHead"><h2>Как работает стенд</h2><button data-a="close" aria-label="Закрыть">✕</button></div>' +
      '<p>Ползунок меняет настоящий уровень в резервуаре. Прибор измеряет расстояние от привалочной плоскости фланца до продукта и вычисляет уровень. Кнопки под моделью включают разрез, рентген, разнос, подписи и движение импульса.</p><p>У выносной камеры два отсечных вентиля. Двойное касание маховика или кнопка закрывает и открывает вентиль. Пока закрыт хотя бы один, уровень в камере заперт и прибор показывает его, а не уровень в ёмкости.</p>' +
      '<p>На эхограмме сплошная линия — отражения, пунктир — порог, заливка слева — зона, где прибор поверхность не ищет. Метка ▼ стоит на пике, который прибор принял за поверхность.</p>' +
      '<h3>Rosemount 5300</h3><p>Источник: РЭ 00809-0107-4530, ред. ЕА. Правила порога из приложения C: около 1/3 самого слабого эха, не ниже 700 мВ на 0–6 м, запас 500 мВ. Насыщение 3,9 и 20,8 мА, авария 3,75 и 21,75 мА. Настройка по HART — на стенде AMS Trex.</p><p>Исполнения: стержень (рис. A-14), выносная камера (рис. 3-20, 3-27), трос с грузом (рис. A-22), коаксиал HTHP (рис. A-23). Головка построена по габаритам 180 × 133 × 257,5 мм. Крышки, гайка, подпружиненный контакт и клеммный блок — по рис. 7-26, 4-1 и 4-11. Резервуар по высоте сжат, поэтому головка крупнее его масштаба. Платы и СВЧ-модуль в РЭ не показаны, их вид условный. Логотипа и надписей изготовителя на корпусе нет намеренно.</p>' +
      '<h3>ТЭКФЛЕКС</h3><p>Источник: РЭ ГРВТ.407629.001, версия 11. Меню индикатора по §2.5, коды состояния по §2.4.17. Уровень считается от конца зонда плюс базовое смещение. Аварийный ток в РЭ указан двояко: &lt; 3,2 и &gt; 22,5 мА в характеристиках, &lt; 3,8 и &gt; 21 мА в меню. Стенд выдаёт 3,2 и 22,5 мА.</p>' +
      '<h3>Границы модели</h3><p>Резервуар 3 м, зонд 2,9 м. Амплитуды, затухание, форма импульса, время отклика, ход вентилей и выравнивания уровня в камере учебные: U = 8000·r·e<sup>−0,1·D</sup> мВ. Граница раздела сред, пена, пар и давление не моделируются. Форма корпуса и внутренние детали типовые. Стенд не заменяет РЭ производителя.</p>';
    $('dialog').showModal();
  }
  function setField(id) {
    const [, t, , , lo, hi, put] = fields.find((x) => x[0] === id),
      v = Number($(id).value.trim().replace(',', '.').replace('−', '-'));
    if (!($(id).value.trim() && v >= lo && v <= hi)) return ($('err').textContent = t + ': от ' + c(lo, lo % 1 ? 1 : 0) + ' до ' + c(hi, hi % 1 ? 1 : 0));
    $('err').textContent = '';
    put(v);
    a.r = M.analyse(a);
    paint();
  }
  function action(x) {
    if (x.startsWith('pick')) return choose(x.slice(4));
    if (x.startsWith('mount:')) {
      M.setMount(a, x.slice(6));
      sync();
      return paint();
    }
    if (x.startsWith('valve:')) {
      const v = x.slice(6);
      M.setValve(a, v, !a.valves[v].open, matchMedia('(prefers-reduced-motion:reduce)').matches);
      return paint();
    }
    if (x.startsWith('key')) {
      TekMenu.press(a, x.slice(3));
      return paint();
    }
    if (x === 'pulse') {
      a.pulse = !a.pulse;
      $('pulse').setAttribute('aria-pressed', !!a.pulse);
      return paint();
    }
    if (x === 'learn') {
      if (M.H - M.seen(a) < 0.5) return toast('До продукта нужно не менее 0,5 м');
      M.learn(a);
      toast(a.atc.length ? 'Порог поднят над помехой' : 'Помех не найдено');
      return paint();
    }
    if (x === 'trex') {
      if (document.body.hasAttribute('data-initial')) {
        // Автономная сборка: каталог сам открывает стенд Trex
        try {
          localStorage.setItem('cis.trex.open', '5300');
        } catch {}
        parent.location.hash = 'trex';
      } else location.href = '../communicators/index.html#5300';
      return;
    }
    if (x === 'lessons') return course.open();
    if (x === 'help') return help();
    if (x === 'close') return $('dialog').close();
    if (x === 'reset') {
      S[k] = fresh(k);
      $('pulse').setAttribute('aria-pressed', 'false');
      scene?.reset();
      choose(k);
      toast('Исходные настройки');
    }
  }
  const course = Course({
    id: 'level',
    title: 'Уроки · Уровнемеры',
    lessons: LevelLessons,
    ctx: () => ({
      a, k, mA: mA(),
      fresh(j, f) {
        S[j] = fresh(j);
        if (f) M.setFault(S[j], f);
        $('pulse').setAttribute('aria-pressed', 'false');
        choose(j);
        return S[j];
      },
    }),
    onstart: () => {
      a.r = M.analyse(a);
      choose(k);
    },
  });
  document.addEventListener('click', (e) => {
    const x = e.target.closest('[data-a]')?.dataset.a;
    if (x && !e.target.closest('.coach,.courseList,.partView')) action(x);
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'product') {
      a.product = e.target.value;
      a.r = M.analyse(a);
      paint();
    } else if (e.target.id === 'failure') {
      M.setFault(a, e.target.value);
      build();
      paint();
    } else if (e.target.closest('.fields')) setField(e.target.id);
  });
  // Подсказка урока вписывает число событием input
  document.addEventListener('input', (e) => {
    if (e.target.id === 'slider') adjust(+e.target.value);
    else if (!e.isTrusted && e.target.closest?.('.fields')) setField(e.target.id);
  });
  $('sub').onclick = () => adjust(a.level - 0.05);
  $('add').onclick = () => adjust(a.level + 0.05);
  $('lessons').innerHTML = icon('book', 22);
  $('help').innerHTML = icon('info', 22);
  $('reset').innerHTML = icon('reset', 22);
  function diagram() {
    $('tools').replaceChildren(...[...$('tools').children].filter((b) => b.id === 'pulse'));
    let prev = '';
    return {
      reset() {
        prev = '';
      },
      update() {
        const key = [k, a.mount, M.seen(a).toFixed(3), a.valves.low.open, a.valves.up.open, a.view, a.product, a.noProbe, a.obstacle?.d, c(mA())].join();
        if (key !== prev) $('view').innerHTML = LevelScheme(a, c(mA()) + ' мА');
        prev = key;
      },
    };
  }
  const canvas = document.createElement('canvas'),
    gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (gl)
    try {
      scene = HartView(canvas, gl, $('view'), $('tools'), () => paint(), { base: false, builders: kinds.map(LevelParts.build) });
      canvas.addEventListener('webglcontextlost', () => (scene = diagram()));
    } catch (e) {
      console.warn(e);
    }
  const b = document.createElement('button');
  Object.assign(b, { id: 'pulse', innerHTML: CIIcons.svg('pulse') + '<span>Импульс</span>' });
  b.setAttribute('aria-pressed', 'false');
  b.dataset.a = 'pulse';
  $('tools').append(b);
  scene ??= diagram();
  addEventListener('hashchange', () => choose(location.hash.slice(1)));
  choose(document.body.dataset.initial || location.hash.slice(1));
  let last = performance.now(),
    drawn = 0;
  (function frame(t) {
    const dt = Math.max(0, Math.min(0.5, (t - last) / 1000));
    last = t;
    M.advance(a, dt);
    // Сцена обновляется в каждом кадре, цифры и эхограмма — 30 раз в секунду.
    if (t - drawn > 30) {
      drawn = t;
      paint();
    } else scene?.update(kinds.indexOf(k), a);
    requestAnimationFrame(frame);
  })(last);
})();
