/*
Наглядное подключение щупов AMS Trex к клеммам прибора. Одно на все приборы.

Источники: AMS Trex User Guide (февраль 2023), рис. 3-1, 3-11, 3-13, с. 56–59, 71–73, 81–88, 123;
Rosemount 644, РЭ 00809-0200-4728 SF: рис. 2-1, с. 14–15, 74–77.
- Петлю питает внешний источник, провода в гнёздах HART: полярность щупов не важна (644, с. 15: «The connections are non-polarized»).
- Прибор питает сам Trex, провода в гнёздах HART + pwr: красный на «+», чёрный на «−» (Trex, рис. 3-11; 644, с. 77).
- Щуп снят: Trex сам отключает прибор и своё питание (Trex, с. 123, 130).

Описание клеммника: TrexHookup.specs[ключ] = {
  name,                       как назвать место подключения
  svg,                        рисунок 360×240 для показа без WebGL
  pins: [{id, label, name, kind, x, y, at, dir}],
}
  kind: 'plus' | 'minus' — клеммы петли, 'test' — тестовая, 'sensor' — вход сенсора, 'power' — отдельное питание прибора
  x, y — место на рисунке; at — та же точка в мм в осях 3D-сцены клеммника; dir — куда уходит корпус щупа, градусы от «вправо» по часовой стрелке
Прибор хранит s.leads = {red, black}: id клеммы или null. s.probes (бит 1 — красный, бит 2 — чёрный на клемме петли) пересчитывает rewire() в ui.js.

Модель:   check(spec, leads, {wires, on}) → {ok, reversed, probes, why}
Урок:     off(s) — щупы сняты, экран Connect - Select; steps(n) — готовые шаги «красный, чёрный, HART»
Экран:    view({host, get, move, jack}) → {update()}; кнопки data-a: 'lead:red', 'lead:black', 'pin:<id>', 'jack:hart', 'jack:pwr', 'dip'
*/
const TrexHookup = (() => {
  const loop = (p) => p?.kind === 'plus' || p?.kind === 'minus';
  function check(spec, leads, { wires = 'hart', on = false } = {}) {
    const [r, b] = ['red', 'black'].map((c) => spec.pins.find((p) => p.id === leads[c])),
      out = { ok: false, reversed: false, probes: (loop(r) ? 1 : 0) | (loop(b) ? 2 : 0), why: '' };
    const alien = [r, b].find((p) => p && !loop(p));
    if (!r || !b) out.why = !r && !b ? 'Щупы не подключены к прибору.' : 'Подключён только один щуп. Нужны оба: «+» и «−».';
    else if (r === b) out.why = 'Оба щупа на одной клемме. Напряжения между ними нет.';
    else if (alien) out.why = alien.kind === 'power' ? 'Щуп на клемме питания ' + alien.label + '. HART идёт по токовому выходу: клеммы 26 и 27.' : alien.kind === 'test' ? 'Щуп на клемме TEST. Она для миллиамперметра, связи HART на ней нет.' : 'Щуп на клемме сенсора ' + alien.label + '. Питания и связи HART здесь нет, нужны «+» и «−» петли.';
    else if (r.kind === b.kind) out.why = 'Оба щупа на клеммах одного знака. Напряжения между ними нет.';
    else {
      out.reversed = r.kind === 'minus';
      if (wires === 'ma') out.why = 'Провода стоят в гнёздах мА. Для связи нужны гнёзда HART.';
      else if (wires === 'none') out.why = 'Провода не вставлены в Trex.';
      else if (on && out.reversed) out.why = 'Прибор питает Trex, а щупы перепутаны: красный нужен на «+», чёрный на «−».';
      else out.ok = true;
    }
    return out;
  }
  const off = (s) => Object.assign(s, { leads: { red: null, black: null }, probes: 0, online: false, stack: ['connect'] });
  const on = () => ({ red: 'plus', black: 'minus' });
  // Готовое начало урока. Щуп берут касанием и касанием ставят на клемму, можно и перетащить.
  const GO = ['rootmenu', 'disconnect'];
  const lead = (c, bit, t, u) => ({ t, u, path: [...GO, 'lead:' + c, 'pin:' + (bit === 1 ? 'plus' : 'minus')], ok: (x) => !!(x.s.probes & bit) });
  const steps = (o = {}) => [
    lead('red', 1, 'Коснитесь красного щупа, затем клеммы «+». Щуп можно и перетащить.', o.red || 'Крючок цепляют за лепесток под винтом питания.'),
    lead('black', 2, 'Чёрный щуп — на клемму «−».', o.black || 'Петлю питает внешний источник, поэтому для связи HART полярность щупов не важна. Для питания прибора от Trex она обязательна.'),
    { t: o.on || 'На экране Trex появились Voltage Detected on HART и HART Detected. Нажмите HART.', u: o.hart || 'Нужно не менее 250 Ом между источником и щупами. На стенде резистор показан у источника.', path: [...GO, 'online'], ok: (x) => x.s.online },
  ];

  // Рисунки клеммников для показа без WebGL и координаты клемм
  const screw = (x, y, r = 11, a = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="${-r * 1.25}" y="${-r * 1.4}" width="${r * 2.5}" height="${r * 2.8}" rx="2" fill="#b9c0c4" stroke="#7d868c"/><circle r="${r}" fill="#dfe3e5" stroke="#81898e"/><path d="M${-r * 0.6} 0H${r * 0.6}M0 ${-r * 0.6}V${r * 0.6}" stroke="#4a5358" stroke-width="2"/></g>`;
  const word = (x, y, t, s = 15, f = '#f1f3ee') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="${s}" fill="${f}">${t}</text>`;
  const cup = `<circle cx="180" cy="120" r="112" fill="#4d7fa3" stroke="#274a63" stroke-width="3"/><circle cx="180" cy="120" r="94" fill="#16202a" stroke="#0c1319" stroke-width="3"/>`;
  const row = (list, y, at) => list.map(([id, label, name, kind, x, mm, dir]) => ({ id, label, name, kind, x, y, at: at(mm), dir }));
  const arc = [
    [1, 196, 124, -48], [2, 212, 89, -31], [3, 242, 67, -11], [4, 294, 67, 11], [5, 324, 88, 31], [6, 342, 122, 49],
  ];
  const head = [
    // Голова 644: места клемм — по рис. 4-1 и фотографии прибора. d — корпус 44 мм, центр (268, 142) сдвинут влево при показе
    ...arc.map(([n, x, y, a]) => ({ id: 't' + n, label: String(n), name: 'Клемма сенсора ' + n, kind: 'sensor', x: x - 88, y: y - 12, a, dir: a < 0 ? 200 : -20 })),
    { id: 'plus', label: '+', name: 'Питание и HART, «+»', kind: 'plus', x: 268, y: 154, a: 0, dir: 12 },
    { id: 'minus', label: '−', name: 'Питание и HART, «−»', kind: 'minus', x: 249, y: 186, a: 0, dir: 62 },
  ];
  const specs = {
    3051: {
      name: 'Клеммный отсек', view: 'cup3',
      svg: cup + '<path d="M108 76h144v92H108z" fill="#0b0f12" stroke="#39444c"/>' + [132, 180, 228].map((x) => screw(x, 118, 13)).join('') + word(132, 96, '+', 20) + word(180, 96, '−', 20) + word(228, 96, 'TEST', 12) + word(156, 158, 'PWR / COMM', 12),
      pins: row([['plus', '+', 'PWR/COMM «+»', 'plus', 132, -13, 130], ['minus', '−', 'PWR/COMM «−»', 'minus', 180, 0, 90], ['test', 'TEST', 'TEST «+»', 'test', 228, 13, 50]], 118, (x) => [x, 2, 16]),
    },
    dvc: {
      name: 'Клеммная коробка', view: 'cup4',
      svg: cup + '<path d="M96 76h168v92H96z" fill="#0b0f12" stroke="#39444c"/>' + [120, 160, 200, 240].map((x) => screw(x, 118, 12)).join('') + word(120, 96, '+', 18) + word(160, 96, '−', 18) + word(200, 96, '+', 18) + word(240, 96, '−', 18) + word(140, 158, 'LOOP', 13) + word(220, 158, 'TALK', 13),
      pins: row([['plus', '+', 'LOOP «+»', 'plus', 120, -16.5, 130], ['minus', '−', 'LOOP «−»', 'minus', 160, -5.5, 100], ['talkp', '+', 'TALK «+»', 'plus', 200, 5.5, 80], ['talkm', '−', 'TALK «−»', 'minus', 240, 16.5, 50]], 118, (x) => [x, 2, 16]),
    },
    5300: {
      name: 'Клеммный отсек', view: 'cup2',
      svg: cup + '<path d="M118 76h124v84H118z" fill="#0b0f12" stroke="#39444c"/>' + [142, 180, 218].map((x) => screw(x, 118, 12)).join('') + word(142, 96, '+', 20) + word(180, 96, '−', 20) + word(161, 152, 'PWR / COMM', 12) + `<circle cx="180" cy="184" r="10" fill="#d4b24c"/>` + word(214, 188, 'ЗЕМЛЯ', 10),
      pins: row([['plus', '+', 'PWR/COMM «+»', 'plus', 142, -10, 130], ['minus', '−', 'PWR/COMM «−»', 'minus', 180, 0, 90]], 118, (x) => [x, 2, 16]),
    },
    644: {
      name: 'Таблетка, вид сверху', view: 'puck',
      svg:
        '<path d="M127 218A104 104 0 1 1 236 216L224 226H137Z" fill="#e9ebe6" stroke="#9aa19d" stroke-width="2.5"/>' +
        '<path d="M130 100a74 74 0 0 1 102 0l-8 62h-86z" fill="#f7f8f5" stroke="#c9cec8"/>' +
        '<circle cx="180" cy="128" r="12" fill="#232a2e" stroke="#b9bfb9" stroke-width="4"/><circle cx="117" cy="140" r="17" fill="#c6cbce" stroke="#7b8388"/><circle cx="243" cy="128" r="17" fill="#c6cbce" stroke="#7b8388"/>' +
        '<rect x="92" y="160" width="42" height="17" fill="#1c2124"/><path d="M97 168h34" stroke="#c8a54a" stroke-width="3" stroke-dasharray="3 4"/>' +
        '<rect x="126" y="195" width="28" height="14" fill="#1c2124"/><rect x="141" y="198" width="7" height="8" fill="#f0efe4"/>' + word(118, 207, 'L', 12, '#7f8783') + word(163, 207, 'H', 12, '#7f8783') +
        word(212, 151, 'HART', 9, '#22292d') +
        head.map((p) => screw(p.x, p.y, 9, p.a)).join('') +
        head.slice(0, 6).map((p) => word(180 + (p.x - 180) * 0.68, 128 + (p.y - 128) * 0.66 + 5, p.label, 11, '#22292d')).join(''),
      pins: head,
      dip: { x: 140, y: 202, at: [-12, -18.5, 31] }, // переключатель аварии H / L
    },
  };
  // ТЭКФЛЕКС: колодка на девять контактов под боковой крышкой, питание и выход 1 — контакты 1 и 3, экран — 2 (РЭ ГРВТ.407629.001, §1.5.15, 2.3.1).
  // Знак у контактов 1 и 3 условный: в тексте РЭ он не назван, есть только на схеме прил. Г.
  const nine = [...Array(9)].map((_, i) => 104 + i * 19);
  specs.tekflex = {
    name: 'Клеммная колодка', view: 'cup5',
    svg: cup + '<path d="M92 78h176v78H92z" fill="#0b0f12" stroke="#39444c"/>' + nine.map((x, i) => screw(x, 118, 6.5) + word(x, 97, i + 1, 12)).join('') + word(104, 146, '+', 17) + word(142, 146, '−', 17) + word(218, 148, 'ТОК 2 · RS-485', 9),
    pins: row([['plus', '+', 'Контакт 1', 'plus', nine[0], -20, 130], ['minus', '−', 'Контакт 3', 'minus', nine[2], -10, 80]], 118, (x) => [x, 2, 16]),
  };

  // LevelTors ADL9 и LevelMag AML9: «+», «−» и земля, питание 24 В DC по двум проводам (схема подключения ТО A9 Systems, 03.2026)
  specs.adl9 = specs.aml9 = {
    name: 'Клеммный отсек', view: 'cup6',
    svg: cup.replace('#4d7fa3', '#e3e5e2').replace('#274a63', '#a9aeab') + '<path d="M108 76h144v84H108z" fill="#0b0f12" stroke="#39444c"/>' + [132, 180, 228].map((x) => screw(x, 118, 12)).join('') + word(132, 96, '+', 20) + word(180, 96, '−', 20) + '<path d="M228 80v8M219 88h18M222 92h12M225 96h6" stroke="#f1f3ee" stroke-width="2"/>' + word(180, 154, '24 В DC', 13),
    pins: row([['plus', '+', '«+» 24 В DC', 'plus', 132, -13, 130], ['minus', '−', '«−» 24 В DC', 'minus', 180, 0, 90]], 118, (x) => [x, 2, 16]),
  };

  // t-mass I 300: питание — клеммы 1 и 2, выход 4–20 мА с HART — 26 и 27 (РЭ BA01993D, с. 37). no — номер клеммы для FlowParts.
  const four = [['p1', '1', 'Клемма 1, питание «+»', 'power', 64, -40], ['p2', '2', 'Клемма 2, питание «−»', 'power', 94, -15], ['plus', '26', 'Клемма 26 «+»', 'plus', 134, 10], ['minus', '27', 'Клемма 27 «−»', 'minus', 164, 40]];
  specs.tmass = {
    name: 'Клеммный отсек', view: 'flow',
    svg: cup + '<path d="M128 44h104v140H128z" fill="#0b0f12" stroke="#39444c"/>' + four.map(([, n, , k, y]) => `<rect x="142" y="${y - 10}" width="30" height="20" rx="2" fill="${k === 'power' ? '#d98a35' : '#e8e2d2'}"/><circle cx="192" cy="${y}" r="7" fill="#c9ced1" stroke="#7d868c"/>` + word(218, y + 4, n, 13)).join(''),
    pins: four.map(([id, label, name, kind, y, dir]) => ({ id, label, no: label, name, kind, x: 192, y, dir })),
  };

  function view({ host, get, move, jack }) {
    const box = document.createElement('div');
    box.id = 'hook';
    box.hidden = true;
    box.setAttribute('aria-label', 'Подключение щупов');
    host.append(box);
    const BAR = 44; // низ сцены отдан гнёздам Trex, клеммы и щупы выше
    let key = '', seen = '', taken = null, drag = null, spots = {};
    const NS = 'http://www.w3.org/2000/svg';
    const btn = (a, cls, html, label) => `<button data-a="${a}" class="${cls}" aria-label="${label}">${html}</button>`;
    function build(st) {
      box.innerHTML =
        (st.flat ? `<svg class="hkFace" viewBox="0 0 360 240" aria-hidden="true">${st.spec.svg}</svg>` : '') +
        '<svg class="hkWires" aria-hidden="true"></svg>' +
        st.spec.pins.map((p) => btn('pin:' + p.id, 'hkPin ' + p.kind, `<b>${p.label}</b>`, p.name)).join('') +
        (st.spec.dip ? btn('dip', 'hkDip', '<b></b>', 'Переключатель аварии') : '') +
        btn('lead:red', 'hkLead red', '', 'Красный щуп') + btn('lead:black', 'hkLead black', '', 'Чёрный щуп') +
        '<div class="hkJack"><span>Гнёзда Trex</span>' + btn('jack:hart', '', 'HART', 'Гнёзда HART') + btn('jack:pwr', '', 'HART + pwr', 'Гнёзда HART + pwr') + '</div>';
    }
    // Где клеммы на экране: в 3D — проекция точки, на схеме — место на рисунке
    function layout(st) {
      const W = box.clientWidth, H = box.clientHeight - BAR, k = Math.min(W / 360, H / 240);
      spots = {};
      for (const p of st.spec.pins) spots[p.id] = st.at?.(p) || [W / 2 + (p.x - 180) * k, H / 2 + (p.y - 120) * k];
      const d = st.spec.dip;
      if (d) spots.dip = st.at?.(d) || [W / 2 + (d.x - 180) * k, H / 2 + (d.y - 120) * k];
      return [W, H + BAR];
    }
    const nearest = (x, y, far = 34) => {
      let best = null, d = far;
      for (const id in spots) {
        if (id === 'dip') continue;
        const q = Math.hypot(spots[id][0] - x, spots[id][1] - y);
        if (q < d) ((d = q), (best = id));
      }
      return best;
    };
    const home = (c, W, H) => [c === 'red' ? W * 0.12 : W * 0.88, H - BAR - 40];
    function clip(c, [x, y], dir, held) {
      const paint = c === 'red' ? ['#d8382e', '#8e1f18'] : ['#2b3237', '#0b0e10'];
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${dir})"${held ? ' class="held"' : ''}><path d="M-3 4a5 5 0 1 0 1-8L15 0" fill="none" stroke="#e7ebed" stroke-width="3.2" stroke-linecap="round"/><path d="M-3 4a5 5 0 1 0 1-8L15 0" fill="none" stroke="#7a8388" stroke-width="1"/><rect x="13" y="-5" width="13" height="10" rx="2" fill="${paint[1]}"/><rect x="24" y="-8" width="34" height="16" rx="6" fill="${paint[0]}" stroke="${paint[1]}" stroke-width="1.5"/><path d="M31-8v16M37-8v16" stroke="${paint[1]}" stroke-width="1.5"/></g>`;
    }
    function draw(st) {
      const [W, H] = layout(st), jx = W / 2, wires = box.querySelector('.hkWires');
      wires.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const plus = spots.plus, minus = spots.minus, bx = W - 96;
      // Внешняя петля: источник 24 В и резистор 250 Ом, как на рис. 3-13 руководства Trex
      const live = st.ext && !st.on, ink = live ? 1 : 0.28,
        loopWire = ([x, y], c, dx, ty) => `<path d="M${x} ${y}C${x + 26} ${y - 4} ${W - dx} ${y - 10} ${W - dx} ${ty}" stroke="${c}" stroke-width="2.6" fill="none"/>`;
      let t = `<g opacity="${ink}">` + loopWire(minus, '#3f86d8', 20, 47) + loopWire(plus, '#e0574c', 82, 47) +
        `<g font-family="Arial" font-size="11.5" font-weight="700" text-anchor="middle"><rect x="${bx}" y="8" width="88" height="40" rx="6" class="hkSrc"/><text x="${bx + 21}" y="24" class="hkTxt">+ 24 В</text><rect x="${bx + 47}" y="14" width="36" height="11" rx="2" fill="none" class="hkRes"/><text x="${bx + 44}" y="42" class="hkTxt">${live ? 'R 250 Ом' : 'отключено'}</text></g></g>`;
      for (const c of ['black', 'red']) {
        const id = st.leads[c], pin = st.spec.pins.find((p) => p.id === id), free = drag?.c === c && drag.moved,
          at = free ? drag.at : pin ? spots[id] : home(c, W, H),
          dir = free || !pin ? (c === 'red' ? 20 : 160) : pin.dir ?? 90,
          a = (dir * Math.PI) / 180, end = [at[0] + 58 * Math.cos(a), at[1] + 58 * Math.sin(a)],
          sx = jx + (c === 'red' ? -9 : 9), bend = Math.max(24, (H - end[1]) * 0.6);
        t += `<path d="M${end[0].toFixed(1)} ${end[1].toFixed(1)}C${(end[0] + 30 * Math.cos(a)).toFixed(1)} ${(end[1] + 30 * Math.sin(a)).toFixed(1)} ${sx} ${(H - BAR + 2 - bend).toFixed(1)} ${sx} ${H - BAR + 2}" fill="none" stroke="${c === 'red' ? '#c8362c' : '#1b2125'}" stroke-width="4" class="hkCord"/>` + clip(c, at, dir, taken === c);
        const b = box.querySelector('.hkLead.' + c), m = [at[0] + 36 * Math.cos(a), at[1] + 36 * Math.sin(a)];
        b.style.transform = `translate(${(m[0] - 24).toFixed(1)}px,${(m[1] - 20).toFixed(1)}px)`;
        b.setAttribute('aria-pressed', taken === c);
        b.classList.toggle('set', !!pin);
      }
      wires.innerHTML = t;
      for (const p of st.spec.pins) {
        const b = box.querySelector(`[data-a="pin:${p.id}"]`), [x, y] = spots[p.id];
        b.style.transform = `translate(${(x - 20).toFixed(1)}px,${(y - 20).toFixed(1)}px)`;
        b.classList.toggle('used', st.leads.red === p.id || st.leads.black === p.id);
      }
      if (spots.dip) {
        const b = box.querySelector('.hkDip');
        b.style.transform = `translate(${(spots.dip[0] - 22).toFixed(1)}px,${(spots.dip[1] - 20).toFixed(1)}px)`;
        b.firstChild.textContent = st.dip;
        b.classList.toggle('low', st.dip === 'L');
      }
      box.classList.toggle('taking', !!taken || !!drag?.moved);
      // Клемма ждёт щуп, пока он не взят, подсказка урока ведёт к щупу
      for (const b of box.querySelectorAll('.hkPin')) b.setAttribute('aria-disabled', !taken);
      for (const j of ['hart', 'pwr']) box.querySelector(`[data-a="jack:${j}"]`).setAttribute('aria-pressed', st.wires === j);
    }
    function update(force) {
      const st = get();
      const show = !!st?.open;
      if (box.hidden === show) {
        box.hidden = !show;
        host.classList.toggle('hooked', show);
        seen = '';
        taken = drag = null;
      }
      if (!show || !box.clientWidth) return;
      if (key !== st.key + !!st.flat) {
        key = st.key + !!st.flat;
        build(st);
        seen = '';
      }
      // Пока сцена переключается на клеммник, точек ещё нет (st.at → null): кнопки встанут по рисунку и подвинутся, когда точки появятся
      const shot = st.at ? st.spec.pins.slice(-2).map((p) => st.at(p)?.map(Math.round)).join() : '',
        now = [box.clientWidth, box.clientHeight, st.leads.red, st.leads.black, st.wires, st.on, st.ext, st.dip, taken, shot].join();
      if (now === seen && !force && !drag?.moved) return;
      seen = now;
      draw(st);
    }
    const put = (c, id) => {
      taken = null;
      drag = null;
      move(c, id);
      update(true);
    };
    // Кнопки работают касанием и с клавиатуры; уроки нажимают их сами
    function press(a, x, y) {
      const st = get();
      if (a.startsWith('jack:')) return (jack(a.slice(5)), update(true));
      if (a.startsWith('lead:')) {
        const c = a.slice(5);
        if (st.leads[c]) return put(c, null);
        taken = taken === c ? null : c;
        return update(true);
      }
      const id = (x !== undefined && nearest(x, y)) || a.slice(4),
        c = taken || ['red', 'black'].find((k) => !st.leads[k]);
      if (c) put(c, id);
    }
    const spot = (e) => {
      const r = box.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    box.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.hkLead');
      if (!b || !e.isPrimary) return;
      drag = { c: b.dataset.a.slice(5), from: spot(e), id: e.pointerId, moved: false };
      b.setPointerCapture?.(e.pointerId);
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const p = spot(e);
      if (!drag.moved && Math.hypot(p[0] - drag.from[0], p[1] - drag.from[1]) < 9) return;
      drag.moved = true;
      drag.at = [p[0], p[1] - 26]; // крючок выше пальца, чтобы его было видно
      update(true);
    });
    let skip = false;
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      skip = true;
      setTimeout(() => (skip = false), 60);
      put(d.c, e.type === 'pointerup' ? nearest(...d.at) : null);
    };
    for (const n of ['pointerup', 'pointercancel']) box.addEventListener(n, drop);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.dataset.a === 'dip') return;
      e.stopPropagation();
      if (!skip) press(b.dataset.a, ...(e.detail ? spot(e) : []));
    });
    return { update, press, get taken() { return taken; } };
  }
  return { specs, check, off, on, steps, view };
})();
if (typeof module !== 'undefined') module.exports = TrexHookup;
