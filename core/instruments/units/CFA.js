/*
 * Rosemount 3051CFA: осредняющая напорная трубка Annubar 485, крепление Pak-Lok, голова с тремя вентилями, прямой монтаж.
 * Устройство: чертёж 00485-1001 (размещение вентилей, направление потока, размеры зонда), 00821-0100-4809 разд. 2
 * (сечение зонда, щели, тыльные отверстия, зона отрыва), 00809-0100-4809 (вентили, Pak-Lok), 00809-0100-4001 (уравнивание).
 * Поток идёт от +z к −z. Щели зонда смотрят навстречу потоку, уравнительный вентиль с той же стороны.
 * Условно: сверления в голове и шейке, длина шейки и корпуса Pak-Lok, места тыльных отверстий, профили скорости.
 */
(()=>{
const PY=-274,RI=77,VY=-13,SX=22,SZ=16,DY=10;
const base='https://www.emerson.com/',man=base+'documents/automation/manual-rosemount-annubar-flowmeter-series-en-76094.pdf#page=',
 book=base+'documents/automation/manual-rosemount-annubar-primary-flow-element-flow-test-data-book-en-74372.pdf#page=',
 dwg=base+'is/content/emerson/en/measurement-instrumentation/engineering/products/unaudited/documents/doc-rosemount-00485-1001.pdf#page=',
 rm=base+'is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/doc-rosemount-3051-00809-0100-4001.pdf#page=';
const M=p=>['РЭ Annubar 00809-0100-4809, с. '+p,man+p],B=(t,p)=>['00821-0100-4809, с. '+t,book+p],D=p=>['Чертёж 00485-1001, лист '+p,dwg+p],
 R=(t,p)=>['РЭ 3051 00809-0100-4001, с. '+t,rm+p],P=['00809-0100-4051, PDF с. 11',base+'is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/manual-rosemount-3051-revision-5.pdf#page=11'],C=p=>['Перепадчики.pdf 00813-0107-4485, с. '+p];
// Учебный профиль скорости по высоте трубы: v от −1 (низ) до 1 (верх). Среднее по сечению у обоих одинаково.
const bend=.42,profile=(v,opt)=>Math.pow(Math.max(0,1-Math.abs(v)),1/7)*(opt==='skew'?1+bend*v:1);
const swapped=s=>s.fault==='swap';
// Давление в камере зонда: при развёрнутом зонде щели оказываются в зоне отрыва.
const source=(s,r,i)=>swapped(s)?(i?r.hp:r.lp):(i?r.lp:r.hp);
const passes=(s,i)=>!s.block[i]&&s.fault!==(i?'lp':'hp');

function build(kit){
 const {solid,label,note,part,trickle,mats,T,G,pi}=kit;
 const probeH=kit.fluid('probeH',(s,r)=>source(s,r,0)),probeL=kit.fluid('probeL',(s,r)=>source(s,r,1)),camH=kit.chamber(0),camL=kit.chamber(1);
 const UP=[0,-34,0],FL=[0,-8,0],PIPE=[0,-122,0];
 // Верхний ярус: копланарный фланец с дренажами.
 note(solid('Копланарный фланец','flange',mats.grey,FL),'vent');
 // Нижний ярус: голова зонда с тремя вентилями и шейкой.
 note(solid('Голова зонда','head',mats.steel,UP),'block');
 for(const [i,d] of [[0,-1],[1,1]]){
  note(kit.placed('Кольцо PTFE',G.disc(7.9,1.7,.3,40,4.3),mats.zinc,[d*27,-.85,0],[0,1,0],[0,-20,0],false),'process');
  note(part('Клеймо стороны',kit.fuse(kit.stamp(i?'L':'H',d*37,-13,33.2)),mats.steel,0,0,0,UP,true),'process');
 }
 // Шпильки проходят через фланец и голову, гайки снизу.
 for(const x of [-39,39])for(const z of [-24,24]){
  note(part('Стяжка',kit.cyl(4,-37,1,24),mats.dark,x,0,z,UP,true),'process');
  note(part('Гайка головы',kit.fuse([kit.cyl(7.3,-35.4,-29.6,6,4.1,.8)]),mats.shine,x,0,z,[0,-46,0],true),'process');
 }
 // На приборе цветных колец нет: ring:null.
 {
  for(const [i,d] of [[0,-1],[1,1]]){
   const h=kit.needleValve({at:[d*SX,VY,0],dir:[d,0,0],face:48-SX,type:'block',i,ring:null,long:60,grip:46,name:i?'Отсечной вентиль LP':'Отсечной вентиль HP',off:[d*30,-34,0]});
   label(h,i?'Отсечка LP':'Отсечка HP',d,.5);
   label(kit.drainValve({at:[d*51.5,DY,0],dir:[d,0,0],i,off:[d*34,-8,0],out:0}),i?'Дренаж LP':'Дренаж HP',d,.36);
  }
  kit.needleValve({at:[0,VY,SZ],dir:[0,0,1],face:33-SZ,type:'equal',ring:null,long:58,grip:52,off:[0,-34,46]});
 }
 // Pak-Lok: корпус приварен, набивку сжимают нажимная втулка и плита на шпильках.
 for(const [n,k,m,o] of [['Корпус Pak-Lok','body',mats.grey,PIPE],['Сварной шов','weld',mats.shine,PIPE],['Нажимная втулка','follower',mats.metal,[0,-20,0]],['Прижимная плита','plate',mats.metal,[0,-10,0]]])note(solid(n,k,m,o),'mount');
 note(solid('Кольца набивки','packing',mats.black,[0,-30,0],false),'mount');
 const nutA=kit.cyl(8.6,-59.4,-51.4,6,4.6,.9),wash=kit.cyl(8,-61.9,-59.5,32,4.8,.4),stud=kit.cyl(4.5,-114,-43,24);
 for(const a of [60,180,300]){
  const x=37.5*Math.sin(a*pi/180),z=37.5*Math.cos(a*pi/180);
  note(part('Шпилька Pak-Lok',stud.clone(),mats.dark,x,0,z,PIPE,true),'mount');
  note(part('Гайка Pak-Lok',nutA.clone(),mats.shine,x,0,z,[0,-1,0],true),'mount');note(part('Гровер',wash.clone(),mats.dark,x,0,z,[0,-6,0],true),'mount');
 }
 label(kit.part('Метка узла',new T.BufferGeometry(),mats.dark,-41,-150,0,PIPE),'Pak-Lok',-1,.72).userData.note='mount';
 // Зонд и труба.
 label(note(solid('Зонд Annubar','probe',mats.metal,UP,false),'slots'),'Зонд Annubar',1,.86);
 note(solid('Трубопровод','pipe',mats.cast,PIPE),'primary');
 // Среда до седла и после него.
 for(const [n,k,m,key,o] of [['Камера HP зонда','tapH',probeH,'slots',UP],['Камера LP зонда','tapL',probeL,'slots',UP],['Камера HP','camH',camH,'process',UP],['Камера LP','camL',camL,'process',UP]])note(solid(n,k,m,o,false),key);
 for(const [i,d] of [[0,-1],[1,1]])kit.plug(i,[d*8,-88,0],'y',2.35,6);
 // Стрелка направления на трубе: видна в монтажном виде.
 kit.group(pi/2,()=>kit.pipeEnds(RI+2.2,PY,118,PIPE),[0,0,-37]);

 // ---- Поток: набегает на планку, срывается с её кромок, за зондом зона отрыва.
 const lanes=26,cutOf=c=>c.mode==='cut'?c.cut:c.mode;
 const lane=(l,c,back)=>{
  const q=.93*RI*Math.sqrt((l+.5)/lanes),a=l*2.39996,id=cutOf(c);let x=q*Math.cos(a),y=q*Math.sin(a);
  // В разрезе остаются метки только сохранённой половины.
  if(id==='probe'||id==='equal')x=-Math.abs(x)-1;
  if(id==='tee'){x=(l%12-5.5)*12;y=12.5}
  const side=x<0?-1:1,edge=Math.sqrt(Math.max(0,(.96*RI)**2-y*y)),w=side*Math.min(Math.max(edge,17.5),Math.hypot(x,17.5)),Y=PY+y;
  const far=side*Math.min(edge,Math.hypot(x,12)),A=[x,Y,94],E=[x,Y,-166];
  // back — отказ «перепутаны стороны»: зонд развёрнут, поток приходит с тыла.
  if(back)return id==='main'?[E,[far,Y,-70],[w,Y,-22],[w,Y,-3]]:[E,[x,Y,-44],[w,Y,-20],[w,Y,12],[far,Y,58],A];
  if(id==='main')return [[w,Y,-3],[w,Y,-22],[far,Y,-70],E];
  return [A,[x,Y,34],[w,Y,11],[w,Y,-20],[far,Y,-70],E];
 };
 const seenFlow=c=>['main','probe','tee','xray'].includes(cutOf(c));
 for(const opt of ['even','skew'])for(const back of [false,true])trickle((l,c)=>lane(l,c,back),(s,r,c)=>s.opt===opt&&swapped(s)===back&&seenFlow(c)?s.input/110:0,
  {per:11,r:1.25,len:8,lanes,speed:(x,y,z)=>.35+1.1*profile((y-PY)/RI,opt)*(z<12&&z>-24?1.35:1),swirl:(x,y,z)=>Math.abs(x)<19&&(back?z>13&&z<70:z<-20&&z>-86)?3.6:0});
 // Возвратное движение в зоне отрыва: медленные вихри у тыльных отверстий.
 trickle((l,c)=>{
  const side=(l%2?1:-1)*(['probe','equal'].includes(cutOf(c))?0:1)||-1,y=PY+(l<4?14:-46)*(l%4<2?1:-1)+2*l,Y=cutOf(c)==='tee'&&l<4?PY+12:y;
  return [[side*13,Y,-19],[side*15,Y,-38],[side*8,Y,-50],[side*6.5,Y,-30],[side*10,Y,-5],[side*13,Y,-19]];
 },(s,r,c)=>seenFlow(c)&&!swapped(s)?.3*s.input/110:0,{per:5,r:.7,len:2.5,lanes:8,color:0x9fd9ff});
 // Профиль скорости: длина стрелки — скорость на этой высоте (учебный).
 const shaft=new T.CylinderGeometry(.75,.75,1,8).translate(0,.5,0).rotateX(-pi/2),tip=new T.ConeGeometry(2.3,6,12).translate(0,-3,0).rotateX(-pi/2),ink=mats.tracer,arrows=[];
 for(let j=-5;j<=5;j++){
  const v=j*.183,y=PY+v*RI,a=part('Направление потока',shaft.clone(),ink,-1.5,y,95),b=part('Направление потока',tip.clone(),ink,-1.5,y,95);
  arrows.push([v,a,b]);
 }
 kit.tick((s,r,dt,c)=>{for(const [v,a,b] of arrows){
  const on=c.live&&c.mode==='cut'&&c.cut==='probe'&&s.input>0,len=62*Math.sqrt(s.input/110)*profile(v,s.opt);a.visible=b.visible=on&&len>7;
  if(a.visible){const d=swapped(s)?-1:1,z=d>0?95:-150;a.position.z=z;a.scale.z=d*(len-5);b.scale.z=d;b.position.z=z-d*len}
 }});
 // ---- Переток через открытый блок и сброс через дренажи.
 const at=(...ids)=>c=>ids.includes(cutOf(c)),cross=(s,r)=>s.eq&&!s.vent.some(Boolean)&&passes(s,0)&&passes(s,1)?Math.min(1,Math.sqrt(Math.abs(r.dp)/s.span))*.8:0,dirOf=s=>swapped(s)?-1:1;
 const upH=[[0,-160,5.2],[0,-149,5.2],[-8,-126,0],[-8,VY,0],[-SX-3,VY,0],[-28,VY,1]],downL=[[28,VY,1],[SX+3,VY,0],[8,VY,0],[8,-126,0],[0,-149,-1.9],[0,-160,-1.9]];
 const link=[[-28,VY,1.5],[-20,VY,5],[0,VY,12.1],[0,VY,18],[0,VY,20.2],[28,VY,2.5]],small={per:9,r:.85,len:4};
 trickle(upH,(s,r,c)=>at('main','blocks','valves','xray')(c)?cross(s,r)*dirOf(s):0,small);
 trickle(downL,(s,r,c)=>at('main','blocks','valves','xray')(c)?cross(s,r)*dirOf(s):0,small);
 trickle(link,(s,r,c)=>at('valves','xray')(c)?cross(s,r)*dirOf(s):0,small);
 for(const [i,d] of [[0,-1],[1,1]]){
  const feed=i?downL.slice().reverse():upH,out=[[d*28,VY,0],[d*27,-6,0],[d*27,DY,0],[d*44,DY,0],[d*58.5,DY,0],[d*58.5,DY+22,0]];
  trickle([...feed.slice(0,-1),...out],(s,r,c)=>s.vent[i]&&passes(s,i)&&at('main','blocks','xray')(c)?.7:0,small);
  trickle([[d*27,DY,0],[d*44,DY,0],[d*58.5,DY,0],[d*58.5,DY+20,0]],(s,r,c)=>s.vent[i]&&passes(s,i)&&at('drain')(c)?.7:0,small);
  kit.jet(i,[d*58.5,DY+12.5,0],[0,1,0]);
 }
}

const side=Math.PI/2-.12,Y0=-74;
const cuts=[
 {id:'main',name:'Весь путь',hint:'Плоскость по осям HP и LP · щели перед ней',zoom:1.28,dy:-72,az:.1,el:.07},
 {id:'blocks',name:'Отсечки',hint:'Сёдла отсечных вентилей и дренажей',note:'block',zoom:2.45,dy:Y0*-1-8,az:.1,el:.08},
 {id:'valves',name:'Три вентиля',hint:'Вид сверху по осям трёх вентилей · поток от вас',note:'equal',n:[0,1,0],at:[0,VY,0],bare:true,az:0,el:1.3,zoom:2.8,dy:VY-Y0,pz:20},
 {id:'equal',name:'Уравнит.',hint:'Вид сбоку по оси уравнительного',note:'equal',n:[1,0,0],at:[0,0,0],az:side,el:.12,zoom:3.3,dy:VY-Y0-6,pz:24},
 {id:'drain',name:'Дренажи',hint:'Вид сверху на копланарный фланец',note:'vent',n:[0,1,0],at:[0,DY,0],bare:true,az:0,el:1.3,zoom:2.7,dy:DY-Y0},
 {id:'probe',name:'Вдоль трубы',hint:'Стрелки: профиль скорости перед зондом',note:'slots',n:[1,0,0],at:[0,0,0],az:side,el:.1,zoom:2.05,dy:PY-Y0+38,pz:-28},
 {id:'tee',name:'Профиль зонда',hint:'Сечение зонда · поток сверху вниз',note:'slots',n:[0,1,0],at:[0,PY+.19*RI,0],bare:true,az:Math.PI,el:1.36,zoom:6.6,dy:PY-Y0+14,pz:-6}
];

const notes=()=>({
 membrane:['Мембрана Δp','Прогибается к стороне меньшего давления. HP приходит от щелей зонда, LP от отверстий за ним. Прогиб на рисунке увеличен.',[P]],
 electrode:['Электроды','Мембрана и электроды по обе стороны образуют два конденсатора. Прогиб меняет ёмкости, электроника считает по ним перепад.',[P]],
 oil:['Масло сенсора','Две отдельные полости с силиконовым маслом передают давление от разделителей к мембране. Среда из трубы сюда не попадает.',[P]],
 isolator:['Разделители','Гофрированные мембраны на дне сенсорного модуля. Снизу среда процесса, сверху масло.',[P]],
 process:['Камеры HP / LP','Полость от седла отсечного вентиля до разделителя. Стык головы зонда и фланца уплотняют два кольца PTFE. Клеймо H ставят к стороне высокого давления.',[M(38)]],
 vent:['Дренаж','Два клапана на торцах копланарного фланца, выше отсечных вентилей. Сбрасывают камеру датчика: на газе сливают конденсат, на жидкости выпускают газ. Сброс идёт в атмосферу. Отсечка закрыта — давление в камере падает до нуля. Отсечка открыта — газ идёт насквозь, давление держится между отбором и атмосферой: на стенде около трети давления отбора. На стенде газ: уровня в камере нет, меняется только давление.',[M(17)]],
 equal:['Уравнительный','Третий вентиль головы, на лицевой стороне. Соединяет камеры HP и LP после отсечных вентилей. В работе закрыт. Канал HP подходит под седло, канал LP открыт в полость за ним (ход каналов учебный).',[M(17),R('54',62)]],
 block:['Отсечка HP и LP','Вентили слева и справа на голове зонда. Игла садится в седло и отделяет камеру датчика от зонда. Дренаж и уравнительный стоят после седла.',[D(3),M(17)]],
 electronics:['Электроника','Преобразует ёмкость ячейки в цифровой сигнал и ток 4–20 мА. Выход может быть пропорционален Δp или корню из него, то есть расходу.',[P]],
 slots:['Зонд 485','Планка стоит поперёк потока. Щели по её лицу принимают давление торможения со всей высоты трубы в одну камеру HP: так профиль скорости усредняется. Поток срывается с кромок, за планкой зона застоя. Там отверстия камеры LP. Круглая полость сзади — карман под термометр сопротивления.',[B('2-1…2-4',9)]],
 mount:['Крепление Pak-Lok','Корпус приварен к трубе. Три кольца набивки лежат на упорном кольце шейки, сверху их сжимают нажимная втулка и плита на трёх шпильках. Конец зонда упирается в противоположную стенку.',[M(30),M(35),M(38)]],
 primary:['Осредняющая трубка','Δp = Pщелей − Pтыла растёт как квадрат скорости. Труба почти не перекрыта, поэтому безвозвратная потеря давления мала. Зонд размера 2 (26,9 мм) показан в трубе DN150. После одиночного колена нужен прямой участок 8 или 10 диаметров, смотря по плоскости установки.',[B('2-1',9),C('166, 174'),['00813-1000-4485, с. 1','https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/dp-flow/documents/product-data-sheet-rosemount-dp-flow-installation-and-flowmeter-orientation.pdf#page=1']]]
});

// ---- 2D-схема. Верх: вид с лица прибора. Труба внизу повёрнута на 90°: поток слева направо, как в чертеже «вид сбоку».
function scheme(c,s,r){
 const {path,text,fmt}=c,ink=c.ink,wall=c.d,run=s.input>0&&!s.paused,sw=swapped(s);
 const [H,L]=c.feed;
 const box=(x,y,w,h,q=6,f=c.b)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}" stroke="${wall}" stroke-width="1.6"/>`;
 const hit=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>`;
 const mv=(d,on,w=2.2)=>on?`<path data-tracer="" d="${d}" stroke="${c.bg}" fill="none" stroke-width="${w}" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`:'';
 const kids=[];
 // Корпуса: фланец, голова, шейка с Pak-Lok, труба.
 const PT=316,PB=378,pc=(PT+PB)/2;
 let o='<g data-part="process">'+box(97,166,206,28)+'</g><g data-part="block">'+box(104,200,192,56)+'</g><g data-part="mount">'
  +path('M176 256V300H224V256Z',wall,1.6,c.b)+box(142,270,116,8,2)+path('M150 284H250V298L238 312H162L150 298Z',wall,1.6,c.b)+path('M156 278V286M244 278V286',c.muted,4)+'</g>';
 o+=`<g data-part="primary">`+path(`M12 ${PT}H388V${PB}H12Z`,'none',0,c.b)+path(`M12 ${PT-2}H182M218 ${PT-2}H388M12 ${PB+2}H388`,ink,4)+'</g>';
 // Каналы: зонд → шейка → седло; за седлом камера → разделитель, дренаж, уравнительный.
 const parts=[];
 for(const i of [0,1]){
  const d=i?1:-1,x=v=>200+d*v,col=i?L:H,cam=c.cam[i],shut=s.block[i],open=s.vent[i],bad=s.fault===(i?'lp':'hp'),v=x(54);
  parts.push(path(`M${x(9)} ${PT+4}V300L${x(16)} 288V238H${x(40)}`,col,4.5));
  // Полость вентиля и подъём.
  parts.push(path(`M${x(44)} 238H${x(66)}`,cam,9)+path(`M${v} 238V164M${v} 180H${x(98)}M${v} 214H${x(12)}`,cam,4.5));
  // Отсечной вентиль: корпус, шпиндель с конусом, рукоятка.
  const t=shut?0:9,X=k=>x(k+t);
  kids.push(`<g data-valve="b${i}">`+hit(i?282:52,204,66,60)+path(`M${x(74)} 229H${x(110)}V247H${x(74)}Z`,wall,1.6,c.b)
   +path(`M${x(68)} 233V243H${x(74)}V233Z`,wall,1.2,c.muted)
   +path(`M${X(41)} 238L${X(49)} 234H${X(124)}V242H${X(49)}Z`,shut?c.muted:ink,1,shut?c.muted:ink)+path(`M${X(128)} 226V250`,shut?c.muted:ink,7)
   +'</g>');
  kids.push(text(x(146),274,(i?'Вход LP':'Вход HP'),ink,12)+text(x(146),288,shut?'закрыт':'открыт',shut?c.muted:c.f,12));
  // Дренаж на торце фланца.
  const q=open?7:0;
  kids.push(`<g data-valve="v${i}">`+hit(i?296:42,158,62,38)+path(`M${x(103)} 172H${x(124)}V188H${x(103)}Z`,wall,1.6,c.b)+path(`M${x(98)} 180H${x(open?116:104)}`,cam,3.6)
   +(open?path(`M${x(116)} 180V160`,cam,3.6)+path(`M${x(112)} 164L${x(116)} 157L${x(120)} 164`,cam,2):path(`M${x(116)} 172V162`,c.muted,3.6))
   +path(`M${x(104+q)} 180L${x(109+q)} 177H${x(138+q)}V183H${x(109+q)}Z`,open?ink:c.muted,1,open?ink:c.muted)+path(`M${x(140+q)} 173V187`,open?ink:c.muted,5)
   +'</g>'+text(x(163),i?160:160,'Дренаж',ink,12)+text(x(172),198,open?'открыт':'закрыт',open?c.f:c.muted,12));
  if(bad)parts.push(path(`M${x(10.5)} 270H${x(21.5)}`,'#ff5a45',9));
  const flow=run&&passes(s,i);
  if(open&&flow)parts.push(mv(`M${x(16)} 288V238H${x(54)}V180H${x(116)}V160`,true));
 }
 // Уравнительный стоит лицом к зрителю.
 const e=s.eq,cross=run&&e&&!s.vent.some(Boolean)&&passes(s,0)&&passes(s,1);
 if(e)parts.push(path('M188 214H212',c.cam[0],4.5));
 if(cross){const a='M184 288V238H146V214H254V238H216V288';parts.push(mv(sw?'M216 288V238H254V214H146V238H184V288':a,true))}
 kids.push(`<g data-valve="eq">`+hit(180,198,40,34)+`<circle cx="200" cy="214" r="12" fill="${c.bg}" stroke="${e?c.f:c.muted}" stroke-width="2.4"/>`+path(e?'M190 214H210':'M200 205V223',e?c.f:c.muted,5)+'</g>'+text(200,178,'Уравнит.',ink,11.5)+text(200,190,e?'открыт ↓':'закрыт ↓',e?c.f:c.muted,11.5));
 // Зонд сбоку: слева камера HP со щелями, справа камера LP с отверстиями.
 const a=PT+5,b=PB-1;
 let probe=`<g data-part="slots">`+path(`M182 ${PT-4}V${b}H218V${PT-4}`,wall,1.6,c.bg)+path(`M191 ${a}V${b-4}`,H,8)+path(`M209 ${a}V${b-4}`,L,8)+path(`M182 ${PT+4}V${b}`,ink,3.4);
 for(const [y1,y2] of [[a+3,pc-3],[pc+3,b-5]])probe+=path(`M182 ${y1}V${y2}`,H,4.2);
 for(const k of [-.79,-.19,.19,.79]){const y=pc+k*30;probe+=path(`M211 ${y}H219`,L,3)}
 probe+='</g>';
 // Профиль скорости перед зондом и метки потока.
 let flow='';const q=Math.sqrt(s.input/110),dir=sw?-1:1;
 for(const v of [-.8,-.48,-.16,.16,.48,.8]){
  const y=pc-v*30,len=66*q*profile(v,s.opt),x0=sw?378:22;
  if(len>9)flow+=path(`M${x0} ${y}h${dir*(len-6)}`,c.f,2)+path(`M${x0+dir*len} ${y}l${-dir*7} -3.4v6.8z`,c.f,.5,c.f);
  if(run)flow+=`<path data-tracer="" d="${sw?`M294 ${y}H224M176 ${y}H22`:`M100 ${y}H176M250 ${y}H384`}" stroke="${c.f}" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`;
 }
 o+=parts.join('')+probe+flow+kids.join('');
 o+=text(68,307,'щели '+fmt(source(s,r,0)),H,12)+text(332,307,'тыл '+fmt(source(s,r,1)),L,12);
 o+=text(200,395,sw?'Зонд развёрнут: щели в зоне отрыва':s.opt==='skew'?'Профиль после колена (учебный): щели усредняют':'Труба показана сбоку, поток слева направо',c.muted,12);
 return o;
}

(window.RoseUnits??={}).CFA={
 frame:{top:214,bottom:-364,width:236,az:.5,el:.13},cuts,build,notes,scheme,profile,
 option:{name:'Профиль потока',list:[['even','Ровный'],['skew','После колена']]},
 facts:(s,r)=>{const f=v=>(v/1000).toFixed(2).replace('.',',');return 'Щели '+f(source(s,r,0))+' − тыл '+f(source(s,r,1))+' кПа'+(s.opt==='skew'?' · профиль учебный':'')},
 mount:'Газопровод DN150 · зонд Annubar',
 info:'Зонд пересекает трубу по диаметру. Щели смотрят навстречу потоку, отверстия LP спрятаны за планкой. На голове зонда три вентиля, выше на фланце два дренажа.',
 explain:'Осредняющая напорная трубка Annubar 485 на креплении Pak-Lok. Щели дают среднее давление торможения по высоте трубы, тыльные отверстия — давление в зоне отрыва. Вариант «После колена» показывает перекошенный профиль. Средний расход в нём тот же, поправку на перекос стенд не считает. Каналы в голове, длина шейки и профили скорости учебные.'
};
})();
