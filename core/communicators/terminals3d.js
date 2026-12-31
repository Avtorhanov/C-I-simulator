// 3D-сцены клеммников для подключения щупов (hookup.js): вид в открытый отсек, лицо к +z, мм.
// Места клемм — как в разрезах этих приборов: 3051 (view.js), DVC6200 (клеммная коробка), 5300 (рис. 4-11 его РЭ), ТЭКФЛЕКС (§1.5.15 его РЭ: девять контактов, питание на 1 и 3), ADL9 и AML9 (схема подключения ТО). Форма условная.
// Таблетку 644 рисует core/temp/parts.js, здесь только отсеки с двумя–четырьмя винтами.
const TerminalFace = (() => {
  const INK = '#f1f3ee';
  const faces = {
    3051: { paint: 0x4681ad, r: 45, screws: [[-13, '+'], [0, '−'], [13, '+']], notes: [[-6.5, -15, 'PWR / COMM', 3.4], [14, -15, 'TEST', 3.4]] },
    dvc: { paint: 0x74828b, r: 40, screws: [[-16.5, '+'], [-5.5, '−'], [5.5, '+'], [16.5, '−']], notes: [[-11, -15, 'LOOP', 4], [11, -15, 'TALK', 4]] },
    5300: { paint: 0x2f6fae, r: 44, screws: [[-10, '+'], [0, '−'], [10, '']], notes: [[-5, -15, 'PWR / COMM', 3.2], [10.5, -24, 'ЗЕМЛЯ', 2.6]], earth: [0, -23] },
    tekflex: { paint: 0x8b959b, r: 44, screws: [...Array(9)].map((_, i) => [-20 + i * 5, String(i + 1)]), notes: [[-20, -13, '+', 5], [-10, -13, '−', 5], [8, -13, 'ТОК 2 · RS-485', 3]], cap: 4 },
    // A9 Systems: три винта «+», «−», земля и подпись «24 В DC» (схема подключения ТО)
    a9: { paint: 0xc9ccca, r: 44, screws: [[-13, '+'], [0, '−'], [13, '⏚']], notes: [[0, -15, '24 В DC', 4]] },
  };
  const build = (key) => (c) => {
    const f = faces[key],
      { T, M, disc, kit, mount } = c,
      pitch = f.screws[1][0] - f.screws[0][0];
    disc('Корпус', M.paint({ color: f.paint, roughness: 0.5 }), [0, 0, -9], f.r, 34, 'z', undefined, true, f.r - 6, 72);
    disc('Дно отсека', M.steelDark(), [0, 0, -14], f.r - 5, 8, 'z');
    const b = kit({ r: f.r - 9, t: 8, color: 'black', px: 20, name: 'Клеммный блок' });
    b.box(0, 2, pitch * f.screws.length + 3, 19, 4, 0x1d2225);
    for (let i = 0; i <= f.screws.length; i++) b.box(f.screws[0][0] + pitch * (i - 0.5), 2, 1.5, 19, 9, 0x23292d);
    f.screws.forEach(([x, t], i) => {
      const w = Math.min(9, pitch - (f.cap ? 1 : 2));
      b.box(x, 1.5, w, 14, 0.9, 0xcfd4d7, { z: 11, metal: true })
        .cyl(x, 2, w * 0.4, 2.2, 0xd9dde0, { z: 13.2, metal: true })
        .box(x, 2, w * 0.6, 0.9, 0.12, 0x1c2124, { z: 15.4 })
        .box(x, 2, 0.9, w * 0.6, 0.12, 0x1c2124, { z: 15.4 })
        .text(x, 15.5, t, f.cap || 6.4, INK);
      void i;
    });
    for (const [x, y, t, s] of f.notes) b.text(x, y, t, s, INK);
    if (f.earth) b.cyl(...f.earth, 4.4, 3, 0xd4b24c, { z: 9, metal: true }).box(...f.earth, 6, 1, 0.12, 0x33280a, { z: 12.2 });
    mount(b.build(), [0, 0, -4], [0, 0, 0]);
    void T;
    return {
      height: 0.093, center: 0, spread: 1, rise: 0, side: 1, elevation: 0.1,
      azimuth: () => -0.06,
      calls: [],
      key: () => '',
      update: () => true,
    };
  };
  return { build };
})();
