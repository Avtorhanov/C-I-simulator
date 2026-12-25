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
    { id: 'hart', no: 'Н-0412', tag: '31-XZV-700', from: 'Оператор АРМ', urgent: false,
      ad: 'Абонент в сети, но не отвечает',
      title: 'Нет обратной связи: на АРМ подключён, но не отвечает',
      joke: 'АРМ третий час спрашивает у клапана: «Ты как?» Тот прочитал и не ответил. На вид бодр, от работы не отказывается.',
      brief: 'Прибор 31-XZV-700 есть в списке АРМ и числится в работе, статус «Нет ответа». Положения клапана на АРМ нет, программа порогов не запускается. Команды «Открыть» и «Закрыть» клапан выполняет, концевики приходят. Линия на байпасе, ход клапана согласован.',
      permit: PERMIT },
    { id: 'coil', no: 'Н-0413', tag: '31-XZV-700', from: 'Старший смены', urgent: true,
      ad: 'Закрыто. Без объявления причин',
      title: 'Не открывается по команде',
      joke: 'Команду «Открыть» клапан выслушал внимательно и остался при своём мнении. Оператор нажал ещё раз, построже. Не помогло.',
      brief: 'С АРМ подана команда «Открыть». Клапан 31-XZV-700 закрыт, сигнал ОТКР за контрольное время не пришёл. ПАЗ в норме, прибор на связи. Линия на байпасе, ход клапана согласован.',
      permit: PERMIT }
  ];
  const get = (id) => list.find((j) => j.id === id) || null;
  // Хранилище может быть закрыто (частный режим) или испорчено: тогда отметок просто нет.
  function done() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch { return {}; }
  }
  // report — из NaryadModel.report(). Несданный наряд не отмечается.
  function save(id, report) {
    if (!get(id) || !report || !report.ok) return false;
    const all = done(), d = new Date(), two = (n) => String(n).padStart(2, '0');
    all[id] = { date: two(d.getDate()) + '.' + two(d.getMonth() + 1) + '.' + d.getFullYear(),
      time: Math.round(report.time), remarks: (report.remarks || []).length };
    try { localStorage.setItem(KEY, JSON.stringify(all)); return true; } catch { return false; }
  }
  return { KEY, list, get, done, save };
});
