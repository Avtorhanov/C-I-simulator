/*
 * DL: 3051CD измеряет уровень в закрытом сосуде. Прибор стоит ниже отборов, под ним блок 305 (тела CD).
 * Обвязка s.opt: dry — HP к нижнему отбору, верхняя линия сухая; wet — HP к нижнему, верхняя линия заполнена;
 * rev — HP к верхнему (постоянный столб), LP к нижнему. Формулы: core/instruments/model.js, tapsAt().
 * Условно: сосуд, опоры, уравнительный сосудик, трубки и их длина. Столбы воды показаны снаружи: трубки прозрачные.
 * Высота между прибором и нижним отбором в кадре постоянная, её величина подписана.
 */
(()=>{
const B=window.RoseBlock305,{H,EQ,DEEP,iso,doc}=B;
const CY=440,R=95,HALF=130,CAP=45,LOW=CY-80,TOP=CY+80,SIDE=205,CELL=25;
const side=opt=>opt==='rev'?1:-1;              // с какой стороны нижний отбор: он всегда над своей камерой
// Высота в кадре для столба c метров над прибором: до нижнего отбора и выше масштаб разный.
const rise=(c,drop,T)=>c>=drop?LOW+(c-drop)/T*(TOP-LOW):CELL+c/Math.max(drop,.01)*(LOW-CELL);

function build(kit){
 const {T,M,G,mats}=kit,{tag}=B.build(kit),opt=kit.option,a=side(opt),far=[],own=[],cross=[],off=[0,-34,0],up=[0,60,0];
 const keep=q=>(far.push(q),q);
 const planes={tank:new T.Plane(new T.Vector3(0,-1,0),1),line:new T.Plane(new T.Vector3(0,-1,0),1)};
 const water=(p,opacity=.62)=>{const m=new T.MeshStandardMaterial({color:0x12b9b0,transparent:true,opacity,roughness:.35});if(p)m.clippingPlanes=[p];return m};
 const wall=new T.MeshStandardMaterial({color:0x9ccbe0,transparent:true,opacity:.2,depthWrite:false,roughness:.25,metalness:.1});
 const steam=new T.MeshStandardMaterial({color:0xd9e4ea,transparent:true,opacity:.5,roughness:.6});
 const full=water(),part=water(planes.line),inTank=water(planes.tank,.5);
 // Сосуд лежит на раме, стенка прозрачная.
 const shape=k=>{const p=[];for(let i=0;i<=16;i++){const t=i/16*Math.PI/2;p.push([k*R*Math.sin(t),-HALF-k*CAP*Math.cos(t)])}for(let i=16;i>=0;i--){const t=i/16*Math.PI/2;p.push([k*R*Math.sin(t),HALF+k*CAP*Math.cos(t)])}return p};
 const tank=k=>new T.LatheGeometry(shape(k).map(p=>new T.Vector2(...p)),64).rotateZ(-Math.PI/2);
 const body=tag(keep(kit.part('Вода в сосуде',tank(.965),inTank,0,CY,0,up)),'primary');body.renderOrder=1;
 const face=tag(keep(kit.part('Зеркало воды',new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),water(null,.75),0,CY,0,up)),'primary');face.renderOrder=2;
 const shell=tag(keep(kit.part('Стенка сосуда',tank(1),wall,0,CY,0,up)),'primary');shell.renderOrder=3;
 for(const x of [-HALF,0,HALF])tag(keep(kit.disc('Шов сосуда',mats.metal,R+1.6,3,x,CY,0,'x',up,true,R-.4,64)),'primary');
 for(const x of [-85,85]){tag(keep(kit.box('Опора сосуда',mats.cast,16,34,120,x,CY-R-9,0,up,true)),'primary')}
 tag(keep(kit.box('Балка рамы',mats.cast,320,10,16,0,CY-R-31,-52,up,true)),'primary');tag(keep(kit.box('Балка рамы',mats.cast,320,10,16,0,CY-R-31,52,up,true)),'primary');
 for(const d of [-1,1])tag(keep(kit.box('Стойка рамы',mats.cast,12,CY-R-36+92,12,d*150,(CY-R-36-92)/2,-52,[0,0,0],true)),'primary');
 // Мерная шкала между отборами: 0 и 100 %.
 for(let i=0;i<=10;i++)tag(keep(kit.box('Риска уровня',mats.bright,i%5?9:20,1.6,1.6,0,LOW+16*i,R+1,up)),'primary');
 // Патрубки отборов и уравнительный сосудик на верхнем.
 const head=y=>HALF+CAP*Math.sqrt(1-((y-CY)/R)**2)-3;
 const stub=(name,x,y,mat)=>{const x0=x*head(y),x1=x*SIDE;return tag(keep(kit.disc(name,mat,9,Math.abs(x1-x0),(x0+x1)/2,y,0,'x',up,true,6)),'primary')};
 stub('Нижний отбор',a,LOW,mats.metal);stub('Верхний отбор',-a,TOP,mats.metal);
 const dry=opt==='dry';
 const tap=(x,y,t,h)=>{const q=tag(keep(kit.disc('Метка отбора',mats.tracer,3,1,x*182,y,10,'z',up)),'primary');kit.label(q,t,x,h)};
 tap(a,LOW,'Нижний отбор',.36);tap(-a,TOP,dry?'Верхний отбор':'Уравнительный сосуд',.14);
 if(!dry){
  tag(keep(kit.disc('Уравнительный сосудик',wall,19,44,-a*SIDE,TOP,0,'y',up,false,0,40)),'leg').renderOrder=3;
  for(const y of [-22,22])tag(keep(kit.disc('Крышка сосудика',mats.metal,20.5,5,-a*SIDE,TOP+y,0,'y',up,true,0,40)),'leg');
  tag(keep(kit.disc('Вода в сосудике',part,17.6,40,-a*SIDE,TOP,0,'y',up,false,0,40)),'leg').renderOrder=1;
 }else tag(keep(kit.disc('Колено отбора',mats.metal,11,20,-a*SIDE,TOP,0,'y',up,true,0,32)),'leg');
 // Импульсные линии: спуск сбоку, у прибора заходят в порт снизу. x — камера, в которую линия пришла.
 const way=(x,to,z)=>[[x*SIDE,x===a?LOW:dry?TOP-8:TOP-22,0],[x*SIDE,-32,0],[x*(SIDE-14),-50,z/2],[to*70,-66,z],[to*30,-74,z/2],[to*27,-60,0],[to*27,-20,0]];
 const tube=(name,pts,r,mat)=>{const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'catmullrom',.12);return kit.part(name,new T.TubeGeometry(c,90,r,14,false),mat,0,0,0,off)};
 for(const x of [-1,1]){
  const low=x===a,key=low?'primary':'leg';
  for(const [to,z,list] of [[x,0,own],[-x,x*30,cross]]){
   // Перекрещённый участок отдельно: метка отказа показывает на него.
   const all=way(x,to,z);
   for(const run of list===own?[all]:[all.slice(0,3),all.slice(2)]){
    const inner=tag(tube(low?'Вода в нижней линии':dry?'Газ в верхней линии':'Вода в опорной линии',run,4.4,low?full:dry?steam:part),low?'lines':'leg');inner.renderOrder=1;
    const pipe=tag(tube(low?'Нижняя линия':'Верхняя линия',run,7,wall),low?'lines':'leg');pipe.renderOrder=3;
    if(run.length<7&&run!==all&&run[0]!==all[0])inner.userData.fault=pipe.userData.fault='swap';
    list.push(inner,pipe);
   }
   for(const h of [300,190,80])list.push(tag(kit.disc('Хомут линии',mats.metal,9,5,x*SIDE,h,0,'y',off,true,7),'lines'));
  }
  if(!low)kit.label(own.at(-2),dry?'Сухая линия':'Опорный столб',x,.4);
 }
 // Размер d: от прибора до нижнего отбора.
 const dx=a*(SIDE-26),dim=tag(keep(kit.box('Размер d',mats.tracer,1.4,LOW-CELL,1.4,dx,(LOW+CELL)/2,0,off)),'lines');
 for(const y of [CELL,LOW])tag(keep(kit.box('Размер d',mats.tracer,16,1.4,1.4,dx,y,0,off)),'lines');
 kit.label(dim,s=>'d = '+s.drop.toFixed(1).replace('.',',')+' м',a,.5);
 let shown=null;
 const f=(s,r,dt,{cut})=>{
  const near=/^(top|block|equal|drain)$/.test(cut),x=s.fault==='swap',lift=body.position.y-CY,low=off=>LOW+s.input/Rose.T*(TOP-LOW)+off;
  for(const q of far)q.visible=!near;for(const q of own)q.visible=!near&&!x;for(const q of cross)q.visible=!near&&x;
  const y=low(lift);planes.tank.constant=y*.001;
  const k=s.miss<1e-6?1e4:rise(Rose.column(s),s.drop,Rose.T);planes.line.constant=k*.001;
  const u=Math.max(-.96,Math.min(.96,(y-lift-CY)/R)),w=Math.sqrt(1-u*u)*.965;
  face.position.y=y;if(shown!==w){shown=w;
   const q=new T.Shape(),n=24;for(let i=0;i<=n;i++){const t=-Math.PI/2+Math.PI*i/n;q.lineTo(HALF+CAP*w*Math.cos(t),R*w*Math.sin(t))}for(let i=0;i<=n;i++){const t=Math.PI/2+Math.PI*i/n;q.lineTo(-HALF+CAP*w*Math.cos(t),R*w*Math.sin(t))}
   face.geometry.dispose();face.geometry=new T.ShapeGeometry(q).rotateX(-Math.PI/2);
  }
 };
 f.dispose=()=>[wall,steam,full,part,inTank,face.material].forEach(m=>m.dispose());kit.tick(f);
 for(const i of [0,1])kit.trickle(B.bleed(i*2-1),(s,r)=>B.bleeding(s,r,i)?.6:0,{per:14,r:.9,len:4});
}

const m=(x,n=2)=>x.toFixed(n).replace('.',',').replace('-','−'),kPa=x=>m(x/1000);
// Уровень по току, как его видит система управления.
const shown=s=>{const h=Rose.told(s);return s.fault==='open'?'—':h>2.099?'> 2,1 м':h<-.0124?'< 0 м':m(Math.max(0,h))+' м'};
const fits=s=>{const R=Rose.range(s);return Math.abs(R[0]-s.lrv)<60&&Math.abs(R[1]-s.urv)<60};
// Что приходит по линиям: части столба над прибором в метрах воды линии.
function stacks(s){
 const k=Rose.hook(s),low=[['d','столб d',s.drop],['h','ρgh',s.rho*s.input/Rose.rho]],up=k.wet?[['ref','опорный столб',Rose.column(s)]]:[],x=(s.fault==='swap')!==(k.low===1);
 return x?[up,low]:[low,up];
}
// ---------- 2D: сосуд, линии, сенсор, под ними весы давлений и шкала прибора
function scheme(c,s,r){
 const {path}=c,ink=c.ink,mute=c.muted,WATER='#12b9b0',GAS='#c9d6de',BAD='#ff6a55',k=Rose.hook(s),a=k.low?1:-1,swap=s.fault==='swap',T=Rose.T;
 const say=(x,y,t,f=ink,z=12,an='middle')=>`<text x="${x}" y="${y}" fill="${f}" font-size="${z}" text-anchor="${an}" stroke="none">${t}</text>`;
 const X=d=>200+150*d,yLow=92,yTop=24,yh=yLow-(yLow-yTop)*s.input/T,P=212;
 const tint=v=>`color-mix(in srgb,${v} 27%,transparent)`;
 let q='';
 // Сосуд
 q+=path('M136 12H264Q306 12 306 56Q306 100 264 100H136Q94 100 94 56Q94 12 136 12Z',ink,2.4,c.b);
 const chord=y=>{const u=Math.min(1,Math.abs(y-56)/44);return 42*Math.sqrt(1-u*u)};
 {const n=10,L=[],Q=[];for(let i=0;i<=n;i++){const y=yh+(99-yh)*i/n;Q.push(`${(264+chord(y)-1).toFixed(1)} ${y.toFixed(1)}`);L.unshift(`${(136-chord(y)+1).toFixed(1)} ${y.toFixed(1)}`)}q+=path('M'+Q.join('L')+'L'+L.join('L')+'Z','none',0,WATER+'66')}
 q+=path(`M${137-chord(yh)} ${yh}H${263+chord(yh)}`,WATER,2)+say(200,s.input<.7?yh-7:Math.min(88,yh+16),'h '+m(s.input)+' м',ink,14)+say(200,28,'газ '+m(s.base,0)+' кПа',mute,11);
 // Линии. Вода видна до своего уровня, выше неё газ.
 const line=(d,color,w=4)=>path(d,c.bg,w+4)+path(d,color,w);
 const lowX=X(a),upX=X(-a),full=s.miss<1e-6,col=Rose.column(s),yc=col>=s.drop?yLow-(yLow-yTop)*(col-s.drop)/T:P-(P-yLow)*col/Math.max(.01,s.drop);
 // Перепутанная линия спускается со своей стороны, а в прибор входит с другой.
 const way=(d,y0,cross)=>`M${X(d)} ${y0}`+(cross?`V128L${X(-d)} 182V${P}H${200-d*62}`:`V${P}H${200+d*62}`);
 const ups=[line(`M${200-a*(63+chord(yTop))} ${yTop}H${upX}`+way(-a,yTop,swap).replace(/^M[-\d. ]+/,''),GAS+'aa',3)];
 if(k.wet&&col>0)ups.push(full||!swap?line(way(-a,full?yTop:yc,swap),WATER):line(yc<128?way(-a,yc,true):`M${X(a)} ${Math.max(yc,182)}V${P}H${200+a*62}`,WATER));
 const lows=line(`M${200+a*(63+chord(yLow))} ${yLow}H${lowX}`+way(a,yLow,swap).replace(/^M[-\d. ]+/,''),WATER);
 q+=`<g data-part="lines">${ups.join('')}${lows}</g>`;
 if(k.wet)q+=`<g data-part="leg">${path(`M${upX-9} ${yTop-10}H${upX+9}V${yTop+12}H${upX-9}Z`,ink,1.6,full?WATER+'88':c.b)}</g>`;
 if(swap)q+=say(200,118,'линии перекрещены',BAD,12);
 q+=say(lowX-a*9,152,'d = '+m(s.drop,1)+' м',ink,12,a>0?'end':'start')+path(`M${lowX+a*13} ${yLow}V${P}M${lowX+a*13-4} ${yLow}H${lowX+a*13+4}M${lowX+a*13-4} ${P}H${lowX+a*13+4}`,mute,1.2);
 q+=say(upX+a*9,111,k.wet?(full?'опорный':'столб'):'сухая',k.wet&&!full?BAD:mute,11,a>0?'start':'end')+say(upX+a*9,123,k.wet?(full?'столб':'неполный'):'линия',k.wet&&!full?BAD:mute,11,a>0?'start':'end');
 // Сенсор: две камеры и мембрана. Прогиб в сторону меньшего давления.
 const bow=13*Math.tanh(2*r.cell/s.span);
 q+=path('M138 186H262V238H138Z',c.d,1.6,c.b)+path(`M140 188H200Q${200+2*bow} 212 200 236H140Z`,'none',0,tint(c.h))+path(`M260 188H200Q${200+2*bow} 212 200 236H260Z`,'none',0,tint(c.l))
  +`<g data-part="membrane">${path(`M200 187Q${200+2*bow} 212 200 237`,'#e9eef1',3)}</g>`
  +`<g data-part="process">${say(165,205,'H +',c.h,14)}${say(236,205,'L −',c.l,14)}${say(163,224,m(r.h/1000,1),ink,12)}${say(238,224,m(r.l/1000,1),ink,12)}</g>`;
 // Вентили блока
 const open={b0:!s.block[0],b1:!s.block[1],v0:s.vent[0],v1:s.vent[1],eq:s.eq};
 const valve=(id,x,y,name,lx,ly,an)=>{const on=open[id];
  return `<g data-valve="${id}" role="button"><path d="M${an==='end'?x-64:x-24} ${y-14}H${an==='start'?x+64:x+24}V${an==='middle'?y+34:y+20}H${an==='end'?x-64:x-24}Z" fill="transparent"/>`+path(`M${x-9} ${y-6}V${y+6}L${x+9} ${y-6}V${y+6}Z`,c.bg,6)+path(`M${x-9} ${y-6}V${y+6}L${x+9} ${y-6}V${y+6}Z`,on?c.f:ink,2,on?c.bg:ink)+say(lx,ly,name,ink,11,an)+say(lx,ly+12,on?'открыт':'закрыт',on?c.f:mute,11,an)+'</g>'};
 const Y=254;
 q+=path(`M165 238V${Y}H200`,c.h,3)+path(`M235 238V${Y}H200`,c.l,3)+path(`M165 ${Y}H112`,s.vent[0]?c.h:mute,s.vent[0]?3:2)+path(`M235 ${Y}H288`,s.vent[1]?c.l:mute,s.vent[1]?3:2);
 for(const i of [0,1])if(s.vent[i]&&[r.h,r.l][i]>20&&!s.paused){const d=i*2-1;q+=`<path data-tracer="" d="M${200+d*62} ${Y}H${200+d*92}" stroke="${c.f}" stroke-width="2.4" fill="none" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`+path(`M${200+d*86} ${Y-5}L${200+d*93} ${Y}L${200+d*86} ${Y+5}`,c.f,2)}
 q+=valve('b0',100,P,'Вход HP',100,P+20,'middle')+valve('b1',300,P,'Вход LP',300,P+20,'middle')+valve('eq',200,Y,'Уравнит.',200,Y+18,'middle')+valve('v0',132,Y,'Дренаж',104,Y+2,'end')+valve('v1',268,Y,'Дренаж',296,Y+2,'start');
 if(s.fault==='hp')q+=path(`M118 ${P-7}V${P+7}`,'#ff4732',6)+say(118,P-12,'пробка',BAD,11);
 if(s.fault==='lp')q+=path(`M282 ${P-7}V${P+7}`,'#ff4732',6)+say(282,P-12,'пробка',BAD,11);
 if(s.fault==='equal')q+=path(`M178 ${Y+5}Q200 ${Y-14} 222 ${Y+5}`,BAD,2.4);
 // Весы давлений: из чего складывается давление у входов прибора.
 const bars=stacks(s),x0=30,gw=44,px=39,by=[288,307],ends=[];
 q+='<g data-part="primary">';
 bars.forEach((list,i)=>{let x=x0+gw,y=by[i];
  q+=say(6,y+12,i?'LP':'HP',i?c.l:c.h,13,'start')+path(`M${x0} ${y}H${x0+gw}V${y+16}H${x0}Z`,c.bg,1,'#7d93a6')+say(x0+gw/2,y+12,'P газа','#08131c',11);
  for(const [id,name,h] of list){const w=h*px;if(w<.5)continue;q+=path(`M${x} ${y}H${x+w}V${y+16}H${x}Z`,c.bg,1,id==='h'?c.f:id==='ref'?'#4f9bd0':'#3b7f9f');if(w>name.length*6.3)q+=say(x+w/2,y+12,name,'#04121a',11);x+=w}
  ends.push(x)});
 const [e0,e1]=ends;if(Math.abs(e0-e1)>1.5){const lo=Math.min(e0,e1),hi=Math.max(e0,e1),yy=e0<e1?by[0]:by[1];q+=`<path d="M${lo+1} ${yy+1}H${hi-1}V${yy+15}H${lo+1}Z" fill="none" stroke="${BAD}" stroke-width="1.6" stroke-dasharray="4 3"/>`}
 q+='</g>';
 // Шкала прибора: где на оси Δp стоят 4 и 20 мА и куда попал перепад.
 const at=v=>200+Math.max(-66,Math.min(66,v/1000))*2.72,A=360,L=at(s.lrv),U=at(s.urv),V=at(r.pv),out=r.i<3.999||r.i>20.001,dead=s.fault==='open';
 q+='<g data-part="range">'+path(`M20 ${A}H380`,mute,1.4)+path(`M200 ${A-5}V${A+5}`,mute,1.4)+path(`M${L} ${A}H${U}`,c.f,7)
  +path(`M${L} ${A-7}V${A+7}M${U} ${A-7}V${A+7}`,ink,2)+say(L,A+20,'4 мА',ink,12)+say(U,A+20,'20 мА',ink,12)+say(L,A+33,m(s.lrv/1000,1),mute,11)+say(U,A+33,m(s.urv/1000,1),mute,11)
  +path(`M${V} ${A-3}L${V-6} ${A-14}H${V+6}Z`,c.bg,1,out?BAD:ink)+say(Math.max(112,Math.min(288,V)),A-19,'Δp '+kPa(r.pv)+' кПа → '+(dead?'0,00 мА':m(r.i)+' мА → '+shown(s)),out?BAD:ink,13);
 if(Math.abs(L-200)>24&&Math.abs(U-200)>24)q+=say(200,A+20,'0',mute,11);
 return q+'</g>';
}
const RU=['00809-0107-4001 JA · с. 37–39','https://www.emerson.com/is/content/emerson/ru/measurement-instrumentation/technical/doc-rosemount-3051-00809-0100-4001.pdf#page=47'];
const AE=(a,t)=>['Deltabar S, '+t,'https://bdih-download.endress.com/files/DLA/005056A500261EEF8FF0303A8A82C860/BA00270PEN_2122.pdf#page='+a];
const man=doc.manual;
const notes=s=>({...window.RoseUnits.CD.notes(s),
 oil:['Масло сенсора','Две раздельные полости с силиконовым маслом передают давление от разделителей на мембрану. Вода из линий до неё не доходит.',[doc.cell,doc.catalog('10, 98')]],
 isolator:['Разделители','Две тонкие гофрированные мембраны в одной плоскости. Снизу на них давит вода или газ из блока, сверху масло.',[doc.cell,doc.catalog('9, 97')]],
 process:['Камеры H и L','Прибор вычитает: Δp = H − L. У 3051CD обе камеры рассчитаны одинаково, предел сенсора диапазона 2 — от −62,16 до +62,16 кПа. Разница между ними в знаке: в H давление складывают, в L вычитают. Поэтому важно, какая трубка куда пришла. Буквы H и L стоят на модуле сенсора и не поворачиваются вместе с корпусом электроники.',[['00813-0100-4001 · с. 81'],man(43,'с. 43'),['ход каналов внутри блока условный']]],
 leg:['Верхняя линия',Rose.hook(s).wet?'Залита водой до верхнего отбора и держит постоянный опорный столб. Если газ в сосуде конденсируется, пустая трубка всё равно медленно заполнится, а показание поплывёт. Поэтому её заполняют нарочно. На отборе стоит уравнительный сосудик: он держит верх столба на одной высоте. Не хватает воды — прибор завышает уровень.':'Пустая: по ней приходит только давление газа. Так делают, если газ над жидкостью не конденсируется. Если в трубку всё же попала вода, она давит на свою камеру и прибор занижает уровень.',[man(59,'с. 59–61'),man(78,'с. 78, low fill in wet leg'),RU]],
 range:['Диапазон','4 мА ставят на Δp пустого сосуда, 20 мА — на Δp полного. Эти точки зависят от обвязки, поэтому у одинаковых приборов на разных сосудах они разные. Диапазон может целиком лежать в минусе. Если 4 мА стоит на большем Δp, чем 20 мА, выход обратный. Это настройка точек, а не калибровка сенсора.',[man(59,'с. 59–61'),man(18,'с. 18'),man(73,'с. 73')]],
 primary:['Сосуд · откуда берётся Δp','Нижний отбор передаёт давление газа и столб жидкости над ним, верхний — только давление газа. Разность оставляет столб: Δp = ρgh. Форма и объём сосуда на неё не влияют, только высота и плотность.',[man(59,'с. 59'),['сосуд и опоры условные']]],
 lines:['Импульсные линии','Для жидкости прибор ставят ниже отборов, трубки поднимаются от прибора к отбору не меньше 8 см на метр, чтобы газ уходил вверх. Обе держат при одной температуре: у нагретой воды столб легче. На стенде длина и уклон трубок условные.',[man(39,'с. 39–40')]],
 vent:['Дренаж','Соединяет камеру с атмосферой: через него выпускают газ при заполнении линий. На стенде открытый дренаж опорной линии сливает её столб, и показание уходит вверх. На горячем сосуде из дренажа пойдёт горячая среда.',[man(39,'с. 39–40'),['скорость слива условная']]],
 equal:['Уравнительный','Соединяет камеры H и L, в работе закрыт. Для проверки нуля закрывают вход L, потом открывают уравнительный: в обеих камерах давление H, Δp = 0. Если открыты оба входа и уравнительный, трубки становятся сообщающимися сосудами и опорный столб уходит в сосуд.',[man(53,'с. 53–54'),AE(57,'с. 57: порядок включения с заполненной линией'),['потеря столба — расчёт стенда']]],
 electronics:['Электроника','Переводит Δp в ток 4–20 мА по точкам LRV и URV. Уровня и плотности прибор не знает: сколько это метров, решает настройка.',[doc.cell,man(18,'с. 18')]]
});
function said(s,r,told){
 const k=Rose.hook(s),both=!s.block[0]&&!s.block[1];
 if(s.fault==='open')return null;
 if(k.wet&&(s.eq||s.fault==='equal')&&both)return 'Обе линии соединены через уравнительный: вода опорной линии уходит в сосуд, пока столбы не сравняются. Закройте один вход.';
 if(s.eq||s.vent.some(Boolean)||s.block.some(Boolean)||s.fault==='hp'||s.fault==='lp')return null;
 if(s.miss>.01)return 'В опорной линии не хватает '+m(s.miss)+' м воды. Прибор показывает уровень выше настоящего. Заполните линию.';
 if(Math.abs(r.pv)>Rose.URL)return 'Δp вышел за предел сенсора ±62,16 кПа. Перенастройкой это не исправить: нужен другой диапазон сенсора или другая обвязка.';
 if(s.fault==='swap')return fits(s)?'Линии перекрещены, диапазон задан по этой обвязке. Показание верное.':'Линии перепутаны: величина Δp та же, знак обратный. Ток стоит на упоре '+m(r.i,1)+' мА.';
 if(!fits(s))return 'Диапазон в приборе не соответствует обвязке: 4 и 20 мА стоят не на пустом и полном сосуде. «По обвязке» рассчитает точки.';
 return {dry:'Газ давит на обе камеры и вычитается. Остаются столб жидкости и столб d под отбором.',wet:'LP держит постоянный опорный столб, он больше. Поэтому Δp отрицательный и растёт к нулю вместе с уровнем.',rev:'HP держит опорный столб. Уровень растёт, Δp падает: 4 мА стоят на большем перепаде.'}[s.opt];
}
window.RoseLevel={rise,fits,stacks,said,shown};
(window.RoseUnits??={}).DL={bodies:'CD',bolted:true,rebuild:true,full:true,
 frame:{top:566,bottom:-96,width:500,az:.2,el:.1},
 cuts:[
  {id:'main',name:'Весь узел',hint:'От отборов сосуда до мембраны',note:'process',az:.12,el:.05},
  ...window.RoseUnits.CD.cuts.filter(c=>/^(top|block|equal|drain)$/.test(c.id))
 ],
 option:{name:'Обвязка',list:[['wet','HP внизу · верх заполнен'],['dry','HP внизу · верх сухой'],['rev','HP вверху · верх заполнен']]},
 wet:o=>o!=='dry',
 key:s=>[s.lrv,s.urv,s.drop,s.rho,s.base,s.miss.toFixed(3)],
 // Другая обвязка: линии полные, вентили в рабочем положении. Диапазон в приборе остаётся прежним.
 refit(s){Object.assign(s,{miss:0,refill:false,eq:false,vent:[false,false],block:[false,false],dynamic:[false,false]});s.pressure=Rose.source(s)},
 build,scheme,said,
 notes,
 facts:(s,r)=>'По току '+(s.fault==='open'?'—':m(Rose.told(s)))+' м · в сосуде '+m(s.input)+' м',
 title:'Уровень по перепаду',mount:'Закрытый сосуд · прибор ниже отборов',info:'Одна линия идёт к нижнему отбору, другая к верхнему. Прибор вычитает давление L из давления H.',
 explain:'Столб жидкости давит на дно: чем выше уровень, тем больше давление. По нему и считают уровень. Мешает давление газа над жидкостью: оно тоже приходит вниз. Поэтому берут два отбора, снизу и сверху, и вычитают. Остаётся столб: Δp = ρgh. Форма и объём сосуда не важны.'
};
})();
