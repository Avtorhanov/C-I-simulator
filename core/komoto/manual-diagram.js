// Схема клапана с ручным дублёром: ФР, позиционер, мембранный привод, упор штурвала, БКВ, плунжер. Масштаб условный.
window.drawManual=(()=>{
 const f=(n,d=1)=>n.toFixed(d).replace('.',','),air=p=>`color-mix(in srgb,var(--fluid) ${Math.round(12+Math.min(1,p/5)*72)}%,var(--panel))`;
 const box=(x,y,w,h,r=6,c='var(--chip)')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="var(--muted)" stroke-width="1.5"/>`;
 const line=(d,c,w=5)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
 const text=(x,y,t,a='start',c='')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${t}</text>`;
 return (svg,s,o)=>{
  const y=-34*s.x,w=34*(1-s.wheel),lip=s.lift?70-34*s.x:70+w,turn=1.9*s.set,dash=q=>Math.abs(q)>.03?` stroke-dasharray="7 6" stroke-dashoffset="${(-s.t*40*Math.sign(q))%13}"`:'';
  const X=310,flow=(d,q)=>`<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="1.6"${dash(q)} opacity="${Math.abs(q)>.03?.9:0}"/>`;
  svg.classList.add('manual');svg.setAttribute('viewBox','-14 -46 484 440');
  svg.innerHTML=
   // Трубки
   line('M0 250H18',air(s.fault==='air'?0:8))+line('M18 250H34',air(s.fault==='air'||o.closed?0:8))+`<path d="M8 241V259L28 241V259Z" fill="${o.closed?'var(--wire)':'var(--ink)'}"/>${text(-10,279,o.closed?'закрыт':'','start','dimT')}`+line('M84 250H128',air(s.pSup))+line('M188 232H214V150H252',air(s.p))+flow('M84 250H128',Math.max(0,o.o.qPos))+flow('M188 232H214V150H252',o.o.qPos)
   // ФР
   +box(34,226,50,48)+`<g transform="translate(59 ${190+turn})">${line('M0 0V36','var(--muted)',4)}<rect x="-15" y="-9" width="30" height="10" rx="3" fill="var(--ink)"/></g>`+text(59,293,'ФР','middle')+text(59,309,f(s.pSup,2)+' бар','middle','dimT')
   // Позиционер
   +box(128,214,60,54)+`<rect x="135" y="221" width="46" height="21" rx="3" fill="#a9b89c"/><text x="158" y="236" text-anchor="middle" style="fill:#151c14">${s.screen?f(100*s.x,0)+' %':'—'}</text>`+text(158,287,'Позиционер','middle')+text(158,303,f(s.fault==='loop'?0:s.input)+' мА','middle','dimT')
   // Привод: корпус, камера, мембрана, пружины
   +box(252,92,116,78,22)+`<path d="M256 ${142+y*.9}H364V150Q364 166 346 166H274Q256 166 256 150Z" fill="${air(s.p)}"/>`+line(`M254 134Q262 ${142+y*.9} 274 ${142+y*.9}H346Q358 ${142+y*.9} 366 134`,'var(--wire)',4)
   +[278,342].map(x=>{let d='M'+x+' 96';const n=8,h=(142+y*.9-96)/n;for(let i=1;i<=n;i++)d+=`L${x+(i%2?9:-9)} ${96+h*(i-.5)}`;return line(d+`L${x} ${142+y*.9}`,'var(--muted)',2)}).join('')
   // Шток с буртиком, обойма штурвала
   +line(`M${X} ${64+y}V${278+y}`,'var(--ink)',5)+`<rect x="${X-10}" y="${62+y}" width="20" height="5" rx="1.5" fill="var(--ink)"/>`
   +line(`M${X-7} ${lip}H${X-16}V${27+w}H${X+16}V${lip}H${X+7}`,o.held?'var(--wire)':'var(--muted)',4)+line(`M${X} ${27+w}V${14+w}`,'var(--muted)',6)+`<rect x="${X-42}" y="${6+w}" width="84" height="9" rx="4.500" fill="#0756ba" stroke="var(--ink)"/>`
   // Клапан: корпус, седло, плунжер
   +line('M216 318H272V300M404 318H348V300','var(--muted)',4)+line('M216 356H290V340H272M404 356H348M330 340H348V356','var(--muted)',4)
   +(s.x>.005?`<path d="M220 337H300V322H400" fill="none" stroke="var(--fluid)" stroke-width="${2+5*s.x}" stroke-dasharray="9 8" stroke-dashoffset="${(-s.t*46)%17}"/>`:'')
   +`<path d="M${X-16} ${330+y}H${X+16}L${X+9} ${342+y}H${X-9}Z" fill="var(--ink)" transform="translate(0 4)"/>`+line(`M${X} ${270+y}V${332+y}`,'var(--ink)',5)
   +text(376,120,f(s.p,2)+' бар')+text(376,206,'Ход '+f(100*s.x,0)+' %')+(s.wheel<.995?text(362,20+w*.3,'Дублёр '+Math.round(100*s.wheel)+' %'):'')
   // БКВ на тяге от штока
   +line(`M${X} ${238+y}H352`,'var(--muted)',3)+box(352,222,62,34)+`<text x="383" y="236" text-anchor="middle">БКВ</text><text x="383" y="250" text-anchor="middle" class="dimT">${o.bkv.shut?'ЗАКР':o.bkv.open?'ОТКР':'ход'}</text>`;
 };
})();
