// Power-Genex Standard Parameter manual, rev.3.6, §§1.1, 2, 3.1–3.6, 4, 5.
// Menu tree and LCD simulation, independent from physical hardware.
const split=t=>t.split('|'),menu={
 ROOT:split('DISPLAY|MANUAL|MONITOR|AUTOTUN|PARAMET|TEST|LOCK'),
 DISPLAY:split('PVRVDV|SV%/MA'),MONITOR:split('CHECK|MILEAGE|TUNBIAS|CENTER|ANGLE|TNUMBER|NE107|SENSOR|VERSION'),
 AUTOTUN:split('TUNE|COLD|STA/END|RESET'),TEST:split('ST TEST|INSTALL'),
 PARAMET:split('INPUT|RA/DA|LIN/SHA|SPAN|ZERO|DEADZON|PID|CONTROL|SUBPARA|SAV/RES'),
 PID:split('P-GAIN|I-GAIN|D1-GAIN|D2-GAIN'),CONTROL:split('SPEED|DAMPING|BIAS-1|BIAS-2|SENS|LINEARI|FRICTIO|T-OFSET|C1_TYPE|C2_TYPE|BOOST'),
 LINEARI:split('LIN 25|LIN 50|LIN 75'),'SAV/RES':['SAVE','RESTORE'],
 SUBPARA:split('SHUT|FULLOPE|PT R/D|SPLIT|ALARM|IN CALI|PT CALI|HARTADD|PST|FAIL_FZ|NE43|ANGLE'),
 ALARM:split('ALM1LOW|ALM1HIGH|ALM2LOW|ALM2HIGH'),'IN CALI':['IN4MA','IN20MA'],'PT CALI':['PT 4MA','PT 20MA'],PST:split('OFF|INTERVA|COMMAND|RAMP|RESPONS|ON')};
const choices={PVRVDV:split('PV|REV|DEV'),'SV%/MA':['LOOP MA','SV %'],INPUT:['4-20mA','20-4mA'],'RA/DA':['REVERSE','DIRECT'],'LIN/SHA':['LINEAR','SHAPE','USER'],'PT R/D':['4-20mA','20-4mA'],SPLIT:['4-20mA','4-12mA','12-20mA'],SENS:split('MIDD|M_HIGH|HIGH|LOW|M_LOW'),BOOST:['OFF','ON'],NE43:['OFF','ON'],ANGLE:['180','360'],FAIL_FZ:['SG_IZ','SG_LOSS'],SAVE:['SAV NO','SAV YES'],RESTORE:['RES NO','RES YES'],LOCK:['ON','OFF'],TYPE:['LINEAR','ROTARY'],ACT:['DOUBLE','SINGLE'],CAL:['CAL-1','CAL-2']};
const ranges={HARTADD:[0,0,63,1],SPAN:[100,50,100,.1],ZERO:[0,0,10,.1],DEADZON:[.3,0,10,.1],SHUT:[.5,0,10,.1],FULLOPE:[99.7,50,100,.1],SPEED:[995,0,995,5],CMD:[25,1,100,1],TIME:[15,1,60,1],MANUAL:[0,0,100,1],INTERVA:[24,0,99,1],COMMAND:[10,1,30,1],RAMP:[1,.1,10,.1],RESPONS:[10,1,60,1],ALM1LOW:[0,0,100,1],ALM1HIGH:[10,0,105,1],ALM2LOW:[90,0,100,1],ALM2HIGH:[105,0,105,1]};
// Example gain and A/D values from §§4.7, 4.8, 5.6, 5.7. Edit limits are rig limits.
Object.assign(choices,{FRICTIO:['NORMAL','FRICT 1','FRICT 2','FRICT 3'],C1_TYPE:['TYPE 1','TYPE 2','TYPE 3','TYPE 4'],C2_TYPE:['TYPE 1','TYPE 2','TYPE 3'],RAMP:['1.00','0.50','0.25','0.12','0.06'],SHAPE:['S.F 4.00','S.F 6.00','S.F 0.20']});
delete ranges.RAMP;
Object.assign(ranges,{'P-GAIN':[50,0,200,1],'I-GAIN':[.5,0,10,.05],'D1-GAIN':[15,0,100,1],'D2-GAIN':[15,0,100,1],DAMPING:[5,0,10,.1],'BIAS-1':[50,0,100,1],'BIAS-2':[50,0,100,1],'LIN 25':[25,0,100,.1],'LIN 50':[50,0,100,.1],'LIN 75':[75,0,100,.1],IN4MA:[380,0,4095,1],IN20MA:[3850,0,4095,1],'PT 4MA':[400,0,4095,1],'PT 20MA':[3950,0,4095,1]});
menu.USER=Array.from({length:17},(_,j)=>(4+j)+'mA');
menu.USER.forEach((v,j)=>ranges[v]=[+(6.25*j).toFixed(2),0,100,.1]);
function curve(w){
 if(config['LIN/SHA']==='SHAPE'){let v=config.SHAPE;if(v==='S.F 0.20')return Math.sqrt(w);let z=v==='S.F 4.00'?25:50;return (z**w-1)/(z-1)}
 const user=config['LIN/SHA']==='USER',n=user?16:4;
 const i=Math.min(n-1,Math.floor(w*n)),a=user?menu.USER.map(k=>config[k]):[0,config['LIN 25'],config['LIN 50'],config['LIN 75'],100];
 return (a[i]+(a[i+1]-a[i])*(w*n-i))/100;
}
function outputMA(){
 const x=config['PT R/D']==='4-20mA'?s.x:1-s.x;
 return 4+16*((config['PT 4MA']+(config['PT 20MA']-config['PT 4MA'])*x)-400)/3550
}
function defaults(){return Object.fromEntries([...Object.entries(choices),...Object.entries(ranges)].map(([k,x])=>[k,x[0]]))}
let config=defaults(),saved,H,heldTimer,downTime,pressedKey,holding=false;
const jobs={free:'Выберите задание или исследуйте меню.',cal:'Поворотный привод с возвратной пружиной. Выполните обычную автокалибровку.',hart:'Измените адрес 05 на 00 без сброса остальных настроек.',test:'Ступень 10 %, интервал 10 с. Дождитесь 20 % и выйдите в RUN.',install:'Проверьте оба предела датчика. Вернитесь в RUN.',inv:'Включите обратный вход 20-4mA. При 4 мА клапан должен открыться.'};
const desc=['Расчёт смещения','Проверка закрытия','Проверка открытия','Диапазон датчика','Нижний предел и центр','Направление и верхний предел'];
function startJob(j){
 const task=j;j=String(j).startsWith('u:')?'free':j;
 clearHold();config=defaults();saved=null;if(j==='hart')config.HARTADD=5;
 H={job:j,safe:false,offline:j!=='hart',tips:true,mode:'run',stack:[],locked:true,errors:0,log:[],message:'',done:false,tunes:0,at:0,test:false,limits:false,reset:false};
 H.task=task;$('log').replaceChildren();$('mission').value=task;press($('slow'),false);s=initial();s.cmd=4;s.paused=false;$('fault').value='ok';$('drive').value=4;solve(s,0);globalThis.Tutor?.start(task);drawPanel()
}
function controllerTarget(i){
 if(H?.mode==='manual'||H?.mode==='test')return H.sp/100;
 if(H?.mode==='install')return H.idx===0?1:0;
 if(H?.mode==='cal')return [ .5,.35,.65,.5,0,1 ][H.stage];
 const raw=380+3470*(i-4)/16;
 i=4+16*(raw-config.IN4MA)/Math.max(1,config.IN20MA-config.IN4MA);
 let w=cl((i-(config.SPLIT==='12-20mA'?12:4))/(config.SPLIT==='4-20mA'?16:8));
 if(config.INPUT==='20-4mA')w=1-w;
 if(w*100<=config.SHUT)return 0;if(w*100>=config.FULLOPE)return 1;
 return (config.ZERO+(config.SPAN-config.ZERO)*curve(w))/100;
}
const current=()=>H.stack.at(-1),item=()=>current()?menu[current().name][current().i]:'';
function push(name,i=0){H.mode='list';H.stack.push({name,i})}
function log(t){H.log.unshift(t);H.log.length=Math.min(60,H.log.length);$('log').replaceChildren(...H.log.map(x=>{let li=document.createElement('li');li.textContent=x;return li}))}
function err(msg){H.errors++;H.message=msg;log('× '+msg)}
function success(){if(H.done||H.job==='free')return;H.done=true;log('✓ Задание выполнено');try{localStorage.setItem('cis.passed.asd','1')}catch{}}
function run(){H.mode='run';H.stack=[];H.locked=true;
 if(H.job==='test'&&H.test||H.job==='install'&&H.limits||H.job==='inv'&&config.INPUT==='20-4mA')success()}
function reboot(){run();H.mode='boot';H.at=s.t}
function allow(){if(H.safe)return true;err('Сначала подтвердите разрешение хода на учебном стенде.');return false}
function edit(name){H.mode='edit';H.field=name;H.draft=name==='LOCK'?(H.locked?'ON':'OFF'):config[name]}
function startTune(short=false){
 if(!allow())return;
 H.short=short;H.mode='cal';H.at=s.t;H.stage=5;H.locked=true;H.max=0;H.min=1;H.low=1;H.stack=[]
}
// Команды стенда для ASD-5000. Путь меню открыт так же, как после входа кнопками.
const asdCommands=()=>{
 const tests=i=>{H.stack=[{name:'ROOT',i:5},{name:'TEST',i}];H.locked=false},cal=()=>['cal','end'].includes(H.mode);
 return [
  {g:'Калибровка',t:'Автокалибровка',note:'ROTARY, SINGLE, CAL-1',move:1,go(){Object.assign(config,{TYPE:'ROTARY',ACT:'SINGLE',CAL:'CAL-1'});startTune()},busy:cal},
  {g:'Калибровка',t:'Калибровка STA/END',note:'Только ноль и конец хода',move:1,go:()=>startTune(true),busy:cal},
  {g:'Тесты',t:'Ступенчатый тест',note:'Ступень 10 %, интервал 10 с. Остановка — «Вернуть в RUN»',move:1,go(){tests(0);config.CMD=10;config.TIME=10;startTest()},end:()=>'тест идёт'},
  {g:'Тесты',t:'Проверка монтажа INSTALL',note:'Ent на панели подтверждает каждый упор',move:1,go(){tests(1);H.mode='install';H.idx=0;H.at=s.t},end:()=>'дождитесь упора и нажмите Ent'},
  {g:'Настройка',t:'Вход '+(config.INPUT==='4-20mA'?'20-4mA':'4-20mA'),note:'Сейчас '+config.INPUT,move:1,go(){config.INPUT=config.INPUT==='4-20mA'?'20-4mA':'4-20mA';log('INPUT '+config.INPUT)},end:()=>'INPUT '+config.INPUT}];
};
function startTest(){H.mode='test';H.sp=0;H.at=s.t;H.dir=1;H.steps=0;H.autosteps=0;H.reached=H.test=false}
function finishEdit(){
 let k=H.field,v=H.draft;
 if(k==='LIN/SHA'){config[k]=v;if(v==='SHAPE')return edit('SHAPE');if(v==='USER')return push('USER')}
 if(k==='LOCK'){if(v==='ON'){run();return}H.locked=false;H.stack=[];push('ROOT',4);return}
 if(k==='TYPE'){if(H.job==='cal'&&v!=='ROTARY')return err('На стенде поворотный привод. Выберите ROTARY.');config.TYPE=v;return edit(v==='ROTARY'?'ACT':'CAL')}
 if(k==='ACT'){if(H.job==='cal'&&v!=='SINGLE')return err('Одна рабочая полость и возвратная пружина. Нужен SINGLE.');config.ACT=v;return edit('CAL')}
 if(k==='CAL'){if(H.job==='cal'&&v!=='CAL-1')return err('Для этого задания выбран обычный режим CAL-1.');config.CAL=v;return startTune()}
 if(k==='INPUT'&&v!==config.INPUT){if(H.job==='inv'&&v!=='20-4mA')return err('Для задания нужен обратный вход 20-4mA.');if(!allow())return}
 if(k==='CMD'){if(H.job==='test'&&v!==10)return err('Проверьте размер ступени. Требуется 10 %.');config.CMD=v;return edit('TIME')}
 if(k==='TIME'){if(H.job==='test'&&v!==10)return err('Требуется интервал 10 секунд.');if(!allow())return;config.TIME=v;startTest();return}
 if(k==='HARTADD'){
  if(!H.offline)return err('Сеанс HART активен. Отключите обмен на стенде до записи.');
  if(H.job==='hart'&&v!==0)return err('Адрес должен быть 00. Запись отменена тренажёром.');
  if(config.HARTADD!==v){if(!allow())return;config.HARTADD=v;H.written=v===0;reboot();return}
 }else if(k==='SAVE'){if(v==='SAV YES')saved={...config}}
 else if(k==='RESTORE'){if(v==='RES YES'){if(!saved)return err('Сначала сохраните набор параметров.');config={...saved}}}
 else config[k]=v;
 H.mode='list'
}
function enter(){
 const k=item(),n=current().name;
 if(k==='LOCK'){edit('LOCK');return}
 if(H.locked)return err('Снимите LOCK.');
 if(n==='MONITOR'){H.mode='monitor';return}
 if(menu[k])return push(k);
 if(k==='MANUAL'){if(allow()){H.mode='manual';H.sp=Math.round(s.x*100)}return}
 if(k==='TUNE')return edit('TYPE');
 if(k==='STA/END')return startTune(true);
 if(k==='COLD'){reboot();return}
 if(k==='RESET'){
  if(H.job!=='free')return err('RESET сбрасывает все параметры. Для задания этот пункт не подходит.');
  if(!allow())return;config=defaults();H.reset=true;H.message='Параметры сброшены. Требуется автокалибровка.';run();return
 }
 if(k==='ST TEST')return edit('CMD');
 if(k==='INSTALL'){if(allow()){H.mode='install';H.idx=0;H.at=s.t}return}
 if(n==='PST'&&(k==='ON'||k==='OFF')){config.PST=k;H.stack.pop();H.message='PST '+k+'. Испытание со срабатыванием доступно в комплексе.';return}
 if(choices[k]||ranges[k])return edit(k);
 H.mode='reference'
}
function testStep(d,auto){
 H.sp=cl(H.sp+config.CMD*d,0,100);H.steps++;
 if(H.sp===100)H.dir=-1;if(H.sp===0)H.dir=1;
 if(auto)H.autosteps++;else H.at=s.t
}
function tickPanel(){
 if(H.mode==='boot'&&s.t-H.at>=1.8){run();if(H.job==='hart'&&H.written&&config.HARTADD===0)success()}
 if(H.mode==='test'){while(s.t-H.at>=config.TIME){testStep(H.dir,true);H.at+=config.TIME}
  if(H.autosteps>=2&&s.x>=.19&&config.CMD===10&&config.TIME===10)H.reached=true}
 if(H.mode==='cal'){
  let idx=Math.floor((s.t-H.at)/3.2);
  H.max=Math.max(H.max,s.x);H.min=Math.min(H.min,s.x);
  if(idx===1)H.low=Math.min(H.low,s.x);
  if(idx>=1&&H.max<.94||idx>=2&&H.low>.06||s.fault==='fail'&&idx>=1){H.mode='error';err('Ход не подтверждён. Проверьте подачу воздуха на стенде.');return}
  if(idx>=(H.short?2:6)){H.mode='end';H.at=s.t;
   if(!H.short){H.tunes++;H.reset=false;if(H.job==='cal')success()}log('END');return}
  H.stage=5-idx
 }
 if(H.mode==='end'&&s.t-H.at>2)run()
}
// Нажатие после обработки передаётся учебнику: запись своей операции или проверка шага.
function key(k){keyCore(k);globalThis.Tutor?.onKey?.(k,k==='L'?'M':k,({M:'Mo',U:'▲',D:'▼',E:'Ent',L:'Mo 5 с'})[k])}
function keyCore(k){
 H.message='';const e=k==='E',back=k==='M',d=k==='U'?1:k==='D'?-1:0;
 log(({M:'Mo',U:'▲',D:'▼',E:'Ent',L:'Mo 5 с'})[k]+' · '+screenText());
 if(H.mode==='boot'||H.mode==='end')return;
 if(H.mode==='cal'){if(back){err('Цикл прерван кнопкой Mo.');reboot()}return}
 if(H.mode==='error'){if(back)run();return}
 if(H.mode==='run'){
  if(k==='L'){if(allow())edit('TYPE')}else if(back)H.mode='mode';else err('Из RUN вход в меню выполняется кнопкой Mo.');return
 }
 if(H.mode==='mode'){if(back)run();else if(e)push('ROOT',6);else err('Для перехода к LOCK нажмите Ent.');return}
 if(H.mode==='list'){
  if(back){if(H.stack.length>1)H.stack.pop();else run()}
  else if(e)enter();else if(H.locked)err('Сначала откройте LOCK кнопкой Ent.');
  else{let z=current(),l=menu[z.name].length;z.i=(z.i-d+l)%l}return
 }
 if(H.mode==='edit'){
  if(back){if(H.stack.length)H.mode='list';else run();return}
  if(e)return finishEdit();
  let c=choices[H.field];if(c)H.draft=c[(c.indexOf(H.draft)-d+c.length)%c.length];
  else{let [,lo,hi,st]=ranges[H.field];H.draft=+cl(H.draft+st*d,lo,hi).toFixed(2)}return
 }
 if(H.mode==='test'){
  if(back){H.mode='list';if(H.reached)H.test=true;else if(H.job==='test')err('Тест остановлен до двух автоматических шагов и подтверждения хода.')}
  else if(d)testStep(d,false);return
 }
 if(H.mode==='manual'){if(back)H.mode='list';else if(d)H.sp=cl(H.sp+d,0,100);return}
 if(H.mode==='install'){
  if(back){H.mode='list';return}
  if(!e)return;
  if(Math.abs(s.x-(1-H.idx))>.005||s.t-H.at<.5)return err('Дождитесь остановки в крайнем положении.');
  if(H.idx===0){H.idx=1;H.at=s.t}else{H.mode='list';H.limits=true}return
 }
 if(back||e)H.mode='list'
}
function screenText(){
 let p=H.mode,k=item(),v=H.draft;
 if(p==='run')return config['SV%/MA']==='SV %'?'SV '+((s.cmd-4)*6.25).toFixed(1):'IN '+s.cmd.toFixed(2);
 if(p==='mode')return 'MODE';if(p==='list')return k;
 if(p==='edit'){
  if(H.field==='HARTADD')return String(v).padStart(2,'0');
  if(typeof v==='number')return (['CMD','TIME'].includes(H.field)?H.field+' ':'')+v.toFixed(H.field==='I-GAIN'||H.field==='DAMPING'?2:ranges[H.field][3]<1||H.field==='CMD'?1:0);
  return v
 }
 if(p==='monitor')return {CHECK:s.fault==='fail'?'AIR':'OK',MILEAGE:Math.floor(s.t)+' s',CENTER:'CEN 50.0',ANGLE:'ANG 50.0',TNUMBER:'N '+H.tunes,NE107:s.fault==='fail'?'!':'OK',SENSOR:'MPS',VERSION:'SIM 0.10',TUNBIAS:'AUTO'}[k];
 return {manual:'CMD '+H.sp?.toFixed(1),test:'SV '+H.sp?.toFixed(1),boot:'REBOOT',end:'END',cal:'STEP '+H.stage,error:'STOP',install:(H.idx?'MIN ':'MAX ')+(25+s.x*50).toFixed(1),reference:k}[p]
}
function guidance(){
 const p=H.mode,k=item(),j=H.job;
 if(H.done)return '✓ '+({hart:'Записан адрес 00. Перезапуск завершён.',test:'Две ступени подтверждены. Возврат в RUN.',cal:'Калибровка завершилась индикацией END.',install:'Оба предела проверены. Возврат в RUN.',inv:'Вход 20-4mA. При 4 мА клапан открыт.'}[j]);
 if(H.message)return H.message;
 if(p==='boot')return 'Перезапуск после записи или команды. Дождитесь RUN.';
 if(p==='cal')return desc[H.stage]+'. Время сжато. Mo прервёт цикл.';
 if(p==='test')return (H.reached?'Нажмите Mo для остановки. ':'До шага '+Math.ceil(config.TIME-s.t+H.at)+' с. ')+'Внешнее задание отключено. Выход по Mo.';
 if(p==='manual')return '▲ и ▼ меняют команду вручную. Mo возвращает управление токовой петле.';
 if(p==='install')return 'Дождитесь остановки и нажмите Ent. Учебный датчик охватывает 25–75 %.';
 if(p==='reference')return 'T-OFSET · смещение целевого положения. Диапазон для этой прошивки не подтверждён. Mo — назад.';
 if(p==='edit'&&['IN4MA','IN20MA','PT 4MA','PT 20MA'].includes(H.field))return 'Учебные коды преобразователя. Вход '+num(s.cmd,2)+' мА, выход PT '+num(outputMA(),2)+' мА. Ent фиксирует значение.';
 if(p==='monitor')return 'Данные виртуального стенда. Mo — назад.';
 if(!H.tips)return jobs[j];
 if((H.test||H.limits)&&p==='list')return 'Mo — на уровень выше, затем вернитесь в RUN.';
 if(p==='run')return (j==='free'?'Mo — меню. Удержание Mo 5 с — быстрая калибровка.':jobs[j]+' '+(!H.safe?'Разрешите ход.':j==='hart'&&!H.offline?'Отключите обмен.':j==='cal'?'Удерживайте Mo 5 с.':'Нажмите Mo.'));
 if(p==='mode')return 'Ent → LOCK. При возврате в RUN блокировка включается снова.';
 if(p==='edit'&&H.field==='CAL'&&!H.safe)return 'Нужно разрешение хода. Это условие тренажёра.';
 if(p==='edit')return ({TYPE:'Выберите LINEAR или ROTARY, затем Ent.',ACT:'DOUBLE — двойного действия. SINGLE — с возвратной пружиной.',CAL:'CAL-1 — обычный ход. CAL-2 — при сильном трении и колебаниях.',LOCK:'Стрелками выберите OFF и подтвердите Ent.',HARTADD:'Адрес 00–63. Стрелки меняют значение, Ent записывает. Изменение вызовет перезапуск.',CMD:'Выберите размер шага в процентах. Ent — интервал.',INPUT:'4-20mA — прямой вход. 20-4mA — обратный: при 4 мА клапан открыт. Ent — сохранить.',TIME:'Установите интервал в секундах. Ent запускает тест.'})[H.field]||'▲ / ▼ — значение. Ent — сохранить. Mo — отменить.';
 if(H.locked)return 'Ent → ON. Снимите блокировку для доступа к параметрам.';
 const goal=({hart:['PARAMET','SUBPARA','HARTADD'],test:['TEST','ST TEST'],cal:['AUTOTUN','TUNE'],install:['TEST','INSTALL'],inv:['PARAMET','INPUT']})[j]?.[H.stack.length-1];
 if(goal){const z=current(),a=menu[z.name],i=a.indexOf(goal);if(i<0)return 'Mo — вернитесь на уровень выше.';if(k===goal)return 'Откройте '+k+' кнопкой Ent.';return ((i-z.i+a.length)%a.length<=a.length/2?'▼':'▲')+' до '+goal+', затем Ent.'}
 return '▲ / ▼ — выбор. Ent — войти. Mo — назад.'
}
// Семисегментные цифры рисует общая графика панелей. Без неё остаётся текст.
function digits(v){const g=globalThis.Positioners?.art;if(g)g.seg($('digits'),v);else put('digits',v)}
function drawPanel(){
 $('stemBar').firstChild.style.width=(s.x*100)+'%';put('travel','PT '+num(outputMA(),2)+' мА');
 let v=config.PVRVDV,pc=(v==='REV'?1-s.x:v==='DEV'?s.target-s.x:s.x)*100;
 put('what',v);digits(H.mode==='boot'?'----':pc.toFixed(1));put('legendLCD',screenText());
 put('flags',(!H.offline?'♥  ':'')+(s.fault==='fail'?'⚠':s.err>.003?'▲':s.err<-.003?'▼':'○')+(H.mode==='run'&&config['SV%/MA']==='LOOP MA'?'  mA':''));
 const cat=H.stack[0]?.i,st=['run','test','cal','end','boot'].includes(H.mode)?'RUN':['DISP','MAN','MON','AUTO','PARM','TEST','LOCK'][cat];
 for(const i of $('indicators').children)i.classList.toggle('lit',i.textContent===st||i.textContent==='LOCK'&&(H.locked||H.mode==='test'));
 put('crumb',H.stack.map(z=>menu[z.name][z.i]).join(' › ')||('RUN · HART '+String(config.HARTADD).padStart(2,'0')));
 put('score',H.done?'✓ Готово · ошибок '+H.errors:'Ошибок '+H.errors);
 put('guide',guidance());$('guide').style.color=H.done?'var(--fluid)':H.message?'var(--wire)':'var(--ink)';
 press($('link'),H.offline);put('link',H.offline?'HART отключён':'Отключить HART');press($('safe'),H.safe);put('safe',H.safe?'Ход разрешён':'Разрешить ход');press($('hint'),H.tips);
 globalThis.Tutor?.update();
}
function clearHold(){clearTimeout(heldTimer);if(pressedKey)pressedKey.classList.remove('down');pressedKey=null;holding=false;$('held').style.width='0'}
function wirePanel(){
 $('indicators').innerHTML=split('DISP|MAN|MON|RUN|AUTO|PARM|TEST|LOCK').map(x=>'<i>'+x+'</i>').join('');
 if(globalThis.Positioners)$('terms').innerHTML=Positioners.art.asd();
 $('mission').onchange=()=>startJob($('mission').value);$('restart').onclick=() =>startJob(H.task||H.job);
 for(const [id,k] of [['safe','safe'],['link','offline'],['hint','tips']])$(id).onclick=()=>{H.message='';H[k]=!H[k];drawPanel()};
 for(const b of document.querySelectorAll('[data-key]')){
  let k=b.dataset.key;
  b.oncontextmenu=e=>e.preventDefault();
  b.onpointerdown=e=>{
   if(e.button||pressedKey)return;
   b.setPointerCapture(e.pointerId);pressedKey=b;downTime=performance.now();b.classList.add('down');
   if(k==='M'&&H.mode==='run'){
    const track=()=>{if(pressedKey!==b)return;let r=cl((performance.now()-downTime)/5000);$('held').style.width=100*r+'%';
    if(r===1){holding=true;key('L');drawPanel()}else heldTimer=setTimeout(track,25)};track()
   }else if((k==='U'||k==='D')&&['edit','manual'].includes(H.mode)&&(H.mode==='manual'||!choices[H.field]))heldTimer=setTimeout(function repeat(){if(pressedKey!==b)return;holding=true;key(k);drawPanel();heldTimer=setTimeout(repeat,95)},450)
  };
  b.onpointerup=e=>{if(pressedKey!==b)return;const act=!holding,long=k==='M'&&H.mode==='run'&&performance.now()-downTime>=5000;clearHold();if(act)key(long?'L':k);drawPanel()};
  b.onlostpointercapture=b.onpointercancel=()=>{if(pressedKey===b)clearHold()};
  b.onclick=e=>{if(!e.detail){key(k);drawPanel()}}
 }
 addEventListener('blur',clearHold);
 startJob('free')
}
