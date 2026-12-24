// ДГС ЭРИС-210 без экрана: чтение сигналов кольца и светодиода «Статус». Без DOM.
// Состав сигналов, токи и реле — РЭ v8.6, табл. 3 и 4. Вид берётся из модели: Gas.observe().
const GasSignals=(()=>{
 const G=typeof Gas==='object'?Gas:require('./model'),H=typeof GasHmi==='object'?GasHmi:require('./hmi');
 // short — для строки шага, see — что видно, mean — что это значит, mA и relay — что приходит на щит.
 const list=[
  {id:'off',name:'Нет питания',short:'не горит',see:'Не горит ничего.',mean:'Прибор выключен. Реле «Авария» сработало.',mA:'0',relay:'Авария'},
  {id:'start',name:'Запуск',short:'белый, кольцо горит',see:'Кольцо горит красным, «Статус» белый.',mean:'Питание подано. Это не тревога.',mA:'—'},
  {id:'init',name:'Инициализация',short:'огонёк бежит по кольцу',see:'Красный огонёк бежит по кольцу. «Статус»: красный, зелёный, синий по очереди.',mean:'Прибор проверяет себя. Это не тревога.',mA:'2'},
  {id:'warm',name:'Прогрев',short:'белый, раз в секунду',see:'«Статус» мигает белым раз в секунду, кольцо погашено.',mean:'Измерения ещё нет. Ждите зелёного.',mA:'2'},
  {id:'ok',name:'Измерение, норма',short:'зелёный, раз в секунду',see:'«Статус» мигает зелёным раз в секунду, кольцо погашено.',mean:'Прибор исправен, газа меньше порога 1.',mA:'4–20'},
  {id:'p1',name:'Порог 1',short:'красный, кольцо 1 вспышка',see:'«Статус» горит красным, кольцо даёт одну вспышку в секунду.',mean:'Концентрация выше порога 1.',mA:'4–20',relay:'Порог 1'},
  {id:'p2',name:'Порог 2',short:'красный, кольцо 2 вспышки',see:'«Статус» горит красным, кольцо даёт двойную вспышку раз в секунду.',mean:'Концентрация выше порога 2.',mA:'4–20',relay:'Порог 1, Порог 2'},
  {id:'over',name:'Выше диапазона',short:'жёлтый мигает, кольцо 3 вспышки',see:'«Статус» мигает жёлтым, всё кольцо даёт тройную вспышку.',mean:'Концентрация выше диапазона показаний.',mA:'22',relay:'Авария, Порог 1, Порог 2'},
  {id:'lost',name:'Нет связи с сенсором',short:'жёлтый горит, 3 вспышки половиной кольца',see:'«Статус» горит жёлтым постоянно, четыре светодиода из восьми дают тройную вспышку.',mean:'Неисправность. Газ прибор не измеряет.',mA:'1,5',relay:'Авария'},
  {id:'enter',name:'Вход в калибровку',short:'зелёный, часто',see:'«Статус» часто мигает зелёным, 10 раз в секунду.',mean:'Ключ принят. Дальше «Статус» станет розовым.',mA:'3,0'},
  {id:'zero',name:'Калибровка нуля',short:'розовый, 1 вспышка',see:'«Статус»: одна розовая вспышка в секунду.',mean:'Прибор ждёт нулевой газ и ключ у ▼. Пороги не работают.',mA:'2,6'},
  {id:'span',name:'Калибровка диапазона',short:'розовый, 2 вспышки',see:'«Статус»: двойная розовая вспышка раз в секунду.',mean:'Прибор ждёт ПГС и ключ у ▼. Пороги не работают.',mA:'3,4'},
  {id:'save',name:'Запись',short:'синий, 5 с',see:'«Статус» мигает синим 5 секунд.',mean:'Калибровка сохраняется.',mA:'1,0'},
  {id:'exit',name:'Выход из калибровки',short:'розовый, часто',see:'«Статус» часто мигает розовым, 10 раз в секунду, затем зелёным.',mean:'Прибор возвращается к измерению.',mA:'3,4'},
  {id:'i4',name:'Калибровка 4 мА',short:'голубой, 1 вспышка',see:'«Статус»: одна голубая вспышка в секунду.',mean:'С ПК настраивают токовый выход, точка 4 мА.',mA:'4'},
  {id:'i20',name:'Калибровка 20 мА',short:'голубой, 2 вспышки',see:'«Статус»: двойная голубая вспышка раз в секунду.',mean:'С ПК настраивают токовый выход, точка 20 мА.',mA:'20'}];
 const by=Object.fromEntries(list.map(x=>[x.id,x]));
 // В РЭ отказа записи нет: сигнал стенда.
 const bad={id:'bad',name:'Запись отклонена',short:'жёлтый, часто',see:'«Статус» часто мигает жёлтым.',mean:'Подан не тот газ. Сигнал условный, в РЭ его нет.',mA:'1,0'};
 function of(s){
  if(!s.power)return by.off;
  if(s.phase==='start')return by.start;
  if(s.phase==='warm')return s.phaseT<G.INIT?by.init:by.warm;
  const v=s.h.svc;
  if(v)return v.k==='save'&&!v.ok?bad:by[v.k==='enter-span'?'enter':v.k];
  if(by[s.pc.mode])return by[s.pc.mode];
  const r=G.observe(s);
  return r.lost?by.lost:r.over?by.over:r.alarm===2?by.p2:r.alarm?by.p1:by.ok;
 }
 // Удерживает прибор в состоянии id, пока его рассматривают. id=null возвращает в измерение.
 const GAS={p1:15,p2:50,over:115};
 function pose(s,id){
  const c=s.channels[0];
  if(s.posed!==id){
   H.drop(s);s.relayTest=null;s.power=true;s.phase='run';s.phaseT=0;s.feed='air';
   G.fault(c,id==='lost'?'sensor':'ok');c.input=c.raw=c.pv=GAS[id]||0;c.trip=[false,false];c.wait=[0,0];
   if(id==='off')G.power(s,false);
   else if(['enter','zero','span','save','exit','i4','i20'].includes(id))H.phase(s,id);
   s.posed=id;
   G.step(s,1e-6);
  }
  if(id==='start'){s.phase='start';s.phaseT=1}
  if(id==='init'){s.phase='warm';s.phaseT%=G.INIT}
  if(id==='warm'){s.phase='warm';s.phaseT=G.INIT+1}
  if(s.h.svc){s.h.svc.idle=0;if(['enter','save','exit'].includes(id))s.h.svc.t=3}
 }
 // Вид сигнала в момент t: {light, leds} для значков в уроке и таблице.
 const still={};
 function look(id,t){
  const s=still[id]??=(()=>{const s=H.init(G.init('dgs'));pose(s,id);return s})();
  s.time=t;if(id==='init')s.phaseT=t%G.INIT;
  return G.observe(s);
 }
 return {list,by,of,pose,look};
})();
if(typeof module==='object')module.exports=GasSignals;
