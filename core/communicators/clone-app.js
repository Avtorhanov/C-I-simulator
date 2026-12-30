/*
Экраны Trex для сохранения и отправки конфигурации и второй прибор рядом с первым. Расчёт — config-clone.js.
Порядок и английские подписи — по руководству Trex, §3.8.2–3.8.3, §3.14.8–3.14.9, §3.15.1–3.15.5. Русские названия в подсказках — из русского руководства, ред. 3 (05.2019), §3.8.3.
Страницы «Бирка и замеры», «Сверка» и переключатель приборов — средства стенда, в Trex их нет.
h: общие функции ui.js, s() и i() — прибор, на котором щупы, swap(j, a, p) — поставить другой, run(a, dt) — расчёт прибора.
*/
function TrexClone(h) {
  const { btn, item, info, note, act, form } = h,
    C = ConfigClone,
    esc = (t) => String(t).replace(/[&<>"]/g, (x) => '&#' + x.charCodeAt() + ';'),
    val = (id) => (document.getElementById(id)?.value || '').trim();
  const st = {};
  const pairs = {};
  const clear = () => Object.assign(st, { files: [], sel: null, sort: 'name', up: true, op: '', draft: null, dirty: {}, from: '', par: '', job: null, res: null, last: null, ask: null, make: null, self: null });
  clear();
  const seconds = { 0: C.kinds['3051'], 2: C.kinds['5300'], ...(h.seconds || {}) };

  // Второй прибор той же модели: своё состояние, своя петля, щупы сняты
  function pair(j = h.i()) {
    if (!seconds[j]) return null;
    if (!pairs[j]) {
      const a = Object.assign(seconds[j].init(), { i: j, spare: true, events: [] });
      a.leads = { red: null, black: null };
      Object.assign(a, { probes: 0, online: false, stack: ['connect'] });
      pairs[j] = { at: 0, a: [null, a], p: [null, TrexLoop.init()] };
    }
    return pairs[j];
  }
  const off = (a) => !a.leads?.red && !a.leads?.black;
  function turn(n) {
    const j = h.i(),
      q = pair(j);
    if (!q || q.at === n) return;
    q.a[q.at] = h.s();
    q.p[q.at] = h.p();
    q.at = n;
    h.swap(j, q.a[n], q.p[n]);
  }
  const reset = (j) => (delete pairs[j], (st.job = null));
  // Прибор, с которого сняли щупы, продолжает работать
  function advance(dt) {
    for (const j in pairs) {
      const q = pairs[j],
        k = 1 - q.at;
      if (!q.a[k]) continue;
      TrexLoop.advance(q.p[k], dt);
      h.run(q.a[k], dt);
    }
    if (st.job) work(dt);
  }

  // Передача: по параметру за шаг. Снятый щуп или пропавшее питание обрывают её на полпути
  const STEP = 0.2;
  function work(dt) {
    const q = st.job,
      a = h.s();
    if (a !== q.a || !a.online || !h.loop().powered) {
      st.res = { bad: true, n: q.n, all: q.keys.length };
      st.job = null;
      h.log('Send Config · связь прервана, ' + q.n + ' из ' + q.keys.length);
      h.toast('Передача прервана: записано ' + q.n + ' из ' + q.keys.length);
      return h.render(true);
    }
    q.t += dt;
    if (q.t < STEP * (q.n + 1)) return;
    C.write(q.cfg, a, q.keys[q.n++]);
    if (q.n === q.keys.length) {
      st.last = q.cfg;
      st.res = { n: q.n, all: q.n };
      st.job = null;
      a.sent = q.cfg.name;
      h.log('Send Config · ' + q.cfg.name + ' · параметров: ' + q.n);
      h.toast('Конфигурация передана');
      return h.choose();
    }
    h.render(true);
  }

  const icon2 = (d) => '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  const tile = (a, t, d) => btn(a, icon2(d) + t);
  const pic = {
    star: 'M12 3l2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z',
    out: 'M5 5l14 14M5 19 19 5',
    save: 'M6 3h9l4 4v14H6zM9 21v-7h7v7M9 3v5h5V3',
    send: 'M7 3h10v18H7zM10 18h4M2 12h9m-3-3 3 3-3 3',
    link: 'M4 8h16l-4-4M20 16H4l4 4',
    sim: 'M3 12h4l3-8 4 16 3-8h4',
    file: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  };
  const own = (a) => (a.spare ? 'новый' : 'исходный');
  const swapper = () => {
    const q = pairs[h.i()];
    if (!q) return seconds[h.i()] ? item('Второй прибор рядом', 'cfpair', 'поставить') : '';
    const n = [0, 1].map((k) => (k === q.at ? h.s() : q.a[k]).tag);
    return '<div class="cfPair"><small>К какому прибору подносите щупы</small><div>' + n.map((t, k) => btn('cdev:' + k, '<b>' + esc(t) + '</b>' + (k ? 'новый' : 'исходный'), q.at === k ? 'on' : '')).join('') + '</div></div>';
  };
  // Добавки к чужим страницам
  function extend(k, html) {
    const a = h.s();
    // «Онлайн режим»: меню Trex по руководству, рис. меню приложения, ниже — пункты стенда
    if (k === 'menu' && a.online && h.ru?.())
      return '<div class="ddLink">' + icon2(pic.link) + '<span>' + h.ru() + '<br>' + esc(a.tag) + '</span></div><div class="cfTiles two">' + tile('disconnect', 'Отключить', pic.out) + tile('ffav', 'Избранное', pic.star) + tile('csave', 'Сохранить конфигурацию', pic.save) + tile('csend', 'Передать конфигурацию', pic.send) + '</div><div class="cap">Стенд</div>' + html;
    if (k === 'menu' && a.online) return '<div class="cfTiles">' + tile('disconnect', 'Disconnect', pic.out) + tile('csave', 'Save Config', pic.save) + tile('csend', 'Send Config', pic.send) + '</div>' + html;
    if (k === 'connect') return html + swapper();
    if (k === 'id' && seconds[h.i()]) return html + item('Бирка и замеры', 'cfplate');
    return html;
  }
  const field = (t, id, v) => '<label>' + t + '<input autocomplete="off" type="text" id="' + id + '" maxlength="24" value="' + esc(v) + '"></label>';
  const sorted = () =>
    st.files
      .map((f, j) => ({ f, j }))
      .sort((x, y) => (st.up ? 1 : -1) * (st.sort === 'tag' ? x.f.v.tag.localeCompare(y.f.v.tag) : x.f.name.localeCompare(y.f.name)));
  const LIST = { send: 'Send Config', edit: 'Edit Existing', copy: 'Copy', rename: 'Rename', delete: 'Delete' };
  const table = (rows, mark) =>
    '<div class="cfTab"><div><b>Параметр</b><b>В файле</b><b>В приборе</b></div>' +
    rows.map((x) => '<div' + (x.same ? '' : ' class="diff"') + '><span>' + (mark ? (x.same ? '✓ ' : '≠ ') : '') + x.p.t + (mark && !x.same && x.p.own ? '<small>' + x.p.own + '</small>' : '') + '</span><span>' + esc(x.file) + '</span><span>' + esc(x.now) + '</span></div>').join('') +
    '</div>';
  function body(k) {
    const a = h.s(),
      f = st.files[st.sel];
    switch (k) {
      case 'hoff':
        if (h.ru?.()) return '<div class="cfNo">(нет подключенных устройств)</div><div class="cfTiles two">' + tile('cfconnect', 'Подключить', pic.link) + tile('cfsim', 'Имитировать', pic.sim) + tile('coff', 'Автоном. конфиг-е', pic.file) + '</div>';
        return '<div class="cfNo">(no device connected)</div><div class="cfTiles">' + tile('cfconnect', 'Connect', pic.link) + tile('cfsim', 'Simulate', pic.sim) + tile('coff', 'Offline Config', pic.file) + '</div>';
      case 'coff':
        return btn('cfnew', 'New', 'list') + ['edit', 'copy', 'rename', 'delete'].map((o) => btn('cfop:' + o, LIST[o], 'list')).join('') + note('Файлы лежат в памяти Trex, прибор для этого не нужен. Сохранено файлов: ' + st.files.length + '.');
      case 'cnew': {
        const m = st.make,
          makers = [...new Set(Object.values(C.kinds).map((x) => x.maker))],
          types = Object.entries(C.kinds).filter(([, x]) => x.maker === m.maker),
          pick = (id, t, list, v) => '<label>' + t + '<select id="' + id + '">' + list.map(([x, n]) => '<option value="' + x + '"' + (String(x) === String(v) ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label>';
        return form(
          pick('cfMaker', 'Manufacturer', makers.map((x) => [x, x]), m.maker) + pick('cfType', 'Device Type', types.map(([x, n]) => [x, n.name]), m.kind) + pick('cfRev', 'Device Revision', C.kinds[m.kind].revs.map((x) => [x, 'Dev Rev ' + x]), m.rev) + act('OK', 'cfmake'),
        );
      }
      case 'clist':
        return (
          note('Выберите файл и нажмите OK. Заголовок столбца меняет порядок строк.') +
          '<div class="cfList"><div class="cfHead">' + [['name', 'File Name'], ['tag', 'Tag']].map(([x, t]) => btn('cfsort:' + x, t + (st.sort === x ? (st.up ? ' ▲' : ' ▼') : ''))).join('') + '</div>' +
          (sorted().map(({ f: x, j }) => btn('cfile:' + j, '<b>' + esc(x.name) + '</b><span>' + esc(x.v.tag || '—') + '</span><small>' + C.label(x) + '</small>', st.sel === j ? 'on' : '')).join('') || note('Сохранённых конфигураций нет. Снимите её с прибора: Menu → Save Config.', 'warn')) +
          '</div>' + (st.files.length ? form(act('OK', 'cfpick')) : '')
        );
      case 'cedit': {
        const d = st.draft;
        return (
          info(C.kinds[d.kind].name, 'Dev Rev ' + d.rev) + note('Галочка — параметр уйдёт в прибор. Без неё он останется только в файле.') +
          C.params(d).map((p) => '<div class="cfPar' + (st.dirty[p.k] ? ' dirty' : '') + '"><button role="checkbox" aria-checked="' + !!d.m[p.k] + '" aria-label="' + p.t + '" data-a="mk:' + p.k + '" class="' + (d.m[p.k] ? 'on' : '') + '"><i>' + (d.m[p.k] ? '✓' : '') + '</i></button>' + btn('par:' + p.k, p.t + '<em>' + esc(C.show(d, p)) + '</em>') + '</div>').join('') +
          form(act('Save', 'cfsave'))
        );
      }
      case 'cpar': {
        const d = st.draft,
          p = C.params(d).find((x) => x.k === st.par),
          v = d.v[p.k];
        const ed =
          p.kind === 'num'
            ? '<label>' + p.t + ' · ' + C.lim(p.unit, d.v) + '<input autocomplete="off" type="text" inputmode="decimal" id="cfVal" value="' + +(v / (p.scale ? p.scale(d.v) : 1)).toFixed(4) + '"></label>'
            : p.kind === 'text'
              ? field(p.t, 'cfVal', v)
              : p.kind === 'list'
                ? '<label>' + p.t + '<select id="cfVal">' + p.opts.map(([x, t], n) => '<option value="' + n + '"' + (x === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>'
                : '';
        return (
          note(p.ru + (p.own ? '. ' + p.own[0].toUpperCase() + p.own.slice(1) : '') + '.') +
          (ed ? form(ed + act('OK', 'cfpar')) : info(p.t, esc(C.show(d, p))) + note('Набор связанных параметров. На стенде его меняют в приборе, а в файл он попадает целиком при Save Config.') + form(act('OK', 'cfpar')))
        );
      }
      case 'cname':
        return form(field('File Name', 'cfName', st.from) + act('OK', 'cfname')) + note(st.op === 'save' ? 'Назовите файл по тегу прибора, чтобы потом не перепутать. Сохраняются только настройки, без текущих показаний.' : 'Введите имя файла.');
      case 'cask':
        return '<div class="cfAsk">' + st.ask.t + '</div>' + form(act('OK', 'cfyes') + btn('back', 'Cancel', 'soft'));
      case 'cdeny':
        return note(st.ask.t, 'warn') + (st.ask.u ? note(st.ask.u) : '') + form(act('OK', 'back'));
      case 'creview': {
        const list = C.review(f, a),
          skip = C.params(f).filter((p) => !f.m[p.k]);
        return (
          info('File Name', esc(f.name)) + info('Прибор', esc(a.tag) + ' · Dev Rev ' + C.revOf(a)) +
          (f.m.tag && f.v.tag !== a.tag ? note('HART Tag отмечен: прибор получит тег «' + esc(f.v.tag) + '». Двух приборов с одним тегом быть не должно.', 'warn') : '') +
          table(list) + (skip.length ? note('Без галочки, в приборе останутся прежними: ' + skip.map((p) => p.t).join(', ') + '.') : '') + form(act('Send', 'cfsend'))
        );
      }
      case 'cprog':
        if (st.job) return note('Sending configuration…') + '<div class="meter"><div style="width:' + (100 * st.job.n) / st.job.keys.length + '%"></div></div>' + info('Передано', st.job.n + ' / ' + st.job.keys.length) + note('Не снимайте щупы.');
        return st.res?.bad
          ? note('Передача прервана: ' + st.res.n + ' из ' + st.res.all + '. Часть настроек прежняя, часть новая. Восстановите связь и отправьте файл ещё раз.', 'warn')
          : note('Конфигурация передана. Параметров: ' + (st.res?.n || 0) + '.', 'success') + item('Сверка файла и прибора', 'ccheck') + item('Бирка и замеры', 'cfplate') + item('Overview', 'rootoverview');
      case 'ccheck': {
        const d = st.last;
        if (!d || C.kindOf(a) !== d.kind) return note('Сверять нечего: сначала сохраните или отправьте файл для этого прибора.');
        const list = C.diff(d, a),
          bad = list.filter((x) => !x.same);
        return (
          note('Таблица стенда. В Trex функции сравнения нет, параметры сверяют по экранам прибора.') + info('File Name', esc(d.name)) + info('Прибор', esc(a.tag)) + table([...bad, ...list.filter((x) => x.same)], true) +
          note(bad.length ? 'Отличий: ' + bad.length + '. Своими у прибора могут быть только тег, монтаж и зонд.' : 'Настройки совпали.', bad.length ? '' : 'success') + item('Бирка и замеры', 'cfplate')
        );
      }
      case 'cfplate':
        return C.kindOf(a) ? plate(a) : null;
    }
    return null;
  }
  // То, что наладчик читает на приборе и меряет рулеткой
  function plate(a) {
    const kind = C.kindOf(a);
    let t = info('Обозначение по схеме', a.spare ? (kind === '3051' ? 'PT-102' : 'LT-303') : a.i === 0 ? 'PT-101' : 'LT-301') + info('Прибор', own(a));
    if (kind === '5300')
      t += info('Длина зонда по бирке', C.c(LevelModel.rod(a)) + ' м') + info('Высота ёмкости по рулетке', C.c(LevelModel.depth(a)) + ' м') + info('Высота патрубка', C.c((a.nozzle || 0.2) * 1000, 0) + ' мм') + info('Уровень по замеру', C.c(a.level) + ' м');
    else if (kind === '3051') t += info('Device Revision', C.revOf(a)) + info('Давление по эталону', C.c(a.p / 1e5) + ' бар');
    return t + note(C.kinds[kind]?.why || 'Эти числа у каждого прибора свои.') + (st.last ? item('Сверка файла и прибора', 'ccheck') : '');
  }

  const go = (k) => (h.s().stack.push(k), h.render());
  const deny = (t, u) => ((st.ask = { t, u }), go('cdeny'));
  // Выйти с вложенных страниц к той, откуда начали
  const home = (k) => {
    const s = h.s();
    s.stack = s.stack.includes(k) ? s.stack.slice(0, s.stack.indexOf(k) + 1) : [k];
    h.render();
  };
  function badName(n, self) {
    if (!n || n.length > 24) return 'Введите имя файла, до 24 знаков';
    if (st.files.some((f) => f !== self && f.name.toLowerCase() === n.toLowerCase())) return 'Файл с таким именем уже есть. Введите другое.';
    return '';
  }
  const dup = (x) => JSON.parse(JSON.stringify(x));
  // true — действие своё
  function action(a, { number, fail }) {
    const s = h.s();
    // Обрыв кабеля во время передачи задают кнопкой «Отказы» на стенде
    if (st.job && !/^(help|close|lessons|pause|speed|doreset|faults|flt:.*)$/.test(a)) return (h.toast('Дождитесь конца передачи'), true);
    if (a === 'offline') return (go('hoff'), true);
    if (a === 'cfconnect') return ((s.stack = ['connect']), h.render(), true);
    if (a === 'cfpair') return (pair(), h.toast('Рядом новый прибор с заводскими настройками'), h.render(true), true);
    if (a.startsWith('cdev:')) {
      const n = +a.slice(5);
      if (pair().at === n) return true;
      if (s.online || !off(s)) return (h.toast('Сначала отсоедините Trex и снимите оба щупа'), true);
      return (turn(n), true);
    }
    if (a === 'csave' || a === 'csend') {
      if (!C.kindOf(s)) {
        const own = h.copies?.()[h.i()];
        if (own) deny(...own);
        else deny((a === 'csave' ? 'Save Config' : 'Send Config') + ' недоступна: у Trex нет описания (DD) этого прибора.', 'Работа идёт по общему описанию. С ним конфигурацию нельзя ни сохранить, ни отправить: настройки переписывают вручную.');
        return true;
      }
      Object.assign(st, a === 'csave' ? { op: 'save', from: '' } : { op: 'send', sel: null });
      return (go(a === 'csave' ? 'cname' : 'clist'), true);
    }
    if (a.startsWith('cfop:')) return (Object.assign(st, { op: a.slice(5), sel: null }), go('clist'), true);
    if (a === 'cfnew') return ((st.make = { maker: 'Rosemount', kind: '5300', rev: 4 }), go('cnew'), true);
    if (a === 'cfmake') {
      Object.assign(st, { op: 'store', draft: C.blank(st.make.kind, +st.make.rev), from: '', dirty: {}, self: null });
      return (go('cedit'), true);
    }
    if (a.startsWith('cfsort:')) {
      const k = a.slice(7);
      st.up = st.sort === k ? !st.up : true;
      st.sort = k;
      return (h.render(true), true);
    }
    if (a.startsWith('cfile:')) return ((st.sel = +a.slice(6)), h.render(true), true);
    if (a === 'cfpick') {
      const f = st.files[st.sel];
      if (!f) return (fail('Выберите файл в списке'), true);
      if (st.op === 'send') {
        const no = C.fits(f, s);
        return (no ? deny('Файл не подходит к прибору.', no) : go('creview'), true);
      }
      if (st.op === 'edit') {
        Object.assign(st, { op: 'store', self: f, from: f.name, draft: dup(f), dirty: {} });
        return (go('cedit'), true);
      }
      if (st.op === 'delete') return ((st.ask = { t: 'Do you want to delete the file «' + esc(f.name) + '»?' }), go('cask'), true);
      st.from = st.op === 'rename' ? f.name : '';
      return (go('cname'), true);
    }
    if (a.startsWith('mk:')) {
      const k = a.slice(3);
      st.draft.m[k] = !st.draft.m[k];
      return (h.render(true), true);
    }
    if (a.startsWith('par:')) return ((st.par = a.slice(4)), go('cpar'), true);
    if (a === 'cfpar') {
      const p = C.params(st.draft).find((x) => x.k === st.par);
      if (p.kind === 'set') st.draft.m[p.k] = true;
      else {
        const old = { v: { ...st.draft.v }, m: { ...st.draft.m } },
          v = p.kind === 'num' ? number('cfVal') : p.kind === 'list' ? p.opts[+val('cfVal')][0] : val('cfVal').toUpperCase(),
          no = C.edit(st.draft, p.k, v);
        if (no) return (Object.assign(st.draft, old), fail(no), true);
        st.dirty[p.k] = true;
      }
      s.stack.pop();
      return (h.render(), true);
    }
    if (a === 'cfsave') return (go('cname'), true);
    if (a === 'cfname') {
      const n = val('cfName'),
        f = st.files[st.sel],
        no = badName(n, st.op === 'store' ? st.self : st.op === 'rename' ? f : null);
      if (no) return (fail(no), true);
      if (st.op === 'save') {
        st.files.push((st.last = C.capture(s, n)));
        h.log('Save Config · ' + n);
        h.toast('Конфигурация сохранена в Trex');
        return (home('menu'), true);
      }
      if (st.op === 'store') {
        const d = { ...st.draft, name: n };
        if (st.self && st.self.name === n) st.files[st.files.indexOf(st.self)] = d;
        else st.files.push(d);
        h.toast('Файл сохранён');
        home('coff');
        st.draft = st.self = null;
        return true;
      }
      st.ask = { n, t: st.op === 'copy' ? 'Do you want to copy the file?' : 'Do you want to rename the configuration?' };
      return (go('cask'), true);
    }
    if (a === 'cfyes') {
      const f = st.files[st.sel];
      if (st.op === 'copy') st.files.push({ ...dup(f), name: st.ask.n });
      else if (st.op === 'rename') f.name = st.ask.n;
      else st.files.splice(st.sel, 1);
      h.toast({ copy: 'Копия сохранена', rename: 'Файл переименован', delete: 'Файл удалён' }[st.op]);
      return (home('coff'), true);
    }
    if (a === 'cfsend') {
      const f = st.files[st.sel],
        no = C.fits(f, s) || C.busy(s),
        keys = C.review(f, s).map((x) => x.p.k);
      if (no) return (fail(no), true);
      if (!keys.length) return (fail('В файле ничего не отмечено'), true);
      st.job = { cfg: f, a: s, keys, n: 0, t: 0 };
      st.res = null;
      s.stack.splice(-2);
      return (go('cprog'), true);
    }
    return false;
  }
  // Списки New зависят друг от друга
  document.addEventListener('change', (e) => {
    const v = e.target.value;
    if (e.target.id === 'cfMaker') {
      const [k, x] = Object.entries(C.kinds).find(([, y]) => y.maker === v);
      st.make = { maker: v, kind: k, rev: x.now };
    } else if (e.target.id === 'cfType') st.make = { ...st.make, kind: v, rev: C.kinds[v].now };
    else if (e.target.id === 'cfRev') st.make.rev = +v;
    else return;
    h.render(true);
  });
  return {
    show: () => h.choose(),
    st, pairs, pair, turn, clear, reset, advance, extend, body, action,
    title: (k) => (k === 'clist' ? LIST[st.op] : null),
    pages: {
      hoff: 'HART Offline', coff: 'Offline Config', cnew: 'New', clist: 'Configurations', cedit: 'Edit Configuration', cpar: 'Edit Parameter', cname: 'File Name', cask: 'Offline Config',
      cdeny: 'Configuration', creview: 'Send Config', cprog: 'Send Config', ccheck: 'Сверка', cfplate: 'Бирка и замеры',
    },
    hints: {
      csave: 'Сохранить конфигурацию: настройки прибора в файл на Trex', csend: 'Передать конфигурацию: файл из Trex в прибор', offline: 'HART Офлайн: файлы конфигураций и имитация', coff: 'Автоном. конфиг-е: файлы в памяти Trex',
      cfnew: 'Создать файл для выбранного типа прибора', 'cfop:edit': 'Править файл и отмечать параметры', 'cfop:copy': 'Копия файла под другим именем', 'cfop:rename': 'Переименовать файл', 'cfop:delete': 'Удалить файл',
      'cfsort:name': 'Сортировать по имени файла', 'cfsort:tag': 'Сортировать по тегу', cfsend: 'Записать отмеченные параметры в прибор', cfsave: 'Сохранить файл', cfsim: 'Имитация прибора без подключения',
      ...Object.fromEntries(Object.values(C.kinds).flatMap((x) => x.list.map((p) => ['par:' + p.k, p.ru]))),
    },
  };
}
