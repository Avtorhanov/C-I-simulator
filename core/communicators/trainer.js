// Общий каркас стендов с нарисованной панелью: уроки по шагам, практика, график, журнал, схема и справка.
// Прибор передаёт модель (create, press, advance), клавиши, рисование и показания. Время модели — в миллисекундах.
const Trainer = (() => {
  const $ = id => document.getElementById(id);
  const ru = (x, n = 2) => Number(x).toFixed(n).replace('.', ',');
  const two = i => String(i).padStart(2, '0');

  // Матричный ЖК: знаки 5 × 7 из GasFont, точки выводятся прямоугольниками.
  const extra = { '#': [10, 10, 31, 10, 31, 10, 10], '&': [12, 18, 20, 8, 21, 18, 13] };
  function lcd(c, x0, y0, k, ink, paper) {
    let on = ink;
    const fill = (x, y, w, h) => { c.fillStyle = on; c.fillRect(x0 + x * k, y0 + y * k, w * k + 0.04, h * k + 0.04); };
    function text(t, x, y, { a = 'l', kx = 1, ky = kx, inv } = {}) {
      t = String(t);
      const step = ch => ('.,'.includes(ch) && kx > 1 ? 3 : 6) * kx, w = [...t].reduce((n, ch) => n + step(ch), 0) - kx;
      x = a === 'r' ? x - w : a === 'c' ? Math.round(x - w / 2) : x;
      if (inv) { on = ink; fill(x - 1, y - 1, w + 2, 7 * ky + 2); on = paper; }
      for (const ch of t) {
        const narrow = '.,'.includes(ch) && kx > 1;
        (extra[ch] || GasFont.glyph(ch)).forEach((row, j) => { for (let i = 0; i < 5; i++) if ((row >> (4 - i)) & 1) fill(x + (narrow ? i - 1 : i) * kx, y + j * ky, kx, ky); });
        x += step(ch);
      }
      on = ink;
      return w;
    }
    const icon = (rows, x, y, inv) => { if (inv) { on = ink; fill(x - 1, y - 1, rows[0].length + 2, rows.length + 2); on = paper; } rows.forEach((r, j) => [...r].forEach((q, i) => q === '#' && fill(x + i, y + j, 1, 1))); on = ink; };
    return { fill, text, icon };
  }

  // Рисование корпуса на холсте 440 × 770.
  function brush(c) {
    const grad = (x, y, x2, y2, ...cols) => { const g = c.createLinearGradient(x, y, x2, y2); cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v)); return g; };
    const box = (x, y, w, h, r, fill, edge, lw = 1) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = lw; c.stroke(); } };
    const disc = (x, y, r, fill, edge, lw = 1) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = lw; c.stroke(); } };
    const txt = (t, x, y, size, color = '#e9f1fb', weight = 600, align = 'center', family = 'Arial', max = 420) => { c.font = weight + ' ' + size + 'px ' + family; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(t, x, y, max); };
    const poly = (pts, fill, edge, lw = 2) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.lineWidth = lw; c.strokeStyle = edge; c.stroke(); } };
    const screw = (x, y, r) => { disc(x, y, r, grad(x - r, y - r, x + r, y + r, '#8193a6', '#eef4f7', '#647783'), '#09111d', 1.5); c.save(); c.translate(x, y); c.rotate(-0.64); box(-0.74 * r, -1.35, 1.48 * r, 2.7, 1, '#293440'); c.restore(); };
    // Учебная нагрузка сверху: две клеммы, название, показание.
    function plate(title, value, live, marks = ['+', '−']) {
      box(28, 10, 384, 92, 13, grad(0, 10, 0, 104, '#5c6e7c', '#2d4051', '#1c2a38'), '#748493');
      box(39, 18, 362, 74, 8, grad(0, 18, 0, 94, '#1c2d40', '#2b4052'), '#101c29', 2);
      txt(title, 220, 36, 15, '#ebf3fa', 700, 'center', 'Arial', 224);
      box(128, 50, 184, 32, 5, '#0a1922', '#42576c');
      txt(value, 220, 67, live ? 20 : 14, live ? '#6dfcdb' : '#9db6c9', 600, 'center', 'monospace', 176);
      [86, 354].forEach((x, j) => { txt(marks[j], x, 34, 17, '#dfeaf4'); disc(x, 66, 17, '#16202a', '#8fa5b8', 2); screw(x, 66, 11); });
    }
    function wire(x, y, end, color, light, cut) {
      const stop = cut ? 98 : y;
      c.save(); c.lineCap = 'round';
      for (const [w, col, o] of [[11, '#080e16', 0], [8, color, 0], [2, '#ffffff50', -2]]) { c.beginPath(); c.moveTo(end + o, 66); c.bezierCurveTo(end + o, 126, x + o, 92, x + o, stop); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
      c.restore();
      disc(end, 66, 10, color, '#07080f', 2); disc(end, 66, 5, light);
      if (cut) txt('×', x, 109, 22, '#ff774b'); else { box(x - 10, y - 20, 20, 26, 6, grad(x - 10, 0, x + 10, 0, '#101722', color, light, color, '#142033')); }
    }
    const socket = (x, y, color, light) => { disc(x, y, 17, '#0b0c0f', '#424a55', 2); disc(x, y, 14, color, light); disc(x, y, 7, '#0a0d13'); };
    return { c, grad, box, disc, txt, poly, screw, plate, wire, socket };
  }

  function start(D) {
    const L = D.lessons, N = L.length, held = new Set(), clean = k => k.replace('!', '');
    let m, l, id = 0, course = true, step = 0, done = new Set(), logs = [], trend = [], clock = 0, message = '', rec = false, result = '', settle = 0, away = false;
    try { done = new Set(JSON.parse(localStorage.getItem(D.store) || '[]')); } catch {}
    const cv = Object.assign(document.createElement('canvas'), { id: 'face', width: 880, height: 1540 });
    if (D.tall) document.body.classList.add('tall');
    const main = document.createElement('main');
    main.innerHTML = '<section id="stage"><div id="rig"><div id="plate"><div id="pad"></div></div></div><button id="expand" class="corner" aria-label="На весь экран">⛶</button></section><aside><article id="course"><div class="row"><button id="index" class="cap"></button><button id="repeat" class="ghost">↻ Сначала</button></div><h1 id="title"></h1><div id="steps"></div><div id="coach" aria-live="polite"></div><div id="feedback" role="status"></div><p id="ru"></p><p id="details"></p><div id="bottom"><button id="scheme">Схема цепи</button><button id="notes">Разбор</button><button id="journal"></button></div></article><article id="monitor"><div class="row"><h3 id="monTitle"></h3><span id="status"></span></div><div class="row"><div id="read"></div><div id="formula"></div></div><canvas id="trace" width="800" height="148"></canvas><div id="slider"><div class="row"><label for="level" id="sl"></label><strong id="sv"></strong></div><input id="level" type="range"></div><div id="tools"></div><small id="legend"></small></article></aside>';
    main.querySelector('#plate').prepend(cv);
    const modalBox = document.createElement('dialog');
    modalBox.id = 'modal';
    modalBox.innerHTML = '<div class="top"><h2 id="modalTitle"></h2><button id="shut" aria-label="Закрыть">✕</button></div><div id="content"></div>';
    document.querySelector('header.shell').after(main, modalBox);
    $('shut').onclick = () => modalBox.close();
    const c = cv.getContext('2d'), b = brush(c);
    const studying = () => course && step < l.steps.length, now = () => l.steps[step];
    const holder = () => { const p = l.slider[5]; return p in m ? m : p in m.net ? m.net : m.dev; };

    function load(i) {
      id = i; l = L[i]; m = D.create(l, course); m.noSleep = course && !m.sleepy;
      step = 0; trend = []; clock = 0; message = ''; rec = false; result = ''; settle = 0; held.clear();
      modalBox.close();
      $('slider').hidden = !l.slider;
      if (l.slider) { const [n, min, max, st, , p] = l.slider; Object.assign($('level'), { min, max, step: st, value: holder()[p] }); $('sl').textContent = n; }
      refresh(); window.scrollTo(0, 0);
    }
    function next() {
      step++;
      if (step < l.steps.length) return;
      // Итог показываем, когда ток и связь установились.
      settle = clock + 700; done.add(id);
      try { localStorage.setItem('cis.viewed.' + D.id, '1'); localStorage.setItem(D.store, JSON.stringify([...done])); } catch {}
    }
    function hit(k) {
      message = '';
      if (studying() && now().k !== k) {
        const w = now().k;
        message = w === k + '!' ? 'Удерживайте клавишу дольше.' : k === w + '!' ? 'Здесь нужно короткое нажатие.' : 'Сейчас нужен другой шаг. Следуйте подсветке или откройте практику.';
        return refresh();
      }
      const before = studying(), at = step;
      message = D.press(m, k) || '';
      if (before && at === step) next();
      if (rec) record();
      refresh();
    }
    function record() { logs.push([id + 1, ru(clock / 1000, 1), ...D.row(m, l)]); if (logs.length > 600) logs.shift(); }
    function tick(ms) {
      clock += ms; D.advance(m, ms);
      const q = D.monitor(m, l);
      trend.push(q.trend); if (trend.length > 400) trend.shift();
      if (rec && Math.floor(clock / 250) !== Math.floor((clock - ms) / 250)) record();
      if (studying() && now().k === 'wait' && now().until(m)) { next(); refresh(); } else if (settle && clock >= settle) { settle = 0; result = l.result ? l.result(m) : D.verdict(m, l); refresh(); } else paint(q);
    }
    function refresh() {
      const h = studying() ? now() : null, end = course && !h;
      // Шаги под прибором: подводим к ним страницу, затем возвращаемся к панели.
      const below = !!h && (h.k === 'level' || D.tools.some(t => t.k === h.k));
      if (below) zoom(false);
      $('free').className = course ? '' : 'on'; $('free').textContent = course ? 'Практика' : 'К уроку';
      $('index').textContent = (course ? 'Урок ' + two(id + 1) + ' / ' + N : 'Практика') + ' · ' + D.groups[l.group] + ' ⌄';
      $('score').textContent = done.size + '/' + N; $('title').textContent = l.name;
      $('steps').innerHTML = course ? l.steps.map((_, j) => '<i class="' + (j < step ? 'past' : j === step ? 'now' : '') + '"></i>').join('') : '';
      $('coach').className = end ? 'done' : '';
      const tool = h && D.tools.find(t => t.k === h.k);
      $('coach').innerHTML = h
        ? '<div class="cap">Шаг ' + (step + 1) + ' из ' + l.steps.length + '</div><b>' + h.t + '</b><p>' + h.u + '</p>' + (tool ? '<button class="primary hint do" data-k="' + h.k + '">' + tool.label(m) + '</button>' : '')
        : end ? '<div class="cap">✓ Задание выполнено · результат</div><b>' + (result || '…') + '</b><p>Можно менять сигнал, проверить обрыв или перейти дальше.</p><button class="primary" id="next">' + (id === N - 1 ? 'Все уроки' : 'Следующий урок →') + '</button>'
          : '<div class="cap">Без подсказок</div><b>' + l.load + '</b><p>' + D.free + '</p><button id="next">Выбрать схему</button>';
      if ($('next')) $('next').onclick = () => (course && id < N - 1 ? load(id + 1) : catalog());
      $('coach').querySelectorAll('[data-k]').forEach(e => (e.onclick = () => hit(e.dataset.k)));
      $('details').textContent = l.desc; $('feedback').textContent = message;
      $('tools').innerHTML = D.tools.filter(t => !t.show || t.show(m, l)).map(t => '<button data-t="' + t.k + '" class="' + (t.bad?.(m) ? 'bad' : '') + '">' + t.label(m) + '</button>').join('');
      $('tools').querySelectorAll('button').forEach(e => (e.onclick = () => hit(e.dataset.t)));
      $('level').disabled = !!h && h.k !== 'level'; $('slider').className = h?.k === 'level' ? 'hint' : '';
      document.querySelectorAll('#pad button').forEach(e => e.classList.toggle('hint', !!h && (clean(h.k) === e.dataset.k || (h.k === 'COMBO' && ['UP', 'ENT'].includes(e.dataset.k)))));
      paint(D.monitor(m, l));
      if (below && !away) (h.k === 'level' ? $('slider') : $('coach')).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (!below && away && h) scrollTo({ top: 0, behavior: 'smooth' });
      away = below;
    }
    function graph(q) {
      const g = $('trace').getContext('2d'), [lo, hi] = q.span, w = 800, h = 148;
      g.clearRect(0, 0, w, h); g.lineWidth = 1; g.strokeStyle = '#7f97ad55';
      for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(i * 80, 0); g.lineTo(i * 80, h); g.stroke(); }
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 37); g.lineTo(w, i * 37); g.stroke(); }
      g.strokeStyle = getComputedStyle($('trace')).color; g.lineWidth = 3.5; g.beginPath();
      trend.forEach((v, j) => g.lineTo((w * (j + 400 - trend.length)) / 399, h * (0.94 - (0.88 * (Math.max(lo, Math.min(hi, v)) - lo)) / (hi - lo))));
      g.stroke();
    }
    function paint(q) {
      $('monTitle').textContent = l.load; $('status').textContent = q.status; $('status').className = q.bad ? 'bad' : q.live ? 'live' : '';
      const [v, u] = q.value;
      const html = v + ' <em>' + u + '</em>'; if ($('read').innerHTML !== html) $('read').innerHTML = html;
      $('formula').textContent = q.formula; $('legend').textContent = 'График · 20 с · ' + q.legend;
      if (l.slider) { const x = holder()[l.slider[5]]; $('sv').textContent = String(+x.toFixed(2)).replace('.', ',') + ' ' + l.slider[4]; }
      $('journal').textContent = (rec ? '● ' : '') + 'Журнал · ' + logs.length;
      const t = q.ru || ''; if ($('ru').dataset.t !== t) { $('ru').dataset.t = t; $('ru').innerHTML = t && 'На экране: <b>' + t + '</b>'; }
      graph(q); draw();
    }
    function draw() {
      c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, 440, 770);
      D.draw(b, m, l, held); cv.setAttribute('aria-label', D.aria(m));
    }

    // Клавиши поверх холста. hold — через сколько миллисекунд нажатие считается длительным.
    for (const [k, { at: [x, y, w, h], name, hold, repeat, round }] of Object.entries(D.keys)) {
      const e = document.createElement('button');
      let timer, long = false;
      e.dataset.k = k; if (hold) e.dataset.hold = hold; e.className = round ? 'socket' : ''; e.title = name; e.setAttribute('aria-label', name);
      Object.assign(e.style, { left: x / 4.4 + '%', top: y / 7.7 + '%', width: w / 4.4 + '%', height: h / 7.7 + '%' });
      const release = () => { clearTimeout(timer); clearInterval(timer); held.delete(k); draw(); };
      e.oncontextmenu = v => v.preventDefault();
      e.onpointerdown = () => {
        long = false;
        if (['UP', 'DOWN'].includes(k)) held.delete('combo');
        const arrow = ['UP', 'DOWN'].find(a => held.has(a));
        held.add(k); draw();
        if (k === 'ENT' && arrow && D.combo) { long = true; held.add('combo'); hit('COMBO'); return; }
        if (hold) timer = setTimeout(() => {
          if (held.has('combo')) return;
          long = true; hit(k + '!');
          if (repeat && !studying()) timer = setInterval(() => (held.has(k) && !held.has('combo') ? hit(k + '!') : clearInterval(timer)), 300);
        }, hold);
      };
      e.onpointerup = e.onpointercancel = e.onpointerleave = release;
      e.onclick = v => {
        const skip = v.detail && (long || (held.has('combo') && k !== 'ENT'));
        if (['UP', 'DOWN'].includes(k)) held.delete('combo');
        long = false;
        if (!skip) hit(k + (!v.detail && v.shiftKey && hold ? '!' : ''));
      };
      $('pad').append(e);
    }

    function modal(t, html) { $('modalTitle').textContent = t; $('content').innerHTML = html; if (!modalBox.open) modalBox.showModal(); modalBox.scrollTop = 0; }
    function catalog(group = -1) {
      modal(course ? 'Уроки · ' + done.size + ' / ' + N : 'Выбор схемы', '<div class="tabs">' + ['Все', ...D.tabs].map((a, i) => '<button data-g="' + (i - 1) + '" class="' + (group === i - 1 ? 'on' : '') + '">' + a + '</button>').join('') + '</div>' + D.groups.map((g, j) => (group !== -1 && group !== j ? '' : '<h3>' + g + '</h3>' + L.map((a, i) => (a.group !== j ? '' : '<button class="item ' + (id === i ? 'active' : '') + '" data-i="' + i + '"><span>' + two(i + 1) + '</span><div>' + a.name + '<small>' + a.load + '</small></div><i>' + (done.has(i) ? '✓ ' : '') + a.tag + '</i></button>')).join(''))).join(''));
      $('content').querySelectorAll('[data-i]').forEach(e => (e.onclick = () => load(+e.dataset.i)));
      $('content').querySelectorAll('[data-g]').forEach(e => (e.onclick = () => catalog(+e.dataset.g)));
    }
    function journal() {
      modal('Журнал · ' + logs.length, '<p>Запись идёт четыре раза в секунду и при каждом нажатии. Время — от начала урока. Журнал хранится до закрытия страницы.</p><div class="tabs"><button id="recBtn" class="' + (rec ? 'on' : '') + '">' + (rec ? 'Остановить запись' : 'Начать запись') + '</button>' + (logs.length ? '<button id="save">Сохранить CSV</button>' : '') + '</div>' + (logs.length ? '<div class="calc" style="font:12px/1.8 var(--f-mono);overflow:auto;white-space:pre">' + [['Урок', 'с', ...D.head].join(' | '), ...logs.slice().reverse().map(v => v.join(' | '))].join('\n') + '</div>' : ''));
      $('recBtn').onclick = () => { rec = !rec; if (rec) { record(); modalBox.close(); paint(D.monitor(m, l)); } else journal(); };
      if ($('save')) $('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + [['Урок', 'Секунды', ...D.head], ...logs].map(q => q.join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = D.id + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
    }
    function zoom(on) { document.body.classList.toggle('zoom', on); $('expand').textContent = on ? '✕' : '⛶'; $('expand').setAttribute('aria-label', on ? 'Свернуть' : 'На весь экран'); }
    $('expand').onclick = () => zoom(!document.body.classList.contains('zoom'));
    $('book').onclick = $('index').onclick = () => catalog();
    $('free').onclick = () => { course = !course; load(id); };
    $('repeat').onclick = () => load(id);
    $('scheme').onclick = () => modal('Схема цепи', D.scheme(l, m));
    $('notes').onclick = () => modal(l.name, '<p>' + l.desc + '</p><div class="calc">' + l.math + '</div><h3>Порядок действий</h3><p>' + l.steps.map((v, j) => '<span style="color:' + (j < step ? 'var(--fluid)' : j === step ? 'var(--wire)' : 'var(--muted)') + '">' + (j + 1) + '. ' + v.t + '</span>').join('<br>') + '</p><p>Источник: ' + l.src + '. Параметры нагрузки и источника заданы для учебного примера. Стенд не заменяет РЭ производителя.</p>');
    $('journal').onclick = journal;
    $('info').onclick = () => modal('Справочник ' + D.name, D.help);
    $('level').oninput = e => {
      holder()[l.slider[5]] = +e.target.value;
      const h = studying() && now();
      if (h && h.k === 'level' && Math.abs(+e.target.value - h.to) < l.slider[3] / 2) { next(); refresh(); } else paint(D.monitor(m, l));
    };
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || modalBox.open || e.target.tagName === 'INPUT') return;
      if (e.key === 'Escape') return zoom(false);
      if (e.key === 'Enter' && e.target.tagName === 'BUTTON') return;
      const k = D.hotkeys[e.key.toLowerCase()];
      if (k) { e.preventDefault(); if (!e.repeat) hit(k + (e.shiftKey && D.keys[k].hold ? '!' : '')); }
    });
    load(0);
    let last = performance.now();
    setInterval(() => { const t = performance.now(); if (!document.hidden) tick(Math.min(500, Math.round(t - last))); last = t; }, 50);
  }
  return { start, lcd, ru };
})();
