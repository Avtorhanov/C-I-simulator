// SIC-H375: лицевая панель по фотографии прибора, экран 8 строк × 21 знак. Без логотипов.
(() => {
  const M = H375, { lcd, ru } = Trainer;
  const X = [102, 184, 266], W = 72, H = 46, Y = [354, 405, 460, 511, 562, 613, 668];
  const names = { PWR: 'I/O · питание', UP: 'Вверх', ENT: 'Ввод »»', LT: 'Влево · назад', DN: 'Вниз', RT: 'Вправо · открыть', S1: 'Сдвиг: левая буква', S2: 'Сдвиг: средняя буква', S3: 'Сдвиг: правая буква · подсветка' };
  const keys = { a: { at: [160, 108, 46, 46], name: 'Первая клемма HART', round: true }, b: { at: [234, 108, 46, 46], name: 'Вторая клемма HART', round: true } };
  [['PWR', 'UP', 'ENT'], ['LT', 'DN', 'RT'], ['7', '8', '9'], ['4', '5', '6'], ['1', '2', '3'], ['0', '.', '-'], ['S1', 'S2', 'S3']].forEach((r, j) => r.forEach((k, i) => (keys[k] = { at: [X[i], Y[j], W, H], name: names[k] || k + ' · ' + M.LETTERS[k] })));
  keys.PWR.hold = keys.S3.hold = 900;
  function screen(c, m, x, y, k) {
    const ink = m.light ? '#13240d' : '#1f2b1b', paper = m.light ? '#b9d873' : '#7d8f63';
    c.fillStyle = m.on ? paper : '#53663a'; c.fillRect(x, y, 128 * k, 64 * k); c.shadowBlur = 0;
    const v = M.screen(m);
    if (!v) return;
    const s = lcd(c, x, y, k, ink, paper);
    if (v.title) { s.text(v.title, 1, 0); if (M.online(m) && m.time % 1000 < 500) s.text('*', 121, 0); s.fill(0, 7, 128, 1); }
    v.rows.forEach((r, i) => {
      const yy = (v.title ? 9 : 4) + i * 8;
      if (r.big) return s.text(r.t, 64, yy, { a: 'c', kx: 2 });
      if (r.inv) { s.fill(0, yy - 1, 128, 8); return lcd(c, x, y, k, paper, ink).text(r.t, 1, yy); }
      const w = s.text(r.t, r.right ? 126 : 2, yy, { a: r.right ? 'r' : 'l' });
      if (r.cursor && m.time % 800 < 500) s.fill(3 + (r.t ? w + 1 : 0), yy + 6, 5, 1);
      if (r.cursor && v.unit) s.text(v.unit, 126, yy, { a: 'r' });
    });
    if (v.bar) { s.fill(14, 40, 100, 9); c.fillStyle = paper; c.fillRect(x + (15 + v.bar) * k, y + 41 * k, (98 - v.bar) * k, 7 * k); }
    if (v.soft) { s.fill(0, 53, 128, 1); const w = 128 / v.soft.length; v.soft.forEach((t, i) => s.text(t, w * i + w / 2, 56, { a: 'c', inv: i === v.focus })); }
  }
  function draw(b, m, l, held) {
    const { c, grad, box, txt, poly, plate, wire, socket } = b, q = monitor(m, l), n = m.net;
    plate(l.load + ' · адрес ' + m.dev.addr, q.live ? q.value.join(' ') : q.status, q.live, ['H', 'H']);
    const body = [[84, 130], [356, 130], [376, 150], [376, 290], [352, 350], [352, 742], [334, 762], [106, 762], [88, 742], [88, 350], [64, 290], [64, 150]];
    c.save(); c.shadowColor = '#020813bf'; c.shadowBlur = 34; c.shadowOffsetY = 12; c.lineJoin = 'round'; poly(body, '#4b525d', '#3b414b', 8); c.restore();
    const inset = [[90, 140], [350, 140], [366, 154], [366, 288], [352, 326], [88, 326], [74, 288], [74, 154]];
    poly(inset, grad(74, 140, 366, 326, '#c9d0cf', '#dbe1df', '#c3cac9'), '#8d9594', 1);
    box(94, 336, 252, 416, 10, grad(94, 336, 346, 752, '#ccd3d2', '#d8dedc', '#bfc7c6'), '#8d9594');
    socket(183, 131, '#b8262c', '#ff8279'); socket(257, 131, '#23272e', '#a9b5c4');
    if (n.b) wire(257, 131, 354, '#30363f', '#cbd6e8'); if (n.a) wire(183, 131, 86, '#d6343a', '#ffb0aa');
    box(95, 158, 250, 134, 4, '#3b4a2c', '#2b331f', 2);
    c.save(); if (m.on && m.light) { c.shadowColor = '#cdf08a'; c.shadowBlur = 12; } screen(c, m, 98, 163, 1.905); c.restore();
    txt('HART Communicator', 220, 310, 17, '#1b2127', 700, 'center', 'Georgia,serif');
    box(98, 349, 244, 107, 7, '#565d6b'); box(98, 455, 244, 264, 7, '#565d6b');
    for (const [k, { at: [x, y, w, h] }] of Object.entries(keys)) {
      if (k === 'a' || k === 'b') continue;
      const cx = x + w / 2, cy = y + h / 2, on = held.has(k), nav = ['UP', 'DN', 'LT', 'RT', 'ENT'].includes(k), active = m.shift && k === 'S' + m.shift;
      box(x, y, w, h, 8, on || active ? '#8ff0dd' : nav ? grad(x, y, x, y + h, '#2ba7ab', '#17868b') : grad(x, y, x, y + h, '#e6ebe9', '#c4cbca'), '#39404c', 1.2);
      if (k === 'PWR') { box(x + 4, y + 4, w - 8, h - 8, 5, '#f5f7f6'); poly([[x + w - 4, y + 4], [x + w - 4, y + h - 4], [x + 4, y + h - 4]], '#171b20'); txt('I', x + 18, y + 16, 17, '#171b20', 800); txt('O', x + w - 18, y + h - 15, 15, '#fff', 800); }
      else if (k === 'ENT') txt('»»', cx, cy, 28, on ? '#123' : '#fff', 700);
      else if (nav) {
        const p = [[0, -15], [15, 1], [6, 1], [6, 15], [-6, 15], [-6, 1], [-15, 1]], a = { UP: 0, RT: Math.PI / 2, DN: Math.PI, LT: -Math.PI / 2 }[k];
        poly(p.map(([u, v]) => [cx + u * Math.cos(a) - v * Math.sin(a), cy + u * Math.sin(a) + v * Math.cos(a)]), on ? '#123' : '#fff');
      } else if (k[0] === 'S') {
        const j = +k[1] - 1;
        for (let i = 0; i < 3; i++) box(x + 15 + i * 15, y + 8, 11, 11, 1, i === j ? '#1b2127' : '#eef2f1', '#1b2127', 1.3);
        c.strokeStyle = '#1b2127'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(cx, y + 40); c.lineTo(cx + (j - 1) * 13, y + 24); c.stroke();
        if (j === 2) txt('☀', x + w - 12, y + h - 13, 16, '#12787d');
      } else { txt([...M.LETTERS[k]].join(' '), cx, y + 13, 13, '#1b2127', 700); txt(k === '-' ? '−' : k, cx, y + 32, 19, '#1b2127', 800); }
    }
    box(98, 724, 244, 26, 4, '#565d6b'); txt('SIC-H375', 220, 738, 17, '#eef2f1', 700);
  }
  function monitor(m) {
    const n = m.net, d = m.dev, I = m.ma < 0.002 ? 0 : m.ma, on = M.link(m), v = M.screen(m);
    const status = n.broken ? 'Обрыв петли' : !(n.a && n.b) ? 'Провода не подключены' : !on ? 'Нагрузка вне 250–500 Ом' : d.fix != null ? 'Ток зафиксирован' : M.online(m) ? 'Связь по HART' : 'Готов к опросу';
    const zero = m.dev.p + m.dev.bias;
    return { status, live: !n.broken, bad: n.broken || n.sensor, value: [ru(I, 3), 'мА'], formula: 'Давление ' + ru(zero, 2) + ' бар · ' + n.R + ' Ом · ' + ru((I * n.R) / 1000, 2) + ' В', trend: I, span: [0, 24], legend: 'ток по образцовому миллиамперметру, 0–24 мА', ru: v && v.ru };
  }
  const src = '<p><a href="http://uploadfile.gongkong.com/Upload/gongkong/technicalDataAttachment/202404/15/7f3025d7250a4b4c92c1ec094a7f83ad.pdf" target="_blank" rel="noopener">Инструкция HART375, 2024, китайский язык</a> — клавиши, меню, быстрые коды, поиск неисправностей. Прибор того же класса с такой же клавиатурой, другого изготовителя.</p><p><a href="http://www.cqsicc.com/pddetaildate/product/detail/20111119_12593610.html" target="_blank" rel="noopener">SIC-H375 на сайте поставщика</a> — назначение и функции. Страница на китайском, при подготовке стенда не открылась.</p>';
  const codes = [['1', 'Переменные процесса'], ['2, 1', 'Самопроверка'], ['2, 2', 'Проверка контура током'], ['2, 3, 2', 'Подстройка токового выхода'], ['2, 3, 3, 1', 'Подстройка нуля'], ['3, 4', 'Позиция прибора'], ['3, 5, 1', 'Дата'], ['3, 5, 3', 'Описание'], ['3, 5, 4', 'Сообщение'], ['3, 5, 5', 'Номер сборки'], ['4, 2, 1', 'Единицы'], ['4, 2, 2', 'Верхний предел'], ['4, 2, 3', 'Нижний предел'], ['4, 2, 4', 'Демпфирование'], ['4, 2, 5', 'Функция преобразования'], ['4, 2, 6', 'Ток при отказе']];
  const help = '<h3>Что известно о документации</h3><p>Руководство именно на SIC-H375 в открытом доступе не найдено. Меню и порядок работы взяты из инструкции HART375 того же класса: совпадают клавиатура, экран 8 × 21 знак и подсветка на правой нижней клавише. Подписи на экране вашего прибора могут отличаться.</p><h3>Клавиши</h3><table><tr><td>I/O</td><td>Около 1 с — включить или выключить</td></tr><tr><td>↑ ↓</td><td>Строка меню</td></tr><tr><td>→ или цифра</td><td>Открыть пункт</td></tr><tr><td>←</td><td>Назад. При вводе двигает выделение экранной клавиши</td></tr><tr><td>»»</td><td>Нажать выделенную экранную клавишу</td></tr><tr><td>Клавиши сдвига</td><td>Левая, средняя или правая буква. Сначала сдвиг, затем буква</td></tr><tr><td>☀, около 1 с</td><td>Подсветка</td></tr></table><h3>Быстрые коды из меню прибора</h3><table>' + codes.map(([a, b]) => '<tr><td class="key">' + a + '</td><td>' + b + '</td></tr>').join('') + '</table><h3>Подключение</h3><ul><li>Параллельно датчику или нагрузке 250 Ом. Полярность не важна.</li><li>Нагрузка в контуре 250–500 Ом, иначе связи нет.</li><li>Коммуникатор не измеряет ток петли. Для этого нужен миллиамперметр.</li></ul><h3>Нет связи</h3><ul><li>Есть ли питание датчика и ток 4–20 мА.</li><li>Подключены ли провода, не меньше ли нагрузка 250 Ом.</li><li>Не отличается ли адрес прибора от нуля: выполните опрос.</li></ul><h3>Характеристики по инструкции HART375</h3><table><tr><td>Обмен</td><td>HART, 1200 бит/с, полудуплекс</td></tr><tr><td>Питание</td><td>3 × AA, автовыключение примерно через 10 минут</td></tr><tr><td>Условия</td><td>+1…+50 °C</td></tr></table><h3>Безопасность</h3><ul><li>Проверка тока и изменение пределов влияют на регулирование и защиты. Сначала ручной режим и отключение защит по регламенту.</li><li>Подстройку нуля и тока выполняет уполномоченный персонал с образцовыми средствами.</li><li>Взрывозащита прибора по найденным материалам не подтверждена. Во взрывоопасной зоне проверяйте маркировку на корпусе.</li></ul><h3>Границы модели</h3><p>Условный датчик давления 0–20 бар. Английские подписи, списки значений, время опроса, порядок ввода при подстройке тока и предел подстройки нуля 3 % приняты для стенда. Пункты «Range adjust» и «3, 5, 2» в инструкции не описаны и не открываются. Обмен пакетами HART не исполняется. Стенд не заменяет РЭ производителя и не управляет оборудованием.</p><h3>Документация</h3>' + src + '<p>С клавиатуры: P — питание, цифры, стрелки, Enter — »». Shift + P — длительное нажатие.</p>';
  const hot = { p: 'PWR', arrowup: 'UP', arrowdown: 'DN', arrowleft: 'LT', arrowright: 'RT', enter: 'ENT' };
  for (const k of Object.keys(M.LETTERS)) hot[k] = k;
  Trainer.start({
    id: 'h375', name: 'SIC-H375', store: 'h375.training.1', tall: true, lessons: M.LESSONS, groups: M.GROUPS, tabs: ['Связь', 'Чтение', 'Настройка', 'Проверка', 'Отказы'],
    keys, draw, monitor, help, press: M.press, advance: M.advance,
    create(l, course) {
      const m = M.create(course ? l.setup : { ...l.setup, net: { ...l.setup.net, a: true, b: true } });
      if (course) l.init?.(m);
      return m;
    },
    tools: [{ k: 'fault', label: m => (m.net.broken ? 'Восстановить цепь' : 'Обрыв петли'), bad: m => m.net.broken }],
    free: 'Провода подключены. В главном меню нажмите 1, затем открывайте пункты цифрами. Сигнал меняйте ползунком под графиком.',
    scheme: (l, m) => '<p>' + l.desc + '</p><div class="calc">+24 В БП → датчик → нагрузка ' + m.net.R + ' Ом → 0 В\nКоммуникатор: параллельно датчику или параллельно нагрузке</div><p>Коснитесь гнёзд на приборе, чтобы подключить или снять провода. Полярность для HART не важна. Ток под прибором показывает отдельный образцовый миллиамперметр в разрыве петли.</p><h3>На реальном контуре</h3><p>Если нагрузка входа меньше 250 Ом, в линию добавляют резистор. Возможность и место установки берите из проекта. Во взрывоопасной зоне применяйте только прибор с подходящей маркировкой.</p>',
    aria: m => 'SIC-H375 · ' + (m.on ? (M.screen(m).title || 'запуск') : 'выключен'),
    verdict: m => { const d = m.dev; return M.num(d.pv * M.UNITS[d.unit], 3).replace('.', ',') + ' ' + { bar: 'бар', kPa: 'кПа', MPa: 'МПа' }[d.unit] + ' · ' + ru(m.ma, 3) + ' мА'; },
    head: ['Экран', 'Давление, бар', 'Ток, мА', 'Связь'], row: m => [m.on ? M.screen(m).title : 'выкл', ru(m.dev.pv, 3), ru(m.ma, 3), M.online(m) ? 'есть' : 'нет'],
    hotkeys: hot,
  });
})();
