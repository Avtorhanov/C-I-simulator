// Экран преобразователя: полоса 4–20 мА, число, подпись режима и единица — как на рисунке ТО AML9, с. 20.
// Одно и то же рисуют 3D-сцена и панель стенда. view — из A9Menu.view или A9Lcd.adl.
const A9Lcd = (() => {
  const skins = { aml9: ['#eef1ee', '#1c3f8f'], adl9: ['#b4c1aa', '#17231c'] };
  // ADL9: меню клавиш в ТО не описано, поэтому показан только экран измерения
  const adl = (a, M = A9Model) => ({ v: M.output(a).toFixed(2), cap: '', unit: 'mA', bar: M.clamp((M.output(a) - 4) / 16) });
  const of = (a) => (a.kind === 'aml9' ? A9Menu.view(a) : adl(a));
  function paint(x, W, H, kind, v, blink = true) {
    const [bg, ink] = skins[kind];
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    if (!v) return;
    x.fillStyle = x.strokeStyle = ink;
    x.lineWidth = H * 0.018;
    x.strokeRect(W * 0.1, H * 0.1, W * 0.8, H * 0.09);
    x.fillRect(W * 0.1, H * 0.1, W * 0.8 * v.bar, H * 0.09);
    x.textBaseline = 'alphabetic';
    x.textAlign = 'right';
    x.font = '700 ' + Math.round(H * 0.4) + 'px "Courier New",monospace';
    // Мигает цифра под курсором (0–3) или запятая (4)
    let at = W * 0.92, n = v.v.replace('.', '').length - 1;
    const step = H * 0.25;
    for (const ch of [...v.v].reverse()) {
      const on = ch === '.' ? v.on === 4 : v.on === n;
      if (on && blink) x.fillRect(at - step * (ch === '.' ? 0.62 : 0.98), H * 0.67, step * (ch === '.' ? 0.5 : 0.92), H * 0.035);
      if (ch === '.') {
        x.fillRect(at - step * 0.36, H * 0.575, H * 0.055, H * 0.055);
        at -= step * 0.5;
      } else {
        x.fillText(ch, at, H * 0.63);
        at -= step;
        n--;
      }
    }
    x.font = '700 ' + Math.round(H * 0.2) + 'px Arial';
    x.fillText(v.unit, W * 0.92, H * 0.91);
    x.textAlign = 'left';
    x.fillText(v.bad ? 'Err' : v.cap, W * 0.08, H * 0.91);
  }
  return { adl, of, paint, skins };
})();
if (typeof module !== 'undefined') module.exports = A9Lcd;
