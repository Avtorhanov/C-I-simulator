// Уроки по состоянию стенда. Шаг закрыт, когда выполнено условие ok(ctx), путь к нему свободный.
// Course({id, lessons, ctx, title, onstart, onstop, fold, free, near}) строит полосу подсказки под шапкой и окно со списком.
// fold: true — пояснение шага сворачивается кнопкой «?», выбор запоминается. Пока его нет, пояснение открыто, если body без класса big и экран не ниже 700 px.
// free: {t, u, run} — «Свободный режим» первой строкой списка и в конце урока: урок закрывается, стенд остаётся как есть.
// near() — начало названия раздела, к которому список открывается сразу.
// parts() — что показать в списке: [{t, u, list}], по умолчанию все уроки. «Следующий урок» идёт в том же порядке, что в открытом списке.
// target — элемент, который сейчас подсвечен. lost — у шага есть путь, но ни одной его кнопки не видно.
// Шаг: {t, u, path, ok, ask}. t — действие, u — пояснение, path — селекторы от общего к конкретному:
//   'имя' — кнопка [data-a="имя"], '#поле=значение' — ввод, '#список:значение' — выбор.
//   Подсвечивается самый глубокий видимый пункт пути. Без ok и ask шаг закрывает кнопка «Дальше».
function Course({ id, lessons, ctx, title, onstart, onstop, fold, free, near, parts }) {
  const KEY = 'cis.course.' + id,
    el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
  let done = {};
  try {
    done = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {}
  const bar = el('section', 'coach');
  bar.hidden = true;
  bar.setAttribute('aria-label', 'Урок');
  const head = el('div', 'coachHead'),
    name = el('b'),
    slot = el('span', 'coachGo'),
    quit = button('✕', stop),
    text = el('p', 'coachText'),
    why = el('p', 'coachWhy'),
    acts = el('div', 'coachActs');
  quit.setAttribute('aria-label', 'Закончить урок');
  text.setAttribute('aria-live', 'polite');
  // Пояснение: своё решение важнее правила по размеру экрана
  const TIP = 'cis.coach.why',
    tip = fold ? button('?', () => tell(!open_())) : null;
  let told = null;
  try {
    told = JSON.parse(localStorage.getItem(TIP));
  } catch {}
  const open_ = () => told ?? (!document.body.classList.contains('big') && innerHeight >= 700);
  function tell(v) {
    if (v !== undefined) {
      told = v;
      try {
        localStorage.setItem(TIP, JSON.stringify(v));
      } catch {}
    }
    if (!tip) return;
    // Разбор ошибки и итог урока видны всегда
    const on = open_() || miss || bar.classList.contains('ok');
    if (why.hidden === on) why.hidden = !on;
    const idle = !why.textContent || miss || bar.classList.contains('ok');
    if (tip.hidden !== idle) tip.hidden = idle;
    if (tip.getAttribute('aria-expanded') !== String(on)) tip.setAttribute('aria-expanded', on);
  }
  head.append(name, slot);
  if (tip) {
    tip.setAttribute('aria-label', 'Пояснение к шагу');
    tip.className = 'coachTip';
    head.append(tip);
  }
  head.append(quit);
  bar.append(head, text, why, acts);
  (document.querySelector('header.shell') || document.querySelector('header')).after(bar);
  const dlg = el('dialog', 'courseList');
  document.body.append(dlg);
  let cur = null,
    n = 0,
    mark = null,
    lastHint = '',
    miss = false;

  function button(t, fn, cls = '') {
    const b = el('button', cls, t);
    b.type = 'button';
    b.onclick = (e) => {
      e.stopPropagation();
      fn();
    };
    return b;
  }
  const shown = () => (parts ? parts().filter((p) => p.list.length) : [{ list: lessons }]),
    line = () => shown().flatMap((p) => p.list),
    passed = (list = line()) => list.filter((l) => done[l.id]).length;
  let queue = null;
  function open() {
    const show = shown();
    queue = line();
    const box = el('div', 'courseBox'),
      top = el('div', 'coachHead');
    top.append(el('b', '', title), button('✕', () => dlg.close()));
    top.lastChild.setAttribute('aria-label', 'Закрыть');
    box.append(top, el('p', 'coachWhy', 'Пройдено ' + passed() + ' из ' + queue.length + '. Подсветка ведёт к нужной кнопке. «Показать» нажимает её за вас.'));
    if (free) {
      const b = button('', () => {
        dlg.close();
        loose();
      });
      b.className = 'courseItem courseFree';
      const w = el('span');
      w.append(el('strong', '', free.t), el('small', '', free.u));
      b.append(w, el('i', '', '›'));
      box.append(b);
    }
    // Разделы списка: к каждому можно перейти сразу
    if (parts) {
      const jump = el('nav', 'courseJump');
      show.forEach((p, j) => jump.append(button(p.t + ' · ' + passed(p.list) + '/' + p.list.length, () => box.querySelectorAll('.coursePart')[j].scrollIntoView({ block: 'start' }))));
      box.append(jump);
    }
    let group = '';
    const row = (l, one) => {
      if (l.g !== group) {
        group = l.g;
        if (!one) box.append(el('h4', '', parts ? group.replace(/^\d+ · /, '') : group));
      }
      const b = button('', () => {
        dlg.close();
        start(l.id);
      });
      b.className = 'courseItem' + (done[l.id] ? ' ok' : '');
      b.dataset.lesson = l.id;
      const w = el('span');
      w.append(el('strong', '', l.t), el('small', '', l.goal));
      b.append(w, el('i', '', done[l.id] ? '✓' : '›'));
      box.append(b);
    };
    for (const p of show) {
      if (parts) {
        const h = el('h3', 'coursePart', p.t);
        if (p.u) h.append(el('small', '', p.u));
        box.append(h);
        group = '';
      }
      // Единственная группа раздела повторила бы его название
      const one = !!parts && p.list.every((l) => l.g === p.list[0].g);
      p.list.forEach((l) => row(l, one));
    }
    dlg.replaceChildren(box);
    dlg.showModal();
    const at = near?.(),
      to = at && [...box.querySelectorAll('h4')].find((e) => e.textContent.startsWith(at));
    dlg.scrollTop = to ? to.offsetTop - 8 : 0;
  }
  // Свободный режим: полоса урока уходит, стенд продолжает работать в том же состоянии
  function loose() {
    if (cur || !bar.hidden) stop();
    free.run?.();
  }
  function start(key) {
    const l = lessons.find((x) => x.id === key);
    if (!l) return;
    if (!queue?.includes(l)) queue = line().includes(l) ? line() : lessons;
    // Пока готовится стенд, шаги не проверяем: в нём ещё прежнее состояние
    cur = null;
    clear();
    n = 0;
    bar.hidden = false;
    bar.classList.remove('ok');
    document.body.classList.add('lesson');
    l.init?.(ctx());
    onstart?.(l);
    cur = l;
    show();
    scrollTo?.(0, 0);
  }
  function stop() {
    cur = null;
    clear();
    bar.hidden = true;
    document.body.classList.remove('lesson');
    onstop?.();
  }
  function clear() {
    mark?.classList.remove('courseHint');
    mark = null;
    lastHint = '';
  }
  function next() {
    n++;
    miss = false;
    clear();
    if (n >= cur.steps.length) {
      done[cur.id] = 1;
      try {
        localStorage.setItem(KEY, JSON.stringify(done));
      } catch {}
      dispatchEvent(new CustomEvent('cis:course'));
    }
    show();
  }
  const val = (v) => (typeof v === 'function' ? v(ctx()) : v);
  function show() {
    draw();
    tell();
    bar.scrollTop = 0;
  }
  function draw() {
    acts.replaceChildren();
    slot.replaceChildren();
    const end = n >= cur.steps.length;
    bar.classList.toggle('ok', end);
    name.textContent = end ? '✓ ' + cur.t : n + 1 + ' / ' + cur.steps.length + ' · ' + cur.t;
    if (end) {
      text.textContent = 'Урок пройден';
      why.textContent = val(cur.end) || '';
      const after = queue[queue.indexOf(cur) + 1];
      if (after) acts.append(button('Следующий урок', () => start(after.id), 'main'));
      acts.append(button('Повторить', () => start(cur.id)));
      if (free) acts.append(button(free.t, loose));
      return;
    }
    const s = cur.steps[n];
    text.textContent = val(s.t);
    why.textContent = val(s.u) || '';
    if (s.ask) {
      s.ask.o.forEach((o, j) => {
        const b = button(o, () => (j === s.ask.a ? next() : ((miss = true), b.classList.add('bad'), (why.textContent = s.ask.no || 'Проверьте показания ещё раз.'), tell())));
        b.dataset.answer = j === s.ask.a ? 'yes' : 'no';
        acts.append(b);
      });
    } else if (s.ok) slot.append(button('Показать', act));
    else slot.append(button('Дальше', next, 'main'));
  }
  // Кнопка может лежать в закрытом разделе экрана (core/frame.js) или быть убранной на время урока (Trex, #left): подсветка её вернёт.
  const visible = (e) => e && (e.offsetWidth > 0 || e.closest('.fPane,.fRail,#left')) && !e.hidden && !e.disabled && e.getAttribute('aria-disabled') !== 'true';
  // Куда смотреть сейчас: незаполненное поле важнее кнопки отправки
  function find() {
    const s = cur?.steps[n];
    if (!s?.path) return null;
    let best = null;
    for (const p of val(s.path)) {
      const field = p.match(/^#([\w-]+)([=:])(.*)$/),
        e = field
          ? document.getElementById(field[1])
          : [...document.querySelectorAll('[data-a="' + p + '"]')].find(visible);
      if (!visible(e)) continue;
      if (field) {
        if (String(e.value).replace(',', '.') !== field[3]) return { e, value: field[3] };
      } else best = { e };
    }
    return best;
  }
  function act() {
    const h = find();
    if (!h) return;
    if (h.value !== undefined) {
      h.e.value = h.value;
      h.e.dispatchEvent(new Event(h.e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    } else h.e.click();
    tick();
  }
  function tick() {
    if (!cur || n >= cur.steps.length) return;
    tell();
    const s = cur.steps[n];
    if (s.ok && s.ok(ctx())) return next();
    if (typeof s.t === 'function') text.textContent = val(s.t);
    if (typeof s.u === 'function' && !miss) why.textContent = val(s.u);
    const h = find(),
      e = h?.e || null;
    if (mark !== e) {
      mark?.classList.remove('courseHint');
      mark = e;
      if (e && !e.offsetWidth) window.CIFrame?.reveal(e);
    }
    if (e && !e.classList.contains('courseHint')) e.classList.add('courseHint');
    const key = e ? (e.dataset.a || e.id) + (h.value ?? '') : '';
    if (key !== lastHint) {
      lastHint = key;
      // Прокручиваем только внутренний список, страница остаётся на месте
      const box = e?.closest('[data-scroll],.fSheet');
      if (box) {
        const a = e.getBoundingClientRect(),
          b = box.getBoundingClientRect();
        if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top - b.top - (b.height - a.height) / 2;
      }
    }
  }
  // Экран повернули или сжали: подсвеченную кнопку снова подводим в видимую часть списка.
  addEventListener('resize', () => (lastHint = null));
  return { open, start, stop, tick, passed, get count() { return line().length; }, get active() { return cur?.id || null; }, get target() { return mark; }, get lost() { return !!cur?.steps[n]?.path && !find(); } };
}
