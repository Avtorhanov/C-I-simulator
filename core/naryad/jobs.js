/* C&I Simulator — «Наряд»: тексты заявок и отметки о сдаче.
 * Грузится и в каталоге, поэтому без зависимостей. Причину отказа тексты не называют.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NaryadJobs = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEY = 'cis.naryad';
  // Допуск на бланке: Ex d-оболочки открывают при подтверждённом отсутствии взрывоопасной среды. Условия учебные.
  const PERMIT = 'Допуск оформлен. Газоанализ 0 % НКПР, контроль постоянный. Вскрытие оболочек и замеры под напряжением разрешены. Снятое поставить на место.';
  const list = [
    { id: 'coil', kit: 'esd', no: 'Н-0413', tag: '10-XZV-103', from: 'Старший смены', urgent: true,
      ad: 'Закрыто. Без объявления причин',
      title: 'Не открывается по команде',
      joke: 'Команду «Открыть» клапан выслушал внимательно и остался при своём мнении. Оператор нажал ещё раз, построже. Не помогло.',
      brief: 'С АРМ подана команда «Открыть». Клапан 10-XZV-103 закрыт, сигнал ОТКР не пришёл. АРМ не получает ответа прибора, положения клапана на экране нет. ПАЗ в норме. Линия на байпасе, ход клапана согласован.',
      permit: PERMIT },
    { id: 'travel', kit: 'fv', pic: 'naryad-fv', no: 'Н-0414', tag: '10-FV-104', from: 'Начальник смены', urgent: false,
      ad: 'Просили открыться. Он подумает',
      title: 'Клапан не держит задание',
      joke: 'Оператор просит сто процентов, клапан отвечает нулём. На следующей неделе пуск, и технологи уже считают расход в уме, без клапана.',
      brief: 'Регулирующий клапан 10-FV-104 после ремонта линии не отрабатывает задание с АРМ: задано 100 %, положение 0 %. Требуется полный ход: пороги 0, 25, 50, 75 и 100 % с допуском ±1 %. Линия на байпасе, ход клапана согласован.',
      permit: PERMIT }
  ];
  const OLD = { hart: 'coil' };   // заявка «Нет ответа прибора» вошла в «Не открывается по команде»
  const get = (id) => list.find((j) => j.id === (OLD[id] || id)) || null;
  // Хранилище может быть закрыто (частный режим) или испорчено: тогда отметок просто нет.
  function done() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch { return {}; }
  }
  // report — из NaryadModel.report(). Несданный наряд не отмечается.
  function save(id, report) {
    if (!list.some((j) => j.id === id) || !report || !report.ok) return false;
    const all = done(), d = new Date(), two = (n) => String(n).padStart(2, '0');
    all[id] = { date: two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear(),
      time: Math.round(report.time), remarks: (report.remarks || []).length };
    try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
  }
  return { KEY, list, get, done, save };
});
