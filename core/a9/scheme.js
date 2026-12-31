// Схема без WebGL: сосуд, колонка, буёк или поплавок, указатель.
function A9Scheme(a, amps) {
  const y = (h) => 172 - (h / a.L) * 118,
    f = (v) => v.toFixed(1),
    [lo, hi, bot] = [y(0), y(a.L), y(-60)],
    color = { oil: '#b9791c', light: '#d9b13c', water: '#2f8fe0' }[a.product],
    v = A9Lcd.of(a),
    aml = a.kind === 'aml9',
    tap = (k, h) => '<path d="M112 ' + (y(h) - 5) + 'V' + (y(h) + 5) + 'L132 ' + (y(h) - 5) + 'V' + (y(h) + 5) + 'Z" fill="' + (a.valves[k].open ? 'none' : 'var(--wire)') + '"/>',
    fill = (x, w, h) => '<path d="M' + x + ' ' + f(y(Math.max(h, -58))) + 'H' + (x + w) + 'V' + bot + 'H' + x + 'Z" fill="' + color + '" fill-opacity=".55" stroke="none"/>';
  let t = '';
  if (aml) {
    const p = y(a.float);
    for (let i = 0; i < a.flags.length; i++) t += '<path d="M176 ' + f(y(i * 10 + 5)) + 'h12" stroke="' + (a.flags[i] ? '#d3202a' : '#e9ebe8') + '" stroke-width="1.3"/>';
    t += '<rect x="153" y="' + f(p - 3) + '" width="14" height="18" rx="4" fill="var(--panel)"/><path d="M153 ' + f(p) + 'h14" stroke="#d3202a" stroke-width="3"/><path d="M200 ' + (hi - 14) + 'V' + (lo + 6) + '"/>';
    for (const [n, g] of [['ВПИ', a.gls.hi], ['НПИ', a.gls.lo]]) t += '<g stroke="none"><circle cx="212" cy="' + f(y(g.at)) + '" r="4" fill="' + (g.on ? '#d3202a' : 'var(--muted)') + '"/><text x="220" y="' + f(y(g.at) + 4) + '" font-size="11" font-family="Arial" fill="var(--ink)">' + n + '</text></g>';
  } else {
    const dy = a.fault === 'chain' ? 22 : 4 * (A9Model.twist(a) / A9Model.buoy.turn);
    t += '<path d="M150 34H170M160 34V' + f(hi + dy) + (a.fault === 'chain' ? 'M156 44h8' : '') + '"/><path d="M160 34H208" stroke="#d3202a" stroke-width="3"/><rect x="154" y="' + f(hi + dy) + '" width="12" height="' + f(lo - hi) + '" rx="3" fill="var(--steel2)"/>';
  }
  // «Силы»: вес буйка и выталкивание. «Импульс»: ток по волноводу до магнита и волна обратно
  if (a.pulse && aml && !a.lost) t += '<path d="M200 ' + (hi - 14) + 'V' + f(y(a.float)) + '" stroke="#ff8a3c" stroke-width="3"/><circle cx="200" cy="' + f(y(a.float)) + '" r="7" stroke="#3fe0c4" stroke-width="2.5"/>';
  if (a.pulse && !aml && a.fault !== 'chain') {
    const arrow = (x, y0, len, col) => '<path d="M' + x + ' ' + y0 + 'v' + f(len) + 'm-4 ' + (len > 0 ? -6 : 6) + 'l4 ' + (len > 0 ? 6 : -6) + 'l4 ' + (len > 0 ? -6 : 6) + '" stroke="' + col + '" stroke-width="3"/>',
      up = A9Model.buoy.m0 - A9Model.mass(a.hc, A9Model.products[a.product].rho);
    t += arrow(180, hi + 12, 22 * A9Model.buoy.m0, '#ff5a4d') + (up > 0.03 ? arrow(192, lo - 6, -22 * up, '#35c46a') : '');
  }
  return (
    '<svg class="a9Scheme" width="100%" height="100%" viewBox="0 0 330 208" xmlns="http://www.w3.org/2000/svg"><g stroke="var(--steel)" stroke-width="2" fill="none">' +
    fill(32, 70, a.h) + fill(150, 20, a.hc) +
    '<path d="M32 44Q67 22 102 44V' + bot + 'Q67 ' + (bot + 14) + ' 32 ' + bot + 'Z"/><path d="M150 ' + (hi - 16) + 'V' + bot + 'H170V' + (hi - 16) + 'Z"/>' +
    [0, a.L].map((h) => '<path d="M102 ' + y(h) + 'h10M132 ' + y(h) + 'h18"/>').join('') + tap('low', 0) + tap('up', a.L) +
    '<path d="M160 ' + bot + 'v12M154 ' + (bot + 6) + 'h12" stroke="' + (a.valves.drain.open ? 'var(--fluid)' : 'var(--steel)') + '" stroke-width="3"/>' + t +
    '<rect x="208" y="10" width="86" height="42" rx="9" fill="#d3202a"/><rect x="216" y="16" width="70" height="30" rx="3" fill="#d8ddd4" stroke="none"/></g>' +
    '<g font-family="Arial" text-anchor="middle" fill="var(--ink)"><text x="251" y="33" font-size="15" font-weight="700" fill="#17231c">' + v.v + '</text><text x="251" y="44" font-size="9" fill="#17231c">' + (v.cap ? v.cap + ' · ' : '') + v.unit + '</text><text x="67" y="' + f(Math.min(168, y(a.h) + 14)) + '" font-size="12">' + Math.round(a.h) + ' мм</text><text x="286" y="110" font-size="13">' + amps + '</text><text x="286" y="200" font-size="11">Схема 2D</text></g></svg>'
  );
}
