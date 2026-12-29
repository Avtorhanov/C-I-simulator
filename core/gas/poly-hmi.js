// Панель Polytron 8310: три магнитные зоны ▲, ▼M, OK, меню и функции. Состояние прибора — poly-model.js.
// Ход функций — РЭ Dräger Polytron 8200/8310 на русском, с. 11–24. Меню и надписи — Instructions for use, ред. 08, с. 15–37 и 60–86. Экран — poly-face.js, уроки — poly-lessons.js.
// Условно: порядок строк на странице, тексты сообщений без образца в РЭ, автовыход из меню.
const PolyHmi=(()=>{
 const P=typeof PolyModel==='object'?PolyModel:require('./poly-model');
 const G=()=>typeof Gas==='object'?Gas:require('./model');
 const HOLD={info:3,quick:1,pass:3,zero:5},REPEAT=.5,RATE=.1,IDLE={info:30,menu:600};
 // Строки дисплея: [английский, немецкий]. Все — только здесь.
 const STR={
  toMeas:['Back to measure','Zurück zur Messung'],back:['Back','Zurück'],toMenu:['Back to menu','Zurück zum Menü'],
  next:['Next','Weiter'],ok:['Confirm','Bestätigen'],on:['Enable','Ein'],off:['Disable','Aus'],isOn:['On','Ein'],isOff:['Off','Aus'],
  menu:['Menu','Menü'],quick:['Quick menu','Schnellmenü'],info:['Information','Information'],cal:['Calibration','Kalibrierung'],set:['Settings','Einstellungen'],
  inst:['Instrument','Instrument'],sensor:['Sensor','Sensor'],log:['Data logger','Datenspeicher'],comm:['Communication','Kommunikation'],
  warnings:['Warnings','Warnungen'],faults:['Faults','Fehler'],status:['Device flags','Geräte Status'],modules:['Modules','Module'],
  lastCal:['Last cal. date','Letztes Kal. Dat.'],nextCal:['Next cal. date','Nächstes Kal. Dat.'],logState:['Logger status','Logger Status'],graph:['Graph','Grafik'],
  zero:['Zero calibration','Nullpkt. Kalibr.'],span:['Span calibration','Empf. Kalibrierun'],auto:['Auto calibration','Auto Kalibrierun'],
  sil:['SIL activation','SIL-Aktivierung'],alarm:['Alarm & Relays','Alarm & Relais'],passwords:['Passwords','Kennwörter'],date:['Date and time','Datum und Zeit'],lang:['Language','Sprache'],
  fkey:['Function key','Funktionstaste'],factory:['Device init','Geräteinit.'],dongle:['SW dongle','SW Dongle'],display:['Display','Anzeige'],
  alarmOn:['Alarm on/off','Alarm ein/aus'],relay1:['Relay A1','Relais A1'],relay2:['Relay A2','Relais A2'],alarm1:['Alarm A1','Alarm A1'],alarm2:['Alarm A2','Alarm A2'],
  test1:['Set alarm A1','Alarm A1 setzen'],test2:['Set alarm A2','Alarm A2 setzen'],testF:['Set fault','Fehler setzen'],
  passCal:['Calibration PWD','Kennwort Kalibr.'],passSet:['Settings PWD','Kennwort Einst.'],
  dLog:['Datalogger dongle','Datenlogger-Dongle'],dSens:['Sensor test dongle','Sensortest-Dongle'],dDiag:['Diagnostic dongle','Diagnosedongle'],
  contrast:['Display contrast','Kontrast'],dMode:['Display mode','Betriebsart'],dTest:['Displaytest','Displaytest'],
  hart:['HART interface','HART Schnittst'],analog:['Analog interface','Analog Schnittst'],profibus:['Profibus address','Profibus Adresse'],
  addr:['Polling address','Polling Adresse'],uid:['Unique identifr','Unique Identifr'],tag:['Tag','Tag'],regard:['REGARD','REGARD'],
  iFault:['Fault current','Fehlerstrom'],warnOn:['Warning','Warnung'],warnT:['Warning interval','Warn.-Intervall'],iWarn:['Warning current','Warnungsstrom'],
  maintType:['Maint. signal','Wartungssignal'],iMaint:['Maint. current','Wartungsstrom'],offset:['Analog offset','Analog Offset'],
  setI:['Set current','Stromsig. setzen'],setC:['Set concentr.','Konz. setzen'],outF:['Set fault','Fehler setzen'],outW:['Set warning','Warnung setzen'],outM:['Set mainten.','Wartung setzen'],
  autoOn:['Auto calibration','Autokalibrierun'],type:['Sensor type','Sensortyp'],gas:['Gas settings','Gas-Einst.'],sensInit:['Init. channel','Kanal-Initial.'],interval:['Cal. Interval','Kal.-Intervall'],
  logOn:['Datalogr. on/off','Datensp. ein/aus'],logCfg:['Data logger','Einst. Datensp.'],logClear:['Clear data logge','Datensp. löschen'],
  trigOn:['Trigger on/off','Trigger ein/aus'],trigThr:['Trigger Value','Trigger Wert'],logMode:['Stack/Roll','Stack/Roll'],logTime:['Sample Time','Speicherinterv.'],logPeak:['Peak/Average','Spitze/Mittelw.'],
  review:['SIL parameters','SIL-Parameter'],vital:['Sensor vitality','Vitalität'],bump:['Bumptest','Bumptest'],
  enterPass:['Enter password','Kennw. eingeben'],wrong:['Wrong password','Falsches Kennwort'],
  startup:['Initialization','Initialisierung'],warm:['Sensor ready in','Sensor bereit in'],soft:['SW version','SW-Version'],
  noWarn:['No warnings','Keine Warnungen'],noFault:['No faults','Keine Fehler'],wait:['please wait...','bitte warten...'],
  zeroGas:['Apply zero gas','Nullgas zuführen'],spanGas:['Gas flow ON','Gasflow an'],actual:['Actual value','Istwert'],value:['Value','Wert'],failed:['Calibration failed','Kalibrierung fehlgeschlagen'],
  valueOk:['Value OK?','Messwert OK?'],repeat:['Redo','Ändern'],accept:['Accept value','Speichern'],setDate:['Set date and time first','Erst Datum und Zeit setzen'],
  threshold:['Threshold','Schwelle'],rising:['Rising','Steigend'],falling:['Falling','Fallend'],latch:['Latching','Selbsthaltend'],latchS:['Latching','Selbsth.'],nolatch:['Non-latching','Nicht selbsth.'],
  ackYes:['Acknowledgeable','Quittierbar'],ackNo:['Non-acknowl.','Nicht quittierbar'],ackPre:['Pre-acknowl.','Vorquittierbar'],hyst:['Hysteresis','Hysterese'],
  normal:['Normally energized','Normal erregt'],onAlarm:['Energ. on alarm','Alarm erregt'],
  password:['Password','Kennwort'],dateRow:['Date','Datum'],timeRow:['Time','Zeit'],reset:['Reset to factory settings?','Auf Werkseinst. zurücksetzen?'],
  disable:['Deactivation func.','Deaktiv. Funktion'],disabled:['Deactivated. Power cycle to enable.','Deaktiviert. Aktiv nach Neustart.'],notInst:['Not installed','Nicht installiert'],
  standard:['Standard','Standard'],noRead:['Non-display','Keine Anzeige'],address:['Address','Adresse'],current:['Current','Strom'],
  static:['Static','Statisch'],dynamic:['Dynamic','Dynamisch'],notAvail:['Not available','Nicht verfügbar'],noAlarms:['Inhibit all alarms','Alle Alarme ausschalten'],yesAlarms:['Enable all alarms','Alle Alarme einschalten'],
  iOn:['Set current out','Setze Stromausg.'],iOff:['Current off','Strom aus'],cOn:['Set concentr. out','Setze Konz.ausg.'],cOff:['Concentration off','Konzentration aus'],conc:['Conc.','Konz.'],
  reserved:['Reserved','Reserviert'],range:['Range','Messbereich'],unit:['Unit','Einheit'],days:['days','Tage'],
  roll:['Roll','Roll'],stack:['Stack','Stack'],peak:['Peak','Spitze'],average:['Average','Mittelwert'],clearQ:['Clear data logger?','Datenspeicher löschen?'],
  Methane:['Methane','Methan'],Propane:['Propane','Propan'],Ethylene:['Ethylene','Ethylen'],Hexane:['n-Hexane','n-Hexan'],
  installed:['Installed','Installiert'],partNo:['Part No.','Sachnr.'],relayMod:['Relay module','Relaismodul'],instInfo:['Instrument Info','Geräte-Info'],sensInfo:['Sensor Info','Sensor-Info'],sensCfg:['Sensor Config.','Sensor-Konfig.'],
  w101:['Data logger 100 % full','Datenspeicher 100 % voll'],w102:['Data logger 90 % full','Datenspeicher 90 % voll'],w104:['Date and time not set','Datum und Zeit nicht gesetzt'],w113:['Alarms inhibited','Alarme ausgeschaltet'],
  w164:['Sensor warm-up','Sensor läuft ein'],w167:['Cal. interval expired','Kal.-Intervall abgelaufen'],
  f10:['4-20 mA not connected','4-20 mA nicht angeschl.'],f45:['No sensor detected','Kein Sensor erkannt'],f51:['Faulty zero adjustment','Nullpunktfehler'],f55:['Faulty span adjustment','Fehler Empf.kal.']};
 const T=(s,k)=>{const x=STR[k];return x?x[s.cfg.lang==='de'?1:0]:String(k)};
 const code=n=>'#'+String(n).padStart(3,'0');
 const two=n=>String(n).padStart(2,'0');
 const day=t=>{const d=new Date(t);return two(d.getUTCDate())+'.'+two(d.getUTCMonth()+1)+'.'+d.getUTCFullYear()};
 const hour=t=>{const d=new Date(t);return two(d.getUTCHours())+':'+two(d.getUTCMinutes())};

 // ---------- Меню: s — вложенные пункты, без s — функция с тем же ключом
 const m=(k,...s)=>({k,s});
 const INFO=m('info',m('inst','warnings','faults','status','modules'),m('sensor','lastCal','nextCal'),m('log','logState','graph'));
 const CAL=m('cal','zero','span','auto');
 const SET=m('set','sil',m('inst',m('alarm','alarmOn','relay1','relay2','alarm1','alarm2','test1','test2','testF'),m('passwords','passCal','passSet'),'date','lang','fkey','factory',m('dongle','dLog','dSens','dDiag'),m('display','contrast','dMode','dTest')),
  m('comm',m('hart','addr','uid','tag','regard'),m('analog','iFault','warnOn','warnT','iWarn','maintType','iMaint','offset','setI','setC','outF','outW','outM'),'profibus'),
  m('sensor','autoOn','type','gas','sensInit','interval'),m('log','logOn',m('logCfg','trigOn','trigThr','logMode','logTime','logPeak'),'logClear'));
 const ROOT={quick:m('quick','faults','warnings','modules','lastCal','nextCal'),cal:m('menu',INFO,CAL),set:m('menu',INFO,CAL,SET)};
 const keyOf=x=>typeof x==='string'?x:x.k;
 function items(s,node,depth){
  const list=node.s.filter(x=>keyOf(x)!=='auto'||s.cfg.sens.auto);
  return [{k:depth?'back':'toMeas',icon:'back'},...list.map(x=>({k:keyOf(x),icon:typeof x==='string'?'fn':'dir',node:typeof x==='string'?null:x}))];
 }

 // ---------- Поля ввода: значение хранится целым числом шагов, чтобы не копить ошибку
 const num=(min,max,step,d,unit='')=>({kind:'num',min,max,step,d,unit});
 const CHARS='_0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-';
 const txt=chars=>({kind:'text',chars});
 const show=(sp,v)=>sp.kind==='num'?v.toFixed(sp.d)+(sp.unit?' '+sp.unit:''):v;
 function open(sp,v){
  if(sp.kind==='num')return {sp,pos:0,segs:[{n:Math.round(v/sp.step),min:Math.round(sp.min/sp.step),max:Math.round(sp.max/sp.step)}]};
  if(sp.kind==='text')return {sp,pos:0,segs:[...v].map(c=>({n:Math.max(0,sp.chars.indexOf(c)),min:0,max:sp.chars.length-1,loop:true}))};
  return {sp,pos:0,segs:sp.fields.map((f,i)=>({n:v[i],min:f[0],max:f[1],loop:true}))};
 }
 const segText=(e,i)=>{const x=e.segs[i];return e.sp.kind==='num'?(x.n*e.sp.step).toFixed(e.sp.d):e.sp.kind==='text'?e.sp.chars[x.n]:String(x.n).padStart(e.sp.fields[i][2]||2,'0')};
 const value=e=>e.sp.kind==='num'?+(e.segs[0].n*e.sp.step).toFixed(6):e.sp.kind==='text'?e.segs.map((x,i)=>segText(e,i)).join(''):e.segs.map(x=>x.n);
 // Один шаг: после двадцатого повтора число меняется десятками.
 function turn(x,d,rep=0){
  const by=!x.loop&&rep>20&&x.n%10===0?10:1,n=x.n+d*by;
  return x.loop?(n>x.max?x.min:n<x.min?x.max:n):Math.max(x.min,Math.min(x.max,n));
 }
 // Сколько держать клавишу, чтобы подойти к значению и не проскочить. 0 — короткое касание.
 function reach(x,d,goal){
  const y={...x};let k=0;y.n=turn(y,d);if((goal-y.n)*d<=0)return 0;
  while(k<400){const n=turn(y,d,k+1);if((goal-n)*d<0||n===y.n)break;y.n=n;k++}
  return k?+(REPEAT+(k-1)*RATE+.02).toFixed(2):0;
 }

 // ---------- Функции. Каждая возвращает страницу: {lines, rows, live, auto}. Строка rows:
 //  {k, v, sp, set}      — поле ввода;  {k, on, pick} — вариант с отметкой;  {k, go} — действие;  последняя обычно back.
 const go=(k,f)=>({k,go:f,icon:k==='back'||k==='toMenu'?'back':'next'});
 const BACK={k:'back',go:s=>close(s),icon:'back'};
 const choose=(s,list,get,set,after)=>({rows:[...list.map(([k,v])=>({k,on:get()===v,pick:()=>{set(v);after?.();s.h.fn.shut=.7}})),BACK]});
 // Простое значение: ввод и Confirm.
 const single=(name,sp,get,set)=>(s,f)=>{f.t.v??=get(s);return {rows:[{k:name,v:show(sp,f.t.v),raw:f.t.v,sp,set:v=>{f.t.v=v}},go('ok',()=>{set(s,f.t.v);close(s)}),BACK]}};
 const onoff=(get,set)=>s=>choose(s,[['on',true],['off',false]],()=>get(s),v=>set(s,v));
 // Проверка сигнала: включена, пока открыта страница; выход возвращает в измерение (с. 19).
 const test=name=>s=>({test:true,rows:[...[['on',true],['off',false]].map(([k,v])=>({k,on:!!s.test[name]===v,pick:()=>{s.test[name]=v}})),BACK]});
 const pages=(...list)=>(s,f)=>({...list[f.page](s,f),n:f.page+1,of:list.length});
 const step1=(s,d=1)=>{s.h.fn.page+=d;s.h.fn.i=0;s.h.fn.left=null};
 const codes=(kind,none)=>(s,f)=>{const l=P[kind](s);f.page=Math.min(f.page,Math.max(0,l.length-1));
  return l.length?{lines:[code(l[f.page]),T(s,(kind==='faults'?'f':'w')+l[f.page])],n:f.page+1,of:l.length,scroll:l.length,rows:[BACK]}:{lines:[T(s,none)],rows:[BACK]}};
 const live=s=>{const c=s.channels[0];return c.pv.toFixed(1)+' '+s.cfg.sens.unit};
 const settled=s=>{const c=s.channels[0];return Math.abs(c.raw-c.input)<.3};
 const maint=s=>{s.maint=true};
 const dated=f=>(s,x)=>s.clock.set?f(s,x):{lines:[T(s,'setDate')],rows:[BACK]};
 function result(s,k,ok,more){log(s,k,{ok,gas:s.feed,input:s.channels[0].input,...more})}
 const busy=(sec,then)=>(s,f)=>({lines:[T(s,'wait')],wait:true,rows:[],auto(dt){f.left??=sec;f.left-=dt;if(f.left<=0){f.left=null;then(s,f)}}});
 const verdict=(s,f)=>({lines:f.t.ok?[T(s,'actual')]:[T(s,'failed'),code(f.id==='span'?55:51)],live:f.t.ok?live(s):'',rows:[go('next',()=>close(s))]});
 const alarmFn=i=>{
  const opt=(k,name,v)=>(s,f)=>({k,on:f.t[name]===v,pick:()=>{f.t[name]=v}}),cont=go('next',s=>step1(s));
  const page=(...rows)=>(s,f)=>({rows:[...rows.map(r=>typeof r==='function'?r(s,f):r),cont,BACK]});
  const field=(k,name,sp)=>(s,f)=>({k,v:show(sp(s),f.t[name]),raw:f.t[name],sp:sp(s),set:v=>{f.t[name]=v}});
  const all=pages(
   page(field('threshold','set',s=>num(0,s.cfg.sens.range,1,0,s.cfg.sens.unit))),
   page(opt('rising','rise',true),opt('falling','rise',false)),
   page(opt('latch','latch',true),opt('nolatch','latch',false)),
   page(opt('ackYes','ack','yes'),opt('ackNo','ack','no'),opt('ackPre','ack','pre')),
   page(field('hyst','hyst',s=>num(0,3,.5,1,s.cfg.sens.unit))),
   (s,f)=>({small:true,lines:[f.t.set+' '+s.cfg.sens.unit+' '+T(s,f.t.rise?'rising':'falling'),T(s,f.t.latch?'latch':'nolatch'),T(s,{yes:'ackYes',no:'ackNo',pre:'ackPre'}[f.t.ack]),T(s,'hyst')+' '+f.t.hyst.toFixed(1)],
    rows:[go('ok',()=>{const {ready,...v}=f.t;Object.assign(s.cfg.a[i],v);P.sync(s);close(s)}),BACK]}));
  return (s,f)=>{if(!f.t.ready)Object.assign(f.t,s.cfg.a[i],{ready:true});return all(s,f)};
 };
 const pass=k=>(s,f)=>{const sp=txt('_0123456789');f.t.v??=s.cfg[k];return {rows:[{k:'password',v:f.t.v,raw:f.t.v,sp,set:v=>{f.t.v=v}},go('ok',()=>{s.cfg[k]=f.t.v;close(s)}),BACK]}};
 const relay=i=>s=>choose(s,[['normal',true],['onAlarm',false]],()=>s.cfg.a[i].energ,v=>{s.cfg.a[i].energ=v});
 const view=f=>s=>({...f(s),rows:[BACK]});
 const out=(k,name,min,max)=>single(name,num(min,max,.1,1,'mA'),s=>s.cfg.out[k],(s,v)=>{s.cfg.out[k]=v});
 const ask=(text,act)=>s=>({lines:[T(s,text)],rows:[go('ok',()=>{act(s);close(s)}),BACK]});
 // Уставка тока или концентрации: отключить тревоги в контроллере, задать, включить, снять, включить тревоги (с. 22).
 const forced=(name,sp,make,on,off)=>pages(
  s=>({lines:[T(s,'noAlarms')],rows:[go('ok',()=>step1(s)),BACK]}),
  (s,f)=>({rows:[{k:name,v:show(sp(s),f.t.v??=name==='current'?4:0),raw:f.t.v,sp:sp(s),set:v=>{f.t.v=v}},go('next',()=>step1(s)),BACK]}),
  (s,f)=>({rows:[{k:on,on:!!s.force,pick:()=>{s.force=make(s,f.t.v);log(s,'force',{v:f.t.v})}},{k:off,on:!s.force,pick:()=>{s.force=null}},go('next',()=>{s.force=null;step1(s)}),BACK]}),
  s=>({lines:[T(s,'yesAlarms')],rows:[go('ok',()=>close(s))]}));
 const flow=s=>T(s,'spanGas')+' '+T(s,s.cfg.sens.gas);
 const zeroSp=s=>num(0,5,.1,1,s.cfg.sens.unit),spanSp=s=>num(1,s.cfg.sens.range,1,0,s.cfg.sens.unit);
 // Сводка SIL, строка до 20 знаков: порог, направление, самоблокировка; при отключённых тревогах — «Off».
 const lineS=(s,i)=>{const a=s.cfg.a[i];return 'A'+(i+1)+' '+(s.cfg.alarm?a.set+' '+(a.rise?'↑':'↓')+(a.latch?' '+T(s,'latchS'):''):T(s,'isOff'))};
 const FN={
  warnings:codes('warnings','noWarn'),faults:codes('faults','noFault'),
  // Коды неисправностей и предупреждений в шестнадцатеричном виде; 00 — кодов нет (с. 17).
  status:view(s=>{const l=[...P.faults(s),...P.warnings(s)].map(n=>n.toString(16).toUpperCase().padStart(2,'0'));while(l.length<12)l.push('00');return {lines:[l.slice(0,6).join(' '),l.slice(6,12).join(' ')]}}),
  modules(s,f){
   const list=[['relayMod',true,'---'],['hart',true,'---'],['dLog',s.dongle,'8317618'],['dSens',false,'8317619'],['dDiag',false,'8317860']];
   if(f.t.at!=null){const [k,on,no]=list[f.t.at];return {lines:[T(s,k),T(s,on?'installed':'notInst'),T(s,'partNo')+' '+no],rows:[{...BACK,go:()=>{f.i=f.t.at;f.t.at=null}}]}}
   return {rows:[...list.map(([k,on],i)=>({k,box:on,go:()=>{f.t.at=i;f.i=0}})),BACK]};
  },
  lastCal:view(s=>({lines:[day(s.calDate)]})),nextCal:view(s=>({lines:[s.cfg.sens.interval?day(P.nextCal(s)):T(s,'isOff')]})),
  logState:view(s=>({lines:[T(s,'log')+': '+T(s,s.dongle&&s.cfg.logger.on?'isOn':'isOff'),s.log.n+' / '+P.FULL]})),
  graph:s=>({graph:true,rows:[BACK]}),
  zero:dated(pages(
   s=>{maint(s);return {lines:[T(s,'zeroGas')],rows:[go('next',()=>step1(s)),go('toMenu',()=>close(s))]}},
   (s,f)=>({live:live(s),rows:[{k:'value',v:show(zeroSp(s),f.t.v??=0),raw:f.t.v,sp:zeroSp(s),set:v=>{f.t.v=v;step1(s)}},BACK]}),
   busy(3,(s,f)=>{const steady=settled(s);f.t.ok=P.zero(s,f.t.v);result(s,'zero',f.t.ok,{steady});step1(s)}),verdict)),
  span:dated(pages(
   s=>{maint(s);return {lines:[flow(s)],rows:[go('next',()=>step1(s)),go('toMenu',()=>close(s))]}},
   (s,f)=>({live:live(s),rows:[{k:'value',v:show(spanSp(s),f.t.v??=s.channels[0].conc),raw:f.t.v,sp:spanSp(s),set:v=>{f.t.v=v;step1(s)}},BACK]}),
   busy(3,(s,f)=>{const steady=settled(s);f.t.ok=P.span(s,f.t.v);result(s,'span',f.t.ok,{steady,v:f.t.v});step1(s)}),verdict)),
  auto:dated(pages(
   s=>{maint(s);return {lines:[T(s,'wait'),T(s,'zero')],wait:true,rows:[],auto(dt){const f=s.h.fn;f.left??=5;f.left-=dt;if(f.left>0||!settled(s))return;f.left=null;const ok=P.zero(s,0);result(s,'zero',ok,{auto:true,steady:true});f.t.ok=ok;step1(s,ok?1:4)}}},
   (s,f)=>({rows:[{k:'conc',v:show(spanSp(s),f.t.v??=s.channels[0].conc),raw:f.t.v,sp:spanSp(s),set:v=>{f.t.v=v}},{k:s.cfg.sens.gas,go(){},icon:'dot'},go('next',()=>step1(s)),go('toMenu',()=>close(s))]}),
   s=>({lines:[flow(s),T(s,'wait')],wait:true,live:live(s),rows:[],auto(dt){const f=s.h.fn,c=s.channels[0];if(!settled(s)||P.signal(c)<10){f.left=null;return}f.left??=8;f.left-=dt;if(f.left>0)return;f.left=null;f.t.ok=P.span(s,f.t.v);result(s,'span',f.t.ok,{auto:true,steady:true,v:f.t.v});step1(s,f.t.ok?1:2)}}),
   s=>({lines:[T(s,'valueOk')],live:live(s),rows:[{...go('accept',()=>close(s,true))},go('repeat',()=>{s.h.fn.page=0;s.h.fn.i=0})]}),
   (s,f)=>({lines:[T(s,'failed')],rows:[go('repeat',()=>{f.page=0;f.i=0}),go('toMenu',()=>close(s))]}))),
  sil:onoff(s=>s.cfg.sil,(s,v)=>{s.cfg.sil=v}),
  alarmOn:onoff(s=>s.cfg.alarm,(s,v)=>{s.cfg.alarm=v}),
  relay1:relay(0),relay2:relay(1),alarm1:alarmFn(0),alarm2:alarmFn(1),test1:test('a1'),test2:test('a2'),testF:test('fault'),
  passCal:pass('passCal'),passSet:pass('passSet'),
  date(s,f){
   const d=new Date(P.now(s));f.t.d??=[d.getUTCDate(),d.getUTCMonth()+1,d.getUTCFullYear()];f.t.h??=[d.getUTCHours(),d.getUTCMinutes()];
   const D={kind:'date',sep:'.',fields:[[1,31],[1,12],[2000,2099,4]]},H={kind:'date',sep:':',fields:[[0,23],[0,59]]},j=(v,x)=>v.map((n,i)=>String(n).padStart(x.fields[i][2]||2,'0')).join(x.sep);
   return {rows:[{k:'dateRow',v:j(f.t.d,D),raw:f.t.d,sp:D,set:v=>{f.t.d=v}},{k:'timeRow',v:j(f.t.h,H),raw:f.t.h,sp:H,set:v=>{f.t.h=v}},
    go('ok',()=>{const [a,b,c]=f.t.d;s.clock={base:Date.UTC(c,b-1,Math.min(a,new Date(Date.UTC(c,b,0)).getUTCDate()),...f.t.h),at:s.time,set:true};close(s)}),BACK]};
  },
  lang:s=>choose(s,[['English','en'],['Deutsch','de']],()=>s.cfg.lang,v=>{s.cfg.lang=v}),
  // Повторное подтверждение отключает выбранную функцию.
  fkey:s=>choose(s,['graph','faults','warnings','bump','vital'].map(k=>[k,k]),()=>s.cfg.fkey,v=>{s.cfg.fkey=s.cfg.fkey===v?null:v}),
  factory:ask('reset',s=>{Object.assign(s.cfg,P.instrument());P.sync(s);log(s,'factory')}),
  dLog:s=>s.dongle?{rows:[go('disable',()=>{s.dongle=false;log(s,'dongle');close(s)}),BACK]}:{lines:[T(s,'disabled')],rows:[BACK]},
  dSens:view(s=>({lines:[T(s,'notInst')]})),dDiag:view(s=>({lines:[T(s,'notInst')]})),
  contrast:single('contrast',num(0,100,5,0,'%'),s=>s.cfg.contrast,(s,v)=>{s.cfg.contrast=v}),
  dMode:s=>choose(s,[['standard','std'],['noRead','none']],()=>s.cfg.display,v=>{s.cfg.display=v}),dTest:test('display'),
  addr:single('address',num(0,15,1,0),s=>s.cfg.hart.addr,(s,v)=>{s.cfg.hart.addr=v}),
  uid:view(()=>({lines:['25 7E 00 63 17']})),
  tag:single('tag',txt(CHARS),s=>s.cfg.hart.tag,(s,v)=>{s.cfg.hart.tag=v}),
  regard:s=>choose(s,[['REGARD SW 2.0','2.0'],['REGARD SW 1.4','1.4']],()=>s.cfg.hart.regard,v=>{s.cfg.hart.regard=v}),
  iFault:out('fault','iFault',0,3.5),iWarn:out('warn','iWarn',0,3.8),warnOn:onoff(s=>s.cfg.out.warnOn,(s,v)=>{s.cfg.out.warnOn=v}),
  warnT:pages(
   (s,f)=>({rows:[{k:'T1',v:(f.t.a??=s.cfg.out.t1)+' s',raw:f.t.a,sp:num(1,120,1,0,'s'),set:v=>{f.t.a=v}},go('next',()=>step1(s)),BACK]}),
   (s,f)=>({rows:[{k:'T2',v:(f.t.b??=s.cfg.out.t2)+' s',raw:f.t.b,sp:num(1,30,1,0,'s'),set:v=>{f.t.b=v}},go('ok',()=>{s.cfg.out.t1=f.t.a;s.cfg.out.t2=f.t.b;close(s)}),BACK]})),
  maintType:s=>choose(s,[['static','static'],['dynamic','dynamic']],()=>s.cfg.out.maintType,v=>{s.cfg.out.maintType=v}),
  iMaint:(s,f)=>s.cfg.out.maintType==='static'?out('maint','iMaint',0,3.8)(s,f):{lines:[T(s,'notAvail')],rows:[BACK]},
  offset:out('offset','offset',-.2,1.5),
  setI:forced('current',()=>num(0,22,.1,1,'mA'),(s,v)=>({mA:v}),'iOn','iOff'),
  setC:forced('conc',()=>num(0,100,1,0,'%'),(s,v)=>({c:v}),'cOn','cOff'),
  outF:test('outFault'),outW:test('outWarn'),outM:test('outMaint'),profibus:view(s=>({lines:[T(s,'reserved')]})),
  autoOn:onoff(s=>s.cfg.sens.auto,(s,v)=>{s.cfg.sens.auto=v}),type:view(s=>({lines:['DSIR',T(s,'notAvail')]})),
  gas:pages(
   (s,f)=>({rows:[...['Methane','Propane','Ethylene','Hexane'].map(k=>({k,on:(f.t.gas??=s.cfg.sens.gas)===k,pick:()=>{f.t.gas=k;step1(s)}})),BACK]}),
   (s,f)=>({rows:[...['%LEL','%UEG','%LIE'].map(k=>({k,on:(f.t.unit??=s.cfg.sens.unit)===k,pick:()=>{f.t.unit=k;step1(s)}})),BACK]}),
   (s,f)=>({rows:[{k:'range',v:(f.t.range??=s.cfg.sens.range)+' '+f.t.unit,raw:f.t.range,sp:num(20,100,1,0,f.t.unit),set:v=>{f.t.range=v}},go('next',()=>step1(s)),BACK]}),
   (s,f)=>({lines:[T(s,f.t.gas),T(s,'range')+' '+f.t.range+' '+f.t.unit],rows:[go('ok',()=>{const {gas,unit,range}=f.t;Object.assign(s.cfg.sens,{gas,unit,range});for(const a of s.cfg.a)a.set=Math.min(a.set,range);P.sync(s);log(s,'gas');close(s)}),{...BACK,go:()=>step1(s,-1)}]})),
  sensInit:ask('reset',s=>{Object.assign(s.cfg.sens,P.sensor());P.sync(s);log(s,'sensInit')}),
  interval:single('interval',num(0,720,1,0,'d'),s=>s.cfg.sens.interval,(s,v)=>{s.cfg.sens.interval=v}),
  logOn:s=>s.dongle?onoff(s=>s.cfg.logger.on,(s,v)=>{s.cfg.logger.on=v})(s):{lines:[T(s,'disabled')],rows:[BACK]},
  trigOn:s=>choose(s,[['isOn',true],['isOff',false]],()=>s.cfg.logger.trig,v=>{s.cfg.logger.trig=v}),trigThr:single('trigThr',num(0,50,1,0,'%'),s=>s.cfg.logger.thr,(s,v)=>{s.cfg.logger.thr=v}),
  logMode:s=>choose(s,[['roll','roll'],['stack','stack']],()=>s.cfg.logger.mode,v=>{s.cfg.logger.mode=v}),
  logTime:s=>choose(s,[['1 s',1],['10 s',10],['30 s',30],['1 min',60],['5 min',300],['10 min',600]],()=>s.cfg.logger.sample,v=>{s.cfg.logger.sample=v;s.log.next=0}),
  logPeak:s=>choose(s,[['peak',true],['average',false]],()=>s.cfg.logger.peak,v=>{s.cfg.logger.peak=v}),
  logClear:ask('clearQ',s=>{s.log={n:0,next:0};s.graph=[];log(s,'logClear')}),
  vital:view(s=>({lines:[T(s,'notAvail')]})),
  // SIL: перед возвратом в измерение прибор показывает важные параметры, их надо подтвердить (с. 18).
  review:pages(
   s=>({small:true,lines:[T(s,s.cfg.sens.gas)+' '+s.cfg.sens.range+' '+s.cfg.sens.unit,lineS(s,0),lineS(s,1)],rows:[go('next',()=>step1(s)),{...BACK,go:s=>home(s,'menu')}]}),
   s=>({small:true,lines:[T(s,'iFault')+' '+s.cfg.out.fault.toFixed(1),T(s,'iMaint')+' '+(s.cfg.out.maintType==='static'?s.cfg.out.maint.toFixed(1):'3/5'),T(s,'offset')+' '+s.cfg.out.offset.toFixed(1)],
    rows:[go('ok',()=>{log(s,'review');s.h.before=null;main(s)}),{...BACK,go:s=>home(s,'menu')}]}))
 };

 function init(s){
  P.init(s);
  s.h={view:'main',key:null,held:0,fired:false,reps:0,root:null,stack:[],fn:null,edit:null,pass:null,note:null,svc:null,info:0,idle:0,zero:null,log:[],seq:'',before:null};
  s.pc={on:false,stage:'off',mode:null};s.set={};s.calFault=0;
  return s;
 }
 const log=(s,k,o={})=>{s.h.log.push({k,t:s.time,...o});if(s.h.log.length>200)s.h.log.shift()};
 const parameters=s=>JSON.stringify([s.cfg.a,s.cfg.alarm,s.cfg.out,s.cfg.sens,s.cfg.sil]);
 function main(s){const h=s.h;h.view='main';h.stack=[];h.fn=h.edit=h.pass=null;h.root=null;s.maint=false;s.test={};s.force=null}
 // Выход в измерение из корня меню.
 function leave(s){
  const h=s.h;if(s.cfg.sil&&h.root==='set'&&h.before!==parameters(s)){openFn(s,'review');return}
  main(s);log(s,'leave');
 }
 function home(s,view){const h=s.h;h.fn=h.edit=null;h.view=view}
 function openFn(s,id,from){s.h.fn={id,page:0,i:0,t:{},from,left:null,shut:0};s.h.edit=null;s.h.view='fn'}
 function close(s,out){
  const h=s.h,f=h.fn,was=/^(test|out[FWM])/.test(f.id);h.fn=h.edit=null;s.maint=false;s.test={};s.force=null;
  if(f.from==='main'||was||out){if(h.root==='set'&&s.cfg.sil&&h.before!==parameters(s))return openFn(s,'review');main(s)}else h.view='menu';
 }
 function enter(s,root){const h=s.h;h.root=root;h.stack=[{node:ROOT[root],i:0}];h.view='menu';h.pass=null;h.edit=null;h.before=root==='set'?parameters(s):null;log(s,'enter',{root})}
 const page=s=>FN[s.h.fn.id](s,s.h.fn);
 const live0=s=>s.power&&s.phase==='run';

 // ---------- Ключ
 function down(s,k){const h=s.h;if(h.key)return;h.key=k;h.held=0;h.reps=0;h.fired=false;h.idle=0;if(live0(s)&&h.edit&&(k==='U'||k==='D'))spin(s,0)}
 function up(s){
  const h=s.h,k=h.key;if(!k)return;const t=h.held,fired=h.fired;h.key=null;h.idle=0;h.held=0;h.fired=false;
  if(!live0(s))return;
  if(k==='Z'){if(t>=HOLD.zero&&h.view==='main'){h.zero={t:30};s.neg=false;log(s,'magnet')}else s.neg=false;return}
  if(!fired)tap(s,k,t);
 }
 function spin(s,rep){const h=s.h,e=h.edit,x=e.segs[e.pos];x.n=turn(x,h.key==='U'?1:-1,rep)}
 function tap(s,k,t){
  const h=s.h,d=k==='D'?1:-1;
  if(h.note)return;
  if(h.edit){if(k==='E'&&++h.edit.pos>=h.edit.segs.length){const e=h.edit;h.edit=null;e.done(value(e))}return}
  if(h.view==='main'){
   if(k==='E'){if(P.ack(s))log(s,'ack');else if(s.al.some(a=>a.on))log(s,'refuse')}
   else if(k==='D'){if(t>=HOLD.quick)enter(s,'quick')}
   else if(s.cfg.fkey==='bump'){s.bump=!s.bump;log(s,'bump',{on:s.bump})}
   else if(s.cfg.fkey){openFn(s,s.cfg.fkey,'main');log(s,'fkey',{f:s.cfg.fkey})}
   return;
  }
  if(h.view==='info'){if(k==='E'){h.view='main';log(s,'infoOut')}else h.info=(h.info+d+3)%3;return}
  if(h.view==='pass'){
   if(k!=='E'){h.pass.i=1-h.pass.i;return}
   if(h.pass.i)return main(s);
   h.edit={...open(txt('_0123456789'),'____'),done:v=>{
    const root=v===s.cfg.passSet?'set':v===s.cfg.passCal?'cal':null;log(s,'pass',{ok:!!root});
    if(root)enter(s,root);else h.note={t:2,text:'wrong'};
   }};return;
  }
  if(h.view==='menu'){
   const q=h.stack.at(-1),list=items(s,q.node,h.stack.length-1);
   if(k!=='E'){q.i=Math.max(0,Math.min(list.length-1,q.i+d));return}
   const x=list[q.i];
   if(x.icon==='back'){if(h.stack.length>1)h.stack.pop();else leave(s)}
   else if(x.node)h.stack.push({node:x.node,i:0});else openFn(s,x.k,'menu');
   return;
  }
  const f=h.fn,v=page(s),rows=v.rows;if(f.shut>0)return;
  if(k!=='E'){
   if(v.scroll>1&&rows.length===1){f.page=(f.page+d+v.scroll)%v.scroll;return}
   f.i=Math.max(0,Math.min(rows.length-1,f.i+d));return;
  }
  const r=rows[Math.min(f.i,rows.length-1)];if(!r)return;
  if(r.sp){h.edit={...open(r.sp,r.raw),row:r.k,done:x=>r.set(x)};return}
  if(r.pick)r.pick();else r.go(s);
 }
 // Вызывается после Gas.step с тем же dt.
 function step(s,dt){
  if(s.paused)return;dt*=s.slow?.25:1;const h=s.h;
  if(!live0(s)){if(h.view!=='main'||h.zero){h.zero=null;s.neg=false;main(s)}return}
  if(h.note&&(h.note.t-=dt)<=0)h.note=null;
  if(h.key){
   h.held+=dt;
   if(h.key==='Z')s.neg=h.view==='main';
   else if(h.edit&&h.key!=='E'){while(h.held>=REPEAT+h.reps*RATE-1e-9){h.reps++;spin(s,h.reps)}}
   else if(h.view==='main'&&!h.fired&&h.held>=(h.key==='D'?HOLD.pass:HOLD.info)){
    if(h.key==='D'){h.fired=true;h.view='pass';h.pass={i:0}}
    else if(h.key==='U'){h.fired=true;h.view='info';h.info=0;log(s,'info')}
   }
  }else{
   h.idle+=dt;
   if(h.view==='info'&&h.idle>=IDLE.info){h.view='main';log(s,'infoOut')}
   else if(h.view!=='main'&&h.view!=='info'&&h.idle>=IDLE.menu)main(s);
  }
  // Автоустановка нуля ИК-сенсора: 30 с, затем −10 на экране и нуль (с. 14).
  if(h.zero){
   const z=h.zero,old=z.t;z.t-=dt;
   if(old>0&&z.t<=0){z.ok=P.zero(s,0);log(s,'autozero',{ok:z.ok});if(!z.ok)h.zero=null}
   if(h.zero)s.neg=z.t<=0;if(z.t<=-3){h.zero=null;s.neg=false}
  }
  if(h.fn){
   const f=h.fn;if(f.shut>0&&(f.shut-=dt)<=0){close(s);return}
   page(s).auto?.(dt);
  }
 }
 function power(s,on){
  if(on===s.power)return;const h=s.h;main(s);h.zero=null;h.key=null;h.note=null;h.before=null;s.neg=false;
  G().power(s,on);if(on)s.dongle=true;log(s,'power',{on});
 }

 // ---------- Экран: что показать, без рисования
 const ICONS=(s,o)=>{const l=[],r=s.cfg.sens.range,v=s.channels[0].pv;
  if(o.bad.length||s.test.fault)l.push('fault');if(o.warn.length)l.push('warn');if(o.maint)l.push('wrench');
  if(o.fixed)l.push('fixed');else if(!o.lost&&!o.maint){if(v>r)l.push('high');else if(v<0)l.push('low')}
  if(s.dongle&&s.cfg.logger.on)l.push(s.cfg.logger.mode);return l};
 function screen(s){
  const h=s.h,t=k=>T(s,k),inv=!!s.test.display,u=s.cfg.sens.unit;
  if(!s.power)return {k:'off'};
  if(s.phase==='start')return {k:'start',inv:s.phaseT<1.5,text:s.phaseT<1.5?'Polytron 8310':s.phaseT<3?t('soft')+' : 1':t('startup')+'...'};
  const o=P.observe(s);
  if(s.phase==='warm')return {k:'warm',text:t('warm'),left:'0:00:'+two(Math.max(0,Math.ceil(P.WARM-s.phaseT))),icons:['wrench']};
  if(h.note)return {k:'note',text:t(h.note.text)};
  if(h.view==='info'){
   const n=P.now(s),c=s.cfg;return {k:'info',n:h.info+1,title:t(['instInfo','sensInfo','sensCfg'][h.info]),rows:[
    [[day(n),hour(n)],['SW Version',': 1'],['Part No.',': 8317778'],['Serial No.',': ARUA0001'],['DeviceCode',': 00006317']],
    [['Sensorname',': DSIR'],['Part No.',': XXXXXXX'],['Serial No.',': XXXXXXX'],['EEPROM Typ',': 1'],['EEPROM Vers.',': 1']],
    [['Gasname',': '+t(c.sens.gas)],['Range',': 100 '+u],['4–20 SP',': '+c.sens.range+' '+u],['Alarm A1',': '+c.a[0].set+' '+u],['Alarm A2',': '+c.a[1].set+' '+u]]][h.info]};
  }
  const edit=h.edit&&{segs:h.edit.segs.map((x,i)=>segText(h.edit,i)),pos:h.edit.pos,sep:h.edit.sp.sep||'',unit:h.edit.sp.unit||''};
  if(h.view==='pass')return edit?{k:'edit',title:t('enterPass'),edit}:{k:'list',title:t('enterPass'),i:h.pass.i,rows:[{icon:'fn',n:t('enterPass')},{icon:'back',n:t('toMeas')}]};
  if(h.view==='menu'){const q=h.stack.at(-1);return {k:'list',title:t(q.node.k),dir:true,i:q.i,rows:items(s,q.node,h.stack.length-1).map(x=>({icon:x.icon,n:t(x.k)}))}}
  if(h.view==='fn'){
   const f=h.fn,v=page(s);
   if(edit)return {k:'edit',title:t(h.edit.row||f.id),n:v.of?v.n+'/'+v.of:'',edit,live:v.live,inv};
   return {k:v.graph?'graph':'page',title:t(f.id),n:v.of?v.n+'/'+v.of:'',lines:v.lines||[],small:!!v.small,wait:!!v.wait,live:v.live||'',i:Math.min(f.i,Math.max(0,v.rows.length-1)),hist:v.graph?s.graph:null,range:s.cfg.sens.range,inv,
    rows:v.rows.map(r=>({icon:r.icon||(r.sp?'edit':r.pick?r.on?'on':'none':r.box!=null?r.box?'yes':'no':'fn'),n:t(r.k),v:r.v||''}))};
  }
  const hide=s.cfg.display==='none'&&!o.alarm;
  const text=o.lost?(Math.floor(s.time)%2?'X':'– – – –'):s.neg?'-10':o.over?'↑↑↑↑':s.channels[0].pv.toFixed(Math.abs(s.channels[0].pv)<9.95?1:0);
  return {k:'main',hide,v:text==='-0.0'?'0.0':text,lost:o.lost,gas:t(s.cfg.sens.gas),unit:u,icons:ICONS(s,o),sil:s.cfg.sil,inv};
 }
 // Озвучивание экрана.
 function say(v){
  if(v.k==='main')return v.hide?'Polytron 8310':v.gas+' '+(v.lost?'– – – –':v.v+' '+v.unit);
  if(v.k==='list'||v.k==='page'||v.k==='graph')return [v.title,...(v.lines||[]),v.live].filter(Boolean).join(' ')+(v.rows[v.i]?': '+v.rows[v.i].n+(v.rows[v.i].v?' '+v.rows[v.i].v:''):'');
  if(v.k==='edit')return v.title+' '+v.edit.segs.join(v.edit.sep);
  return v.k==='info'?v.title:v.text||v.k;
 }
 return {init,down,up,step,screen,say,power,pc(){},items,page,reach,openFn,main,enter,STR,FN,ROOT,INFO,CAL,SET,T,HOLD,keyOf,value};
})();
if(typeof module==='object')module.exports=PolyHmi;
