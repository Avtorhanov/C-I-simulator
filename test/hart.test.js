const test = require('node:test');
const assert = require('node:assert/strict');
const { init, advance, output, pos } = require('../core/communicators/model.js');

test('3051 · смена диапазона и фиксация тока', () => {
  const tx = init(0);
  assert.equal(output(tx), 12);
  tx.h = 2e6;
  assert.equal(output(tx), 8);
  tx.fix = 16;
  tx.p = 1e6;
  advance(tx, 5);
  assert.equal(output(tx), 16);
  tx.fix = null;
  assert.ok(Math.abs(output(tx) - 12) < 0.001);
});

test('DVC6200 · выдержка и зона возврата при заклинивании', () => {
  const v = init(1);
  v.x = 0.32 * v.hi;
  v.fault = true;
  advance(v, 1.99);
  assert.equal(v.alert, false);
  advance(v, 0.02);
  assert.equal(v.alert, true);
  assert.equal(v.sp, 0.75);
  assert.equal(pos(v), 0.32);
  v.I = 0.00984;
  advance(v, 0.05);
  assert.equal(v.alert, true);
  v.I = 0.0096;
  advance(v, 0.05);
  assert.equal(v.alert, false);
});

test('DVC6200 · поиск упоров с клином и после снятия клина', () => {
  const v = init(1);
  v.service = false;
  for (const fault of [true, false]) {
    v.fault = fault;
    v.cal = { n: 0, t: 0, total: 0, stable: 0 };
    advance(v, 6);
    assert.equal(v.cal, null);
    assert.equal(v.last, fault ? 'Failed' : 'Success');
  }
  assert.ok(Math.abs(pos(v) - 0.5) < 0.01);
});
