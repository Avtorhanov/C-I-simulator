// Калибраторы на телефоне: во время урока шаг стоит полосой над прибором, прибор занимает остаток экрана.
// Инструкция и панель видны вместе, без прокрутки. Регулятор или кнопка, которых ждёт шаг, встают в эту же полосу.
(() => {
  const $ = id => document.getElementById(id), stage = $('stage'), coach = $('coach');
  if (!stage || !coach) return;
  const strip = Object.assign(document.createElement('section'), { id: 'study', hidden: true }), phone = matchMedia('(max-width:850px)');
  strip.setAttribute('aria-label', 'Шаг урока');
  stage.before(strip);
  const home = new Map();
  const put = (e, here) => {
    if (!e || (e.parentElement === strip) === here) return;
    if (!home.has(e)) { const spot = document.createComment(e.id); e.before(spot); home.set(e, spot); }
    here ? strip.append(e) : home.get(e).after(e);
  };
  function sync() {
    const on = phone.matches && !$('free').classList.contains('on');
    strip.hidden = !on;
    document.body.classList.toggle('study', on);
    put(coach, on); put($('feedback'), on);
    put($('slider'), on && $('slider').classList.contains('hint'));
    if ($('fault')) put($('fault'), on && $('fault').classList.contains('on'));
  }
  // На весь экран полоса закреплена сверху, поэтому её высоту передаём отдельно.
  const fit = () => {
    const s = document.body.style, y = strip.hidden ? 0 : strip.offsetHeight;
    s.setProperty('--studyBar', y + 'px');
    if (!document.body.classList.contains('zoom')) s.setProperty('--study', Math.round(stage.getBoundingClientRect().top + scrollY) + 'px');
  };
  const watch = { attributes: true, attributeFilter: ['class'] }, seen = new MutationObserver(sync);
  for (const id of ['free', 'slider', 'fault', 'coach']) if ($(id)) seen.observe($(id), watch);
  phone.addEventListener('change', sync);
  new ResizeObserver(fit).observe(strip);
  addEventListener('resize', fit);
  sync(); fit();
})();
