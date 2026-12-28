// Экран индикатора ТЭКФЛЕКС и четыре клавиши. Что показать, решает TekMenu.
const TekLcd = (() => {
  const c = (v) => v.toFixed(2).replace('.', ',');
  const keys = [['ESC', 'ESC', 'Выход'], ['M', '−', 'Минус, вниз'], ['P', '+', 'Плюс, вверх'], ['ENT', 'ENT', 'Ввод']];
  const frame = '<div id="lcd" role="img"></div><div id="keys">' + keys.map(([v, t, n]) => '<button data-a="key' + v + '" aria-label="' + n + '">' + t + '</button>').join('') + '</div>';
  function draw(box, a) {
    const v = TekMenu.view(a),
      key = JSON.stringify(v) + (v.screen === 'echo' || v.screen === 'graph' ? a.level + a.thr + a.hold + a.product + a.filter.mask.length : '');
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    const plot = () => EchoPlot(a, { ink: '#122019', muted: '#33463a', line: '#8fa392', wave: '#0b1a12', thr: '#3d5a45', good: '#0b1a12' });
    let t = '';
    if (v.screen === 'main') t = v.rows.map(([n, x]) => '<small>' + n + '</small><strong>' + x + '</strong>').join('') + '<p>' + v.status + '</p>';
    else if (v.screen === 'echo') t = plot();
    else if (v.screen === 'menu') t = '<h3>' + v.title + '</h3><ul>' + v.lines.map((l) => '<li' + (l.on ? ' class="on"' : '') + '><span>' + l.t + '</span><i>' + l.v + '</i></li>').join('') + '</ul>' + (v.msg ? '<p>' + v.msg + '</p>' : '');
    else if (v.screen === 'num') t = '<h3>' + v.title + '</h3><div class="digits">' + v.ds.map((d, i) => '<b' + (i === v.i ? ' class="on"' : '') + '>' + d + '</b>').join('') + '</div><p>' + (v.msg || 'ESC — сохранить') + '</p>';
    else if (v.screen === 'list') t = '<h3>' + v.title + '</h3><div class="pickv">' + v.v + '</div><p>«+» «−» выбор, ESC — сохранить</p>';
    else if (v.screen === 'graph') {
      const x = 34 + ((v.d + 0.15) / 3.55) * 320;
      t = '<h3>' + v.title + ' · ' + c(v.d) + ' м' + (v.zoom ? ' · точно' : '') + '</h3>' + plot().replace('</svg>', '<path d="M' + x + ' 8V168" stroke="#0b1a12" stroke-width="2.5"/></svg>');
    } else t = '<h3>' + v.title + '</h3><div class="pickv">' + v.t + '</div><div class="digits"><b class="' + (v.yes ? 'on' : '') + '">Да</b><b class="' + (v.yes ? '' : 'on') + '">Нет</b></div>';
    box.innerHTML = t;
    box.querySelector('.on')?.scrollIntoView?.({ block: 'nearest' });
    box.setAttribute('aria-label', box.textContent.slice(0, 160));
  }
  return { frame, draw };
})();
