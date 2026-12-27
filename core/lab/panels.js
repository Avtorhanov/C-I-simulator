// Панели позиционеров TS800, SAMSON 3730-3 и Maxonic. Модель кнопок и ЖК отделена от железа.
// Источники на Диске пользователя:
//  TS800 — РЭ TS800RU-11/2024 (п. 6.2–6.7, 7.1–7.2) и PM-TS800EN-12/2022;
//  SAMSON — EB 8384-3 EN, ПО 1.5x (п. 7.6, 8.1–8.3, перечень кодов п. 14) и EB 8387-3 RU;
//  Maxonic — РЭ серии MVP3500 V202506 с сайта производителя и два видео с объекта.
// Время калибровок сжато. Коэффициенты регулятора учебные.
(function(root){
'use strict';
const fix=(v,d=1)=>(+v).toFixed(d),pad2=v=>String(v).padStart(2,'0');
const near=(a,b,t)=>Math.abs(a-b)<=t;
function base(dev){
 const E={dev,H:null,cfg:null};
 E.log=t=>{const H=E.H;H.log.unshift(t);H.log.length=Math.min(60,H.log.length);
  const ol=document.getElementById('log');if(ol)ol.replaceChildren(...H.log.map(x=>{const li=document.createElement('li');li.textContent=x;return li}))};
 E.err=msg=>{E.H.errors++;E.H.message=msg;E.log('× '+msg)};
 E.note=msg=>{E.H.message=msg};
 E.allow=()=>{if(E.H.safe)return true;E.err('Сначала подтвердите разрешение хода на учебном стенде.');return false};
 E.fresh=job=>({job,safe:false,offline:true,tips:true,errors:0,log:[],message:'',mode:'run',t0:s.t});
 // want — что учебник советовал до нажатия: по нему видно, что нажатие увело с пути.
 E.press=k=>{const want=root.Tutor?.action?.(),err=E.H.errors;E.H.message='';E.log((E.names[k]||k)+' · '+E.screenText());E.key(k);root.Tutor?.onKey?.(k,/^L[A-Z]$/.test(k)?k[1]:k,E.names[k]||k,want,E.H.errors>err);root.Tutor?.update()};
 // Строка подсказки: в уроке — следующая кнопка из учебника, иначе пояснение экрана.
 E.hint=()=>{const a=root.Tutor?.action?.(),m=E.H.message;return a?.t?(m?m+' ':'')+a.t:E.guidance()};
 // Снимок настроек: по нему учебник находит лишние изменения и возвращает прежние значения.
 E.keep=()=>{E.was=JSON.parse(JSON.stringify(E.cfg))};
 // Поворот или листание к нужному месту кольца кратчайшей стороной.
 E.turn=(from,to,len,up,down)=>{const f=(to-from+len)%len;return f<=len-f?{k:up,n:f}:{k:down,n:len-f}};
 E.times=a=>E.names[a.k]+(a.n>1?' ×'+a.n:'');
 E.hold=()=>null;E.repeat=()=>false;
 return E;
}

/* ───────────── Общая графика лицевых панелей: металл, винты, клеммы, ЖК ───────────── */
const grad=(id,colors,axis='x')=>'<linearGradient id="mx-'+id+'" '+(axis==='y'?'x2="0" y2="1"':axis==='d'?'x2="1" y2="1"':'')+'>'+colors.split(' ').map((c,i,a)=>'<stop offset="'+i/(a.length-1)+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>';
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const paint=c=>c.startsWith('#')?c:'url(#mx-'+c+')';
const rect=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${paint(c)}"/>`;
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(c)}"/>`;
const wire=(d,c,w=10)=>`<g stroke-linecap="round" fill="none"><path d="${d}" transform="translate(0 4)" stroke="#0008" stroke-width="${w+3}"/><path d="${d}" stroke="#1119" stroke-width="${w+1}"/><path d="${d}" stroke="${c}" stroke-width="${w-1}"/><path d="${d}" transform="translate(0 ${-w*.18})" stroke="#fff5" stroke-width="${w*.26}"/></g>`;
const screw=(x,y,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a})">${dot(0,0,20,'#08090a')+dot(0,0,17,'metal')+dot(0,0,14,'steel')}<path d="M-10 -3H-3V-10H3V-3H10V3H3V10H-3V3H-10Z" fill="#24231f" stroke="#eee9"/></g>`;
const plug=(x,y,colors,side=1)=>`<g transform="translate(${x} ${y}) scale(${side} 1)">${rect(-35,-19,55,colors.length*17+22,4,'#0a0c0d')+rect(-24,-15,37,colors.length*17+13,3,'ivory')+range(colors.length,i=>rect(-25,i*17-6,29,13,2,'#645f54'))+rect(4,-13,7,colors.length*17+8,1,'#fffef1')}</g>`;
const slot=(x,y,a=0,r=15)=>`<g transform="translate(${x} ${y}) rotate(${a})">${dot(0,0,r+3,'#0007')+dot(0,0,r,'metal')+dot(0,0,r-3,'steel')}<path d="M${4-r} 0H${r-4}" stroke="#2b2a26" stroke-width="${r*.27}"/></g>`;
const label=(x,y,text,size=30,fill='#fff',anchor='start',extra='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ${extra}>${text}</text>`;
// Колодка из n винтов с шагом step; c — цвет корпуса: green или black.
const block=(x,y,n,c='green',step=44,flat=false)=>{
 const w=flat?n*step:54,h=flat?54:n*step,edge=c==='black'?'#0b0c0e':'#1d4931',face=c==='black'?'#33373c':c==='clamp'?'#7fc185':'#6fae82';
 return `<g filter="url(#mx-soft)">${rect(x,y,w,h,5,edge)+rect(x+2,y+2,w-4,h-4,4,c)}${range(n,i=>{const cx=flat?x+step*(i+.5):x+27,cy=flat?y+27:y+step*(i+.5);
  return rect(cx-(flat?step/2-3:23),cy-(flat?23:step/2-3),flat?step-6:46,flat?46:step-6,3,face)+dot(cx,cy,17,edge)+slot(cx,cy,(i*47+x)%90-45,14)})}</g>`};
// Рамка ЖК. Текст ложится поверх живой разметкой.
const lcdFrame=(x,y,w,h)=>`<g filter="url(#mx-soft)">${rect(x,y,w,h,12,'lip')+rect(x+3,y+3,w-6,h-6,10,'bezel')+rect(x+15,y+15,w-30,h-30,5,'#0b0d0e')}</g>${rect(x+20,y+20,w-40,h-40,3,'glass')}`;
const defs=()=>`<defs>
${grad('metal','37393b dcd5c7 858582 555558 f3eee1 686967','d')}
${grad('steel','747576 f5f3ed b5b2a7 737371 c3c4be','y')}
${grad('lip','87888b 29292c 07080a 404246','y')}
${grad('bezel','545659 17191b 0b0c0e 292a2d','d')}
${grad('glass','667971 9aaa99 aab6a5 94a493','y')}
${grad('green','2c6a47 7fca95 58a575 398654 2b5f43')}
${grad('black','3a3e43 23262a 17191c 2a2d31')}
${grad('alu','f7f8f9 dfe3e6 c3c9ce d9dde1 a9b0b7','d')}
${grad('alu2','ffffff e9ecee d5dade','y')}
${grad('blue','6b7884 46525d 323d47 495661 2a343d','d')}
${grad('blue2','566370 3d4954 333e48','y')}
${grad('navy','4c5467 383f4f 2a303d 363d4d 212733','d')}
${grad('brown','563b35 44302b 392723 422e29 2f1f1c','d')}
${grad('brown2','47322c 3a2824 33221f','y')}
${grad('clamp','4e9a58 86c98b 6fb476 57a160 3f8249')}
<radialGradient id="mx-white" cx=".38" cy=".28" r=".85"><stop stop-color="#fff"/><stop offset=".55" stop-color="#e6eaed"/><stop offset="1" stop-color="#a7afb6"/></radialGradient>
<radialGradient id="mx-orange" cx=".36" cy=".26" r=".85"><stop stop-color="#ffc27a"/><stop offset=".42" stop-color="#f98a2c"/><stop offset=".86" stop-color="#cf5607"/><stop offset="1" stop-color="#8d3703"/></radialGradient>
<radialGradient id="mx-knob" cx=".36" cy=".28" r=".85"><stop stop-color="#a9b4bd"/><stop offset=".45" stop-color="#5f6b75"/><stop offset="1" stop-color="#252d34"/></radialGradient>
<filter id="mx-soft" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="1" dy="4" stdDeviation="3" flood-opacity=".55"/></filter>
<filter id="mx-shade" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="1" dy="6" stdDeviation="5" flood-opacity=".7"/></filter>
<filter id="mx-grain"><feTurbulence baseFrequency=".67" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
</defs>`;
// Корпус с фаской; правые винты закрыты лицевой накладкой, поле 1000 × h.
const shell=(h,c,well)=>rect(3,3,994,h-6,44,'metal')+rect(8,8,984,h-16,40,c)+rect(24,24,952,h-48,28,'lip')+rect(27,27,946,h-54,26,well)
 +rect(27,27,946,h-54,26,'#000').replace('/>',' filter="url(#mx-grain)" opacity=".07"/>')
 +[[50,50,20],[50,h-50,65]].map(a=>slot(a[0],a[1],a[2],14)).join('');
const face=(h,body)=>`<svg class="fpArt" viewBox="0 0 1000 ${h}" font-family="Arial,sans-serif" font-weight="600" aria-hidden="true">${defs()+body}</svg>`;
// Кнопка: обод, подвижная шляпка, знак. Нажатие двигает .cap (lab.css).
const key=(id,x,y,r,cap,icon='',rim='metal')=>`<g class="fpKey" part="k${id}">${dot(x,y+2,r+6,'#0008')+dot(x,y,r+4,rim)+dot(x,y,r,'#17191b')}<g class="cap">${dot(x,y-1,r-3,cap)+icon}</g></g>`;
const stroke=(d,c,w=5)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

const SEG={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg','-':'g',' ':''};
const segPaths=['M5 4H31','M33 7V33','M33 41V67','M5 70H31','M3 41V67','M3 7V33','M5 37H31'];
// Число — семисегментное, с бледными погашенными сегментами. Остальное остаётся текстом.
// Сам текст всегда в разметке: его читают тесты и экранный диктор.
// gap — добавочное место под точку.
function seg(el,v,cells=5,gap=0){
 v=String(v??'');if(el.dataset.v===v)return;el.dataset.v=v;
 if(!/^[-\d. ]+$/.test(v)){el.textContent=v;return}
 const chars=[...v].filter(c=>c!=='.').length,all=v.padStart(v.length+Math.max(0,cells-chars),' ');let out='',k=0,dx=0;
 for(const c of all){
  if(c==='.'){out+=`<circle cx="${k*46+dx-5+gap/2}" cy="${70-gap*.1}" r="${gap?5:4.4}"/>`;dx+=gap;continue}
  out+=`<g transform="translate(${k*46+dx} 0)">`+range(7,i=>`<path d="${segPaths[i]}" opacity="${SEG[c].includes('abcdefg'[i])?.93:.055}"/>`)+'</g>';k++;
 }
 el.innerHTML=`<span class="sr">${v}</span><svg class="seg" aria-hidden="true" viewBox="-2 -2 ${k*46+dx-4} 78"><g transform="skewX(-5) translate(6 0)">${out}</g></svg>`;
}

/* ASD-5000 по фото открытого прибора: корпус с проёмом со срезанными углами, коричневый кожух, колодки в карманах,
   площадка с ЖК и четырьмя оранжевыми кнопками. ЖК и кнопки крупнее настоящих, поле с заглушкой уже: экран должен читаться на телефоне. */
const crossHead=(x,y,r=13,a=20)=>`<g transform="translate(${x} ${y}) rotate(${a})">${dot(0,1,r+4,'#0009')+dot(0,0,r,'metal')+dot(0,0,r-2.5,'steel')}<path d="M${-r*.62} 0H${r*.62}M0 ${-r*.62}V${r*.62}" stroke="#2a2825" stroke-width="${r*.3}" stroke-linecap="round"/></g>`;
const signMark=(c,x,y,r=12)=>c==='F'?label(x,y+10,'F',28,'#ece8e4','middle'):stroke(`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0M${x-r*.58} ${y}h${r*1.16}`+(c==='+'?`M${x} ${y-r*.58}v${r*1.16}`:''),'#ece8e4',2.6);
function asdArt(){
 const W='#ece8e4',rows=[[62,['16','15','14'],'LIMIT 2'],[200,['13','12','11'],'LIMIT 1'],[338,['1+','2-','3F'],'INPUT'],[476,['4+','5-'],'OUTPUT']],x=52;
 const well='M92 18H908L982 92V528L908 602H92L18 528V92Z',deck='M296 28H906L972 94V526L906 592H296Z';
 return face(620,rect(0,0,1000,620,30,'navy')+[[38,38],[962,38],[38,582],[962,582]].map(([a,b])=>dot(a,b,15,'#4b5365')+dot(a,b,11,'#05070a')).join('')
  +`<path d="${well}" fill="#0a0d13" stroke="#0a0c11" stroke-width="7" stroke-linejoin="round"/><path d="${well}" fill="none" stroke="#6b7487" stroke-width="1.6" stroke-linejoin="round" opacity=".6"/>`
  +wire('M20 380 C34 372 38 354 58 359','#c4372e',11)+wire('M20 392 C36 394 40 400 58 401','#23272c',11)+wire('M20 404 C34 414 40 440 58 443','#2f8a52',11)
  // Карманы под колодки и гладкое поле
  +`<g filter="url(#mx-shade)"><path d="M112 28H300V592H112Z" fill="${paint('brown2')}"/><path d="M44 28H128V592H44V564H112V472H44V468H112V334H44V330H112V196H44V192H112V58H44Z" fill="${paint('brown')}"/></g>`
  +'<path d="M112 28H128V592H112Z" fill="#000" opacity=".28"/><path d="M112 28V592" stroke="#a07f77" stroke-width="1.6" opacity=".55"/>'
  +rows.map(([y,l,name])=>{const n=l.length,at=i=>y+21+i*42,mid=y+n*21;
   return block(x,y,n,'clamp',42)+l.map((s,i)=>name[0]==='L'?label(156,at(i)+10,s,28,W,'middle'):label(146,at(i)+10,s[0],28,W,'middle')+signMark(s[1],180,at(i))).join('')
    +(name[0]==='L'?stroke(`M180 ${at(0)}h15v84h-15M195 ${at(1)}h9`,W,2.4):'')+`<text transform="translate(${name[0]==='L'?213:208} ${mid}) rotate(90)" font-size="${n===2?20:24}" font-weight="400" fill="${W}" text-anchor="middle">${name}</text>`}).join('')
  +crossHead(156,44,11)+crossHead(156,577,11,50)+dot(262,392,19,'#0009')+dot(262,390,17,'#17191b')+dot(258,385,9,'#2c3034')+dot(262,232,21,'#e9ecec')+label(262,239,'ОТК',18,'#26303a','middle')
  // Площадка с ЖК и кнопками
  +`<g filter="url(#mx-shade)"><path d="${deck}" fill="${paint('brown')}" stroke="#7a5a53" stroke-width="2" stroke-linejoin="round"/></g>`
  +rect(312,460,640,94,10,'brown2')+'<path d="M322 461H942" stroke="#8d6a62" stroke-width="1.6" opacity=".8"/>'
  +crossHead(330,64)+crossHead(330,572,11,40)+crossHead(945,440,11)+dot(338,444,7,'#d9d2cd')
  +`<g font-weight="400">${label(512,62,'Push',25,W)+label(622,62,'button 5 seconds',25,W)+label(512,92,'to start auto-calibration.',25,W)}</g>`+stroke('M578 42h34v25h-34Z',W,2)+label(595,61,'Mo',19,W,'middle')
  +rect(320,106,628,300,6,'#0b0c0c')+rect(328,114,612,284,2,'glass')
  // Деления стекла: верхняя полоса, столбец режимов, строка меню
  +stroke('M444 122V390M444 164H932M514 122V164M608 122V164M726 122V164','#1b2a22',2)
  +[['U',405],['D',557],['M',711],['E',863]].map(([k,cx])=>key(k,cx,507,39,'orange','','#2a1815')
   +(k==='U'?stroke(`M${cx-17} 447h34L${cx} 418Z`,W,3.4):k==='D'?stroke(`M${cx-17} 419h34L${cx} 448Z`,W,3.4):k==='M'?stroke(`M${cx-26} 415h52v35h-52Z`,W,3)+label(cx,443,'Mo',29,W,'middle','font-weight="400"'):label(cx-4,440,'Ent',30,W,'middle','font-weight="400"')+stroke(`M${cx+27} 424V450H${cx-20}m8-7l-8 7l8 7`,W,2.6))).join(''));
}
/* Крышка ASD-5000 изнутри по фото: окно в рамке, кольцо с приливами, прокладка, невыпадающие винты, схема подключения.
   Верх рисунка — сторона манометров. Схема — AsdWiring из core/komoto/view3d.js. */
function asdLidArt(){
 const A=root.AsdWiring,cut=(m,c,w=620,h=1090)=>`M${m+c} ${m}H${w-m-c}L${w-m} ${m+c}V${h-m-c}L${w-m-c} ${h-m}H${m+c}L${m} ${h-m-c}V${m+c}Z`,k=348/A.w;
 const boss=(x,y)=>dot(x,y+4,21,'#0007')+dot(x,y,20,'navy')+dot(x,y,9,'#05070a')+stroke(`M${x-14} ${y-12}a19 19 0 0 1 27 0`,'#8a93a5',2);
 const pin=(x,y)=>dot(x,y,17,'#0b0e14')+dot(x,y,12,'metal')+range(4,i=>`<path d="M${x-10} ${y-7+i*5}h20" stroke="#3b3d40" stroke-width="1.8"/>`);
 return `<svg class="fpArt" viewBox="0 0 620 1090" font-family="Arial,sans-serif" role="img" aria-label="Крышка изнутри: схема подключения. Клеммы 1 плюс и 2 минус — вход 4–20 мА и HART-коммуникатор, 3 F — земля, 4 плюс и 5 минус — выход положения с питанием 12…30 В">${defs()}
 <linearGradient id="mx-paper" x2="1" y2="1"><stop stop-color="#cfd2d3"/><stop offset=".5" stop-color="#e3e5e6"/><stop offset="1" stop-color="#c6cacc"/></linearGradient>
 ${rect(2,2,616,1086,34,'navy')+rect(2,2,616,1086,34,'#000').replace('/>',' filter="url(#mx-grain)" opacity=".12"/>')}
 <path d="${cut(26,70)}" fill="none" stroke="#05070a" stroke-width="17" stroke-linejoin="round"/><path d="${cut(26,70)}" fill="none" stroke="#7b2320" stroke-width="11" stroke-linejoin="round"/><path d="${cut(25,70)}" fill="none" stroke="#b5564e" stroke-width="2.5" stroke-linejoin="round" opacity=".7"/>
 <path d="${cut(42,64)}" fill="#1a1f29" stroke="#4a5264" stroke-width="2"/>
 <path d="M112 112H508V978H112Z" fill="url(#mx-navy)"/><path d="M106 42L112 112V978L106 1048L42 984V106Z" fill="#000" opacity=".28"/><path d="M514 42L508 112V978L514 1048L578 984V106Z" fill="#fff" opacity=".06"/><path d="M106 1048L112 978H508L514 1048Z" fill="#fff" opacity=".1"/>
 <path d="M112 112H508V978H112Z" fill="#000" filter="url(#mx-grain)" opacity=".16"/>
 ${[[36,36],[584,36],[36,1054],[584,1054]].map(v=>pin(...v)).join('')}
 ${[[198,392],[470,540],[395,655],[462,930],[165,150],[150,700]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="21" fill="none" stroke="#5a6375" stroke-width="2" opacity=".75"/>`).join('')}
 <g filter="url(#mx-soft)"><path d="M262 92H532V506H376L352 470H262Q262 508 214 512Z" fill="url(#mx-navy)" stroke="#69738a" stroke-width="2.5"/></g>${rect(284,116,226,350,12,'#10141b')+rect(294,128,206,326,5,'#9fb4c2')}<path d="M294 128H500V230L294 340Z" fill="#fff" opacity=".22"/>
 <g fill="none"><circle cx="254" cy="592" r="118" stroke="#0008" stroke-width="16" transform="translate(0 5)"/><circle cx="254" cy="592" r="118" stroke="url(#mx-navy)" stroke-width="15"/><circle cx="254" cy="592" r="126" stroke="#7d879b" stroke-width="2" opacity=".8"/><circle cx="254" cy="592" r="110" stroke="#000" stroke-width="2" opacity=".6"/></g>
 ${boss(166,504)+boss(342,504)+boss(166,680)+boss(342,680)}
 <g transform="translate(106 742) scale(${k.toFixed(4)})"><path d="${A.sheet}" fill="url(#mx-paper)"/><path d="${A.lines}" fill="none" stroke="${A.ink}" stroke-width="2.2"/><path d="${A.dots}" fill="${A.ink}"/>
 ${A.text.map(([t,x,y,z])=>label(x,y+z*.35,t.replace('<','&lt;').replace('>','&gt;'),z,A.ink,'middle')).join('')}</g></svg>`;
}
/* Кнопка «Крышка изнутри» над панелью: та же кнопка возвращает лицевую сторону. Касание схемы или «Схема крупно» приближает наклейку. */
function lidView(get){
 const b=get('lidSide'),z=get('lidZoom'),box=get('lidIn'),front=get('faceOut');if(!b||!box||!root.AsdWiring)return;
 let on=false,near=false;
 const show=()=>{
  if(on&&!box.innerHTML)box.innerHTML=asdLidArt();
  b.textContent=on?'← Панель':'Крышка изнутри';b.setAttribute('aria-pressed',String(on));z.textContent=near?'Вся крышка':'Схема крупно';z.setAttribute('aria-pressed',String(near));
  box.hidden=z.hidden=!on;front.hidden=on;if(!on)box.innerHTML='';/* одинаковые id градиентов: в разметке только один рисунок */else box.firstElementChild.setAttribute('viewBox',near?'98 726 364 232':'0 0 620 1090');box.classList.toggle('near',near)};
 b.onclick=()=>{on=!on;near=false;show()};z.onclick=()=>{near=!near;show()};
 box.onclick=e=>{if(near||e.target.closest?.('g[transform]'))z.onclick()};
}
/* TS800 по фото платы: литая белая накладка с нишей, вал обратной связи, съёмная колодка A1/A2,
   барьерная колодка IN–OUT и кнопки-язычки. ЖК крупнее настоящего, чтобы читался на телефоне. */
function tsArt(){
 const ink='#4d545c',xs=[656,750,844,938],step=61,ty=276;
 const relief=(d,fill,w=5)=>`<path d="${d}" fill="${fill}" stroke="#8d96a3" stroke-width="${w}" stroke-linejoin="round"/><path d="${d}" transform="translate(2 3)" fill="none" stroke="#fff" stroke-width="${w*.5}" stroke-linejoin="round" opacity=".9"/>`;
 const hole=(x,y,r)=>dot(x+1,y+2,r+2,'#fff')+dot(x,y,r,'#17181b');
 const win=(x,y,w,h,r=5)=>relief(`M${x+r} ${y}h${w-2*r}q${r} 0 ${r} ${r}v${h-2*r}q0 ${r} ${-r} ${r}h${2*r-w}q${-r} 0 ${-r} ${-r}v${2*r-h}q0 ${-r} ${r} ${-r}Z`,'#d9dde5',3);
 const cross=(x,y,r,a=0)=>dot(x,y,r+2,'#0009')+dot(x,y,r,'metal')+dot(x,y,r-3,'steel')+`<path transform="translate(${x} ${y}) rotate(${a})" d="M${-r*.6} 0H${r*.6}M0 ${-r*.6}V${r*.6}" stroke="#3a3833" stroke-width="${r*.26}" stroke-linecap="round"/>`;
 const dash=(x,y,w)=>`<path d="M${x} ${y}h${w}" stroke="${ink}" stroke-width="2.5"/><path d="M${x} ${y+8}h${w}" stroke="${ink}" stroke-width="2.5" stroke-dasharray="${w/4} ${w/8}"/>`;
 const icons={
  U:x=>`<path d="M${x} 368l13 14h-7v12h-12v-12h-7Z" fill="${ink}"/>`,
  D:x=>`<path d="M${x} 395l13-14h-7v-12h-12v12h-7Z" fill="${ink}"/>`,
  E:x=>stroke(`M${x-11} 383l8 9 14-19`,ink,6),
  X:x=>`<path d="M${x-12} 395c0-14 6-19 13-19v-8l13 12-13 12v-8c-6 0-10 3-13 11Z" fill="${ink}"/>`};
 return face(620,`<linearGradient id="mx-cast" x2="1" y2="1"><stop stop-color="#f4f5f9"/><stop offset=".45" stop-color="#e3e6ed"/><stop offset="1" stop-color="#cfd4dd"/></linearGradient>
<linearGradient id="mx-niche" x2="1" y2="1"><stop stop-color="#d3d8e1"/><stop offset=".5" stop-color="#e0e4eb"/><stop offset="1" stop-color="#e9ecf1"/></linearGradient>
<linearGradient id="mx-cream" x2="1" y2="1"><stop stop-color="#efe9d8"/><stop offset="1" stop-color="#c4bca6"/></linearGradient>
<radialGradient id="mx-well"><stop offset=".2" stop-color="#2b2420"/><stop offset="1" stop-color="#070708"/></radialGradient>`
  // Корпус, проём кабельного ввода и угловые отверстия
  +rect(2,2,996,616,26,'cream')+rect(14,430,220,164,26,'#a79f8b')+rect(22,434,214,152,20,'well')
  +'<path d="M62 446q-14 52 4 104M84 442q-14 58 4 114" stroke="#6b5644" stroke-width="9" fill="none" opacity=".75"/>'
  +[[30,590],[30,30],[968,30]].map(([x,y])=>dot(x,y,14,'#a79f8b')+hole(x,y,10)).join('')
  // Накладка
  +`<g filter="url(#mx-shade)"><path d="M10 74Q10 64 18 58L48 36Q56 14 70 12H914Q930 12 936 24L944 40Q950 50 964 52L984 60Q992 64 992 76V560Q992 572 980 580L960 594Q950 604 934 604H318Q306 604 306 592V440H196Q190 434 180 434H22Q10 434 10 422Z" fill="${paint('cast')}" stroke="#fff" stroke-width="3"/></g>`
  // Ниша с окнами и валом
  +relief('M254 36H556Q566 36 566 46V292H586Q596 292 596 302V482Q596 492 586 492H406Q396 492 396 482V440H386V272Q386 262 376 262H254Q244 262 244 252V46Q244 36 254 36Z',paint('niche'),6)
  +win(288,56,28,190,10)+win(404,70,22,38,8)+hole(384,206,9)+win(436,158,92,62)+win(436,378,92,62)+win(556,322,30,20,7)+hole(560,456,9)
  +`<g>${dot(482,300,59,'#0a2f1d')+dot(482,300,56,'#1d6b46')+dot(482,300,43,'#0d3a25')+dot(482,300,38,'#0b0b0c')+cross(482,300,19,20)}</g>`
  // A1 / A2: съёмная зелёная колодка
  +label(58,102,'A1',28,ink,'middle')+label(134,102,'A2',28,ink,'middle')
  +[30,106].map(x=>stroke(`M${x} 128v-14h54v14`,ink,3)+label(x+2,150,'+',25,ink,'middle')+label(x+54,150,'−',25,ink,'middle')).join('')
  +`<g filter="url(#mx-soft)">${rect(12,158,174,116,4,'#15181a')+`<path d="M4 172H176L184 232V272H26L4 232Z" fill="#2f7a47"/><path d="M4 172H176L182 214H8Z" fill="#4fa568"/><path d="M8 216H182" stroke="#8ed3a2" stroke-width="3"/>`
   +range(4,i=>dot(28+i*42,193,17,'#256239')+slot(28+i*42,193,[-30,20,-15,40][i],13)+rect(22+i*39,240,28,20,2,'#0f1a13'))}</g>`
  +dash(36,284,50)+dash(112,284,50)
  // LS1 / LS2
  +label(217,92,'LS1',26,ink,'middle')+label(217,204,'LS2',26,ink,'middle')
  +[[42,64],[152,176]].map(([a,b])=>stroke(`M231 ${a}h-16V${b}`,ink,3)).join('')+[[106,126],[218,238]].map(([a,b])=>stroke(`M215 ${a}V${b}h16`,ink,3)).join('')
  // Назначение клемм
  +['IN +','IN −','OUT +','OUT −'].map((t,i)=>label(12,[322,350,384,412][i],t,21,ink)).join('')
  +stroke('M78 315h14v28h-14',ink,2)+stroke('M88 377h10v28h-10',ink,2)+label(98,337,'4–20 мА',22,ink)+label(104,399,'9–28 В',22,ink)
  // Барьерная колодка
  +`<g filter="url(#mx-soft)">${rect(210,ty-6,98,step*5+14,3,'#0c0d0f')+range(5,i=>{const y=ty+i*step;return rect(203,y-6,112,9,2,'#24272b')+rect(222,y+8,74,46,3,'#17191c')
   +(i<3?rect(232,y+11,52,40,3,'steel')+cross(258,y+31,18,[10,-20,35][i]):rect(232,y+9,52,44,4,'steel')+rect(240,y+16,36,30,3,'#77756c')+dot(258,y+31,11,'#0b0b0c'))})+rect(203,ty+step*5-4,112,9,2,'#24272b')}</g>`
  +['IN +','IN −','F.G','OUT +','OUT −'].map((t,i)=>label(320,ty+40+i*step,t,25,ink)).join('')+dash(322,ty+55,44)+dash(322,ty+55+step*3,44)
  // Предупреждение
  +stroke('M432 536L406 582H458Z',ink,5)+stroke('M432 552v13M432 573v.1',ink,5)
  +label(466,556,'НЕ ПОДКЛЮЧАТЬ источник 9–28 В ко входу',21,ink)+label(466,582,'IN+ / IN− (4–20 мА): плата выйдет из строя',21,ink)
  // ЖК и кнопки
  +`<g filter="url(#mx-soft)">${rect(588,54,394,244,14,'#f7f8fb')+rect(592,58,386,236,11,'cast')+rect(602,68,366,216,5,'#15171a')}</g>${rect(606,72,352,208,3,'glass')}`
  +relief('M618 318H978Q988 318 988 328V476Q988 486 978 486H618Q608 486 608 476V328Q608 318 618 318Z','#dfe3ea',4)
  +['U','D','E','X'].map((k,i)=>{const x=xs[i];return `<g class="fpKey" part="k${k}"><path d="M${x-30} 474V382a30 30 0 0 1 60 0V474" fill="#e9ecf1" stroke="#2a2d31" stroke-width="5" stroke-linecap="round"/><path d="M${x-22} 474V400M${x+22} 474V400" stroke="#fff" stroke-width="3"/><g class="cap">${dot(x,383,25,'#aeb5c0')+dot(x,381,24,'white')+icons[k](x)}</g></g>`+label(x,512,['UP','DOWN','ENTER','ESC'][i],21,ink,'middle')}).join(''));
}
/* SAMSON 3730-3: клеммы 11/12 и 31/32, дроссель Q, ЖК, поворотная кнопка, INIT, переключатель */
function smArt(){
 const ink='#eef2f5',pre='xml:space="preserve"';
 const turn=(x,m)=>`<g transform="translate(${x} 456) scale(${2.3*m} 2.3) translate(-12 -12)">${stroke('M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.740L21 8M21 3v5h-5',ink,2.5)}</g>`;
 return face(650,shell(650,'blue','blue2')
  +label(66,100,'w  4–20 мА',26,ink,'start',pre)
  +block(66,116,2,'green',56)+label(134,154,'11  +',29,ink,'start',pre)+label(134,210,'12  −',29,ink,'start',pre)
  +`<g opacity=".55">${label(66,292,'опция',26,ink)+block(66,308,2,'green',56)+label(134,346,'31  +',29,ink,'start',pre)+label(134,402,'32  −',29,ink,'start',pre)}</g>`
  +`<g filter="url(#mx-soft)">${dot(102,516,36,'lip')+dot(102,516,32,'metal')+dot(102,516,25,'steel')}<path d="M84 516h36" stroke="#2b2a26" stroke-width="7" transform="rotate(-28 102 516)"/></g>`+label(152,527,'Q',34,ink)
  +`<g filter="url(#mx-shade)">${rect(256,44,700,562,16,'#1c242b')+rect(258,46,696,558,14,'blue')}</g>`
  +lcdFrame(272,60,668,236)
  +`<g filter="url(#mx-shade)">${rect(270,346,418,220,110,'lip')+rect(274,350,410,212,106,'#1b2228')}</g>`
  +turn(334,-1)+turn(624,1)
  +`<g class="fpKey" part="kP" filter="url(#mx-soft)">${range(24,i=>`<path d="M479 377v14" transform="rotate(${i*15} 479 456)" stroke="#9aa6b0" stroke-width="8" stroke-linecap="round"/>`)+dot(479,456,75,'#12171b')}<g class="cap">${dot(479,456,71,'knob')+dot(479,456,50,'#0004')+dot(479,455,47,'knob')}<path d="M479 393v22" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g></g>`
  +`<g class="fpKey" part="kI" filter="url(#mx-soft)">${rect(706,322,234,130,14,'#0d1114')}<g class="cap">${rect(710,326,226,122,11,'black')+dot(752,387,19,'#08090a')+dot(752,387,15,'orange')+label(786,400,'INIT',38,'#ffd257')}</g></g>`
  +`<g filter="url(#mx-soft)">${rect(706,464,234,130,14,'#0d1114')+rect(710,468,226,122,11,'black')}</g>`);
}
const Art={seg,asd:asdArt,asdLid:asdLidArt,ts:()=>tsArt()};

/* ───────────── TS800: кнопки UP, DOWN, ENTER, ESC ───────────── */
function TS800(){
 const E=base('ts800');
 E.names={U:'UP',D:'DOWN',E:'ENTER',X:'ESC',LU:'UP 3 с',LE:'ENTER 3 с'};
 E.title='TS800';E.cls='fpCase tsCase';
 E.jobs=[['free','Свободный режим'],['cal','Быстрая автокалибровка'],['run1','Автокалибровка AUTO RN1'],['inv','Инверсия ACT REVE'],['stroke','Ноль и конец хода вручную'],['pst','Тест частичного хода PST'],['hart','Адрес HART']];
 const tree={
  ROOT:['TUNNING','PARAMETR','DEVICE P','INFOMATN','DIAGNOST','EMERGNCy'],
  TUNNING:['AUTO RN1','AUTO RN2','AUTO MOD','TBL MOD','RUN2','VAL OPCL','VAL ZERO','VAL END','OUT ZERO','OUT END','IN ZERO','IN END'],
  PARAMETR:['DEAD bND','KP','KI','KD','GKP','GKI','GKD','KF','KL','RANGE I','CHAR','USER DEF'],
  'DEVICE P':['ACTU','ACTU TYP','FORCE OP','FORCE CL','DAMP','SPLT ZER','SPLT END','COMPENSA','ACT','OUT','HT','DSP'],
  INFOMATN:['FIRM VER','DEVI REV','HART VER','dEid','POLL ADD','TRAVEL K','OP TIME','CL TIME','TEMPERAT','TEMP MAX','TEMP MIN'],
  DIAGNOST:['ERR CODE','AUTO CHK','SIZE ANG','COMPENSA','PST RUN','PST CFG','PST REDy','AL1','AL2','AL1 SET','AL2 SET','AL TOLEN'],
  'PST CFG':['0P POINT','1S POINT','2N POINT','INTERVAL','LATENCY','LMT TIME','EMERGNCY'],
  EMERGNCy:['EMGY','FULL OP','FULL CL','STOP','LOCK'],
  'USER DEF':Array.from({length:18},(_,j)=>'USR P'+j)
 };
 // Варианты: ключ конфигурации, список значений, префикс на дисплее.
 const choice={'AUTO MOD':['AMOD',['FULL','BIAS','PIDb','ZEb R'],'AM '],'TBL MOD':['TBL',['1 HS','2 NS','3 LS','4 LLS'],'TbL '],RUN2:['RUN2',['SMP','FUL'],'RUN2 '],CHAR:['CHAR',['LIN','EQ1','EQ2','QUI','USR'],'CHAR '],
  ACTU:['ACTU',['SNG','DbL'],'ACTU '],'ACTU TYP':['ACTT',['LIN','ROT'],'ACTU '],ACT:['ACT',['NORM','REVE'],'ACT '],OUT:['OUTD',['NORM','REVE'],'OUT '],HT:['HT',['NORMR','REVER'],'HT '],DSP:['DSP',['NORM','REVE'],'DSP '],
  AL1:['AL1',['NONE','USER','URGT','PRI 1','F_CL','F_OP'],'AL1 '],AL2:['AL2',['NONE','USER','URGT','PRI 1','F_CL','F_OP'],'AL2 '],EMGY:['EMGY',['NON','OP','CL','STP'],'EMGY '],LOCK:['LOCK',['UNLOCK','LOCK'],'']};
 // Числа: ключ, мин, макс, шаг, единица. Диапазоны по РЭ, п. 6.7.
 const nums={'DEAD bND':['DB',0,10,.1,'%'],KP:['KP',0,500,1,''],KI:['KI',0,500,1,''],KD:['KD',0,500,1,''],GKP:['GKP',0,5,.1,''],GKI:['GKI',0,5,.1,''],GKD:['GKD',0,5,.1,''],KF:['KF',0,500,1,''],KL:['KL',0,50,1,''],'RANGE I':['RI',1,40,1,'%'],
  'FORCE OP':['FOP',0,100,.1,'%'],'FORCE CL':['FCL',0,100,.1,'%'],DAMP:['DAMP',0,500,1,''],'SPLT ZER':['SPZ',0,100,.1,'%'],'SPLT END':['SPE',0,100,.1,'%'],COMPENSA:['COMP',-50,50,.1,'%'],
  '0P POINT':['P0',0,100,1,'%'],'1S POINT':['P1',0,100,1,'%'],'2N POINT':['P2',0,100,1,'%'],INTERVAL:['PINT',1,100,1,'s'],LATENCY:['PLAT',1,100,1,'s'],'LMT TIME':['PLMT',1,100,1,'s'],EMERGNCY:['PEMG',0,100,1,'%'],
  'AL1 SET':['A1S',-10,150,1,'%'],'AL2 SET':['A2S',-10,150,1,'%'],'AL TOLEN':['ATOL',0,100,.1,'%']};
 tree['USER DEF'].forEach((k,j)=>nums[k]=['U'+j,0,100,.1,'%']);
 const info={'FIRM VER':()=>['1.00',''],'DEVI REV':()=>['1',''],'HART VER':()=>['7',''],dEid:()=>['1234',''],'POLL ADD':()=>[pad2(E.cfg.POLL),''],'TRAVEL K':()=>[fix(E.H.travel/100000,3),'K%'],'OP TIME':()=>[fix(E.cfg.OPT),'s'],'CL TIME':()=>[fix(E.cfg.CLT),'s'],TEMPERAT:()=>['23.0','°C'],'TEMP MAX':()=>['41.0','°C'],'TEMP MIN':()=>['-18.0','°C'],
  'ERR CODE':()=>[errCode(),''],'SIZE ANG':()=>[E.cfg.ACTT==='ROT'?'90.0':'60.0','°'],'PST REDy':()=>['PST '+E.cfg.PST,'']};
 function defaults(){
  const c={DB:.3,KP:40,KI:20,KD:15,GKP:1,GKI:1,GKD:1,KF:0,KL:0,RI:10,FOP:100,FCL:.3,DAMP:0,SPZ:0,SPE:100,COMP:3,POLL:0,OPT:2.8,CLT:2.6,
   P0:100,P1:90,P2:80,PINT:20,PLAT:10,PLMT:50,PEMG:15,A1S:0,A2S:0,ATOL:1,vz:0,ve:1,oz:0,oe:0,PST:'REDy'};
  for(const v of Object.values(choice))c[v[0]]=v[1][0];
  for(let j=0;j<18;j++)c['U'+j]=+(100*j/17).toFixed(1);
  return c;
 }
 E.start=job=>{
  // saved — память прибора до включения: в наряде он приходит со своей калибровкой.
  resetRig(4);E.cfg=Object.assign(defaults(),root.Positioners?.saved);E.H=Object.assign(E.fresh(job),{stack:[],travel:0,last:s.x,vel:0,main:0});
  if(job==='hart')E.cfg.POLL=5;
  if(job==='stroke'){E.cfg.vz=.04;E.cfg.ve=.94}
 };
 const cur=()=>E.H.stack.at(-1),item=()=>cur()?tree[cur().name][cur().i]:'';
 const push=name=>{E.H.mode='list';E.H.stack.push({name,i:0})};
 function label(k){const c=choice[k];if(c)return c[2]+E.cfg[c[0]];if(k==='PST REDy')return 'PST '+E.cfg.PST;return k}
 function locked(){if(E.cfg.LOCK!=='LOCK')return false;E.err('Программа заблокирована (LOCK). Разблокируйте в EMERGNCy.');return true}
 const inp=()=>cl((s.cmd-4)/16);
 function errCode(){if(s.cmd<3.8)return 'I';if(s.cmd>22)return 'H';if(s.fault==='fail')return 'G';return 'NONE'}
 const pv=()=>(s.x-E.cfg.vz)/Math.max(.05,E.cfg.ve-E.cfg.vz)*100;
 function curve(w){
  const c=E.cfg.CHAR;
  if(c==='EQ1')return (30**w-1)/29;if(c==='EQ2')return (50**w-1)/49;if(c==='QUI')return Math.log(1+29*w)/Math.log(30);
  if(c==='USR'){const i=Math.min(16,Math.floor(w*17));return (E.cfg['U'+i]+(E.cfg['U'+(i+1)]-E.cfg['U'+i])*(w*17-i))/100}
  return w;
 }
 E.target=i=>{
  const H=E.H,c=E.cfg;
  if(!H)return 0;
  if(H.force)return H.force==='OP'?1:H.force==='CL'?0:H.hold;
  if(['opcl','vz','ve'].includes(H.mode))return H.man;
  if(H.mode==='cal')return H.goal;
  if(H.mode==='pst')return H.goal;
  let w=cl((i-4)/16);
  if(c.ACT==='REVE')w=1-w;
  w=cl((w*100-c.SPZ)/Math.max(1,c.SPE-c.SPZ));
  if(w*100<=c.FCL)return 0;
  if(c.FOP<100&&w*100>=c.FOP)return 1;
  return c.vz+(c.ve-c.vz)*curve(w);
 };
 E.ctl=()=>{const c=E.cfg;return {db:c.DB/100,gain:c.KP*.2/(1+c.DAMP/60),ki:c.KI/40,d1:c.KD*1.6/15,d2:c.KD*1.6/15}};
 E.outMA=()=>{const c=E.cfg,x=cl(pv()/100,-.1,1.1),y=c.OUTD==='REVE'?1-x:x;return 4+16*y+c.oz*(1-y)+c.oe*y};
 function startCal(kind){
  if(locked()||!E.allow())return;
  const H=E.H;H.prev=H.mode==='run'?null:H.stack.map(z=>({...z}));
  Object.assign(H,{mode:'cal',kind,stage:1,at:s.t,goal:0,min:1,max:0,wait:0,x0:s.x,dur:kind==='RN2'?4.4:3});
 }
 function calDone(ok,code){
  const H=E.H;
  if(ok){
   const c=E.cfg;
   if(c.AMOD==='FULL'||c.AMOD==='ZEb R'){c.vz=cl(H.min,0,.2);c.ve=cl(H.max,.8,1)}
   if(c.AMOD==='FULL'||c.AMOD==='PIDb'){c.KP=40;c.KI=20;c.KD=15}
   c.OPT=H.opt||c.OPT;c.CLT=H.clt||c.CLT;H.cals=(H.cals||0)+1;H.calKind=H.kind;
   if(E.was)Object.assign(E.was,{vz:c.vz,ve:c.ve,KP:c.KP,KI:c.KI,KD:c.KD});
   E.log('Автокалибровка '+(H.kind==='Q'?'(быстрая)':'AUTO '+H.kind)+' завершена');
  }else{H.calError=code;E.err('Автокалибровка прервана: '+code+'. См. РЭ, п. 7.1.')}
  if(H.prev){H.stack=H.prev;H.mode='list'}else{H.stack=[];H.mode='run'}
  H.prev=null;
 }
 function startPST(){
  if(locked()||!E.allow())return;
  Object.assign(E.H,{mode:'pst',phase:'wait',at:s.t,goal:E.cfg.P0/100});E.cfg.PST='REDy';
 }
 function pstEnd(res){E.cfg.PST=res;E.H.mode='list';E.log('PST → '+res);if(res!=='SUCS')E.err('PST: '+res+'. См. РЭ, п. 6.7.5.')}
 E.tick=()=>{
  const H=E.H,c=E.cfg;if(!H)return;
  H.travel+=Math.abs(s.x-H.last)*100;H.vel=(s.x-H.last)*2047/.03;H.last=s.x;
  const dt=Math.max(0,s.t-(H.now??s.t));H.now=s.t;
  if(H.mode==='boot'&&s.t-H.at>1.5){H.mode='run'}
  if(H.mode==='cal'){
   const k=Math.floor((s.t-H.at)/H.dur)+1,goals=[0,0,1,0,1,.25,.75,.5];
   H.min=Math.min(H.min,s.x);H.max=Math.max(H.max,s.x);
   // Конечная точка записывается, когда шток остановился: при малом запасе давления ход длиннее шага. Предел ожидания условный.
   if(k!==H.stage&&H.stage%2===0&&H.stage<5&&s.x-H.x0>.004*dt&&(H.wait+=dt)<12){H.at+=dt;H.x0=s.x;return}
   H.x0=s.x;
   if(k!==H.stage){
    if(H.stage===2&&H.max-H.min<.4)return calDone(false,'ACT TYPE');
    if(H.stage===3)H.clt=+(s.t-H.at-H.dur*2).toFixed(1);
    if(H.stage===4)H.opt=+(s.t-H.at-H.dur*3).toFixed(1);
    if(k>7)return calDone(true);
    H.stage=k;
   }
   H.goal=goals[H.stage];
  }
  if(H.mode==='pst'){
   const sc=5,e=c.PEMG/100,base=c.P0/100,t=s.t-H.at,move=g=>{H.goal=g;H.at=s.t};
   if(H.phase!=='wait'&&s.x<Math.min(c.P1,c.P2)/100-e)return pstEnd('EMRG');
   if(H.phase==='wait'){if(Math.abs(s.x-base)<=.01){H.phase='s1';move(c.P1/100);H.from=s.x}else if(t>c.PLMT/sc)return pstEnd('TOUT')}
   else if(H.phase==='s1'||H.phase==='s2'){
    const g=H.goal;
    if(t>1.2&&Math.abs(s.x-H.from)<.004)return pstEnd('FIXD');
    if(Math.abs(s.x-g)<=.005){if(H.phase==='s1'){H.phase='back1';move(base)}else{H.phase='back2';move(base)}}
    else if(t>c.PLMT/sc)return pstEnd('TOUT');
   }else if(H.phase==='back1'){if(Math.abs(s.x-base)<=.005&&t>c.PLAT/sc){H.phase='s2';move(c.P2/100);H.from=s.x}}
   else if(H.phase==='back2'){if(Math.abs(s.x-base)<=.005)return pstEnd('SUCS');if(t>c.PLMT/sc)return pstEnd('TOUT')}
  }
 };
 function edit(k){
  if(k!=='LOCK'&&locked())return;
  const H=E.H;H.mode='edit';H.field=k;
  H.draft=choice[k]?E.cfg[choice[k][0]]:E.cfg[nums[k][0]];
 }
 function finish(){
  const H=E.H,k=H.field,c=choice[k],n=nums[k];
  if(c){
   if(k==='LOCK'){E.cfg.LOCK=H.draft;E.log(H.draft)}
   else if(k==='ACT'&&E.cfg.ACT!==H.draft&&!E.allow())return;
   else E.cfg[c[0]]=H.draft;
  }else{
   if(k==='SPLT END'&&H.draft<=E.cfg.SPZ+5)return E.err('SPLT END должен быть больше SPLT ZER.');
   E.cfg[n[0]]=H.draft;
  }
  E.log('Сохранено '+label(k)+(n?' = '+fix(H.draft,n[3]<1?1:0):''));
  H.mode='list';
 }
 function enter(){
  const H=E.H,k=item(),n=cur().name;
  if(n==='ROOT'){
   if(k==='EMERGNCy'){H.mode='pass';H.code='';return}
   return push(k);
  }
  if(tree[k])return push(k);
  if(k==='COMPENSA'&&n==='DIAGNOST'){H.mode='info';H.field='COMPENSA*';return}
  if(info[k]){H.mode='info';H.field=k;return}
  if(choice[k]||nums[k])return edit(k);
  if(k==='AUTO RN1')return startCal('RN1');
  if(k==='AUTO RN2')return startCal('RN2');
  if(k==='VAL OPCL'){if(!locked()&&E.allow()){H.mode='opcl';H.man=s.x}return}
  if(k==='VAL ZERO'||k==='VAL END'){
   const z=k==='VAL ZERO';if(locked())return;
   if(!near(s.cmd,z?4:20,.05))return E.err('Для '+k+' подайте '+(z?'4':'20')+' мА (РЭ, п. 6.7.1).');
   if(!E.allow())return;H.mode=z?'vz':'ve';H.man=s.x;return
  }
  if(k==='OUT ZERO'||k==='OUT END'){
   const z=k==='OUT ZERO';if(locked())return;
   if(!near(s.cmd,z?4:20,.05))return E.err('Для '+k+' подайте '+(z?'4':'20')+' мА.');
   H.mode='out';H.field=k;H.draft=E.cfg[z?'oz':'oe'];return
  }
  if(k==='IN ZERO'||k==='IN END'){
   const z=k==='IN ZERO';if(locked())return;
   if(!near(s.cmd,z?4:20,.05))return E.err('Для '+k+' подайте '+(z?'4':'20')+' мА.');
   H.mode='inz';H.field=k;H.arm=false;return
  }
  if(k==='AUTO CHK'){H.mode='info';H.field=k;H.chk=s.fault==='fail'?'PNEUMATIC':'CHK OK';return}
  if(k==='PST RUN')return startPST();
  if(['FULL OP','FULL CL','STOP'].includes(k)){if(locked()||!E.allow())return;H.mode='force';H.force=k==='FULL OP'?'OP':k==='FULL CL'?'CL':'STOP';H.hold=s.x;E.log(k);return}
 }
 E.key=k=>{
  const H=E.H,m=H.mode,d=k==='U'?1:k==='D'?-1:0;
  if(m==='boot')return;
  if(m==='run'){
   if(k==='LU'){if(!near(s.cmd,18,.3))return E.err('Быстрая автокалибровка: подайте 18 мА и удерживайте UP 3 с (РЭ, п. 6.3).');return startCal('Q')}
   if(k==='LE'){H.stack=[];push('ROOT');return}
   if(d){H.main=(H.main-d+7)%7;return}
   if(k==='E')return E.note('Вход в меню параметров — удерживайте ENTER 3 с.');
   return;
  }
  if(m==='cal'){if(k==='X'){E.note('Автокалибровка отменена кнопкой ESC.');H.stage=0;if(H.prev){H.stack=H.prev;H.mode='list'}else{H.mode='run';H.stack=[]}}return}
  if(m==='pst'){if(k==='X'){H.mode='list';E.note('PST отменён кнопкой ESC.')}return}
  if(m==='list'){
   if(k==='X'){H.stack.pop();if(!H.stack.length)H.mode='run';return}
   if(k==='E')return enter();
   if(d){const z=cur(),l=tree[z.name].length;z.i=(z.i-d+l)%l}return
  }
  if(m==='pass'){
   if(k==='X'){H.mode='list';return}
   const seq='UEDU',want=seq[H.code.length];
   if(k===want){H.code+=k;if(H.code==='UEDU'){push('EMERGNCy');E.log('Пароль 1321 принят')}}
   else{H.code='';E.err('Неверная последовательность пароля.')}
   return;
  }
  if(m==='edit'){
   if(k==='X'){H.mode='list';return}
   if(k==='E')return finish();
   if(!d)return;
   const c=choice[H.field];
   if(c){const a=c[1];H.draft=a[(a.indexOf(H.draft)+d+a.length)%a.length]}
   else{const [,lo,hi,st]=nums[H.field];H.draft=+cl(H.draft+st*d,lo,hi).toFixed(2)}
   return;
  }
  if(m==='info'){if(k==='X'||k==='E')H.mode='list';return}
  if(m==='opcl'){if(k==='X'||k==='E'){H.mode='list';return}if(d)H.man=cl(H.man+.01*d);return}
  if(m==='vz'||m==='ve'){
   if(k==='X'){H.mode='list';return}
   if(d){H.man=cl(H.man+.002*d);return}
   if(k==='E'){
    const z=m==='vz',x=+s.x.toFixed(4);
    if(z&&x>=E.cfg.ve-.3||!z&&x<=E.cfg.vz+.3)return E.err('Ноль и конец хода слишком близко.');
    E.cfg[z?'vz':'ve']=x;H.mode='list';E.log((z?'VAL ZERO':'VAL END')+' = '+fix(x*100,1)+' % по датчику');
   }
   return;
  }
  if(m==='out'){
   if(k==='X'){H.mode='list';return}
   if(d){H.draft=+cl(H.draft+.01*d,-1,1).toFixed(2);E.cfg[H.field==='OUT ZERO'?'oz':'oe']=H.draft;return}
   if(k==='E'){H.mode='list';E.log(H.field+' сохранён')}return
  }
  if(m==='inz'){
   if(k==='X'){H.mode='list';return}
   if(k==='E'){if(!H.arm){H.arm=true;return}H.mode='list';E.log(H.field+' = '+fix(s.cmd,2)+' мА')}return
  }
  if(m==='force'){if(k==='X'||k==='E'){H.force=null;H.mode='list';E.log('Ручное управление снято')}return}
 };
 const mainItems=['MAIN','MAIN IN%','MAIN mA','MAIN VEL','MAIN DEV','ABSP DIG','ABSP PER'];
 function view(){
  const H=E.H,c=E.cfg,m=H.mode,p=c.DSP==='REVE'?100-pv():pv();
  const charName={LIN:'LIN',EQ1:'EQ1',EQ2:'EQ2',QUI:'QO',USR:'USR'}[c.CHAR];
  if(m==='boot')return {sep:'',val:'----',unit:'',text:'BOOT'};
  if(m==='run'){
   const j=H.main;
   const v=[[fix(p),'%','PV'],[fix(inp()*100),'%','SV'],[fix(s.cmd,2),'mA','SV'],[String(Math.round(cl(H.vel,-2047,2048))),'','MV'],[fix(s.target*100-s.x*100),'%','PV'],[String(Math.round(s.x*4095)),'','PV'],[fix(s.x*100),'%','PV']][j];
   return {sep:v[2],val:v[0],unit:v[1],text:j?mainItems[j]:'MAIN '+charName};
  }
  if(m==='cal')return {sep:'PV',val:fix(p),unit:'%',text:'STEP'+H.stage,bar:(H.stage-1+((s.t-H.at)%H.dur)/H.dur)/7};
  if(m==='pst')return {sep:'PV',val:fix(p),unit:'%',text:'PST RUN',bar:{wait:.1,s1:.3,back1:.5,s2:.7,back2:.9}[H.phase]};
  if(m==='list'){const k=item();return {sep:'',val:'',unit:'',text:label(k),info:cur().name==='ROOT'?'MAIN PARA':cur().name}}
  if(m==='pass')return {sep:'',val:H.code.length?'1321'.slice(0,H.code.length):'0000',unit:'',text:'PASSWORD',info:'EMERGNCy'};
  if(m==='edit'){
   const ch=choice[H.field];
   if(ch)return {sep:'',val:'',unit:'',text:ch[2]+H.draft,info:'SET',blink:true};
   const n=nums[H.field];return {sep:'SV',val:fix(H.draft,n[3]<1?1:0),unit:n[4],text:H.field,info:'SET',blink:true};
  }
  if(m==='info'){
   if(H.field==='AUTO CHK')return {sep:'',val:'',unit:'',text:H.chk,info:'AUTO CHK'};
   if(H.field==='COMPENSA*')return {sep:'',val:fix(c.COMP),unit:'%',text:'COMPENSA',info:'DIAGNOST'};
   const [v,u]=info[H.field]();return v.startsWith('PST')||v==='NONE'||/^[A-Z]$/.test(v)?{sep:'',val:'',unit:'',text:H.field==='ERR CODE'?'ERR '+v:v,info:H.field}:{sep:'',val:v,unit:u,text:H.field,info:'INFO'};
  }
  if(m==='opcl')return {sep:'PV',val:fix(p),unit:'%',text:'VAL OPCL'};
  if(m==='vz'||m==='ve')return {sep:'PV',val:fix(s.x*100),unit:'%',text:m==='vz'?'VAL ZERO':'VAL END'};
  if(m==='out')return {sep:'',val:fix(E.outMA(),2),unit:'mA',text:H.field};
  if(m==='inz')return {sep:'SV',val:fix(s.cmd,2),unit:'mA',text:H.field,blink:H.arm};
  if(m==='force')return {sep:'PV',val:fix(p),unit:'%',text:{OP:'FULL OP',CL:'FULL CL',STOP:'STOP'}[H.force]};
  return {sep:'',val:'',unit:'',text:''};
 }
 E.screenText=()=>{const v=view();return (v.text+' '+v.val+(v.unit?' '+v.unit:'')).trim()};
 E.crumb=()=>{const H=E.H;return H.stack.length?H.stack.map(z=>tree[z.name][z.i]===undefined?z.name:label(tree[z.name][z.i])).join(' › '):'RUN · вход '+fix(s.cmd,2)+' мА'};
 E.guidance=()=>{
  const H=E.H,m=H.mode,j=H.job;
  if(H.message)return H.message;
  if(m==='cal')return ['','Поиск нулевой точки: камера OUT1 сброшена','Поиск конечной точки: камера OUT1 наполнена','Время полного закрытия','Время полного открытия','Low BIAS при 25 %','High BIAS при 75 %','Максимальная ошибка'][H.stage]+'. Время сжато. ESC — отмена.';
  if(m==='pst')return 'PST: '+({wait:'ждём исходное положение 0P ±1 %',s1:'ход к 1S POINT',back1:'возврат и пауза LATENCY',s2:'ход к 2N POINT',back2:'возврат в исходное'}[H.phase])+'. Паузы сжаты в 5 раз. ESC — отмена.';
  if(m==='pass')return 'Пароль задан заводом: UP → ENTER → DOWN → UP. ESC — назад.';
  if(m==='edit')return 'UP / DOWN — значение. ENTER — сохранить. ESC — отменить.';
  if(m==='vz')return 'При 4 мА UP / DOWN двигают клапан. Следите за показанием «Ход». ENTER — запомнить нулевую точку.';
  if(m==='ve')return 'При 20 мА UP / DOWN двигают клапан. ENTER — запомнить конечную точку.';
  if(m==='opcl')return 'UP — открыть, DOWN — закрыть, независимо от сигнала. ESC — выход.';
  if(m==='out')return 'UP / DOWN подстраивают ток обратной связи. ENTER — сохранить.';
  if(m==='inz')return H.arm?'Нажмите ENTER ещё раз для сохранения.':'Подан '+fix(s.cmd,2)+' мА. Дважды нажмите ENTER.';
  if(m==='force')return 'Клапан управляется вручную, сигнал игнорируется. ESC — вернуть управление петле.';
  if(m==='info'){if(H.field==='POLL ADD')return 'Адрес опроса HART только для просмотра. С кнопок TS800 он не меняется (РЭ, п. 6.7.4). ESC — назад.';return 'Только просмотр. ESC — назад.'}
  if(m==='run'){if(j==='free')return 'UP / DOWN — экраны MAIN. ENTER 3 с — меню. При 18 мА UP 3 с — быстрая автокалибровка.';return jobs[j]+(!H.safe&&j!=='hart'?' Разрешите ход.':'')}
  if(m==='list'){
   return 'UP / DOWN — выбор. ENTER — войти. ESC — назад.';
  }
  return '';
 };
 // ── Путь по меню для учебника: из любого экрана одна следующая кнопка. back — пользователь ушёл не туда. ──
 const back=t=>({k:'X',back:true,t});
 E.home=()=>{const m=E.H.mode;return m==='run'?null:m==='edit'?{k:'X',t:'ESC — выйти без записи.'}:{k:'X',n:E.H.stack.length,t:'ESC'+(m==='list'&&E.H.stack.length>1?' ×'+E.H.stack.length:'')+' — вернуться в MAIN.'}};
 E.nav=(path,want)=>{
  const H=E.H,m=H.mode,goal=path.at(-1),st=H.stack;
  if(m==='run')return {k:'E',code:'LE',t:'Удерживайте ENTER 3 с — откроется меню параметров.'};
  if(m==='pass'){if(path[0]!=='EMERGNCy')return back('Открыт пароль EMERGNCy, он не нужен. Нажмите ESC.');const k='UEDU'[H.code.length];return {k,t:'Пароль: '+E.names[k]+'.'}}
  // Сошедшийся с пути уровень меню: лишний открытый раздел закрывают ESC.
  const wrong=st.findIndex((z,j)=>j?z.name!==path[j-1]:false);
  if(m==='list'){
   if(wrong>0||st.length>path.length)return back('Открыт раздел '+cur().name+', нужен '+(path[wrong>0?wrong-1:0])+'. Нажмите ESC — на уровень выше.');
   const z=cur(),a=tree[z.name],to=path[st.length-1];
   if(item()===to)return {k:'E',t:'ENTER — '+(st.length<path.length?'войти в ':'открыть ')+label(to)+'.'};
   const n=E.turn(z.i,a.indexOf(to),a.length,'D','U');return {...n,t:E.times(n)+' — до '+label(to)+'.'};
  }
  const here=m==='edit'||m==='info'?H.field:item();
  if(here!==goal||wrong>0)return back('Открыт пункт '+label(here).trim()+', нужен '+label(goal)+'. Нажмите ESC — выйти без записи.');
  if(m==='edit'){
   if(H.draft===want)return {k:'E',t:'ENTER — сохранить '+(choice[goal]?choice[goal][2]+want:goal+' = '+want)+'.'};
   if(choice[goal]){const a=choice[goal][1],n=E.turn(a.indexOf(H.draft),a.indexOf(want),a.length,'U','D');return {...n,t:E.times(n)+' — до '+choice[goal][2]+want+'.'}}
   const k=H.draft<want?'U':'D';return {k,t:'Держите '+E.names[k]+' до '+want+'.'};
  }
  return null;
 };
 // Ручной ноль или конец хода: ток, пункт меню, подгонка, запись.
 E.edge=z=>{
  const H=E.H,mA=z?4:20,k=z?'VAL ZERO':'VAL END';
  if(!near(s.cmd,mA,.05))return {t:'Подайте '+mA+' мА ползунком или кнопками − и +.'};
  if(H.mode!==(z?'vz':'ve'))return E.nav(['TUNNING',k]);
  if(z?H.man>0:H.man<1)return {k:z?'D':'U',t:'Держите '+(z?'DOWN, пока «Ход» не станет 0 %.':'UP, пока «Ход» не станет 100 %.')};
  if(Math.abs(s.x-H.man)>.002)return {t:'Клапан идёт. Дождитесь '+(z?'0':'100')+' %.'};
  return {k:'E',t:'ENTER — записать '+k+'.'};
 };
 // Настройка, которой урок не касается, но пользователь её изменил.
 E.drift=allow=>{
  const c=E.cfg,w=E.was;if(!w)return null;
  if(['cal','pst'].includes(E.H.mode))return null;
  for(const [k,d] of [...Object.entries(choice),...Object.entries(nums)]){
   const v=d[0];if(c[v]===w[v]||allow.includes(v))continue;
   const menu=Object.keys(tree).find(q=>q!=='ROOT'&&tree[q].includes(k)),path=menu==='PST CFG'?['DIAGNOST','PST CFG',k]:menu==='USER DEF'?['PARAMETR','USER DEF',k]:[menu,k];
   const a=E.nav(path,w[v]);return a&&{...a,back:true,t:'Лишнее изменение: '+k+' = '+c[v]+', было '+w[v]+'. Верните. '+a.t};
  }
  for(const z of [1,0]){const v=z?'vz':'ve';if(Math.abs(c[v]-w[v])>.003&&!allow.includes(v))return {...E.edge(z),back:true,t:(z?'Ноль':'Конец')+' хода сбит в VAL '+(z?'ZERO':'END')+'. '+E.edge(z).t}}
  return null;
 };
 const jobs={cal:'Подайте 18 мА и удерживайте UP 3 с.',run1:'Запустите AUTO RN1 из меню TUNNING.',inv:'Смените ACT NORM на ACT REVE.',stroke:'После перемонтажа ход смещён: при 20 мА шток не доходит до упора. Заново задайте VAL ZERO при 4 мА и VAL END при 20 мА.',pst:'Подайте 20 мА и выполните PST RUN.',hart:'Найдите адрес опроса HART в меню INFOMATN.'};
 E.face=`<div class="fp">${tsArt()}<div class="lcdG fpLcd tsLcd"><div class="tsIcons"><i data-i="A1">A1</i><i data-i="A2">A2</i><i data-i="H">HART</i><i data-i="ERR">ERR</i><i data-i="MOD">✎</i><i data-i="LOCK">LOCK</i><i data-i="UNL">UNLOCK</i></div>
<div class="tsMain"><span class="tsTop"><small class="tsInfo"></small><small class="tsSep"></small></span><strong class="tsVal"></strong><small class="tsUnit"></small></div><div class="tsBar"><i></i></div><div class="tsText"></div></div>
<div class="fpKeys tsKeys"><button data-key="U" aria-label="UP"></button><button data-key="D" aria-label="DOWN"></button><button data-key="E" aria-label="ENTER"></button><button data-key="X" aria-label="ESC"></button></div></div>
<p class="tsWarn">⚠ Не подавайте 9–28 В на IN+ / IN−: плата сгорит.</p>`;
 E.hold=k=>{const m=E.H.mode;if(m==='run'&&k==='U')return {ms:3000,code:'LU'};if(m==='run'&&k==='E')return {ms:3000,code:'LE'};return null};
 E.repeat=k=>(k==='U'||k==='D')&&(['vz','ve','opcl','out'].includes(E.H.mode)||E.H.mode==='edit'&&!!nums[E.H.field]);
 E.drawFace=box=>{
  const v=view(),q=x=>box.querySelector(x);
  put2(q('.tsInfo'),v.info||'');put2(q('.tsSep'),v.sep||'');seg(q('.tsVal'),v.val);put2(q('.tsUnit'),v.unit);put2(q('.tsText'),v.text);
  q('.tsText').classList.toggle('blink',!!v.blink);q('.tsBar i').style.width=v.bar==null?'0':(100*cl(v.bar))+'%';
  const c=E.cfg,ic={A1:alarm(c.AL1,c.A1S),A2:alarm(c.AL2,c.A2S),H:!E.H.offline,ERR:!!E.H.calError&&E.H.mode!=='cal'||errCode()!=='NONE',MOD:E.H.mode==='edit',LOCK:c.LOCK==='LOCK',UNL:c.LOCK!=='LOCK'};
  for(const i of q('.tsIcons').children)i.classList.toggle('lit',!!ic[i.dataset.i]);
 };
 function alarm(mode,set){const p=pv();return mode==='F_CL'?p<=.5:mode==='F_OP'?p>=99.5:mode==='USER'?Math.abs(p-set)<=E.cfg.ATOL:mode==='URGT'?s.fault==='fail':false}
 E.about='<p>TS800 — электропневматический смарт-позиционер: вход 4–20 мА, питание 0,14–0,7 МПа, ход 10–150 мм или 0–90°. CPU сравнивает сигнал с положением по потенциометру и управляет пилотным клапаном через I/P (РЭ TS800RU-11/2024, п. 2.7, 2.10).</p><p>Кнопки и меню по п. 6.2–6.7: UP, DOWN, ENTER, ESC. Меню параметров — ENTER 3 с после загрузки. Быстрая автокалибровка — 18 мА и UP 3 с, шаги STEP1–7. Коды ошибок по п. 7.1–7.2. Пароль EMERGNCy — UP › ENTER › DOWN › UP.</p><p>Адрес опроса HART (POLL ADD) в РЭ только для просмотра. Как задать его с кнопок, в документе нет — адрес меняют с HART-мастера.</p><p>В РЭ подписи ACT NORM и ACT REVE перепутаны (п. 6.7.3). На стенде ACT REVE инвертирует зависимость хода от сигнала. Сверьте с прибором.</p><p>Учебные допущения: автокалибровка около 21 с вместо 2–5 мин, паузы PST сжаты в 5 раз. Значения KP, KI, KD после калибровки, тексты «CHK OK» и «NONE» — учебные. Не заменяет РЭ производителя.</p>';
 return E;
}

/* ───────────── SAMSON 3730-3: поворотная кнопка, INIT, переключатель ───────────── */
function SAMSON(){
 const E=base('samson');
 E.names={L:'⟲',R:'⟳',P:'нажатие',I:'INIT',S:'переключатель'};
 E.title='3730-3';E.cls='fpCase smCase';
 E.jobs=[['free','Свободный режим'],['init','Инициализация MAX'],['hart','Адрес HART → 0'],['inv','Направление действия, код 7'],['man','Ручной режим, коды 0 и 1']];
 const OFF='No',ESC='ESC';
 // [код, подпись, тип, значения/диапазон, только с кодом 3]
 const C=[
  [0,'Режим работы','ch',['AUTO','MAN','SAFE',ESC]],[1,'Ручное w','num',[0,100,.1,'%']],[2,'Направление чтения','ch',['nor','rot',ESC]],[3,'Разрешение конфигурирования','ch',[OFF,'YES',ESC]],
  [4,'Позиция штифта','ch',[OFF,'17','25','35','50','70','100','200','90°',ESC],1],[5,'Номинальный диапазон','ro'],[6,'Метод инициализации','ch',['MAX','NOM','MAN','SUb','ZP',ESC],1],[7,'Направление действия w/x','ch',['↗↗','↗↘',ESC],1],
  [8,'x-диапазон начало','num',[0,80,.1,'%'],1],[9,'x-диапазон окончание','num',[20,100,.1,'%'],1],[10,'x-граница снизу','num',[-.1,49.9,.1,'%'],1],[11,'x-граница сверху','num',[50,120.1,.1,'%'],1],
  [12,'w-начало','num',[0,75,.1,'%'],1],[13,'w-окончание','num',[25,100,.1,'%'],1],[14,'Конечное положение w<','num',[-.1,49.9,.1,'%'],1],[15,'Конечное положение w>','num',[49.9,100,.1,'%'],1],
  [16,'Граничное давление','ch',[OFF,'1.4','2.4','3.7',ESC],1],[17,'Kp','num',[0,17,1,''],1],[18,'Tv','ch',['1','2','3','4',OFF,ESC],1],[19,'Диапазон допуска','num',[.1,10,.1,'%'],1],
  [20,'Характеристика','num',[0,9,1,''],1],[21,'w-рампа ОТКР','num',[0,240,1,'s'],1],[22,'w-рампа ЗАКР','num',[0,240,1,'s'],1],[23,'Путевой интеграл','ro'],[24,'Предел путевого интеграла','ro'],
  [25,'Двоичный выход','ro'],[26,'Граничное значение A1','ro'],[27,'Граничное значение A2','ro'],[28,'Проверка сигнализации','ro'],[29,'Сигнализатор положения','ro'],[30,'Сигнализатор неисправности','ro'],[31,'Тест сигнализатора','ro'],
  [32,'Функциональный контроль','ch',[OFF,'YES',ESC],1],[33,'Техобслуживание','ch',[OFF,'YES',ESC],1],[34,'Направление закрывания','ch',['CL','CCL',ESC],1],[35,'Блокированное положение','num',[0,100,.1,'%'],1],[36,'Сброс','ch',[OFF,'Std','diAG',ESC],1],[37,'Датчик положения','ro'],
  [39,'Рассогласование e','ro'],[40,'Время ОТКР','ro'],[41,'Время ЗАКР','ro'],[42,'Auto-w','ro'],[43,'Firmware','ro'],[44,'Давление y','ro'],[45,'Принудительный сброс','ro'],[46,'Polling address','num',[0,63,1,''],1],[47,'HART-блокировка записи','ch',[OFF,'YES',ESC],1],[48,'Диагностика d4','ro']];
 const errText={53:'Init-Zeit: превышено время инициализации. Нет давления питания или негерметичность.',54:'Попытка инициализации из положения безопасности SAFE. Код 0 → MAN, затем INIT.',56:'Для NOM и SUb введите позицию штифта (код 4) и номинальный ход (код 5).',57:'Контур регулятора: клапан не следует сигналу (код 19).'};
 function defaults(){
  return {c0:'MAN',c1:0,c2:'nor',c3:OFF,c4:OFF,c6:'MAX',c7:'↗↗',c8:0,c9:100,c10:-.1,c11:100,c12:0,c13:100,c14:1,c15:49.9,c16:OFF,c17:7,c18:'2',c19:5,c20:0,c21:0,c22:0,c32:'YES',c33:'YES',c34:'CCL',c35:0,c36:OFF,c46:0,c47:OFF,
   init:false,sw:'AIR TO OPEN',t40:0,t41:0,d3:0,d4:0,errs:[]};
 }
 E.start=job=>{
  resetRig(4);E.cfg=defaults();E.H=Object.assign(E.fresh(job),{ci:0,edit:false,draft:null,act:s.t,stage:0,travel:0,last:s.x});
  const c=E.cfg;
  if(job!=='init'){c.init=true;c.c0='AUTO';c.t40=2.6;c.t41=2.4;c.d4=1}
  if(job==='init')c.sw='AIR TO CLOSE';
  if(job==='hart'){c.c46=5;E.H.offline=false}
 };
 const code=()=>list()[E.H.ci]||C[0];
 const valOf=z=>E.cfg['c'+z[0]];
 function show(z,v){
  const n=z[0],c=E.cfg;
  if(v===undefined)v=valOf(z);
  if(n===10||n===14)return v<0?OFF:fix(v);if(n===11)return v>120?OFF:fix(v);if(n===15)return v<50?OFF:fix(v);
  if(n===5)return c.init?'100.0':'---';
  if(n===23)return String(Math.round(E.H.travel/200));if(n===24)return '1E6';
  if(n>=25&&n<=31)return '---';if(n===37||n===45)return OFF;
  if(n===39)return fix((s.target-s.x)*100);if(n===40)return fix(c.t40,0);if(n===41)return fix(c.t41,0);if(n===42)return fix(cl((s.cmd-4)/16)*100);if(n===43)return '1.6';
  if(n===44)return c.init?(s.p<.05?'0P':fix(cl((s.p-1)/3)*100,0)):'---';
  if(n===48)return 'd4 '+c.d4;
  if(n===1)return c.init?fix(v):'---';
  if(typeof v==='number')return z[3]&&z[3][2]>=1?String(v):fix(v);
  return v;
 }
 function list(){return [...C,...E.cfg.errs.map(n=>[n,'Ошибка','err'])]}
 const angle=()=>(s.x-.5)*62;
 function inRange(i){
  const c=E.cfg;let w=cl(((i-4)/16*100-c.c12)/Math.max(25,c.c13-c.c12));
  if(c.c7==='↗↘')w=1-w;return w;
 }
 function charac(w){const k=E.cfg.c20;if(k===1||k===4||k===6||k===8)return (30**w-1)/29;if(k===2)return Math.log(1+29*w)/Math.log(30);return w}
 E.target=i=>{
  const H=E.H,c=E.cfg;if(!H)return 0;
  if(H.mode==='init')return H.goal;
  if(H.mode==='stop'||c.c0==='SAFE')return 0;
  if(!c.init)return 0;
  if(c.c0==='MAN')return cl((c.c8+(c.c9-c.c8)*c.c1/100)/100);
  const w=inRange(i);
  if(c.c14>=0&&w*100<=c.c14)return 0;
  if(c.c15>=50&&w*100>=c.c15)return 1;
  let x=(c.c8+(c.c9-c.c8)*charac(w))/100;
  if(c.c10>=0)x=Math.max(x,c.c10/100);if(c.c11<=120)x=Math.min(x,c.c11/100);
  return cl(x);
 };
 E.ctl=()=>{const c=E.cfg,tv=c.c18===OFF?0:+c.c18;return {db:.002,gain:Math.max(.6,c.c17*1.15),ki:.3,d1:tv*.8,d2:tv*.8}};
 E.outMA=null;
 function startInit(){
  const H=E.H,c=E.cfg;
  if(c.c0==='SAFE'){raise(54);return}
  if((c.c6==='NOM'||c.c6==='SUb')&&c.c4===OFF){raise(56);return}
  if(c.c6==='ZP'&&!c.init)return E.err('Коррекция нуля ZP возможна только после инициализации.');
  if(!E.allow())return;
  Object.assign(H,{mode:'init',edit:false,stage:0,at:s.t,goal:0,max:0,min:1,zp:c.c6==='ZP'});E.log(H.zp?'Коррекция нуля ZP':'Инициализация '+c.c6+', '+c.sw);
 }
 function raise(n){const c=E.cfg;if(!c.errs.includes(n))c.errs.push(n);E.err('Код '+n+'. '+errText[n])}
 E.tick=()=>{
  const H=E.H,c=E.cfg;if(!H)return;
  H.travel+=Math.abs(s.x-H.last)*100;H.last=s.x;
  if(s.t-H.act>120&&H.mode==='run'&&(c.c3==='YES'||H.ci)){
   if(c.c3==='YES')E.log('Код 3 → No через 120 с без ввода');
   if(H.edit&&code()[0]===1)c.c1=H.orig;
   c.c3=OFF;H.edit=false;H.ci=0;
  }
  if(H.mode==='init'){
   const dur=2.6,k=Math.floor((s.t-H.at)/dur),seq=H.zp?[0,.5]:[0,1,0,1,.5];
   H.max=Math.max(H.max,s.x);H.min=Math.min(H.min,s.x);
   if(!H.zp&&k>=2&&H.max<.9){H.mode='run';raise(53);return}
   if(k>=seq.length){
    H.mode='run';H.ci=0;
    if(H.zp){c.d3++;E.log('Коррекция нуля завершена')}
    else{c.init=true;c.d4++;c.c7=c.sw==='AIR TO OPEN'?'↗↗':'↗↘';c.t40=2.6;c.t41=2.4;c.c16=OFF;E.log('Инициализация завершена, код 7 = '+c.c7)}
    c.c0='AUTO';if(E.was)Object.assign(E.was,{init:true,c0:'AUTO',c7:c.c7,c16:c.c16});c.errs=c.errs.filter(n=>n!==53&&n!==54);H.inits=(H.inits||0)+1;return
   }
   H.stage=k;H.goal=seq[k];
  }
  if(H.mode==='stop'&&s.t-H.at>3){H.mode='run';c.c0='SAFE'}
  if(c.c0==='MAN'&&c.init&&near(s.x,.5,.01)&&near(c.c1,50,.05))H.man50=true;
 };
 E.key=k=>{
  const H=E.H,c=E.cfg,d=k==='R'?1:k==='L'?-1:0;
  if(k!=='S')H.act=s.t;
  if(k==='S'){if(H.mode==='init')return E.err('Не переключайте AIR TO OPEN / AIR TO CLOSE во время инициализации.');c.sw=c.sw==='AIR TO OPEN'?'AIR TO CLOSE':'AIR TO OPEN';E.log('Переключатель → '+c.sw);return}
  if(H.mode==='init'){if(k==='P'){H.mode='stop';H.at=s.t;E.err('Инициализация прервана нажатием кнопки: STOP, затем SAFE.')}return}
  if(H.mode==='stop')return;
  if(k==='I'){if(H.edit)return E.err('Сначала подтвердите или отмените изменение кода.');return startInit()}
  const L=list(),z=L[H.ci]||L[0];
  if(!H.edit){
   if(d){H.ci=(H.ci+d+L.length)%L.length;return}
   if(k!=='P')return;
   if(z[2]==='err'){if(c.c3!=='YES')return E.err('Ошибку подтверждают после кода 3 = YES.');c.errs=c.errs.filter(n=>n!==z[0]);H.ci=0;E.log('Ошибка '+z[0]+' подтверждена');return}
   if(z[2]==='ro')return E.note('Код '+z[0]+' — только индикация.');
   if(z[4]&&c.c3!=='YES')return E.err('Код '+z[0]+'* можно менять только после кода 3 = YES.');
   if(z[0]===1&&c.c0!=='MAN')return E.err('Код 1 выбирается только при коде 0 = MAN.');
   if(z[0]===1&&!c.init)return E.err('До инициализации ручное w в % недоступно.');
   if(z[0]===46&&!H.offline)return E.err('Сеанс HART активен. Отключите обмен на стенде до записи адреса.');
   H.edit=true;H.draft=valOf(z);H.orig=H.draft;return
  }
  if(d){
   if(z[2]==='ch'){const a=z[3];H.draft=a[(a.indexOf(H.draft)+d+a.length)%a.length]}
   else{const [lo,hi,st]=z[3];H.draft=+cl(H.draft+st*d,lo,hi).toFixed(1)}
   if(z[0]===1)c.c1=H.draft;
   return;
  }
  if(k!=='P')return;
  H.edit=false;
  if(H.draft===ESC){if(z[0]===1)c.c1=H.orig;return E.note('ESC — изменение отменено.')}
  const n=z[0];
  if(n===0&&H.draft==='AUTO'&&!c.init)return E.err('Без инициализации автоматический режим невозможен.');
  if(n===7&&H.draft!==c.c7&&!E.allow())return;
  if(n===36&&H.draft==='Std'){const keep=c.sw;E.cfg=defaults();E.cfg.sw=keep;E.cfg.c3='YES';E.log('Код 36 Std: сброс на заводские. Требуется инициализация.');return}
  if(n===13&&H.draft-c.c12<25)return E.err('Δw должно быть не меньше 25 % (коды 12 и 13).');
  if(n===0&&H.draft==='MAN'&&c.c0==='AUTO')c.c1=+cl((E.target(s.cmd)*100-c.c8)/Math.max(1,c.c9-c.c8)*100,0,100).toFixed(1);// без рывка: с последнего задания
  c['c'+n]=H.draft;
  E.log('Код '+n+' = '+show(z,H.draft));
 };
 E.hold=()=>null;
 E.repeat=k=>(k==='L'||k==='R')&&E.H.edit&&code()[2]==='num';
 // Код 1 — 1000 щелчков от упора до упора: после 2 с удержания счёт ускоряется, у цели снова по одному.
 E.fast=k=>code()[0]===1&&Math.abs(E.H.draft-50)>3?5:1;
 E.codeNo=()=>E.H.mode==='init'||E.H.mode==='stop'?'':(list()[E.H.ci]||C[0])[0];
 function view(){
  const H=E.H,c=E.cfg,L=list(),z=L[H.ci]||L[0];
  if(H.mode==='init')return {code:'',val:H.zp?'ZP':c.c6,unit:'',bar:(H.stage+((s.t-H.at)%2.6)/2.6)/(H.zp?2:5)};
  if(H.mode==='stop')return {code:'',val:'STOP',unit:''};
  if(z[2]==='err')return {code:String(z[0]),val:'Err',unit:''};
  if(z[0]===0&&!H.edit){
   if(!c.init)return {code:'0',val:fix(angle()),unit:'°'};
   return {code:'0',val:fix(cl((s.x*100-c.c8)/Math.max(1,c.c9-c.c8),-.1,1.2)*100),unit:'%'};
  }
  const v=H.edit?H.draft:undefined;
  return {code:String(z[0]),val:show(z,v),unit:z[2]==='num'?z[3][3]:z[0]===42||z[0]===39?'%':'',blink:H.edit};
 }
 E.screenText=()=>{const v=view();return (v.code?'Code '+v.code+' ':'')+v.val+(v.unit||'')};
 E.crumb=()=>{const H=E.H,c=E.cfg,z=list()[H.ci]||C[0];return 'Code '+z[0]+' · '+z[1]+' · '+(c.init?c.c0:'не инициализирован')};
 E.guidance=()=>{
  const H=E.H,c=E.cfg,z=list()[H.ci]||C[0];
  if(H.message)return H.message;
  if(H.mode==='init')return (H.zp?'Коррекция нуля':'Инициализация '+c.c6+': ход от упора до упора, измерение времени')+'. Время сжато. Нажатие кнопки прервёт (STOP → SAFE).';
  if(H.mode==='stop')return 'STOP. Позиционер переходит в SAFE. Сбросьте через код 0.';
  if(z[2]==='err')return 'Код ошибки '+z[0]+'. '+errText[z[0]]+' Подтверждение: код 3 = YES, затем нажатие на этом коде.';
  if(H.edit)return 'Код '+z[0]+' мигает. Поверните ручку для выбора значения, нажмите для подтверждения. ESC в списке — отмена.';
  if(z[4]&&c.c3!=='YES')return 'Код '+z[0]+'* — '+z[1]+'. Изменение после кода 3 = YES (действует 120 с).';
  return 'Код '+z[0]+' — '+z[1]+'. Поверните ручку — другой код. Нажмите — изменить.';
 };
 // ── Путь по кодам для учебника: из любого экрана одна следующая кнопка. ──
 const spin=(a,to)=>({...a,t:'Ручку '+E.names[a.k]+' '+(a.n>1?'на '+a.n+' щелч. ':'')+'— до '+to+'.'});
 E.nav=(n,want)=>{
  const H=E.H,c=E.cfg,L=list(),z=L[H.ci]||L[0];
  if(H.mode!=='run')return null;
  // Код со звёздочкой меняют только после кода 3 = YES. Чтобы посмотреть, разрешение не нужно.
  if(want!==undefined&&n!==3&&c.c3!=='YES'&&!(H.edit&&z[0]===n)&&L.find(q=>q[0]===n)[4])return E.nav(3,'YES');
  if(H.edit&&z[0]!==n){
   if(z[2]==='ch'){const a=z[3],i=a.indexOf(H.draft),to=a.indexOf(ESC);return {...(i===to?{k:'P',t:'Нажмите ручку — выход без изменений.'}:spin(E.turn(i,to,a.length,'R','L'),'ESC')),back:true,why:z[0]}}
   if(z[0]!==1&&H.draft!==H.orig)return {k:H.draft<H.orig?'R':'L',back:true,why:z[0],t:'Верните ручкой прежнее значение '+show(z,H.orig)+'.'};
   return {k:'P',back:z[0]!==1,why:z[0]===1?0:z[0],t:'Нажмите ручку — закрыть код '+z[0]+'.'};
  }
  if(H.edit){
   if(H.draft===want)return {k:'P',t:'Нажмите ручку — записать '+show(z,want)+'.'};
   if(z[2]==='ch'){const a=z[3];return spin(E.turn(a.indexOf(H.draft),a.indexOf(want),a.length,'R','L'),want)}
   const k=H.draft<want?'R':'L';return {k,t:'Держите '+E.names[k]+' до '+show(z,want)+'.'};
  }
  if(z[0]!==n)return spin(E.turn(H.ci,L.findIndex(q=>q[0]===n),L.length,'R','L'),'кода '+n);
  return {k:'P',t:'Нажмите ручку — код '+n+' замигает.'};
 };
 E.path=(n,want)=>{const a=E.nav(n,want);return a?.why!==undefined&&a.back?{...a,t:'Открыт код '+a.why+', нужен код '+n+'. '+a.t}:a};
 E.drift=allow=>{
  const c=E.cfg,w=E.was;if(!w||E.H.mode!=='run')return null;
  const say=(t,a)=>a&&{...a,back:true,t:t+' '+a.t};
  if(c.sw!==w.sw&&!allow.includes('sw'))return {k:'S',back:true,t:'Переключатель сдвинут. Верните '+w.sw+'.'};
  if(w.init&&!c.init)return say('Настройки сброшены, прибор не инициализирован.',!E.H.safe?{t:'Разрешите ход.'}:E.H.edit?E.nav(0,c.c0):{k:'I',t:'Нажмите INIT.'});
  for(const z of C){
   const v='c'+z[0];if(!(v in c)||z[0]===1||z[0]===3||c[v]===w[v]||allow.includes(v))continue;
   return say('Лишнее изменение: код '+z[0]+' = '+show(z,c[v])+', было '+show(z,w[v])+'. Верните.',E.nav(z[0],w[v]));
  }
  return null;
 };
 E.face=`<div class="fp">${smArt()}<div class="lcdG fpLcd smLcd"><div class="smIcons"><i data-i="AUTO">⟲ AUTO</i><i data-i="MAN">MAN</i><i data-i="S">S</i><i data-i="CFG">CFG</i><i data-i="ERR">Err</i></div><div class="smRow"><small class="smCode"></small><strong class="smVal"></strong><small class="smUnit"></small></div><div class="smBar"><i></i></div></div>
<div class="fpKeys smKnob"><button data-key="L" aria-label="Повернуть против часовой"></button><button data-key="P" class="smPress" aria-label="Нажать ручку"></button><button data-key="R" aria-label="Повернуть по часовой"></button></div>
<div class="fpKeys smSide"><button data-key="I" class="smInit" aria-label="Кнопка INIT"></button><button data-key="S" class="smSlide" aria-label="Переключатель AIR TO OPEN / AIR TO CLOSE"><span>AIR TO OPEN</span><i></i><span>AIR TO CLOSE</span></button></div></div>`;
 E.drawFace=box=>{
  const v=view(),q=x=>box.querySelector(x),c=E.cfg;
  put2(q('.smCode'),v.code?'Code '+v.code:'');seg(q('.smVal'),v.val);put2(q('.smUnit'),v.unit);
  q('.smCode').classList.toggle('blink',!!v.blink);q('.smBar i').style.width=v.bar==null?'0':(100*cl(v.bar))+'%';
  q('.smLcd').classList.toggle('rot',c.c2==='rot');
  const ic={AUTO:c.init&&c.c0==='AUTO'&&E.H.mode==='run',MAN:c.c0==='MAN',S:c.c0==='SAFE'||E.H.mode==='stop',CFG:c.c3==='YES',ERR:c.errs.length>0};
  for(const i of q('.smIcons').children)i.classList.toggle('lit',!!ic[i.dataset.i]);
  q('.smSlide').classList.toggle('atc',c.sw==='AIR TO CLOSE');
 };
 E.about='<p>SAMSON 3730-3 — электропневматический позиционер с HART: вход 4–20 мА, питание 1,4–7 бар, PD-регулятор, i/p-преобразователь и пневмоусилитель (EB 8384-3).</p><p>Управление поворотной кнопкой: поворот — выбор кода или значения, нажатие — подтверждение, ESC в списке — отмена. Коды со звёздочкой меняются после кода 3 = YES. Через 120 с без ввода разрешение снимается, прибор возвращается на код 0. Ошибки подтверждаются тоже после кода 3 = YES. Кнопки и коды сверены с EB 8384-3 EN, ПО 1.5x: п. 7.6, 8.1–8.3, 14. В старых прошивках код 3 показывает OFF/ON, коды 25–31 отличаются.</p><p>Инициализация MAX — кнопкой INIT при положении переключателя AIR TO OPEN или AIR TO CLOSE. Метод MAX стоит с завода, поэтому код 3 для него не нужен. Нажатие кнопки во время инициализации — STOP на 3 с, затем SAFE. Из SAFE инициализация даёт ошибку 54, без воздуха — 53. Переход в MAN идёт без рывка: с последнего задания.</p><p>Учебные допущения: инициализация около 13 с вместо нескольких минут. Опции (коды 25–31, 37) показаны как отсутствующие. Значки на ЖК условные. Не заменяет РЭ производителя.</p>';
 return E;
}

/* ───────────── Maxonic: кнопки A/M, ▼, ▲ ───────────── */
// РЭ «MVP3500 智能阀门定位器», V202506 (китайский и английский текст), п. 5.1–6.2. Видео с объекта «Инверсия» и «Калибровка» с ней совпадают.
function MAXONIC(){
 const E=base('maxonic');
 E.names={M:'A/M',U:'▲',D:'▼',LM:'A/M 3 с',LU:'▲ 3 с'};
 E.title='Maxonic';E.cls='mxCase';
 E.jobs=[['free','Свободный режим'],['cal','Калибровка, 01 INIA'],['inim','Ручная настройка, 02 INIM'],['inv','Направление входа, 09 SDIR']];
 // Параметры групп по таблице 6.1: номер, подпись, значения или [мин, макс, шаг, слово], заводское значение.
 // Точки 15–35, меню 61–70 и 72–75 и параметры потенциометрического исполнения 42, 43 на стенде не показаны.
 const run=['no','StArt'],dir=['rISE','FALL'],par={
  1:[['01','INIA',run,'no'],['02','INIM',run,'no'],['04','TYPE',['TUrn','LinE1','LinE2','LinE3','LinE4'],'LinE1'],['06','DEBA',[.1,10,.1,'AUtO'],'AUtO'],['07','DEBA1',[.1,10,.1,'AUtO'],'AUtO'],['08','PRST',run,'no']],
  2:[['09','SDIR',dir,'rISE'],['10','SPRA',[0,100,.1],0],['11','SPRE',[0,100,.1],100],['12','TSUP',[0,400,1,'AUtO'],0],['13','TSDO',[0,400,1,'AUtO'],0],['14','SFCT',['LinE','1:30','30:1','FrEE','3Pot','2CUrV'],'LinE']],
  3:[['36','YA',[0,100,.1],0],['37','YE',[0,100,.1],100],['38','YDIR',dir,'rISE'],['39','YCDW',[0,49.9,.1,'OFF'],.5],['40','YCUP',[50.1,100,.1,'OFF'],'OFF'],['41','YNRM',['MPoS','FLoW'],'MPoS']],
  4:[['44','DO1',['FAULt','nA','LSEt','HSEt'],'FAULt'],['45','SW1',[0,100,.1],0],['46','DO2',['nA','LSEt','HSEt'],'nA'],['47','SW2',[0,100,.1],0],['48','AMIN',[4,20,.1],4],['49','AMAX',[4,20,.1],20],['50','ADIR',dir,'rISE'],['51','PROT',['OFF','On'],'OFF'],['52','ADDR',[0,63,1],0],['53','SPSRC',['Ain','dIG'],'Ain']],
  5:[['60','AOMOD',['OFF','LV1','LV2','LV3','LV4','LV5','LV6','LV7','LV8','LV9','EXPrt'],'OFF'],['71','ALMD',['OFF','tIME','POS'],'OFF']]};
 const all=Object.values(par).flat(),byNo=n=>all.find(p=>p[0]===n),groupOf=n=>+Object.keys(par).find(g=>par[g].some(p=>p[0]===n));
 const isNum=p=>typeof p[2][0]==='number',isRun=p=>p[2]===run;
 const factory=()=>({...Object.fromEntries(all.map(p=>['p'+p[0],p[3]])),vz:0,ve:1});
 // Движение по шагам и длительность — учебные: в РЭ названы только сами шаги.
 const DUR=3,BOOST=10,STEPS=[['STEP1',0],['STEP2',1],['booSt',1],['STEP3',.5],['STEP4',.25],['STEP5',.75]];
 E.start=job=>{
  resetRig(4);E.cfg=factory();
  E.H=Object.assign(E.fresh(job),{sub:'A',g:1,i:0,draft:null,orig:null,pend:{},saved:0,cals:0,act:s.t,man:0});
  if(job==='cal'||job==='inim'){E.cfg.vz=.05;E.cfg.ve=.92}
  if(job==='inv')E.cfg.p09='FALL';
 };
 const P=()=>par[E.H.g][E.H.i];
 const eff=n=>E.H.pend[n]??E.cfg['p'+n];
 E.at=(g,n)=>['par','edit'].includes(E.H.mode)&&E.H.g===g&&(!n||P()[0]===n);
 E.eff=eff;
 const txt=(p,v)=>typeof v==='number'?fix(v,p[2][2]<1?1:0):v;
 const pv=()=>(s.x-E.cfg.vz)/Math.max(.05,E.cfg.ve-E.cfg.vz)*100;
 function setpoint(i){
  const c=E.cfg,w=cl((i-4)/16),d=c.p09==='FALL'?1-w:w;
  return cl((d*100-c.p10)/Math.max(1,c.p11-c.p10));
 }
 E.target=i=>{
  const H=E.H,c=E.cfg;if(!H)return 0;
  if(H.mode==='cal')return H.goal;
  if(['zero','span'].includes(H.mode)||H.mode==='run'&&H.sub!=='A')return H.man;
  if(H.mode==='end'||H.mode==='err')return H.hold;
  let w=setpoint(i);
  if(c.p39!=='OFF'&&w*100<=c.p39)return 0;
  if(c.p40!=='OFF'&&w*100>=c.p40)return 1;
  if(c.p14==='1:30')w=(30**w-1)/29;else if(c.p14==='30:1')w=Math.log(1+29*w)/Math.log(30);
  w=Math.min(Math.max(w,c.p36/100),Math.max(c.p36,c.p37)/100);
  return c.vz+(c.ve-c.vz)*w;
 };
 E.ctl=()=>({db:typeof E.cfg.p06==='number'?E.cfg.p06/100:.003,gain:8,ki:.5,d1:1.6,d2:1.6});
 E.outMA=null;
 function startCal(kind){
  Object.assign(E.H,{mode:'cal',kind,at:s.t,stage:0,goal:kind==='M'?E.H.z0:0,min:1,max:0,pend:{},amp:0});
  E.log((kind==='M'?'02 INIM':'01 INIA')+': настройка запущена');
 }
 const stop=(mode,code)=>{Object.assign(E.H,{mode,hold:s.x,code})};
 function calEnd(bad){
  const H=E.H,c=E.cfg;
  if(bad){stop('err',bad);H.calError=true;E.err(bad==='rErr'?'rErr на STEP1. Проверьте воздух, выход и ход клапана в ручном режиме (РЭ, п. 5.6.3).':'UPdn: ход обратной связи меньше 20. Проверьте рычаг (РЭ, п. 5.6.4).');return}
  if(H.kind==='M'){c.vz=H.z0;c.ve=H.z1}else{c.vz=+cl(H.min,0,.2).toFixed(4);c.ve=+cl(H.max,.8,1).toFixed(4)}
  H.cals++;H.calKind=H.kind;H.calError=false;stop('end');if(E.was)Object.assign(E.was,{vz:c.vz,ve:c.ve});
  E.log('END: ноль '+fix(c.vz*100)+' %, конец '+fix(c.ve*100)+' % по датчику');
 }
 E.tick=()=>{
  const H=E.H;if(!H)return;
  if(['grp','par','edit'].includes(H.mode)&&s.t-H.act>60){H.mode='run';H.sub='A';H.pend={};E.log('1 минута без нажатий: выход из меню без сохранения');E.note('Минута без нажатий: прибор вышел из меню, изменения не сохранены.');return}
  if(H.mode!=='cal')return;
  H.min=Math.min(H.min,s.x);H.max=Math.max(H.max,s.x);
  const boost=STEPS[H.stage][0]==='booSt';
  if(s.t-H.at<(H.amp?6:boost?BOOST:DUR))return;
  if(H.stage===0&&s.fault==='fail')return calEnd('rErr');
  if(H.stage===1&&H.max-H.min<.2)return calEnd('UPdn');
  nextStep();
 };
 function nextStep(){
  const H=E.H;H.amp=0;H.at=s.t;
  if(++H.stage>=STEPS.length)return calEnd();
  H.goal=STEPS[H.stage][1];
 }
 function leave(){
  const H=E.H,c=E.cfg;
  if(H.mode==='edit')H.pend[P()[0]]=H.draft;
  for(const [n,v] of Object.entries(H.pend))if(isRun(byNo(n)))delete H.pend[n];
  if((H.pend['09']??c.p09)!==c.p09&&!E.allow()){H.mode='par';return}
  for(const [n,v] of Object.entries(H.pend))if(v!==c['p'+n]){c['p'+n]=v;H.saved++;E.log('Сохранено '+n+' '+byNo(n)[1]+' = '+txt(byNo(n),v))}
  H.mode='run';H.sub='A';H.pend={};
 }
 E.key=k=>{
  const H=E.H,m=H.mode,d=k==='U'?1:k==='D'?-1:0;H.act=s.t;
  if(m==='cal'){
   if(k==='M'||k==='LM'){H.mode='run';H.sub='A';return E.note('A/M прервал настройку. Прибор в рабочем режиме, прежние пределы сохранены.')}
   if(STEPS[H.stage][0]==='booSt'&&!H.amp){if(d<0)return nextStep();if(d>0){H.amp=1;H.at=s.t;E.log('booSt: настройка усилителя')}}
   return;
  }
  if(m==='end'||m==='err'){if(k==='M'||k==='LM'){H.mode='run';H.sub='A'}return}
  if(m==='zero'||m==='span'){
   if(k==='LM'){H.mode='run';H.sub='A';return}
   if(d){H.man=cl(H.man+.005*d);return}
   if(m==='zero'){H.z0=+s.x.toFixed(4);H.mode='span';return}
   if(s.x-H.z0<.2)return E.err('Конец хода слишком близко к нулю. Откройте клапан кнопкой ▲.');
   H.z1=+s.x.toFixed(4);return startCal('M');
  }
  if(m==='run'){
   if(k==='LM'){Object.assign(H,{mode:'grp',g:1,i:0,pend:{},sub:'A'});return}
   if(k==='M'){
    const nx={A:'M',M:'SENS',SENS:'A'}[H.sub];if(H.sub==='A')H.man=s.x;H.sub=nx;return;
   }
   if(!d)return;
   if(H.sub==='A')return E.note('▲ и ▼ двигают клапан только в ручном режиме M. Короткое A/M — смена режима.');
   if(E.allow())H.man=cl(H.man+.01*d);return;
  }
  if(k==='LM')return leave();
  if(m==='grp'){
   if(k==='M'){H.g=H.g%5+1;return}
   if(d){H.mode='par';H.i=d>0?0:par[H.g].length-1}return;
  }
  const p=P();
  if(m==='par'){
   if(k==='M'){H.mode='edit';H.draft=H.orig=eff(p[0]);return}
   if(d)H.i=(H.i+d+par[H.g].length)%par[H.g].length;return;
  }
  if(m==='edit'){
   if(k==='M'){H.pend[p[0]]=H.draft;H.mode='par';if(H.draft!==E.cfg['p'+p[0]])E.note('Значение принято. Удерживайте A/M 3 с — сохранить и выйти.');return}
   if(isRun(p)){
    if(k!=='LU')return E.note(k==='U'?'Короткого нажатия мало: удерживайте ▲ 3 с.':'');
    if(!E.allow())return;
    if(p[0]==='01')return startCal('A');
    if(p[0]==='02'){Object.assign(H,{mode:'zero',man:s.x,pend:{}});return}
    E.cfg=factory();E.cfg.vz=.05;E.cfg.ve=.92;Object.assign(H,{mode:'run',sub:'A',pend:{}});E.log('08 PRST: заводские настройки');return E.note('Заводские настройки. Нужна новая инициализация.');
   }
   if(!d)return;
   if(!isNum(p)){const a=p[2];H.draft=a[(a.indexOf(H.draft)+d+a.length)%a.length];return}
   const [lo,hi,st,word]=p[2];
   H.draft=typeof H.draft!=='number'?(d>0?lo:H.draft):d<0&&H.draft<=lo&&word?word:+cl(H.draft+st*d,lo,hi).toFixed(1);
  }
 };
 const starts=()=>E.H.mode==='edit'&&isRun(P());
 E.hold=k=>k==='M'&&!['cal','end','err'].includes(E.H.mode)?{ms:3000,code:'LM'}:k==='U'&&starts()?{ms:3000,code:'LU'}:null;
 E.repeat=k=>k!=='M'&&(['zero','span'].includes(E.H.mode)||E.H.mode==='run'&&E.H.sub!=='A'||E.H.mode==='edit'&&isNum(P()));
 // Пока ▲ удерживают, первая строка показывает StArt.
 E.down=k=>{E.H.arm=k==='U'&&starts()};E.up=()=>{E.H.arm=false};
 // ── Путь по меню для учебника: из любого экрана одна следующая кнопка. ──
 E.home=()=>{const m=E.H.mode;return m==='run'?(E.H.sub==='A'?null:{k:'M',n:E.H.sub==='M'?2:1,t:'A/M'+(E.H.sub==='M'?' ×2':'')+' — вернуться в автоматический режим A.'}):m==='end'||m==='err'?{k:'M',t:'A/M — вернуться в рабочий режим.'}:m==='cal'?null:{k:'M',code:'LM',t:'Удерживайте A/M 3 с — сохранить и выйти.'}};
 E.nav=(n,want)=>{
  const H=E.H,m=H.mode,g=groupOf(n),p=byNo(n),name=n+' '+p[1];
  if(m==='run')return {k:'M',code:'LM',t:'Удерживайте A/M 3 с — появится P1 CONFI.'};
  if(m==='cal')return null;
  if(m==='end'||m==='err')return E.home();
  if(m==='zero'||m==='span')return {k:'M',code:'LM',back:true,t:'Открыта ручная настройка INIM, она не нужна. Удерживайте A/M 3 с — выйти.'};
  if(m==='grp'){
   if(H.g===g)return {k:'U',t:'▲ — войти в P'+g+', первый параметр '+par[g][0][0]+' '+par[g][0][1]+'.'};
   const a={k:'M',n:(g-H.g+5)%5};return {...a,t:E.times(a)+' — до группы P'+g+'.'};
  }
  const q=P();
  if(m==='edit'&&q[0]!==n){
   if(H.draft===H.orig)return {k:'M',back:true,t:'Открыт '+q[0]+' '+q[1]+', нужен '+name+'. Нажмите A/M — закрыть его без изменений.'};
   return {...step(q,H.orig),back:true,t:'Открыт '+q[0]+' '+q[1]+', нужен '+name+'. Верните '+txt(q,H.orig)+': '+step(q,H.orig).t};
  }
  if(H.g!==g)return {k:'M',code:'LM',back:true,t:'Открыта группа P'+H.g+', нужна P'+g+'. Удерживайте A/M 3 с — выйти в рабочий режим.'};
  if(m==='par'){
   if(q[0]!==n){const a=E.turn(H.i,par[g].indexOf(p),par[g].length,'U','D');return {...a,t:E.times(a)+' — до '+name+'.'}}
   if(!isRun(p)&&eff(n)===want)return {k:'M',code:'LM',t:'Удерживайте A/M 3 с — сохранить и выйти.'};
   return {k:'M',t:'A/M — '+name+' замигает.'};
  }
  if(isRun(p))return {k:'U',code:'LU',t:'Удерживайте ▲ 3 с: StArt, затем '+(n==='02'?'ZERO':'STEP1')+'.'};
  return H.draft===want?{k:'M',t:'A/M — принять '+txt(p,want)+'.'}:step(p,want);
 };
 function step(p,want){
  const v=E.H.draft;
  if(!isNum(p)){const a=E.turn(p[2].indexOf(v),p[2].indexOf(want),p[2].length,'U','D');return {...a,t:E.times(a)+' — до '+want+'.'}}
  const k=typeof want!=='number'?'D':typeof v!=='number'||v<want?'U':'D';return {k,t:'Держите '+E.names[k]+' до '+txt(p,want)+'.'};
 }
 E.drift=allow=>{
  const c=E.cfg,w=E.was,H=E.H;if(!w||['cal','zero','span','end','err'].includes(H.mode))return null;
  for(const p of all){
   const k='p'+p[0];if(isRun(p)||eff(p[0])===w[k]&&c[k]===w[k]||allow.includes(k))continue;
   return {...E.nav(p[0],w[k]),back:true,t:'Лишнее изменение: '+p[0]+' '+p[1]+' = '+txt(p,eff(p[0]))+', было '+txt(p,w[k])+'. Верните. '+E.nav(p[0],w[k]).t};
  }
  if(!allow.includes('vz')&&(Math.abs(c.vz-w.vz)>.003||Math.abs(c.ve-w.ve)>.003))return {...(H.safe?E.nav('01','StArt'):{}),back:true,t:'Пределы хода сбиты. Нужна калибровка 01 INIA. '+(H.safe?E.nav('01','StArt').t:'Разрешите ход.')};
  return null;
 };
 function view(){
  const H=E.H,m=H.mode,x=fix(cl(s.x*100,0,100));
  if(m==='run'){
   if(H.sub==='SENS')return {big:fix((s.x-.5)*60)+'°',small:'',right:'SENS'};
   return {big:fix(cl(pv(),-10,110)),small:H.sub,right:String(Math.round((H.sub==='M'?(H.man-E.cfg.vz)/(E.cfg.ve-E.cfg.vz):setpoint(s.cmd))*100))};
  }
  if(m==='cal'){
   const n=STEPS[H.stage][0];
   if(H.amp){const t=s.t-H.at;return t<2.5?{big:'OPoK',small:'',right:'OSOP'}:t<5?{big:'CLoK',small:'',right:'OSCL'}:{big:'OK',small:'',right:'booSt'}}
   return {big:n==='booSt'?String(Math.max(0,Math.ceil(BOOST-(s.t-H.at)))):x,small:'',right:n};
  }
  if(m==='end')return {big:x,small:'',right:'END'};
  if(m==='err')return {big:H.code,small:'',right:'STEP'+(H.stage+1)};
  if(m==='zero'||m==='span')return {big:x,small:'',right:m.toUpperCase()};
  if(m==='grp')return {big:'P'+H.g,small:'',right:'CONFI'};
  const p=P(),v=m==='edit'?H.arm?'StArt':H.draft:eff(p[0]);
  return {big:txt(p,v),small:p[0],right:p[1],blink:m==='edit'};
 }
 E.screenText=()=>{const v=view();return [v.big,v.small,v.right].filter(Boolean).join(' ')};
 E.crumb=()=>{const H=E.H,m=H.mode;if(m==='run')return 'RUN · '+H.sub;if(m==='cal')return 'Настройка · '+STEPS[H.stage][0];if(m==='end'||m==='err')return 'Настройка · '+view().right;if(m==='zero'||m==='span')return '02 INIM › '+m.toUpperCase();if(m==='grp')return 'CONFI › P'+H.g;return 'CONFI › P'+H.g+' › '+P()[0]+(m==='edit'?' › правка':'')};
 E.guidance=()=>{
  const H=E.H,m=H.mode;
  if(H.message)return H.message;
  if(m==='cal')return STEPS[H.stage][0]==='booSt'?(H.amp?'Идёт настройка усилителя.':'Отсчёт 10 с. Усилителя нет — ждите или нажмите ▼. ▲ — настроить усилитель.'):'Идёт настройка, клапан ходит до упоров. A/M не нажимайте: прервёт.';
  if(m==='end')return 'Настройка закончена. A/M — вернуться в рабочий режим.';
  if(m==='err')return 'Ошибка настройки. A/M — выйти.';
  if(m==='zero')return '▲ / ▼ — положение нуля. A/M — принять.';
  if(m==='span')return '▲ / ▼ — конец хода. A/M — принять и запустить STEP1–STEP5.';
  if(m==='run')return H.sub==='A'?'A — автоматический режим. A/M — режимы M и SENS. A/M 3 с — меню.':(H.sub==='M'?'M — ручной режим. ':'SENS — угол рычага. ')+'▲ / ▼ двигают клапан. A/M — следующий режим.';
  if(m==='grp')return 'A/M — следующая группа. ▲ — войти в P'+H.g+'. A/M 3 с — выйти.';
  if(m==='par')return '▲ / ▼ — параметр. A/M — изменить. A/M 3 с — сохранить и выйти.';
  return isRun(P())?'▲ 3 с — StArt. A/M — выйти без запуска.':'▲ / ▼ — значение. A/M — принять.';
 };
const keys=['am','down','up'];
 E.face=`<svg class="mxFace" font-family="Arial,sans-serif" viewBox="185 21 861 572" xmlns="http://www.w3.org/2000/svg" aria-label="Лицевая панель Maxonic">
<defs>
${grad('metal','37393b dcd5c7 858582 555558 f3eee1 686967','d')}
${grad('steel','747576 f5f3ed b5b2a7 737371 c3c4be','y')}
${grad('body','383a3f 26272b 1c1e21 242528 303135','d')}
${grad('lip','87888b 27292c 07080a 404246','y')}
${grad('bezel','545659 17191b 0b0c0e 292a2d','d')}
${grad('glass','667971 9aaa99 aab6a5 94a493','y')}
${grad('green','204c35 7fca95 58a575 398654 204635')}
${grad('ivory','aaa89f fffdf3 e6e3d8 85847f')}
<radialGradient id="mx-cap" cx=".35" cy=".24" r=".8"><stop stop-color="#48494e"/><stop offset=".46" stop-color="#303135"/><stop offset=".84" stop-color="#232427"/><stop offset="1" stop-color="#101113"/></radialGradient>
<filter id="mx-grain"><feTurbulence baseFrequency=".67" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
<filter id="mx-shade" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="1" dy="6" stdDeviation="5" flood-opacity=".75"/></filter>
<clipPath id="mx-outline"><use href="#mx-plate"/></clipPath><path id="mx-plate" d="M197 45L218 24H977L1024 70V535L976 580H218L193 555V490H257V301H193V249H263V75H193V45Z"/>
</defs>
<g filter="url(#mx-shade)">
${rect(23,23,1054,574,32,'metal')+rect(27,27,1046,566,30,'#525357')+rect(34,34,1032,552,22,'metal')+rect(39,39,1022,542,19,'#17191b')+rect(48,48,1004,524,17,'#0a0c0e')}
</g>
${[[59,59],[1041,59],[59,561],[1041,561]].map(([x,y])=>dot(x,y,19,'steel')+dot(x,y,15,'lip')+dot(x,y,11,'#090b0e')).join('')}
${rect(89,61,915,488,14,'#103a2d')+rect(148,64,16,480,3,'green')+rect(92,185,69,105,6,'green')}
${range(3,i=>dot(110,204+i*32,12,'#275139')+dot(110,204+i*32,8,'#16291e'))}
${screw(72,152,29)+screw(72,468,-8)+screw(1037,272,18)}
${wire('M197 518 Q95 539 237 543 H645','#d6a52a',10)}
<rect x="99" y="62" width="57" height="101" rx="14" fill="#121918"/><use href="#mx-plate" y="9" fill="#08090b" filter="url(#mx-shade)"/>
<use href="#mx-plate" fill="url(#mx-body)" stroke="url(#mx-lip)" stroke-width="4"/>
<use href="#mx-plate" clip-path="url(#mx-outline)" filter="url(#mx-grain)" opacity=".085"/>
${screw(276,46,16)}
${plug(243,96,'rwt y')+plug(243,204,'tw')+plug(942,122,'rwtb',-1)}
${['#373337','#e9b52d','#248e7e','#eeeef2','#c32936'].map((c,i)=>wire('M235 '+(164-i*17)+' C174 '+(164-i*17)+' '+(95+i*7)+' '+(180-i*16)+' '+(112+i*7)+' '+(125-i*14),c,12)).join('')}
${wire('M236 221 C154 222 62 227 131 166','#e6e5e0',12)+wire('M236 204 C151 209 87 213 143 170','#168576',12)}
${['#292b2d','#137e74','#eeeef1','#c6323a'].map((c,i)=>wire('M949 '+(173-i*17)+' Q991 '+(161-i*14)+' 1029 153',c,11)).join('')}
${dot(352,259,40,'lip')+dot(352,259,37,'#090a0b')+dot(354,278,16,'#16171a')+dot(354,278,10,'#060607')}
${wire('M40 305 C97 310 127 324 204 324','#e6e4df',26)+wire('M40 339 C97 344 127 361 204 361','#e6e4df',26)+wire('M40 366 Q125 527 205 472','#e8b82e',15)}
${[324,361,472].map(y=>rect(174,y-12,31,24,5,'#c4382e')).join('')}
<rect x="33" y="282" width="23" height="109" rx="9" fill="url(#mx-lip)"/><g filter="url(#mx-shade)">${rect(193,301,59,194,5,'green')+range(5,i=>`<g part="terminal-${i+1}" transform="translate(221 ${324+i*37})">${rect(-22,-18,42,36,2,'#76b68c')+dot(0,0,14,'#255539')+dot(0,0,11,'steel')}<path d="M-10 0H10" stroke="#48483c" stroke-width="4" transform="rotate(${i*35-35})"/></g>`)}</g>
<g fill="#e1e1dc" font-size="21" font-weight="600"><text x="303" y="350">4~20mA Input</text><text x="303" y="425">Digital Input</text><text x="265" y="331">+</text><text x="265" y="368">−</text></g>
<path d="M265 398h13v6l14 20M265 435h13v-6M265 472h13v14m-11 0h22m-18 5h14m-10 5h6" fill="none" stroke="#dfdfda" stroke-width="2.6"/>
<g fill="#e13c31" font-weight="1000"><text x="524" y="69" font-size="46" textLength="213" lengthAdjust="spacingAndGlyphs" letter-spacing="-2">Maxonic</text><text x="748" y="67" font-size="28">万讯</text></g>
<g filter="url(#mx-shade)">${rect(503,75,336,222,10,'lip')+rect(506,78,330,214,8,'bezel')+rect(520,94,302,181,4,'#0d0f11')}
<path d="M520 94l15 15v153l-15 15Z" fill="#47494b"/><path d="M520 277l15-15h272l15 15Z" fill="#393b3e"/>
${rect(535,109,272,153,2,'glass')}
<g class="mxLcd" part="lcd"></g>
<path d="M535 109H807L535 210Z" fill="#fff" opacity=".055"/>
<rect x="535" y="109" width="272" height="153" fill="none" stroke="#1117" stroke-width="4"/></g>
${range(3,i=>`<g class="mxKey" part="${keys[i]}" aria-label="${['A/M','Уменьшить','Увеличить'][i]}" transform="translate(${564+107*i} 403)">
<rect x="-52" y="-62" width="104" height="164" fill="transparent"/>
<circle class="rim" r="41" fill="url(#mx-metal)"/>${dot(0,0,40,'#08090b')}<g class="cap">${dot(-1,-2,36,'cap')}</g>
${i===0?'<text y="94" text-anchor="middle" fill="#ecece9" font-size="39" font-weight="bold">A/M</text>':'<path fill="#ecece9" d="'+(i===1?'M-18 65h36L0 94Z':'M-18 94h36L0 65Z')+'"/>'}</g>`)}
</svg><div class="mxKeys"><button data-key="M" aria-label="A/M"></button><button data-key="D" aria-label="Вниз"></button><button data-key="U" aria-label="Вверх"></button></div>`;
 const map={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg',P:'abefg',C:'adef',S:'acdfg',E:'adefg',A:'abcefg',U:'bcdef',L:'def','-':'g',' ':''};
const paths=['M5 4H31','M33 7V33','M33 41V67','M5 70H31','M3 41V67','M3 7V33','M5 37H31'];
function line(s,y,h,n){
let out='',k=0;
for(const c of String(s).toUpperCase().slice(0,24)){
if(c==='.'&&k){out+=dot(k*48-6,70,3.8,'#243731');continue}
out+='<g transform="translate('+k*48+' 0)">';
if(Object.hasOwn(map,c))out+=range(7,i=>'<path d="'+paths[i]+'" stroke="#20332d" stroke-width="6.8" stroke-linecap="round" opacity="'+(map[c].includes('abcdefg'[i]) ? .91 : (c===' ' ? 0 : .048))+'"/>');
else out+='<text x="18" y="70" text-anchor="middle" font-size="87" font-family="monospace" fill="#253730" textLength="39" lengthAdjust="spacingAndGlyphs">&#'+c.codePointAt(0)+';</text>';
out+='</g>';k++
}
let sx=244/(48*Math.max(n,k)-10);
return '<g transform="translate('+(671-sx*(k*48-10)/2)+' '+y+') scale('+sx+' '+h/74+')">'+out+'</g>'
}

 E.drawFace=box=>{
   const v=view(), lcd=box.querySelector('.mxLcd');
   const str=[v.big,v.small,v.right].join('|');
   if(lcd.dataset.value!==str){
     lcd.dataset.value=str;
     const lower=v.small.padEnd(Math.max(v.small.length,8-v.right.length),' ')+v.right;
     lcd.innerHTML='<g>'+line(v.big,123,74,5)+'</g><g>'+line(lower,210,41,8)+'</g>';
     lcd.setAttribute('aria-label',E.screenText());
   }
   lcd.lastElementChild.classList.toggle('blink',!!v.blink);// мигает имя параметра
 };
 E.about='<p>Maxonic — смарт-позиционер с кнопками A/M, ▼, ▲ и ЖК. Крупная строка — положение или значение, малая — режим и задание или номер и имя параметра.</p><p>Кнопки и меню — по РЭ производителя на серию MVP3500 (V202506, п. 5.1–6.2). Короткое A/M: режимы A, M, SENS. A/M 3 с: меню P1–P5 и выход с сохранением. ▲ и ▼ листают параметры и значения. INIA, INIM и PRST запускает удержание ▲ 3 с. Минута без нажатий — выход без сохранения.</p><p>09 SDIR: rISE — 4 мА = 0 %, 20 мА = 100 %; FALL — наоборот. На видео с объекта «Инверсия максоник» после FALL → rISE задание сменилось с 0 на 100 %.</p><p>Калибровка: STEP1, STEP2, отсчёт booSt 10 с, STEP3–STEP5, END, затем A/M. Ошибки rErr и UPdn — по п. 5.6.</p><p>Учебные допущения: длительность шагов и движение клапана в STEP1–STEP5, угол в SENS. Точки характеристики 15–35, меню диагностики и настройки модулей на ход не влияют или не показаны. Модель на вашем приборе может отличаться: сверьте шильдик. Не заменяет РЭ производителя.</p>';
 return E;
}

/* ───────────── Общий монтаж панели ───────────── */
function put2(el,v){v=String(v??'');if(el.textContent!==v)el.textContent=v}
function resetRig(mA){
 if(typeof initial!=='function')return;
 s=initial();s.cmd=mA;s.paused=false;
 const f=document.getElementById('fault');if(f)f.value='ok';
 const d=document.getElementById('drive');if(d)d.value=mA;
 const sl=document.getElementById('slow');if(sl)sl.setAttribute('aria-pressed','false');
}
const makers={ts800:TS800,samson:SAMSON,maxonic:MAXONIC};
function mount(dev){
 const E=makers[dev]();api.active=E;
 const old=document.querySelector('#hmi .case'),box=document.createElement('div');
 box.className='case '+E.cls;box.innerHTML=E.face;old.replaceWith(box);E.box=box;
 const lid=document.getElementById('lidBar');if(lid)lid.hidden=true;// крышка со схемой есть только у ASD-5000
 const sel=document.getElementById('mission');sel.replaceChildren(...E.jobs.map(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o}));
 // Своя операция (u:…) начинается со свободного режима.
 const begin=job=>{E.task=job;E.start(String(job).startsWith('u:')?'free':job);E.keep();sel.value=job;const ol=document.getElementById('log');if(ol)ol.replaceChildren();root.Tutor?.start(job);E.draw()};
 E.begin=begin;
 sel.onchange=()=>begin(sel.value);document.getElementById('restart').onclick=()=>begin(E.task||E.H.job);
 for(const [i,k] of [['safe','safe'],['link','offline'],['hint','tips']])document.getElementById(i).onclick=()=>{E.H.message='';E.H[k]=!E.H[k];root.Tutor?.update();E.draw()};
 E.draw=()=>{
  const H=E.H;
  document.getElementById('stemBar').firstChild.style.width=(s.x*100)+'%';
  put('travel',E.outMA?'OUT '+num(E.outMA(),2)+' мА':'');
  put('crumb',E.crumb());put('score','Ошибок '+H.errors);
  put('guide',E.hint());document.getElementById('guide').style.color=H.message||root.Tutor?.action?.()?.back?'var(--wire)':'var(--ink)';
  press(document.getElementById('link'),H.offline);put('link',H.offline?'HART отключён':'Отключить HART');
  press(document.getElementById('safe'),H.safe);put('safe',H.safe?'Ход разрешён':'Разрешить ход');press(document.getElementById('hint'),H.tips);
  E.drawFace(box);root.Tutor?.update();
 };
 wireKeys(E,box);
 begin('free');
 return E;
}
function wireKeys(E,box){
 let pressed=null,timer,down=0,held=false;
 const bar=document.getElementById('held');
 const clear=()=>{clearTimeout(timer);if(pressed)pressed.classList.remove('down');pressed=null;held=false;bar.style.width='0';E.up?.()};
 for(const b of box.querySelectorAll('[data-key]')){
  const k=b.dataset.key;
  b.oncontextmenu=e=>e.preventDefault();
  b.onpointerdown=e=>{
   if(e.button||pressed)return;
   try{b.setPointerCapture(e.pointerId)}catch{}
   pressed=b;down=performance.now();b.classList.add('down');held=false;
   E.down?.(k);if(E.H.arm)E.draw();
   const h=E.hold(k);
   if(h){const track=()=>{if(pressed!==b)return;const r=cl((performance.now()-down)/h.ms);bar.style.width=100*r+'%';if(r===1){held=true;E.press(h.code);E.draw()}else timer=setTimeout(track,25)};track()}
   else if(E.repeat(k))timer=setTimeout(function rep(){if(pressed!==b)return;held=true;for(let j=performance.now()-down>2000&&E.fast?.(k)||1;j--;)E.press(k);E.draw();timer=setTimeout(rep,95)},450);
  };
  b.onpointerup=()=>{if(pressed!==b)return;const act=!held;clear();if(act)E.press(k);E.draw()};
  b.onlostpointercapture=b.onpointercancel=()=>{if(pressed===b)clear()};
  b.onclick=e=>{if(!e.detail){E.press(k);E.draw()}};
 }
 addEventListener('blur',clear);
}
const api={active:null,art:Art,mount,wireKeys,lidView,makers,models:{ts800:'TS800',samson:'3730-3',maxonic:'Maxonic'}};
if(typeof module==='object'&&module.exports)module.exports=api;
root.Positioners=api;
})(globalThis);
