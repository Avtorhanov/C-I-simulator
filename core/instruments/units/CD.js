/*
 * 3051CD: перепад на фильтре газопровода. Копланарный трёхвентильный блок 305 под модулем сенсора.
 * Блок: 00813-0100-4733 Rev SD, рис. 4 (с. 6), 19 (с. 38), 22 (с. 41). Порядок вентилей и отборы газа:
 * 00809-0100-4001 Rev KB, с. 40–41, 53–54. Тела и сверления: tools/bodies/CD.py.
 * Условно: ход каналов внутри блока, выходы дренажей вниз, длины трубок, фильтр и труба.
 */
(()=>{
const H=10,Y=-165,N=[.6264,0,.7795],DEEP=34,TAP=92,EQ=[8,H,6.5];
// Точка на оси отсечного вентиля: k мм вглубь от скошенной грани.
const iso=(d,k)=>[d*(66-N[0]*k),H,22.25-N[2]*k];
const base='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/';
const blockDoc=(p,t='с. '+p)=>['00813-0100-4733 SD · '+t,base+'doc-rosemount-manifolds-00813-0100-4733.pdf#page='+p];
const manual=(p,t='с. '+p)=>['00809-0100-4001 KB · '+t,base+'doc-rosemount-3051-00809-0100-4001.pdf#page='+(p+8)];
const cell=['00809-0100-4051 AA · PDF 11',base+'manual-rosemount-3051-revision-5.pdf#page=11'];
const catalog=p=>['00813-0107-4001 WG · с. '+p];

// Крупинки на гофре со стороны входа. Место каждой задано раз и навсегда, видимая доля растёт с Δp.
function dirt(T,side){
 let seed=side>0?11:29;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const pos=[],P=5.25,one=new T.IcosahedronGeometry(1,0).attributes.position;
 for(let n=0;n<900;){
  const y=(rnd()*2-1)*40,z=(rnd()*2-1)*40;if(y*y+z*z>1600)continue;
  const j=Math.floor(y/P),f=y/P-j,odd=Math.abs(j%2),x=odd?13-26*f:-13+26*f,r=.6+rnd()*rnd()*1.7;n++;
  // Сместиться к стороне входа поперёк полотна: гофр почти вдоль оси, поэтому сдвиг идёт по y.
  const s=(odd?1:-1)*side,dy=-s*(.7+r*.55);
  for(let i=0;i<one.count;i++)pos.push(x+one.getX(i)*r*1.2,Y+y+dy+one.getY(i)*r*.8,z+one.getZ(i)*r);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;
}

// Блок 305 со штуцерами линий: одинаков у фильтра (CD) и у сосуда (DL).
function block305(kit){
 const {mats}=kit,blockOff=[0,-17,0],tubeOff=[0,-34,0];
 const turned=(q,d)=>{if(d<0)q.rotation.y=Math.PI;return q},tag=(q,key)=>kit.note(q,key);
 tag(kit.solid('Блок вентилей 305','block',mats.steel,blockOff),'block');
 tag(kit.part('Клеймо H и L',kit.fuse([...kit.stamp('H',-41,12,33.6),...kit.stamp('L',42,12,33.6)]),mats.steel,0,0,0,blockOff,true),'process');
 // Давление за пробкой: заперто на уровне сенсора, пока отсечной открыт.
 const held=[null,null];
 const port=i=>kit.fluid(i?'portL':'portH',(s,r)=>{
  const p=s.fault==='swap'?(i?r.hp:r.lp):i?r.lp:r.hp;
  if(s.fault!==(i?'lp':'hp')){held[i]=p;return p}
  if(!s.block[i])held[i]=i?r.l:r.h;return held[i]??p;
 });
 const inks=[0xf0a13a,0x2f86e0].map(color=>kit.M.paint({color,cap:color}));
 for(const i of [0,1]){
  const d=i*2-1,s=i?'L':'H',ink=inks[i],side=i?'LP':'HP';
  tag(kit.solid('Среда до отсечки '+side,'proc'+s,port(i),blockOff,false),'process');
  tag(kit.solid('Среда за отсечкой '+side,'cham'+s,kit.chamber(i),blockOff,false),'process');
  tag(turned(kit.solid('Сброс '+side,'vented',kit.spent(i),blockOff,false),d),'vent');
  const m=tag(kit.disc('Маркер',ink,2.3,1,d*41,-.5,33.8,'z',blockOff),'process');kit.label(m,i?'LP · минус':'HP · плюс',d,.62);
  kit.needleValve({at:iso(d,DEEP),dir:[d*N[0],0,N[2]],face:DEEP,type:'block',i,ring:'blue',long:50,grip:56,name:'Отсечной вентиль',off:[d*26,-17,32]});
  kit.needleValve({at:[d*60,H,0],dir:[d,0,0],face:20,type:'vent',i,ring:'red',long:46,grip:44,name:'Дренажный вентиль',off:[d*46,-17,0]});
  tag(turned(kit.solid('Выход дренажа','spout',mats.metal,[0,-26,0]),d),'vent');
  for(const z of [-24,24])tag(kit.part('Болт блока',kit.fuse([kit.cyl(7.2,-14,-7,6,0,.9),kit.cyl(4,-7,50.5,20)]),mats.zinc,d*39,0,z,[0,-68,0],true),'block');
  tag(turned(kit.solid('Штуцер линии','fitting',mats.dark,tubeOff),d),'lines');
  kit.plug(i,[d*27,-14,0],'y',3.95,7);
  kit.jet(i,[d*65.5,-17,0],[0,-1,0]);
 }
 kit.needleValve({at:EQ,dir:[0,0,1],face:27,type:'equal',ring:'green',long:50,grip:60,off:[0,-17,60]});
 return {turned,tag,inks};
}
const stuck=(s,i)=>s.block[i]||s.fault===(i?'lp':'hp'),bleeding=(s,r,i)=>s.vent[i]&&(i?r.l:r.h)>Rose.receiver+20;
// Путь через дренаж камеры: от разделителя к выходу вниз.
const bleed=d=>[[d*27,14,0],[d*27,H,0],[d*48,H,0],[d*61,H,0],[d*66,H,0],[d*66,-34,0]];
function build(kit){
 const {T,M,mats}=kit,tubeOff=[0,-34,0],pipeOff=[0,-60,0],{turned,tag,inks}=block305(kit),swaps=[],far=[];
 for(const i of [0,1]){
  const d=i*2-1,s=i?'L':'H',ink=inks[i],side=i?'LP':'HP';
  const own=[tag(turned(kit.solid('Импульсная трубка','tube',mats.metal,tubeOff),d),'lines'),tag(turned(kit.solid('Газ в трубке '+side,'line',kit.process(i),tubeOff,false),d),'lines')];
  // Перепутанные: трубка от своего отбора приходит к чужому порту. Показана целиком и в разрезе: она лежит вне его плоскости.
  const cross=[tag(turned(kit.solid('Перепутанная трубка','tubeX',i?mats.cold:mats.hot,tubeOff),-d),'lines'),tag(turned(kit.solid('Газ в трубке '+side,'lineX',kit.process(i),tubeOff,false),-d),'lines')];
  swaps.push([own,cross]);
  tag(turned(kit.solid('Газопровод','pipe',mats.cast,[d*56,-60,0]),d),'primary');
  tag(turned(kit.solid('Газ в отборе '+side,'tap',kit.process(i),[d*56,-60,0],false),d),'primary');
  tag(kit.disc('Гайка отбора',mats.dark,11,11,d*TAP,-93,0,'y',tubeOff,true,6.05,6),'lines');
  tag(kit.disc('Метка отбора',ink,8.2,7,d*TAP,-83,0,'y',tubeOff,false,6.05),'lines');
  tag(kit.disc('Прокладка',mats.black,52,2,d*29,Y,0,'x',[d*28,-60,0],true,45),'primary');
  for(let j=0;j<8;j++){const a=Math.PI*(j+.5)/4;tag(kit.disc('Гайка фильтра',mats.metal,8,8,d*48.2,Y+59*Math.cos(a),59*Math.sin(a),'x',[d*56,-60,0],true,4.4,6),'primary')}
 }
 kit.label(tag(kit.solid('Корпус фильтра','case',mats.navy,pipeOff),'primary'),'Фильтр',-1,.86);
 tag(kit.solid('Шпильки фильтра','studs',mats.dark,pipeOff),'primary');
 const out=[0,-60,120];
 tag(kit.solid('Обойма кассеты','frame',mats.brass,out,false),'primary');
 for(const d of [-1,1])tag(kit.part('Опорная решётка',kit.body('grid'),mats.shine,d*19.6,0,0,out,false),'primary');
 tag(kit.solid('Гофрированная сетка','mesh',mats.bright,out,false),'primary');
 const grime=M.paint({color:0xa06f3a,roughness:.9,clearcoat:0,cap:0xa06f3a});
 const dust=[-1,1].map(e=>tag(kit.part('Задержанные частицы',dirt(T,e),grime,0,0,0,out,false),'primary'));
 kit.pipeEnds(45,Y,190,pipeOff);
 kit.medium(pipeOff,{y:Y,r:45,half:186});
 // Крупные планы блока показывают один блок: труба и трубки за ним только мешают.
 const root=dust[0].parent,line=root.children.filter(q=>/^(Импульсн|Перепутанн|Газ|Гайка |Метка|Прокладка|Корпус ф|Шпильки ф|Обойма касс|Опорная|Гофр|Кольцо сварн|Пояс)/.test(q.name)||q.userData.flow);
 for(const q of line)far.push(q);

 kit.tick((s,r,dt,{cut})=>{
  const near=/^(top|block|equal)$/.test(cut);for(const q of far)if(near)q.visible=false;else if(!q.userData.flow&&!q.userData.gas)q.visible=true;
  const x=s.fault==='swap';for(const [own,cross] of swaps){for(const q of own)q.visible=!x&&!near;for(const q of cross)q.visible=x&&!near}
  const share=Math.min(1,Math.abs(r.dp)/s.span);
  dust.forEach((q,j)=>{q.visible=!near&&share>.0001&&(j?r.dp<0:r.dp>0);q.geometry.setDrawRange(0,60*Math.round(900*share))});
 });
 // Движение показано только при сбросе и при перетоке через блок.
 const cross=(s,r)=>s.eq&&!s.vent[0]&&!s.vent[1]&&!stuck(s,0)&&!stuck(s,1)&&s.fault!=='swap'&&Math.abs(r.dp)>1?Math.sign(r.dp)*.5:0;
 const rise=d=>[[d*TAP,Y+44,0],[d*TAP,-60,0],[d*27,-36,0],[d*27,.5,0],[d*29.5,1,-1.4],iso(d,DEEP+5),iso(d,DEEP),iso(d,28.5)];
 for(const i of [0,1]){
  const d=i*2-1;
  kit.trickle(rise(d),(s,r)=>!stuck(s,i)&&s.fault!=='swap'&&bleeding(s,r,i)?.6:0,{per:26,r:.9,len:5});
  kit.trickle(bleed(d),(s,r)=>bleeding(s,r,i)?.6:0,{per:14,r:.9,len:4});
 }
 kit.trickle([...rise(-1),[-27,H,0],[8,H,0],[8,H,14],[27,H,0],...rise(1).reverse()],cross,{per:60,r:.9,len:5});
}

// ---------- 2D
const src=['hp','lp'];
function scheme(c,s,r){
 const {text,path}=c,INK=c.cam,X=[146,254],TX=[104,296],y=213,Yb=250,open=t=>t==='eq'?s.eq:t[0]==='v'?s.vent[+t[1]]:!s.block[+t[1]];
 const live=s.input>0&&!s.paused,run=(d,color=c.f)=>live?`<path data-tracer="" d="${d}" stroke="${color}" fill="none" stroke-linecap="round" stroke-width="2.6" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`:'';
 const p=[r.h,r.l],feed=[r.hp,r.lp],swap=s.fault==='swap',dead=i=>s.block[i]||s.fault===src[i];
 // Вентиль, как в РЭ: закрытый залит, открытый контуром. Состояние подписано словом.
 const valve=(id,x,y,turn,color,name,lx,ly,anchor)=>{
  const on=open(id),z=9,bow=turn?`M${x-z*.72} ${y-z}H${x+z*.72}L${x-z*.72} ${y+z}H${x+z*.72}Z`:`M${x-z} ${y-z*.72}V${y+z*.72}L${x+z} ${y-z*.72}V${y+z*.72}Z`;
  const t=(dy,v,f)=>`<text x="${lx}" y="${ly+dy}" text-anchor="${anchor}" font-size="12" fill="${f}" stroke="none">${v}</text>`;
  return `<g data-valve="${id}" role="button"><rect x="${x-21}" y="${y-19}" width="42" height="38" fill="transparent"/><path d="${bow}" stroke="var(--bg)" stroke-width="7" fill="none" stroke-linejoin="round"/>`+path(bow,color,2.2,on?c.bg:color)+t(0,name,c.ink)+t(14,on?'открыт':'закрыт',on?c.f:c.muted)+'</g>';
 };
 let q=path('M22 170H378V273H22Z',c.d,1.6,c.b);
 q=q.replace('<path','<path data-part="block"');
 // Уравнительная ветвь: до седла — камера HP, после — камера LP.
 q+=path(`M146 ${y}H200`,INK[0],4)+path(`M200 ${y}H254`,INK[1],4);
 for(const i of [0,1]){
  const d=i*2-1,x=X[i],k=INK[i],o=200+d*138;
  q+=path(`M${x} 164V${Yb}`,k,4);                                   // камера за отсечкой
  q+=path(`M${x} ${Yb}V287`,c.feed[i],4);                           // вход до отсечки
  q+=path(`M${x} ${y}H${200+d*103}`,k,4)+path(`M${200+d*103} ${y}H${o}V286`,s.vent[i]?k:c.muted,s.vent[i]?4:2.5);
  q+=path(`M${o-5} 286H${o+5}`,c.muted,2.5);
  if(s.vent[i]&&p[i]>Rose.receiver+20)q+=run(`M${x} ${y}H${o}V304`)+path(`M${o-5} 297L${o} 305L${o+5} 297`,c.f,2.2)+(dead(i)||swap?'':run(`M${TX[i]} 338V318L${x} 287V${y}`));
 }
 // Импульсные трубки: перепутанные перекрещены.
 const lines=[0,1].map(i=>{const a=X[swap?1-i:i];return path(`M${a} 285V287L${TX[i]} 318V338`,c.bg,9)+path(`M${a} 285V287L${TX[i]} 318V338`,c.feed[swap?1-i:i],4)});
 q+=`<g data-part="lines">${lines.join('')}</g>`;
 if(s.fault==='equal')q+=path(`M176 ${y+5}Q200 ${y+24} 224 ${y+5}`,'var(--bad,#ff6a55)',2.6)+text(200,y+29,'перетечка','var(--bad,#ff6a55)',11);
 const flows=s.eq&&!s.vent[0]&&!s.vent[1]&&!dead(0)&&!dead(1)&&!swap&&Math.abs(r.dp)>1;
 if(flows)q+=run(r.dp>0?`M146 287V${y}H254V287`:`M254 287V${y}H146V287`);
 q+=valve('eq',200,y,false,c.ink,'Уравнит.',200,y-29,'middle');
 for(const i of [0,1]){
  const d=i*2-1,side=i?'LP':'HP';
  q+=valve('b'+i,X[i],Yb,true,c.feed[i],'Вход '+side,X[i]+d*15,Yb-1,i?'start':'end');
  q+=valve('v'+i,200+d*103,y,false,INK[i],'Дренаж',200+d*103,y-29,'middle');
  if(s.fault===src[i])q+=path(`M${X[i]-8} 284H${X[i]+8}`,'#ff4732',7)+`<text x="${X[i]-d*13}" y="289" text-anchor="${i?'end':'start'}" font-size="12" fill="#ff6a55" stroke="none">пробка</text>`;
 }
 // Газопровод с фильтром.
 const on=Math.abs(r.dp)>1,dir=r.dp<0?-1:1;
 let f=path('M20 340H380V384H20Z','none',0,c.b)+path('M20 340H98M110 340H290M302 340H380M20 384H380',c.ink,3.4);
 f+=path('M178 333H222V391H178Z',c.d,2.4,c.b);
 let z='M190 341';for(let j=0;j<8;j++)z+=`L${j%2?190:210} ${344+j*5}`;f+=path(z+'L190 383',c.muted,2.2);
 if(on){for(let j=0;j<Math.ceil(9*Math.min(1,Math.abs(r.dp)/s.span));j++)f+=`<circle cx="${200-dir*(9+(j*5)%7)}" cy="${345+(j*17)%36}" r="1.8" fill="#b98a55"/>`;
  for(const yy of [352,372])f+=run(dir>0?`M26 ${yy}H174M228 ${yy}H374`:`M374 ${yy}H228M174 ${yy}H26`);
  f+=path(dir>0?'M150 355L159 362L150 369M352 355L361 362L352 369':'M52 355L43 362L52 369M250 355L241 362L250 369',c.f,2.6)}
 f+=text(56,331,c.fmt(feed[0]),c.h,14)+text(344,331,c.fmt(feed[1]),c.l,14)+text(200,327,'Фильтр',c.ink,12);
 return q+`<g data-part="primary">${f}</g>`;
}

const notes=s=>({
 membrane:['Мембрана Δp','Центр прогибается к стороне с меньшим давлением: сколько Па разности, столько и прогиба. Одинаковое давление слева и справа мембрану не сдвигает. Прогиб на рисунке увеличен.',[cell]],
 electrode:['Электроды','Мембрана — средняя обкладка двух конденсаторов. При прогибе один зазор уменьшается, другой растёт, и по разности ёмкостей электроника находит Δp.',[cell]],
 oil:['Масло сенсора','Две раздельные полости с силиконовым маслом передают давление от разделителей на мембрану. Газ до неё не доходит.',[cell,catalog('10, 98')]],
 isolator:['Разделители','Тонкие гофрированные мембраны в одной плоскости (отсюда «копланарный»). Снизу газ из блока, сверху масло.',[cell,catalog('9, 97')]],
 process:['Каналы HP и LP','Газ входит снизу в порт ½–14 NPT, косым каналом идёт к седлу отсечного вентиля, за седлом — в продольный канал. От него отходят подъём к разделителю, дренаж и уравнительный. Каналы HP и LP соединяются только через уравнительный. При закрытых вентилях газ в них стоит, передаётся одно давление.',[blockDoc(6,'рис. 4, с. 6'),blockDoc(41,'рис. 22, с. 41'),['ход каналов внутри блока условный']]],
 vent:['Дренаж','Стоит за отсечным вентилем и сбрасывает давление из камеры сенсора. Сброс идёт в атмосферу. Отсечка закрыта — давление в камере падает до нуля. Отсечка открыта — газ идёт насквозь, давление держится между отбором и атмосферой: на стенде около трети давления отбора. Среда — газ: уровня в камере нет, меняется только давление. Выход повёрнут вниз. Встречается и дренаж под ключ, без рукоятки.',[blockDoc(41,'рис. 22, с. 41'),['выход вниз условный']]],
 equal:['Уравнительный','Соединяет камеры HP и LP за отсечными вентилями. В работе закрыт. Чтобы проверить ноль под давлением, сначала закрывают вход LP, затем открывают уравнительный: обе камеры под давлением HP, Δp = 0. Если оба входа открыты, газ пойдёт через блок в обход фильтра.',[manual(54,'с. 54'),blockDoc(6,'рис. 4, с. 6')]],
 block:['Отсечные вентили','Два вентиля на скошенных гранях отделяют прибор от трубок. Игла садится в седло, шток уплотнён набивкой, её поджимает гайка сальника. Закрытый вентиль запирает давление в камере: оно держится, пока не открыть дренаж или уравнительный. Есть и пятивентильный блок 305: два уравнительных и сброс между ними.',[blockDoc(38,'рис. 19, с. 38'),blockDoc(6),manual(55,'с. 55–56')]],
 lines:['Импульсные трубки','Соединяют отборы на трубе с портами блока. Для газа отборы делают сверху или сбоку, прибор ставят выше: конденсат стекает обратно в трубу. Уклон не меньше 8 см на метр, без низких точек. Перепутанные трубки меняют знак Δp.',[manual(39,'с. 39–41')]],
 electronics:['Электроника','Плата переводит ёмкость в цифровой сигнал и задаёт ток 4–20 мА. Прибор знает только Δp. Расход и степень загрязнения фильтра он не измеряет.',[cell,catalog('87–88')]],
 primary:['Фильтр · Δp','Сетка задерживает частицы на стороне входа. На проход через неё газ тратит давление: до фильтра оно выше. Чем больше забита сетка, тем больше Δp при том же расходе. Но и рост расхода увеличивает Δp, поэтому сравнивают при близком расходе. Количество частиц на рисунке условное.',[manual(40,'с. 40, отборы газа'),['конструкция фильтра условная']]]
});

// Для узла DL: тот же блок, его каналы, разрезы и ссылки.
window.RoseBlock305={build:block305,stuck,bleeding,bleed,iso,H,EQ,DEEP,doc:{block:blockDoc,manual,cell,catalog}};
(window.RoseUnits??={}).CD={
 frame:{top:214,bottom:-236,width:400,az:.34,el:.165},bolted:true,
 cuts:[
  {id:'main',name:'Весь узел',hint:'От отборов на трубе до мембраны',note:'process',az:.16,el:.07},
  {id:'top',name:'Пять вентилей',hint:'Вид сверху · сёдла всех вентилей в одной плоскости',note:'block',n:[0,1,0],at:[0,H,0],bare:true,az:0,el:1.3,zoom:2,dy:21,pz:20},
  {id:'block',name:'Отсечка HP',hint:'Порт → косой канал → седло → камера',note:'block',n:[N[2],0,N[0]],at:iso(-1,DEEP),n2:[-.4883,0,.8727],at2:[-27,0,0],bare:true,az:.16,el:.16,zoom:3.3,dy:18,px:-60},
  {id:'equal',name:'Уравнительный',hint:'Седло между камерами HP и LP',note:'equal',n:[1,0,0],at:EQ,bare:true,az:1.35,el:.2,zoom:3.4,dy:30,pz:26},
  {id:'drain',name:'Дренажи',hint:'Камера → седло → выход вниз',note:'vent',n:[0,0,1],at:[0,0,0],bare:true,az:.1,el:.1,zoom:1.95,dy:-4},
  {id:'filter',name:'Фильтр',hint:'Частицы остаются на стороне входа',note:'primary',n:[0,0,1],at:[0,0,0],bare:true,az:.22,el:.14,zoom:2.1,dy:-138}
 ],
 build,scheme,notes,
 facts:(s,r)=>{const q=Math.abs(r.dp)<1?'перепада нет':'газ идёт '+(r.dp>0?'от HP к LP':'от LP к HP');return'На фильтре '+(r.dp/1000).toFixed(2).replace('.',',')+' кПа · '+Math.round(r.dp/s.span*100)+' % шкалы · '+q},
 mount:'Газопровод · перепад на фильтре',
 info:'HP взят до фильтра, LP после. Прибор вычитает второе давление из первого. Рукоятки: синие кольца — входы, зелёное — уравнительный, красные — дренажи.',
 explain:'3051CD сравнивает два давления и сам расход не измеряет. На стенде он следит за фильтром газопровода: давление до фильтра приходит на HP, после — на LP. При HP 120 и LP 100 кПа перепад 20 кПа, это 50 % шкалы 0–40 кПа и ток 12 мА. Под прибором блок 305: два входных вентиля, уравнительный и два дренажа. Каналы внутри блока, трубки и фильтр показаны условно.'
};
})();
