// Эхограмма волноводного уровнемера: SVG для стенда и экрана коммуникатора.
// Ось дальности — от привалочной плоскости (0) вниз, метры; амплитуда — милливольты.
function EchoPlot(a, { ink = 'var(--ink)', muted = 'var(--muted)', line = 'var(--line)', wave = 'var(--air)', thr = 'var(--wire)', good = 'var(--fluid)' } = {}) {
  const M = LevelModel,
    W = 360,
    HH = 190,
    FAR = 3.4,
    x = (d) => 34 + ((d + 0.15) / (FAR + 0.15)) * 320,
    y = (v) => 96 - (Math.max(-5200, Math.min(7000, v)) / 7000) * 78,
    f = (v, n = 1) => v.toFixed(n),
    list = M.peaks(a),
    hit = a.r?.hit;
  let s = '<svg viewBox="0 0 ' + W + ' ' + HH + '" role="img" aria-label="Эхограмма: амплитуда по дальности" style="width:100%;height:auto;display:block;font:11px Arial">';
  for (let d = 0; d <= 3; d++) s += '<path d="M' + f(x(d)) + ' 12V166" stroke="' + line + '" stroke-width="1"/><text x="' + f(x(d)) + '" y="180" text-anchor="middle" fill="' + muted + '">' + d + ' м</text>';
  for (const v of [0, 3000, 6000]) s += '<path d="M34 ' + f(y(v)) + 'H354" stroke="' + line + '" stroke-dasharray="' + (v ? '2 4' : 'none') + '"/><text x="30" y="' + f(y(v) + 4) + '" text-anchor="end" fill="' + muted + '">' + v / 1000 + ' В</text>';
  // Зона, где прибор не ищет поверхность
  if (a.hold > 0) s += '<rect x="' + f(x(0)) + '" y="12" width="' + f(x(a.hold) - x(0)) + '" height="154" fill="' + thr + '" opacity=".16"/>';
  let t = '';
  for (let j = 0; j <= 120; j++) {
    const d = (j / 120) * FAR;
    t += (j ? 'L' : 'M') + f(x(d)) + ' ' + f(y(M.threshold(a, d)));
  }
  s += '<path d="' + t + '" fill="none" stroke="' + thr + '" stroke-width="1.8" stroke-dasharray="6 3"/>';
  s += '<polyline fill="none" stroke="' + wave + '" stroke-width="2" stroke-linejoin="round" points="' + M.curve(a).map(([d, v]) => f(x(d)) + ',' + f(y(v))).join(' ') + '"/>';
  const names = { ref: a.noProbe ? 'обрыв на вводе' : 'фланец', false: 'помеха', surface: 'поверхность', end: 'конец зонда' };
  for (const p of list) {
    const on = p === hit || (hit && p.k === hit.k && p.k !== 'ref'),
      end = p.d > 2.7,
      py = p.mv > 0 ? Math.max(11, y(p.mv) - 5) : Math.min(163, y(p.mv) + 13);
    if (Math.abs(p.mv) < 250) continue;
    s += '<text x="' + f(p.k === 'ref' ? x(0) + 7 : Math.min(x(p.d), 350)) + '" y="' + f(py) + '" text-anchor="' + (p.k === 'ref' ? 'start' : end ? 'end' : 'middle') + '" font-weight="700" fill="' + (on ? good : ink) + '">' + (on ? '▼ ' : '') + names[p.k] + '</text>';
  }
  return s + '</svg>';
}
// Схема 2D для устройств без WebGL: резервуар, зонд, головка
function LevelScheme(a, amps) {
  const y = (m) => 178 - m * 38,
    fill = { water: '#2f8fe0', acid: '#53c9b2', oil: '#b9791c' }[a.product],
    [v, u] = (a.view || '— ').split('|'),
    kind = a.kind === 'tekflex' ? 'rod' : a.mount || 'rod',
    pipe = kind === 'chamber',
    level = LevelModel.seen(a),
    tap = (k, m) => {
      const v = a.valves[k].open;
      return '<path d="M194 ' + (y(m) - 5) + 'H212V' + (y(m) + 5) + 'H194M250 ' + (y(m) - 5) + 'H232V' + (y(m) + 5) + 'H250"/><path d="M212 ' + (y(m) - 8) + 'V' + (y(m) + 8) + 'L232 ' + (y(m) - 8) + 'V' + (y(m) + 8) + 'ZM222 ' + y(m) + 'v-13m-7 0h14"' + (v ? '' : ' fill="var(--steel)"') + '/>';
    },
    [x0, x1] = pipe ? [166, 194] : [122, 238],
    probe = { rod: 3, chamber: 3, rope: 1.5, coax: 9 }[kind];
  return (
    '<svg width="100%" height="100%" viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg"><g stroke="var(--steel)" stroke-width="2" fill="none">' +
    '<clipPath id="tankIn"><path d="' + (pipe ? 'M166 64V178H194V64Z' : 'M122 82Q130 70 166 68V64H194V68Q230 70 238 82V178Q180 194 122 178Z') + '"/></clipPath>' +
    '<path clip-path="url(#tankIn)" d="M' + x0 + ' ' + y(level) + 'H' + x1 + 'V190H' + x0 + 'Z" fill="' + fill + '" fill-opacity=".55" stroke="none"/>' +
    (pipe
      ? '<path d="M166 64V178H194V64M156 178H204V184H156Z"/>' + tap('up', 2.5) + tap('low', 0.3)
      : '<path d="M122 82Q130 70 166 68V60H194V68Q230 70 238 82V178Q180 194 122 178Z"/>') +
    '<path d="M158 58H202V64H158Z" fill="var(--steel2)"/><path d="M174 58V44H186V58" fill="var(--steel2)"/>' +
    (a.noProbe ? '' : '<path d="M180 64V' + y(0.1) + '" stroke="var(--ink)" stroke-width="' + probe + '"/>' + (pipe ? '<path d="M170 ' + y(0.16) + 'H190" stroke="var(--ink)" stroke-width="3"/>' : kind === 'rope' ? '<path d="M180 ' + y(0.42) + 'V' + y(0.1) + '" stroke="var(--ink)" stroke-width="7"/>' : '')) +
    (a.obstacle && !a.obstacle.rim && !pipe ? '<path d="M186 78h18v9h-18z" fill="var(--wire)" stroke="none"/>' : '') +
    '<rect x="150" y="8" width="60" height="36" rx="9" fill="' + (a.kind === 'tekflex' ? 'var(--steel2)' : '#186bc3') + '"/><rect x="156" y="13" width="48" height="26" rx="3" fill="#b9c8ae" stroke="none"/></g>' +
    '<g font-family="Arial" text-anchor="middle" font-size="12" fill="var(--ink)"><text x="180" y="25" fill="#132528" font-weight="700">' + v + '</text><text x="180" y="36" fill="#132528" font-size="9">' + (u || '') + '</text>' +
    '<text x="276" y="' + Math.min(174, y(level) + 4) + '">' + level.toFixed(2).replace('.', ',') + ' м</text><text x="276" y="30">' + amps + '</text><text x="276" y="192">Схема 2D</text></g></svg>'
  );
}
