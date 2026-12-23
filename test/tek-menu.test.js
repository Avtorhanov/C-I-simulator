const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../core/level/model.js');
const T = require('../core/level/tek-menu.js');
const go = (a, names, value, ok) => {
  let n = 0;
  while (!ok(a)) {
    T.press(a, T.next(a, names, value));
    assert.ok(++n < 120, names.join(' → ') + ' не достигнут: ' + JSON.stringify(a.menu));
  }
  return n;
};
test('ТЭКФЛЕКС · структура меню по §2.5.2', () => {
  assert.deepEqual(T.tree.map((x) => x[0]), ['Индикация', 'Настройка', 'Переменные HART', 'Цифровой выход', 'Рефлектограмма', 'О приборе']);
});
test('ТЭКФЛЕКС · ввод числа, знак и окно сохранения', () => {
  const a = T.prepare(M.init('tekflex'));
  a.base = 0;
  go(a, ['Настройка', 'Базовое смещение'], -100, (x) => x.base === -0.1);
  assert.equal(a.menu.edit, null);
  // Отказ от сохранения оставляет прежнее значение
  for (const k of ['ENT', 'P', 'ESC', 'P', 'ENT']) T.press(a, k);
  assert.equal(a.base, -0.1);
  // Значение вне пределов не сохраняется
  go(a, ['Настройка', 'L ЧЭ, мм'], 2000, (x) => x.L === 2);
});
test('ТЭКФЛЕКС · диапазон, авария, порог и фильтр кнопками', () => {
  const a = T.prepare(M.init('tekflex'));
  go(a, ['Переменные HART', 'Перв. перем. (PV)', 'Диапазон', 'Максимум'], 2400, (x) => x.h === 2.4);
  go(a, ['Переменные HART', 'Перв. перем. (PV)', 'Ток аварии'], 1, (x) => x.alarm === 'lo');
  go(a, ['Рефлектограмма', 'Порог уровня', 'Ввести'], 700, (x) => x.thr === 700);
  a.level = 0;
  go(a, ['Рефлектограмма', 'Фильтр помех', 'Начало'], 0.15, (x) => Math.abs(x.filter.from - 0.15) < 0.01 && !x.menu.edit);
  assert.equal(T.view(a).screen, 'menu');
  while (a.menu.path !== null) T.press(a, 'ESC');
  assert.equal(T.view(a).screen, 'main');
  T.press(a, 'P');
  assert.equal(T.view(a).screen, 'echo');
});
