// Адаптер 31-XZV-700 для 3D/2D-стенда: команды, практика, неисправности, угловой клапан.
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../core/komoto/esd.js');
const run = (s, sec) => { for (let i = 0; i < Math.round(sec * 100); i++) B.step(s, 0.01); return B.observe(s); };

test('исходно закрыт, ЗАКР = 1, 15 неисправностей с описанием', () => {
  const s = B.initial(), o = B.observe(s);
  assert.equal(o.value, 0); assert.ok(o.shut && !o.open);
  assert.equal(Object.keys(B.FI).length, 15);
  for (const k of Object.keys(B.FI)) {
    assert.ok(B.FAULTS[k], k);
    for (const f of ['sym', 'cause', 'chk', 'fix']) assert.ok(B.FI[k][f].length > 0, k + f);
  }
});

test('практика проходит по состоянию модели: открыть, PST, ПАЗ, закрыть и снять ПАЗ', () => {
  const s = B.initial(); s.task = 0;
  B.command(s, 'cmd', 1); run(s, 12); assert.equal(s.task, 1);
  B.command(s, 'pst'); run(s, 15); assert.equal(s.task, 2);
  B.command(s, 'paz', true); run(s, 10); assert.equal(s.task, 3);
  B.command(s, 'paz', false); run(s, 3); assert.equal(s.task, 4);
  assert.equal(B.observe(s).value, 0);
  assert.equal(s.history.at(-1).length, 6);
});

test('неисправность включается без скачка угла и времени, пауза замораживает', () => {
  const s = B.initial(); B.command(s, 'cmd', 1); run(s, 10);
  const t = s.t, a = s.x;
  B.setFault(s, 'springBroken'); assert.equal(s.t, t); assert.equal(s.x, a);
  B.command(s, 'paz', true); run(s, 10);
  assert.ok(B.observe(s).value > 80, 'сломаны пружины: не закрывается');
  s.paused = true; const t2 = s.t; run(s, 2); assert.equal(s.t, t2);
  s.paused = false; B.setFault(s, 'ok'); run(s, 10); assert.ok(B.observe(s).shut);
});

test('сценарии ссылаются на существующие узлы и команды', () => {
  const nodes = new Set(Object.keys(B.HELP).filter((k) => k !== 'general'));
  for (const q of B.SEQS) for (const st of q.steps) {
    assert.ok(nodes.has(st.f), st.f);
    if (st.a) assert.ok(['cmd', 'paz', 'pst'].includes(st.a[0]));
  }
  const s = B.initial(); B.prepare(s, 'open'); assert.ok(B.observe(s).open);
  B.prepare(s, 'closed'); assert.ok(B.observe(s).shut);
});

test('угловой клапан НО: пилот 4,5 бар закрывает, сброс открывает, без воздуха не закрывается', () => {
  const s = B.initial(); assert.equal(s.angle.x, 1);
  s.angle.pilot = true; run(s, 1); assert.equal(s.angle.x, 0);
  s.angle.pilot = false; run(s, 1); assert.equal(s.angle.x, 1);
  B.setFault(s, 'noAir'); s.angle.pilot = true; run(s, 1); assert.equal(s.angle.x, 1);
  const A = { pilot: true, p: 0, x: 1 };
  for (let i = 0; i < 300; i++) B.angleStep(A, 1.6, 0.01);
  assert.ok(A.x > 0.4 && A.x < 0.6, 'пилот ниже 2 бар закрывает не полностью');
});

test('NAMUR: ОТКР при 90° — ток не более 1 мА, ЗАКР свободен — не менее 3 мА', () => {
  const s = B.initial(); B.command(s, 'cmd', 1); const o = run(s, 12).o;
  assert.ok(o.sensors[1].i <= 1 && o.sensors[0].i >= 3);
});

test('сброс ПАЗ на стенде: кнопка команды переходит в «Закрыть», повторное «Открыть» открывает', () => {
  const s = B.initial(); B.command(s, 'cmd', 1); run(s, 10);
  B.command(s, 'paz', true); run(s, 10); assert.equal(s.input, 1, 'срабатывание команду не снимает');
  B.command(s, 'paz', false); assert.equal(s.input, 0);
  let o = run(s, 10); assert.ok(o.shut && !o.o.cmdOpen && o.o.i === 4);
  B.command(s, 'cmd', 1); o = run(s, 10); assert.ok(o.open);
});
