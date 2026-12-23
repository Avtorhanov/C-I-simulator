// РЗУ-420: лицевая панель, экран 128 × 64 по РЭ (рис. 2, 4–7) и справка. Нарисовано заново, без логотипов.
(() => {
  const M = RZU420, { lcd, ru } = Trainer, U = (x, n) => x.toFixed(n);
  const shapes = [
    ['####....####....##', '#..#....#..#....#.', '#..#....#..#....#.', '#..#....#..#....#.', '#..#....#..#....#.', '#..######..######.'],
    ['...#.......#......', '..#.#.....#.#.....', '..#.#.....#.#.....', '.#...#...#...#...#', '.#...#...#...#...#', '#.....###.....###.'],
    ['.....#........#...', '....##.......##...', '...#.#......#.#...', '..#..#.....#..#...', '.#...#....#...#...', '#....#####....####'],
    ['##......###......#', '..#....#...#....#.', '..#....#...#....#.', '...#..#.....#..#..', '...#..#.....#..#..', '....##.......##...'],
  ];
  const power = ['...#...', '...#...', '#######', '.......', '..###..', '...#...', '...#...'];
  const icons = {
    net: ['....#####....', '....#...####.', '#####...#....', '....#...####.', '....#####....'],
    full: ['..###########', '..###########', '#############', '..###########', '..###########'],
    half: ['..###########', '..#....######', '###....######', '..#....######', '..###########'],
    low: ['..###########', '..#.........#', '###.........#', '..#.........#', '..###########'],
  };
  const tails = { step: ['....##', '....#.', '..###.', '..#...', '###...', '......', '......'], fine: ['.....#', '....#.', '...#..', '..#...', '.#....', '#.....', '......'], func: ['...##.', '..#...', '.####.', '..#...', '..#...', '##....', '......'] };
  const keys = {
    red: { at: [160, 112, 46, 46], name: 'Красное гнездо', round: true }, black: { at: [234, 112, 46, 46], name: 'Чёрное гнездо', round: true },
    PWR: { at: [104, 400, 68, 56], name: 'Питание и подсветка', hold: 900 }, MODE: { at: [104, 494, 68, 56], name: 'РЕЖИМ' },
    UP: { at: [186, 464, 68, 56], name: 'Вверх', hold: 600, repeat: true }, DOWN: { at: [186, 528, 68, 56], name: 'Вниз', hold: 600, repeat: true },
    ENT: { at: [268, 494, 68, 56], name: 'Ввод · питание контура' },
  };
  function polarity(s, r, blink) {
    if (r.wrong && blink) return;
    if (r.plusRed) { s.text('+', 105, 3); s.text('−', 117, 3); } else { s.text('−', 105, 3, { inv: true }); s.text('+', 117, 3, { inv: true }); }
  }
  function screen(c, m, x, y, k) {
    const lit = m.light, ink = lit ? '#0d1b26' : '#1d2620', paper = lit ? '#d5ecf5' : '#a9b5a6';
    c.fillStyle = m.on ? paper : '#8f9a90'; c.fillRect(x, y, 128 * k, 64 * k); c.shadowBlur = 0;
    if (!m.on) return;
    const s = lcd(c, x, y, k, ink, paper), blink = m.time % 800 > 400, r = M.read(m);
    if (m.boot) {
      s.text(m.low ? 'БАТАРЕЯ' : 'РЗУ-420', 64, 14, { a: 'c', kx: 2 });
      s.text(m.low ? 'разряжена' : 'версия ПО', 64, 40, { a: 'c' });
      return;
    }
    if (r.warn) { s.text('Выключение', 64, 12, { a: 'c' }); s.text('через ' + r.warn + ' с', 64, 24, { a: 'c' }); s.text('Нажмите кнопку', 64, 46, { a: 'c' }); return; }
    const dash = y0 => { s.fill(2, y0, 26, 1); s.fill(100, y0, 26, 1); };
    if (r.k === 'I') { s.text(U(r.I, 3), 80, 4, { a: 'r', kx: 2, ky: 3 }); s.text('мА', 84, 18); dash(37); s.text(U(r.pct, 1) + ' %', 64, 34, { a: 'c' }); }
    if (r.k === 'U') { s.text(U(r.U, 2), 80, 4, { a: 'r', kx: 2, ky: 3 }); s.text('В', 84, 18); s.fill(2, 37, 50, 1); s.text('Uпит:' + U(r.upit, 1) + ' В', 126, 34, { a: 'r' }); }
    if (r.k === 'step' || r.k === 'fine') {
      s.text(U(r.set, 2), 66, 2, { a: 'r', kx: 2 }); s.text(U(r.I, 3), 60, 21, { a: 'r' }); s.text('мА', 70, 14); s.text(U(r.pct, 1) + ' %', 72, 34, { a: 'r' });
      if (r.open) s.text('ОБРЫВ', 124, 26, { a: 'r', inv: true });
      else if (r.drop != null) { s.text(U(r.drop, 1) + 'В', 126, 21, { a: 'r' }); if (r.ohm) s.text(r.ohm + 'Ом', 126, 34, { a: 'r' }); }
    }
    if (r.k === 'func') {
      const f = m.f, cell = (n, t, x0, y0, a) => s.text(t, x0, y0, { a, inv: f.field === n });
      if (!f.run) {
        cell(0, ' ПУСК', 3, 3); s.icon(['#####', '.###.', '..#..'], 3, 5, f.field === 0); s.icon(shapes[f.shape], 54, 3, f.field === 1);
        cell(2, U(f.max, 1), 36, 18, 'r'); cell(3, U(f.min, 1), 36, 31, 'r'); s.text('мА', 42, 24);
        cell(4, U(f.T, 1) + 'с', 124, 18, 'r'); cell(5, f.dc + '%', 124, 31, 'r');
      } else {
        s.text(' СТОП', 3, 3, { inv: true }); s.icon(['..#..', '.###.', '#####'], 3, 5, true); s.icon(shapes[f.shape], 54, 3);
        s.fill(2, 15, 4, 29); const h = Math.round((29 * r.set) / 25); c.fillStyle = paper; c.fillRect(x + 3 * k, y + 16 * k, 2 * k, Math.max(0, 28 - h) * k);
        s.text('N:' + f.n, 12, 20); s.text(U(r.set, 1), 104, 16, { a: 'r' }); s.text(U(r.I, 1), 104, 27, { a: 'r' }); s.text('мА', 126, 21, { a: 'r' });
        s.fill(12, 38, 60, 5); const w = Math.round((58 * f.t) / f.T); c.fillStyle = paper; c.fillRect(x + (13 + w) * k, y + 39 * k, (58 - w) * k, 3 * k);
      }
    }
    polarity(s, r, blink);
    s.text(r.k === 'I' ? 'ИзмI' : r.k === 'U' ? 'ИзмU' : 'ГенI', 1, 54);
    if (tails[r.k]) s.icon(tails[r.k], 26, 54);
    if (r.k !== 'U') { s.icon(power, 36, 54); s.text(m.inner ? 'ВНУТР' : 'ВНЕШН', 47, 54, { inv: m.inner }); }
    if (!(r.battery === 'low' && blink)) s.icon(icons[r.battery], 112, 55);
  }
  function draw(b, m, l, held) {
    const { c, grad, box, txt, poly, plate, wire, socket } = b, q = monitor(m, l), n = m.net;
    plate(l.load, q.live ? q.value.join(' ') : q.status, q.live, n.kind === 'dc' || M.external(m) || n.kind === 'sensor' ? ['+', '−'] : ['AI+', 'AI−']);
    c.save(); c.shadowColor = '#020813bf'; c.shadowBlur = 34; c.shadowOffsetY = 14; box(80, 134, 280, 624, 30, '#aeb2b1'); c.restore();
    box(80, 134, 280, 624, 30, grad(80, 0, 360, 0, '#b9bcba', '#f0f0ec', '#fafaf6', '#e6e6e1', '#a9adab'), '#777b7a', 1.5);
    box(140, 124, 160, 24, 8, grad(0, 124, 0, 148, '#3a4048', '#14181d')); c.fillStyle = '#00000022'; c.fillRect(82, 172, 276, 1.5);
    socket(183, 135, '#b8262c', '#ff8279'); socket(257, 135, '#23272e', '#a9b5c4');
    const plus = 86, minus = 354, ends = { red: n.plus === 'red' ? plus : minus, black: n.plus === 'red' ? minus : plus };
    if (n.black) wire(257, 135, ends.black, '#30363f', '#cbd6e8', n.broken && ends.black === plus);
    if (n.red) wire(183, 135, ends.red, '#d6343a', '#ffb0aa', n.broken && ends.red === plus);
    box(94, 184, 252, 556, 14, grad(94, 184, 346, 740, '#1f5f9f', '#1a5593', '#164a83'), '#123d6b', 1.5);
    box(99, 189, 242, 546, 11, null, '#dfeaf5', 1.4);
    box(104, 200, 232, 128, 5, '#164475', '#dfeaf5', 1.6); box(108, 204, 224, 120, 3, '#525c5a', '#2b3331', 1.5);
    c.save(); if (m.light && m.on) { c.shadowColor = '#c5efff'; c.shadowBlur = 14; } screen(c, m, 110.7, 209, 1.708); c.restore();
    txt('ТОКОВАЯ ПЕТЛЯ', 220, 360, 14, '#e8f1fa', 700);
    for (const k of ['PWR', 'MODE', 'UP', 'DOWN', 'ENT']) {
      const [x, y, w, h] = keys[k].at, on = held.has(k), X = x + w / 2, Y = y + h / 2, i = '#f3f8fd';
      box(x, y, w, h, 5, on ? '#4c93d4' : '#1d5b9a', i, 2);
      if (k === 'MODE') txt('РЕЖИМ', X, Y + 1, 15, i, 700);
      if (k === 'UP' || k === 'DOWN') { const d = k === 'UP' ? 1 : -1; poly([[X, Y - 14 * d], [X + 10, Y - 2 * d], [X + 3, Y - 2 * d], [X + 3, Y + 14 * d], [X - 3, Y + 14 * d], [X - 3, Y - 2 * d], [X - 10, Y - 2 * d]], i); }
      if (k === 'ENT') poly([[X - 16, Y + 5], [X - 5, Y - 4], [X - 5, Y + 2], [X + 10, Y + 2], [X + 10, Y - 13], [X + 16, Y - 13], [X + 16, Y + 8], [X - 5, Y + 8], [X - 5, Y + 14]], i);
      if (k === 'PWR') { c.strokeStyle = i; c.lineWidth = 3; c.beginPath(); c.arc(X, Y + 1, 12, -0.95, Math.PI + 0.95); c.stroke(); c.beginPath(); c.moveTo(X, Y - 15); c.lineTo(X, Y); c.stroke(); }
    }
    c.strokeStyle = '#f3f8fd'; c.lineWidth = 2; c.beginPath(); c.arc(200, 428, 6, 0, 7); c.stroke();
    for (let a = 0; a < 8; a++) { c.beginPath(); c.moveTo(200 + 9 * Math.cos(a * 0.785), 428 + 9 * Math.sin(a * 0.785)); c.lineTo(200 + 13 * Math.cos(a * 0.785), 428 + 13 * Math.sin(a * 0.785)); c.stroke(); }
    ['КАЛИБРАТОР', 'ТОКОВОЙ', 'ПЕТЛИ'].forEach((t, j) => txt(t, 112, 626 + j * 22, 16, '#f3f8fd', 600, 'left')); txt('РЗУ-420', 112, 706, 24, '#f3f8fd', 700, 'left');
  }
  function monitor(m, l) {
    const n = m.net, ok = M.closed(m), r = M.read(m), I = m.I < 0.0005 ? 0 : m.I, ai = n.kind === 'ai' || n.kind === 'active';
    const status = n.broken ? 'Обрыв' : !ok ? 'Щупы не подключены' : !m.on ? 'Прибор выключен' : r.wrong ? 'Обратная полярность' : r.k === 'U' ? 'Измерение напряжения' : I > 0.05 ? 'Цепь замкнута' : 'Нет питания контура';
    const live = ok && m.on && (I > 0.05 || r.U > 0), volt = r.k === 'U' && live;
    const formula = volt ? 'Вход прибора ≥ 50 кОм' : !live ? (ok && !M.external(m) && m.on ? 'Включите внутренний источник ↵' : status)
      : ai ? ru((I * n.R) / 1000, 2) + ' В на ' + n.R + ' Ом · ' + ru((I - 4) * 6.25, 1) + ' %' : n.kind === 'dc' ? 'Ток ограничен прибором' : 'Сигнал ' + ru(n.x, 0) + ' % · ' + (m.inner ? 'питает прибор' : 'питает БП');
    return { status, live, bad: n.broken || r.wrong, value: volt ? [ru(r.U, 2), 'В'] : [live || n.broken ? ru(I, 2) : '—', 'мА'], formula, trend: volt ? r.U : I, span: volt ? [0, 30] : [0, 25], legend: volt ? 'напряжение, 0–30 В' : 'ток контура, 0–25 мА' };
  }
  const docs = '<p><a href="https://owen.ru/product/rzu_420/documentation" target="_blank" rel="noopener">Документация на сайте изготовителя</a> — полное и краткое РЭ, методика поверки.</p><p><a href="https://owen.ru/uploads/481/kr_rzu-420_1-ru-113436-1.6_a3.pdf" target="_blank" rel="noopener">Краткое РЭ 1-RU-113436-1.6</a> — характеристики, кнопки, индикаторы, меры безопасности.</p><p><a href="https://www.svaltera.ua/upload/catalogs/owen/rzu_420_re_003.pdf" target="_blank" rel="noopener">Полное РЭ, ранняя редакция</a> — режимы (разд. 4.6), схема управления (рис. 3), экраны (рис. 4–7), нештатные ситуации.</p>';
  const help = '<h3>Кнопки</h3><table><tr><th>Кнопка</th><th>Действие</th></tr><tr><td>Питание</td><td>Около 1 с — включить или выключить. Коротко — подсветка</td></tr><tr><td>РЕЖИМ</td><td>Следующий режим по кругу</td></tr><tr><td>↑ ↓</td><td>Уставка или значение в поле. ↓ запускает генератор, ↑ останавливает</td></tr><tr><td>↵</td><td>Внутренний источник контура. В настройке генератора — следующее поле</td></tr><tr><td>↑ + ↵ или ↓ + ↵</td><td>Шаг плавного задания: 0,1 или 0,01 мА</td></tr></table><h3>Характеристики по РЭ</h3><table><tr><td>Задание и измерение тока</td><td>0,2…25 мА, ±0,1 %</td></tr><tr><td>Функции</td><td>меандр, пила, треугольник, синусоида; период 0,1…99 с; ±1 %</td></tr><tr><td>Измерение напряжения</td><td>1…30 В, вход не менее 50 кОм</td></tr><tr><td>Внешнее питание контура</td><td>12…30 В</td></tr><tr><td>Внутреннее питание контура</td><td>20…24 В, нагрузка до 700 Ом при 25 мА</td></tr><tr><td>Питание прибора</td><td>3 × AA или адаптер 5 В, не менее 400 мА</td></tr><tr><td>Условия</td><td>0…+50 °C, IP20, взрывобезопасные помещения</td></tr></table><h3>Полярность</h3><p>Внутреннее питание: плюс на красном щупе. Внешнее питание и измерение напряжения: плюс внешней цепи на чёрный щуп. При ошибке прибор показывает ноль, символы + − мигают.</p><h3>Безопасность</h3><ul><li>Не подавайте на щупы больше 40 В и переменное напряжение.</li><li>Не применяйте прибор во взрывоопасных зонах.</li><li>Перед работой в действующем контуре переведите его в ручной режим по регламенту предприятия.</li><li>Для сетевого питания используйте только адаптер из комплекта.</li></ul><h3>Границы модели</h3><p>В РЭ нет времени установления и начальных уставок, на стенде они приняты: 60 мс и 4,00 мА. Условны пороги символа батареи и крупный шаг при удержании в полях генератора. Ряд ступеней взят из ранней редакции РЭ: сверьте с версией своего прибора. Погрешности и пульсации не моделируются. Стенд не заменяет РЭ производителя и не управляет оборудованием.</p><h3>Документация</h3>' + docs + '<p>С клавиатуры: P — питание, M — режим, стрелки, Enter. Shift — длительное нажатие.</p>';
  function scheme(l, m) {
    const n = m.net, ext = M.external(m), pass = n.kind === 'ai' || n.kind === 'sensor';
    const path = { ai: 'Красный (+24 В прибора) → AI+ → нагрузка → AI− → чёрный', sensor: 'Красный (+24 В прибора) → датчик + → датчик − → чёрный', active: 'AI+ (24 В входа) → чёрный → регулятор тока → красный → AI−', loop: '+24 В БП → датчик → чёрный → миллиамперметр → красный → 0 В', dc: 'Плюс источника → чёрный, минус → красный. Параллельно источнику' }[n.kind];
    return '<p>' + l.desc + '</p><div class="calc">' + path + '</div><div class="row"><b>Питание контура</b><span>' + (pass ? 'внутреннее, индикатор ВНУТР' : 'внешнее, индикатор ВНЕШН') + '</span></div><div class="row"><b>Плюс цепи</b><span>' + (ext ? 'чёрный щуп' : 'красный щуп') + '</span></div><p>Коснитесь гнёзд на приборе, чтобы подключить или снять щупы. Второй конец провода стенд подключает сам.</p><h3>На реальном приборе</h3><p>Проверьте, кто питает контур: прибор, вход ПЛК или отдельный блок. Одновременно два источника не включают. Назначение клемм смотрите в проекте и РЭ приборов.</p>';
  }
  Trainer.start({
    id: 'rzu420', name: 'РЗУ-420', store: 'rzu420.training.1', lessons: M.LESSONS, groups: M.GROUPS, tabs: ['Экран', 'Измерение', 'Задание', 'Функция', 'Отказы'],
    keys, draw, monitor, scheme, help, combo: true, press: M.press, advance: M.advance,
    create(l, course) {
      const m = M.create(l.net);
      if (course) l.init?.(m);
      else { m.net.red = m.net.black = true; m.net.plus = M.external(m) ? 'black' : 'red'; }
      return m;
    },
    tools: [
      { k: 'fault', label: m => (m.net.broken ? 'Восстановить цепь' : 'Обрыв цепи'), bad: m => m.net.broken },
      { k: 'swap', label: () => 'Поменять щупы' },
      { k: 'COMBO', label: () => '↑ + ↵', show: m => M.MODES[m.mode] === 'fine' },
      { k: 'skip', label: () => '+9 мин 40 с', show: m => !m.adapter },
    ],
    free: 'Щупы подключены. «РЕЖИМ» перебирает режимы, ↵ включает питание контура, стрелки меняют ток. Другую схему выберите в уроках.',
    aria: m => 'РЗУ-420 · ' + (m.on ? M.MODES[m.mode] + ' · питание контура ' + (m.inner ? 'внутреннее' : 'внешнее') : 'выключен'),
    verdict: m => { const r = M.read(m); return r.k === 'U' ? ru(r.U, 2) + ' В' : ru(m.I, 2) + ' мА · ' + ru((m.I - 4) * 6.25, 1) + ' %'; },
    head: ['Режим', 'Питание', 'Задание, мА', 'Ток, мА', 'U, В'], row: m => { const r = M.read(m); return [r.k, m.inner ? 'внутр' : 'внеш', ru(r.set, 2), ru(r.I, 3), ru(r.U, 2)]; },
    hotkeys: { p: 'PWR', m: 'MODE', arrowup: 'UP', arrowdown: 'DOWN', enter: 'ENT' },
  });
})();
