/* Принцип и цепи теплового расходомера: газ уносит тепло → мощность нагрева → массовый расход → ток, HART, дисплей.
   Принцип — РЭ BA01993D, раздел «Принцип измерения»; клеммы — с. 37. Блоки электроники условные. */
const FlowScheme = (() => {
  const n = (v, d = 1) => (v == null ? '—' : v.toFixed(d).replace('.', ',').replace('-', '−'));
  return (s, r, M) => {
    const txt = (x, y, t, o = '') => '<text x="' + x + '" y="' + y + '" ' + o + '>' + t + '</text>',
      box = (x, y, w, h, a, b, cls = '') => '<g class="' + cls + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="6"/>' + txt(x + w / 2, y + h / 2 - (b ? 3 : -4), a, 'text-anchor="middle" class="b"') + (b ? txt(x + w / 2, y + h / 2 + 12, b, 'text-anchor="middle" class="s"') : '') + '</g>',
      mid = 'text-anchor="middle" ',
      hot = r.W > 0;
    let g = '';
    // Труба в разрезе, два элемента
    g += '<path d="M8 28H352M8 118H352" stroke="#8fa9b8" stroke-width="5"/>';
    const len = Math.min(30, 6 + s.q / 130);
    if (s.q > 1) for (const [x, y] of [[20, 46], [64, 60], [30, 78], [70, 98], [250, 46], [292, 62], [262, 82], [304, 100], [18, 104]]) g += '<path d="M' + x + ' ' + y + 'h' + len + 'm-5 -4l5 4-5 4" fill="none" stroke="#8fd0ff" stroke-width="1.7"/>';
    g += '<path d="M134 6V40H226V6" fill="none" stroke="#cfd8dd" stroke-width="3"/><path d="M134 40V92H226V40" fill="none" stroke="#6f8796" stroke-dasharray="5 4"/>';
    g += '<rect x="150" y="14" width="10" height="66" rx="4" fill="#9fb4c0"/><rect x="200" y="14" width="10" height="66" rx="4" fill="' + (hot ? '#ff7a35' : '#9fb4c0') + '"/>';
    if (hot) g += '<path d="M218 44q8-6 16 0M218 58q8-6 16 0M218 72q8-6 16 0" fill="none" stroke="#ffb27a" stroke-width="1.8"/>';
    g += txt(114, 110, n(r.T) + ' °C', mid + 'class="v"') + txt(246, 110, hot ? '+' + r.dT + ' К' : 'нет нагрева', mid + 'class="v"');
    g += txt(12, 142, 'Газ ' + n(s.q, 0) + ' кг/ч', 'class="s"') + txt(214, 142, 'Больше масса — больше тепла', 'class="s"');
    // Электроника
    g += '<rect x="10" y="156" width="340" height="150" rx="12" class="case"/>';
    g += box(22, 170, 146, 40, 'ISEM: мощность', hot ? n(r.W, 0) + ' мВт (условно)' : 'нет сигнала') + box(192, 170, 146, 40, 'Массовый расход', r.qm == null ? 'нет' : n(M.val(s, 'qm', r)) + ' ' + (s.c.uqm === 'kg/h' ? 'кг/ч' : s.c.uqm));
    g += box(22, 226, 146, 40, 'Газ и труба', M.GASES[s.c.gas][0].split(' ')[0] + ', ' + (s.c.shape === 'round' ? 'Ø' + n(s.c.dia, 0) + ' мм' : 'короб')) + box(192, 226, 146, 40, 'Дисплей', r.live ? (r.alerts[0]?.key || 'показания') : 'погашен');
    g += '<g class="w"><path d="M155 80V170M205 80V150H120V170M168 190h24M168 246h12v-46h12M265 210v16"/></g>';
    g += txt(180, 292, 'Объём и скорость — расчёт: ' + n(s.c.press, 1) + ' бар и температура', mid + 'class="s"');
    // Питание и петля
    const on = s.supply > 0;
    g += '<g class="w"><path d="M58 306V346"/><path d="M98 306V346"/></g>' + txt(58, 324, s.polarity > 0 ? '1+' : '1−', 'class="s" dx="-22"') + txt(98, 324, s.polarity > 0 ? '2−' : '2+', 'class="s" dx="6"') + box(24, 346, 108, 38, on ? n(s.supply, 1) + ' В' : 'снято', 'питание прибора');
    g += '<g class="w loop"><path d="M226 306V352' + (s.loopOpen ? 'M226 372' : '') + 'V416H246M306 416H326V306"/></g>' + (s.loopOpen ? '<path d="M218 354l16 16m0-16l-16 16" stroke="#ff9a3d" stroke-width="3"/>' : '');
    g += txt(226, 324, '26+', 'class="s" dx="-26"') + txt(326, 324, '27−', 'class="s" dx="-26"') + box(246, 398, 60, 36, s.loopR + ' Ом', 'HART');
    g += txt(276, 366, n(r.mA, 2) + ' мА', mid + 'class="big"') + txt(276, 383, r.hart.ok ? 'связь есть' : 'связи нет', mid + 'class="s"');
    g += txt(78, 408, 'Питание и сигнал — разные', mid + 'class="s"') + txt(78, 422, 'пары: прибор 4-проводный', mid + 'class="s"');
    return '<svg class="tScheme" viewBox="0 0 360 446" role="img" aria-label="Принцип: газ охлаждает нагретый элемент, мощность нагрева пересчитывается в расход. Ток ' + n(r.mA, 2) + ' мА">' + g + '</svg>';
  };
})();
if (typeof module !== 'undefined') module.exports = FlowScheme;
