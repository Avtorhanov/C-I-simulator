// «Наряд»: заявки hart и coil от начала до сдачи, неверные пути, замеры, детерминизм.
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../core/naryad/model.js');
const J = require('../core/naryad/jobs.js');

const run = (j, sec) => { for (let i = 0; i < Math.round(sec * 50); i++) j.step(0.02); return j.view; };
// Действие вместе с анимацией: её время идёт, потом UI зовёт after.
const go = (j, id, sec = 1) => { const r = j.do(id); assert.ok(r.ok, id + ': ' + r.msg); if (sec) run(j, sec); j.after(id); return r; };
const until = (j, pred, T = 120) => { for (let t = 0; t < T; t += 0.1) { if (pred(j.view)) return j.view; run(j, 0.1); } assert.fail('не дождались: ' + JSON.stringify(j.view.arm.alarms) + j.view.arm.events.map((e) => e.text).join(' / ')); };
const seen = (j, text) => j.view.arm.events.some((e) => e.text.includes(text));
const burnt = (j) => { const o = j.view.o; return ['sovR', 'sovP'].find((k) => o[k].u === 24 && !o[k].energized); };
const other = (k) => (k === 'sovR' ? 'sovP' : 'sovR');
const seedFor = (k) => { for (let s = 0; s < 50; s++) if (burnt(M.create('coil', { seed: s })) === k) return s; assert.fail(k); };
const ids = (a) => a.map((x) => x.id);
const openCover = (j) => { for (let n = 0; n < 4; n++) go(j, 'pos.screw.' + n, 0.2); go(j, 'pos.cover.off', 0.5); };
const closeCover = (j) => { go(j, 'pos.cover.on', 0.5); for (let n = 0; n < 4; n++) go(j, 'pos.screw.' + n, 0.2); };
function changeCoil(j, k) {
  go(j, k + '.coil.check', 2);
  assert.equal(j.measure(k + '.old', 'ohm').text, 'OL');
  assert.equal(j.measure(k + '.new', 'ohm').text, '169,4 Ом');
  go(j, k + '.coil.fit', 2);
}

// Сгоревший предохранитель: сообщить, 5 с, питание вернулось.
function refuse5(j, c) {
  assert.equal(j.view.fuse[c], 'blown');
  assert.deepEqual(ids(j.actions('fuse')), ['fuse.report']);
  run(j, 8); assert.equal(j.view.fuse[c], 'blown', 'сам не меняется');
  go(j, 'fuse.report', 0); assert.equal(j.view.fuse[c], 'wait'); assert.deepEqual(j.actions('fuse'), []);
  run(j, 4.9); assert.equal(j.view.fuse[c], 'wait');
  run(j, 0.2); assert.equal(j.view.fuse[c], 'ok');
}
// Соленоид собран: просим команду, клапан не отвечает, предохранитель меняют, АСУ ТП сама даёт ход.
function testAndFuse(j, k) {
  assert.equal(j.view.fuse[k], 'out'); assert.equal(j.view.test, 'ask'); assert.deepEqual(j.actions('fuse'), []);
  assert.deepEqual(ids(j.actions('test')), ['test.ask']); go(j, 'test.ask', 0); assert.deepEqual(j.actions('test'), []);
  let v = run(j, M.TEST_T - 0.2); assert.equal(v.test, 'run'); assert.deepEqual(j.actions('fuse'), []);
  v = run(j, 0.4); assert.equal(v.test, 'fail'); assert.ok(v.o.deg === 0 && v.o[k].u === 0 && seen(j, 'Клапан не отвечает на команду'));
  refuse5(j, k); assert.equal(j.view.arm.cmdOpen, true);
}
// Соленоид: 24 В остаётся, катушка снята, замерена, заменена, только потом речь о предохранителе.
function burnAndFix(j, k) {
  j.measure(k + '.term', 'ohm'); assert.equal(j.view.fuse[k], 'coil'); assert.deepEqual(j.actions('fuse'), []);
  assert.equal(j.measure(k + '.term', 'V').text, '24,0 В');
  const v = run(j, 15); assert.ok(v.cfg[k].coilBurnt && !v.o[k].energized && v.arm.di.closed && !v.fixed);
  assert.equal(j.measure(k + '.term', 'V').text, '24,0 В'); j.measure(k + '.term', 'ohm'); assert.equal(j.view.fuse[k], 'coil');
  changeCoil(j, k); testAndFuse(j, k);
}

test('тексты заявок: две заявки, симптом есть, причина не названа', () => {
  assert.deepEqual(J.list.map((x) => x.id), ['hart', 'coil']);
  for (const x of J.list) {
    for (const f of ['no', 'tag', 'from', 'ad', 'title', 'joke', 'brief']) assert.ok(x[f].length > 2, x.id + f);
    assert.equal(typeof x.urgent, 'boolean');
    assert.ok(!/катуш|соленоид|SOV|адрес|HART|обмотк|сгоре/i.test([x.ad, x.title, x.joke, x.brief].join(' ')), x.id);
    assert.ok(x.ad.length < 40 && x.joke.length < 160);
  }
  assert.deepEqual(J.done(), {});
  const mem = {}; global.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  try {
    assert.equal(J.save('hart', { ok: false, time: 5, remarks: [] }), false); assert.deepEqual(J.done(), {});
    assert.ok(J.save('hart', { ok: true, time: 61.4, remarks: ['a', 'b'] }));
    assert.equal(J.done().hart.time, 61); assert.equal(J.done().hart.remarks, 2); assert.match(J.done().hart.date, /^\d\d\.\d\d\.\d{4}$/);
    mem['cis.naryad'] = '{порча'; assert.deepEqual(J.done(), {});
  } finally { delete global.localStorage; }
});

test('hart: клапан исправен и работает от дискретной команды, связи и программ нет', () => {
  const j = M.create('hart', { seed: 4 }); let v = run(j, 20);
  assert.ok(j.address >= 1 && j.address <= 15);
  assert.equal(v.arm.link, 'none'); assert.equal(v.arm.pv, null); assert.equal(v.arm.pollAddress, 0);
  assert.deepEqual(v.arm.alarms, ['HART: нет ответа']);
  assert.ok(v.o.diOpen && v.o.i === 20 && v.o.sovR.pass && v.o.sovP.pass && v.o.pSup > 4.3);
  assert.ok(!ids(j.actions('arm')).includes('arm.steps') && !ids(j.actions('arm')).includes('arm.pst'));
  const r = j.do('arm.steps'); assert.equal(r.ok, false); assert.equal(r.msg, 'Нет ответа прибора по HART');
  go(j, 'arm.close', 0); v = run(j, 12); assert.ok(v.arm.di.closed && v.o.deg === 0);
  go(j, 'arm.open', 0); v = run(j, 12); assert.ok(v.arm.di.open); assert.equal(v.arm.link, 'none');
  go(j, 'arm.poll', 0); run(j, 1); assert.ok(seen(j, 'Опрос адреса 00: нет ответа'));
  assert.equal(j.finish().ok, false); assert.equal(j.done, false);
});

test('hart: от начала до сдачи без замечаний, пороги 4/8/12/16/20 мА, затем PST 15 %', () => {
  const j = M.create('hart', { seed: 4 }); run(j, 3);
  openCover(j);
  assert.deepEqual(j.view.screws, [true, true, true, true]); assert.equal(j.view.open.cover, true);
  assert.ok(go(j, 'pos.panel', 0).ok);
  j.setPanel({ address: 0, target: (mA) => (mA - 4) / 16 });
  let v = until(j, (x) => x.arm.link === 'ok', 6);
  assert.ok(seen(j, 'Связь восстановлена')); assert.ok(v.arm.pv > 99); assert.equal(v.done, false);
  closeCover(j);
  const got = [], names = [];
  until(j, (x) => {
    const p = x.arm.program;
    if (p && names.at(-1) !== p.name) names.push(p.name);
    if (p && p.name === 'steps' && p.phase === 'hold' && got.at(-1)?.[0] !== p.target) { got.push([p.target, x.o.i]); assert.ok(Math.abs(x.o.a * 100 - p.target) < 1.6, p.target + '/' + x.o.a); }
    return x.done;
  });
  assert.deepEqual(got.map((x) => x[0]), [0, 25, 50, 75, 100]);
  got.forEach((x, i) => assert.ok(Math.abs(x[1] - (4 + 4 * i)) < 1e-9, x[1]));
  assert.deepEqual(names, ['steps', 'pst']);
  assert.ok(seen(j, 'PST 15 % пройден'));
  v = j.view; assert.ok(v.fixed && v.arm.di.open); assert.deepEqual(v.arm.alarms, []); assert.deepEqual(v.remarks, []);
  const r = j.finish();
  assert.ok(r.ok); assert.deepEqual(r.remarks, []); assert.equal(r.time, j.view.t); assert.ok(r.steps.some((x) => x.text === 'HARTADD: 00'));
  assert.equal(j.view.closed, true); assert.deepEqual(j.actions('arm'), []); assert.equal(j.finish(), r, 'повторная сдача возвращает тот же отчёт');
});

test('hart: адрес 03 вместо 00 связи не даёт; слом адреса после ремонта снимает готовность', () => {
  const j = M.create('hart', { seed: 4 }); openCover(j);
  j.setPanel({ address: 3 }); run(j, 30); assert.equal(j.view.arm.link, 'none'); assert.equal(j.view.fixed, false);
  j.setPanel({ address: 0 }); until(j, (v) => v.done);
  j.setPanel({ address: 7 });
  let v = until(j, (x) => x.arm.link === 'none', 8);
  assert.equal(v.arm.pv, null); assert.ok(!v.fixed && !v.done); assert.equal(j.report().ok, false); assert.deepEqual(j.report().remarks, []);
  j.setPanel({ address: 0 }); until(j, (x) => x.arm.link === 'ok', 8); assert.equal(j.view.done, false, 'нужна новая проверка');
  until(j, (x) => x.done);
});

test('hart: потеря связи во время порогов прерывает программу и возвращает 20 мА', () => {
  const j = M.create('hart', { seed: 4 }); j.setPanel({ address: 0 });
  until(j, (v) => v.arm.program?.target === 50); j.setPanel({ address: 9 });
  const v = until(j, (x) => x.arm.link === 'none', 8);
  assert.equal(v.arm.program, null); assert.ok(seen(j, 'Пороги прерваны')); assert.equal(run(j, 0.1).o.i, 20);
});

test('hart: инверсия входа и SPAN честно не проходят пороги, причина не названа', () => {
  for (const [bad, sp] of [[(i) => 1 - (i - 4) / 16, 0], [(i) => 0.5 * (i - 4) / 16, 25]]) {
    const j = M.create('hart', { seed: 4 }); j.setPanel({ address: 0, target: bad });
    if (sp === 0) { until(j, (v) => v.o.diClosed, 20); assert.equal(j.view.fixed, true, 'отказ заявки устранён, проверка нет'); }
    else { j.setPanel({ target: null }); until(j, (v) => v.arm.program); j.setPanel({ target: bad }); }
    until(j, (v) => v.arm.alarms.includes('Пороги не пройдены'));
    assert.ok(seen(j, 'Отклонение задание/факт: ' + sp + ' %')); assert.equal(j.view.done, false);
    assert.ok(!j.view.arm.events.some((e) => /INPUT|SPAN|инверс/i.test(e.text)));
    run(j, 40); assert.equal(j.view.arm.program, null, 'сам АРМ не повторяет');
    j.setPanel({ target: null }); go(j, 'arm.steps', 0); until(j, (v) => v.done);
  }
});

test('настройки изменены после проверки: сдача закрыта, возврат настроек её открывает', () => {
  const j = M.create('hart', { seed: 4 }); j.setPanel({ address: 0 }); until(j, (v) => v.done);
  j.setPanel({ target: (i) => 0.9 * (i - 4) / 16 });
  assert.equal(j.view.done, false); assert.ok(j.view.arm.alarms.includes('Настройки прибора изменены после проверки'));
  j.setPanel({ target: null }); assert.equal(j.view.done, true);
});

test('coil: АРМ видит «не открылся» и отклонение, на клеммах 24 В, обе стороны встречаются по seed', () => {
  const sides = new Set();
  for (let s = 0; s < 20; s++) sides.add(burnt(M.create('coil', { seed: s })));
  assert.deepEqual([...sides].sort(), ['sovP', 'sovR']);
  for (const k of ['sovR', 'sovP']) {
    const j = M.create('coil', { seed: seedFor(k) }), v = run(j, 5);
    assert.ok(v.arm.alarms.includes('Клапан не открылся за 15 с')); assert.ok(v.arm.alarms.includes('Отклонение задание/факт'));
    assert.equal(v.arm.link, 'ok'); assert.equal(v.arm.pv, 0); assert.ok(v.arm.di.closed && v.arm.cmdOpen && !v.arm.paz);
    assert.ok(v.o.pPos > 4, 'позиционер выдаёт давление'); assert.ok(v.o.pSig < 0.05);
    assert.equal(v.o.pMid > 4, k === 'sovP', 'давление между SOV показывает, какой из них не пропускает');
    assert.ok(!/SOV|катуш/i.test(v.arm.alarms.join() + v.arm.events.map((e) => e.text).join()));
  }
});

for (const k of ['sovR', 'sovP']) {
  test(`coil, ${k}: от начала до сдачи по стоящей команде`, () => {
    const j = M.create('coil', { seed: seedFor(k) }); run(j, 2);
    const N = k === 'sovR' ? 'SOV РСУ' : 'SOV ПАЗ';
    go(j, k + '.box.open'); assert.equal(j.measure(k + '.term', 'V').text, '24,0 В');
    const live = j.measure(k + '.term', 'ohm'); assert.ok(live.ol && live.value === null);
    go(j, k + '.box.close');
    changeCoil(j, k); testAndFuse(j, k);
    assert.equal(j.view.coil[k].stage, 'new');
    let v = until(j, (x) => x.arm.di.open, 12); assert.ok(v.fixed && !v.done);
    assert.equal(j.finish().ok, false, 'до порогов и PST сдать нельзя'); assert.equal(j.view.closed, false);
    v = until(j, (x) => x.done);
    const r = j.finish(); assert.ok(r.ok);
    assert.equal(r.remarks.length, 1); assert.ok(r.remarks[0].includes('Сопротивление измеряли в цепи под напряжением'));
    assert.deepEqual(r.measures.map((m) => m.text), ['Клеммы ' + N + ': 24,0 В', 'Клеммы ' + N + ': OL', 'Снятая катушка ' + N + ': OL', 'Новая катушка ' + N + ': 169,4 Ом']);
  });

  test(`coil, ${k}: питание снято с АРМ, диагноз по клеммам, новая команда — без замечаний`, () => {
    const j = M.create('coil', { seed: seedFor(k) }); run(j, 2);
    go(j, k === 'sovR' ? 'arm.close' : 'arm.trip', 0); run(j, 1);
    go(j, k + '.box.open');
    assert.equal(j.measure(k + '.term', 'V').value, 0); assert.equal(j.measure(k + '.term', 'ohm').text, 'OL');
    go(j, k + '.box.close');
    changeCoil(j, k); assert.equal(j.view.test, 'ask');
    if (k === 'sovP') { go(j, 'arm.reset', 0); run(j, 12); assert.ok(j.view.arm.di.closed && !j.view.arm.cmdOpen, 'после сброса ПАЗ закрыт'); }
    else { run(j, 12); assert.ok(j.view.arm.di.closed); }
    assert.equal(j.view.arm.program, null);
    go(j, 'arm.open', 0); run(j, 7); refuse5(j, k); until(j, (v) => v.done);
    assert.ok(seen(j, 'ОТКР: клапан открыт'));
    const r = j.finish(); assert.ok(r.ok);
    assert.deepEqual(r.remarks, []);
  });

  test(`coil, ${k}: заменена не та катушка — клапан стоит, в отчёте замечание`, () => {
    const j = M.create('coil', { seed: seedFor(k) }), x = other(k);
    go(j, x + '.coil.check'); assert.equal(j.measure(x + '.old', 'ohm').text, '169,4 Ом'); j.measure(x + '.new', 'ohm'); go(j, x + '.coil.fit');
    let v = run(j, 40); assert.ok(v.arm.di.closed && !v.fixed && v.arm.alarms.includes('Клапан не открылся за 15 с'));
    assert.deepEqual(v.remarks, []); assert.deepEqual(j.report().remarks, [], 'до сдачи замечаний не видно');
    go(j, 'test.ask', 0); run(j, 7); assert.equal(j.view.test, 'fail'); assert.deepEqual(j.actions('fuse'), [], 'цепь этой катушки цела');
    changeCoil(j, k); testAndFuse(j, k); until(j, (y) => y.done);
    const r = j.finish(); assert.equal(r.remarks.length, 1); assert.match(r.remarks[0], /заменена исправная катушка/);
  });
}

test('катушка без замеров: работает, замеры отмечены в отчёте; снятая остаётся доступной для замера', () => {
  const k = 'sovR', j = M.create('coil', { seed: seedFor(k) });
  go(j, k + '.coil.check');
  assert.deepEqual(ids(j.points(k)), [k + '.old', k + '.new']); assert.deepEqual(ids(j.actions(k, 'coil')), [k + '.coil.fit', k + '.coil.back']);
  go(j, k + '.coil.fit'); assert.deepEqual(ids(j.points(k)), [k + '.old']);
  testAndFuse(j, k); until(j, (v) => v.done);
  const r = j.finish(); assert.equal(r.remarks.length, 2); assert.match(r.remarks[0], /замером не подтверждён/); assert.match(r.remarks[1], /без замера сопротивления/);
});

test('снятая исправная катушка обесточивает SOV: открытый клапан закрывается', () => {
  for (const k of ['sovR', 'sovP']) {
    const j = M.create('hart', { seed: 2 }); go(j, k + '.coil.check');
    let v = run(j, 12); assert.equal(v.o[k].pass, false); assert.equal(v.o.deg, 0); assert.equal(v.o[k].u, 0);
    assert.ok(seen(j, 'ОТКР пропал без команды'));
    go(j, k + '.coil.fit'); v = run(j, 12); assert.ok(v.arm.di.open);
    j.setPanel({ address: 0 }); until(j, (x) => x.done);
    const m = j.finish().remarks; assert.ok(m.some((x) => x.includes('закрылся без команды'))); assert.ok(m.some((x) => x.includes('исправная катушка')));
  }
});

test('воздух: вентиль закрыт — давления нет, клапан закрыт, пороги не проходят; открыт — проходят', () => {
  const j = M.create('hart', { seed: 2 }); go(j, 'air.toggle', 1);
  let v = run(j, 12); assert.equal(v.air, 0); assert.equal(v.o.pSup, 0); assert.ok(v.arm.di.closed);
  assert.ok(!v.arm.alarms.some((x) => /возд|давлен/i.test(x)), 'АРМ давления воздуха не видит');
  j.setPanel({ address: 0 }); until(j, (x) => x.arm.alarms.includes('Пороги не пройдены'));
  go(j, 'air.toggle', 1); v = run(j, 12); assert.equal(v.air, 1); assert.ok(v.arm.di.open);
  go(j, 'arm.steps', 0); until(j, (x) => x.done);
  assert.ok(j.finish().remarks.some((x) => x.startsWith('Воздух КИП перекрыт')));
});

test('сдача с открытыми крышками и закрытым вентилем: наряд принят, всё перечислено', () => {
  const j = M.create('hart', { seed: 2 }); openCover(j); go(j, 'bkv.open'); go(j, 'arm.close', 0); run(j, 10); go(j, 'sovR.box.open'); go(j, 'arm.open', 0);
  j.setPanel({ address: 0 }); until(j, (v) => v.done);
  go(j, 'arm.close', 0); run(j, 10); go(j, 'air.toggle');
  const r = j.finish(); assert.ok(r.ok);
  assert.deepEqual(r.remarks, ['Коробка SOV РСУ оставлена открытой.', 'Крышка БКВ оставлена открытой.', 'Крышка позиционера не установлена.', 'Коренной вентиль КИП оставлен закрытым.']);
  const q = M.create('hart', { seed: 2 }); openCover(q); q.setPanel({ address: 0 }); go(q, 'pos.cover.on'); go(q, 'pos.screw.1'); until(q, (v) => v.done);
  assert.deepEqual(q.finish().remarks, ['Крышка позиционера закреплена винтами не полностью: 1 из 4.']);
});

test('ПАЗ с АРМ: закрывает, «Открыть» не принимается, после сброса закрыт до команды', () => {
  const j = M.create('hart', { seed: 2 }); go(j, 'arm.trip', 0);
  assert.equal(j.view.arm.paz, true); assert.equal(j.do('arm.open').msg, 'ПАЗ не сброшена');
  let v = run(j, 10); assert.ok(v.arm.di.closed && v.arm.alarms.includes('ПАЗ сработала')); assert.equal(v.o.sovP.u, 0);
  go(j, 'arm.reset', 0); assert.equal(j.view.arm.cmdOpen, false); v = run(j, 20); assert.ok(v.arm.di.closed); assert.equal(v.o.sovP.u, 24);
  go(j, 'arm.open', 0); assert.ok(run(j, 10).arm.di.open);
});

test('точки замера — только при открытых крышках; значения из состояния модели', () => {
  const j = M.create('hart', { seed: 2 });
  for (const n of ['sovR', 'sovP', 'pos', 'bkv', 'air', 'fr', 'booster', 'act', 'valve']) assert.deepEqual(j.points(n), [], n);
  for (const p of ['sovR.term', 'sovR.old', 'sovR.new', 'pos.loop', 'bkv.1']) assert.equal(j.measure(p, 'V').text, '—');
  assert.equal(j.do('bkv.open').ok, true); assert.deepEqual(j.points('bkv'), [], 'крышка ещё в руках'); j.after('bkv.open');
  assert.deepEqual(ids(j.points('bkv')), ['bkv.1', 'bkv.2', 'bkv.3']);
  assert.equal(j.measure('bkv.1', 'mA').text, '3,00 мА'); assert.equal(j.measure('bkv.2', 'mA').text, '1,00 мА'); assert.equal(j.measure('bkv.2', 'V').text, '7,2 В');
  openCover(j); assert.deepEqual(ids(j.points('pos')), ['pos.loop']);
  assert.equal(j.measure('pos.loop', 'mA').text, '20,00 мА'); assert.equal(j.measure('pos.loop', 'V').text, '7,8 В');
  go(j, 'arm.close', 0); run(j, 10);
  assert.equal(j.measure('pos.loop', 'mA').value, 4); assert.equal(j.measure('bkv.1', 'mA').value, 1);
  go(j, 'sovR.box.open'); assert.equal(j.measure('sovR.term', 'V').value, 0); assert.equal(j.measure('sovR.term', 'ohm').text, '169,4 Ом');
  assert.equal(j.measure('sovR.term', 'mA').text, '—'); assert.equal(j.measure('sovR.term', undefined).text, '—');
  assert.ok(Math.abs(M.COIL_OHM - 24 * 24 / 3.4) < 1e-9);
  closeCover(j); assert.deepEqual(j.points('pos'), []);
});

for (const id of ['hart', 'coil']) for (const k of ['sovR', 'sovP']) {
  test(`омметр под напряжением, ${id}, ${k}: сгорает катушка, 24 В есть, предохранитель после сборки и команды`, () => {
    const seed = id === 'coil' ? seedFor(other(k)) : 2, j = M.create(id, { seed }); run(j, 2);
    go(j, k + '.box.open'); j.measure(k + '.term', 'V'); assert.equal(j.view.fuse[k], 'ok');
    burnAndFix(j, k);
    if (id === 'coil') { changeCoil(j, other(k)); testAndFuse(j, other(k)); } else j.setPanel({ address: 0 });
    v = until(j, (x) => x.done); assert.ok(v.arm.di.open);
    const r = j.finish(); assert.ok(r.ok); assert.ok(r.remarks.some((x) => /предохранитель.* и исправная катушка/.test(x)));
  });
}

test('омметр во входе позиционера: ток и связь пропали, после замены всё возвращается', () => {
  const j = M.create('hart', { seed: 2 }); j.setPanel({ address: 0 }); until(j, (v) => v.done);
  openCover(j); j.measure('pos.loop', 'ohm');
  assert.equal(j.measure('pos.loop', 'mA').value, 0); assert.equal(j.measure('pos.loop', 'V').value, 0); assert.equal(j.panelInput().mA, 0);
  let v = run(j, 10); assert.ok(!v.ready && v.arm.link === 'none' && v.arm.di.closed); assert.equal(j.finish().ok, false);
  refuse5(j, 'pos'); assert.equal(j.measure('pos.loop', 'mA').value, 20);
  until(j, (x) => x.done); const r = j.finish(); assert.ok(r.ok && r.remarks.some((x) => /Сгорел предохранитель/.test(x) && !/катушка/.test(x)));
});

test('омметр в цепи БКВ: клапан открыт, АРМ не видит концевиков до замены', () => {
  const j = M.create('hart', { seed: 2 }); j.setPanel({ address: 0 }); until(j, (v) => v.done);
  go(j, 'bkv.open'); j.measure('bkv.2', 'ohm');
  assert.equal(j.measure('bkv.1', 'V').value, 0);
  const v = run(j, 5); assert.ok(v.o.a > 0.99 && !v.arm.di.open && !v.arm.di.closed && !v.ready && v.arm.alarms.includes('БКВ: нет сигнала датчиков'));
  refuse5(j, 'bkv'); until(j, (x) => x.done); assert.ok(j.finish().ok);
});

test('сожжённую катушку заменили без замера: питания нет, пока не сменят предохранитель', () => {
  const j = M.create('hart', { seed: 2 }), k = 'sovR'; go(j, k + '.box.open'); j.measure(k + '.term', 'ohm');
  go(j, k + '.coil.check', 2); go(j, k + '.coil.fit', 2);
  let v = run(j, 15); assert.equal(v.o[k].u, 0); assert.ok(v.arm.di.closed);
  testAndFuse(j, k); v = run(j, 12); assert.ok(v.o[k].energized && v.arm.di.open);
});

test('омметр без напряжения предохранитель не трогает', () => {
  const j = M.create('hart', { seed: 2 }); go(j, 'arm.close', 0); go(j, 'arm.trip', 0); run(j, 5);
  for (const k of ['sovR', 'sovP']) { go(j, k + '.box.open'); assert.equal(j.measure(k + '.term', 'ohm').text, '169,4 Ом'); assert.equal(j.view.fuse[k], 'ok'); }
});

test('действия по месту касания: катушку проверяют, снятую меняют или возвращают, соленоид целиком не меняют', () => {
  for (const id of ['hart', 'coil']) for (const k of ['sovR', 'sovP']) {
    const j = M.create(id, { seed: 2 });
    assert.deepEqual(j.actions(k, 'coil'), [{ id: k + '.coil.check', label: 'Проверить катушку' }]);
    assert.deepEqual(j.actions(k, 'body'), []); assert.equal(j.do(k + '.swap').ok, false);
    assert.deepEqual(ids(j.actions(k, 'head')), [k + '.box.open']);
    for (const n of ['fr', 'booster', 'act', 'valve']) assert.deepEqual(j.actions(n, 'body'), []);
    go(j, k + '.coil.check');
    assert.deepEqual(j.actions(k, 'coil').map((a) => a.label), ['Заменить катушку', 'Вернуть на место']);
  }
});

test('позиционер: крышка снимается после четырёх винтов, меню — под крышкой, винты без крышки не вернуть', () => {
  const j = M.create('hart', { seed: 2 });
  assert.equal(j.do('pos.cover.off').ok, false); assert.equal(j.do('pos.panel').ok, false); assert.deepEqual(j.actions('pos', 'cover'), []);
  assert.equal(j.do('pos.screw.0').anim, 'screw.out.0'); assert.deepEqual(j.actions('pos', 'screw0'), []); assert.equal(j.do('pos.screw.1').anim, 'screw.out.1');
  assert.equal(j.view.screws[0], false, 'винт вышел, когда кончилась анимация'); j.after('pos.screw.0'); j.after('pos.screw.1');
  go(j, 'pos.screw.0'); assert.equal(j.view.screws[0], false); go(j, 'pos.screw.0');
  for (const n of [2, 3]) go(j, 'pos.screw.' + n);
  assert.deepEqual(ids(j.actions('pos', 'cover')), ['pos.cover.off']); go(j, 'pos.cover.off');
  assert.deepEqual(j.actions('pos', 'screw1'), []); assert.deepEqual(ids(j.actions('pos', 'lcd')), ['pos.panel']);
  assert.equal(j.after('pos.cover.off'), false, 'лишний after ничего не меняет');
  const i = j.panelInput(); assert.ok(i.x > 0.99 && i.mA === 20 && i.supply > 4 && i.t === j.view.t);
});

test('детерминизм: один seed и любой шаг кадра дают одну историю', () => {
  const play = (dt) => {
    const j = M.create('coil', { seed: 7 }), k = burnt(j), adv = (sec) => { for (let n = Math.round(sec / dt); n > 0; n--) j.step(dt); };
    adv(1); j.do(k + '.coil.check'); adv(1); j.after(k + '.coil.check'); j.do(k + '.coil.fit'); adv(1); j.after(k + '.coil.fit'); adv(60);
    const { o, arm, t } = j.view; return JSON.stringify([t, o.a, o.pAct, arm]);
  };
  assert.equal(play(0.02), play(0.02)); assert.equal(play(0.02), play(0.05));
});

test('RESET без автонастройки: в отчёте замечание', () => {
  const j = M.create('hart', { seed: 3 }); run(j, 1);
  j.setPanel({ address: 0, needTune: true });
  until(j, (x) => x.done);
  assert.ok(j.report().remarks.some((x) => /RESET/.test(x)));
  j.setPanel({ needTune: false });
  assert.ok(!j.report().remarks.some((x) => /RESET/.test(x)));
});

test('coil: команда снята во время проверки — просьбу повторяют; без проверки предохранитель не всплывает', () => {
  const k = 'sovR', j = M.create('coil', { seed: seedFor(k) }); assert.equal(j.view.test, null); assert.deepEqual(j.actions('test'), []);
  changeCoil(j, k); run(j, 30); assert.equal(j.view.test, 'ask'); assert.equal(j.view.fuse[k], 'out');
  go(j, 'test.ask', 1); go(j, 'arm.trip', 10); assert.equal(j.view.test, 'ask'); assert.deepEqual(j.actions('test'), [], 'при сработавшей ПАЗ команду не дают');
  go(j, 'arm.reset', 1); testAndFuse(j, k); until(j, (v) => v.done);
  assert.deepEqual(j.finish().remarks, []);
});

test('hart: чинит только адрес 00, замена катушек связь не возвращает', () => {
  const j = M.create('hart', { seed: 2 });
  for (const k of ['sovR', 'sovP']) { go(j, k + '.coil.check'); go(j, k + '.coil.fit'); run(j, 5); }
  const v = run(j, 40); assert.ok(v.arm.di.open && v.arm.link === 'none' && !v.fixed && v.test === null);
  j.setPanel({ address: 0 }); until(j, (x) => x.done);
});

test('hart: сначала всё цело; сожгли катушку и предохранитель замером, заменили — связи всё равно нет до адреса 00', () => {
  for (const k of ['sovR', 'sovP']) {
    const j = M.create('hart', { seed: 2 }); let v = run(j, 2);
    assert.ok(Object.values(v.fuse).every((x) => x === 'ok') && !v.cfg.sovR.coilBurnt && !v.cfg.sovP.coilBurnt && v.arm.di.open);
    go(j, k + '.box.open'); burnAndFix(j, k);
    v = run(j, 40); assert.ok(v.arm.di.open && Object.values(v.fuse).every((x) => x === 'ok') && v.test === null);
    assert.ok(v.arm.link === 'none' && !v.fixed && !v.done && !v.arm.program); assert.equal(j.finish().ok, false);
    j.setPanel({ address: 0 }); until(j, (x) => x.done); assert.ok(j.finish().ok);
  }
});

test('проверка исправной катушки: замер 169,4 Ом, вернули на место, клапан снова открыт, лишней замены в отчёте нет', () => {
  for (const k of ['sovR', 'sovP']) {
    const j = M.create('hart', { seed: 2 }); run(j, 2); go(j, k + '.coil.check');
    assert.equal(j.measure(k + '.old', 'ohm').text, '169,4 Ом'); go(j, k + '.coil.back');
    assert.equal(j.view.coil[k].stage, 'in'); assert.deepEqual(j.points(k), []); assert.deepEqual(ids(j.actions(k, 'coil')), [k + '.coil.check']);
    const v = run(j, 12); assert.ok(v.arm.di.open && v.test === null);
    j.setPanel({ address: 0 }); until(j, (x) => x.done);
    assert.ok(!j.finish().remarks.some((x) => /заменена исправная/.test(x)));
  }
});

test('сгоревшую катушку вернули: на клеммах 24 В, клапан не отвечает, замена после этого проходит', () => {
  for (const id of ['hart', 'coil']) for (const k of ['sovR', 'sovP']) {
    const j = M.create(id, { seed: id === 'coil' ? seedFor(k) : 2 }); run(j, 2); go(j, k + '.box.open');
    if (id === 'hart') j.measure(k + '.term', 'ohm');
    go(j, k + '.coil.check'); assert.equal(j.measure(k + '.old', 'ohm').text, 'OL'); go(j, k + '.coil.back'); run(j, 0.1);
    assert.equal(j.measure(k + '.term', 'V').text, '24,0 В'); assert.equal(j.view.test, 'ask');
    go(j, 'test.ask', 0); const v = run(j, 7); assert.equal(v.test, 'fail'); assert.ok(v.arm.di.closed); assert.deepEqual(j.actions('fuse'), []);
    changeCoil(j, k); testAndFuse(j, k); j.setPanel({ address: 0 }); until(j, (x) => x.done); assert.ok(j.finish().ok);
  }
});

test('новую катушку тоже можно проверить и вернуть', () => {
  const k = 'sovR', j = M.create('coil', { seed: seedFor(k) }); changeCoil(j, k); testAndFuse(j, k); until(j, (v) => v.done);
  go(j, k + '.coil.check'); assert.equal(j.measure(k + '.old', 'ohm').text, '169,4 Ом'); go(j, k + '.coil.back');
  go(j, 'test.ask', 0); until(j, (v) => v.done); assert.ok(j.finish().ok);
});
