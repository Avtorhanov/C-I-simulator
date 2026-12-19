window.makeSection=function(svg,tag){
  if(tag==='esd')return makeEsdSection(svg);
  const rot=tag===true||tag==='xzv';
  const coil=(x,y,n,w,h)=>'M'+x+' '+y+' '+Array.from({length:n},()=>`l${w/4} ${-h} ${w/2} ${2*h} ${w/4} ${-h}`).join(' ');
  const caption=(x,y,t,points,align='start')=>`<g class="label"><path d="M${points}" stroke="#597187" stroke-width="1.6" fill="none"/><text x="${x}" y="${y}" text-anchor="${align}">${t}</text></g>`;
  const flange=(x,y,h)=>`<g transform="translate(${x},${y})"><rect y="${-h}" width="28" height="${h*2}" rx="4" fill="url(#steel)"/><path d="M14 ${-h}v${2*h}"/>${[-1,1].map(s=>`<rect x="-6" y="${(h-10)*s-4}" width="40" height="8" fill="#627991" rx="2"/>`).join('')}</g>`;
  svg.innerHTML=`<defs>
    <linearGradient id="steel" x2="0" y2="1"><stop stop-color="#788fa6"/><stop offset=".25" stop-color="#f8fcff"/><stop offset=".63" stop-color="#bccbd7"/><stop offset="1" stop-color="#75899d"/></linearGradient>
    <linearGradient id="paint" x2="0" y2="1"><stop stop-color="#458be3"/><stop offset="1" stop-color="#124386"/></linearGradient>
    <pattern id="slice" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><rect width="7" height="7" fill="#d9e3ed"/><path d="M0 0V7" stroke="#92a8bf" stroke-width="2"/></pattern>
    </defs><g stroke="#284861" stroke-width="2" stroke-linejoin="round" fill="url(#steel)">
    ${rot?`
    <path d="M35 285h570v128H35z" fill="url(#slice)"/>
    ${flange(193,349,86)}${flange(419,349,86)}
    <path d="M35 294H605V404H35" fill="#d0eeef"/>
    <path d="M272 289v-62h96v62M261 226h118v-15H261z"/>
    <rect x="310" y="146" width="20" height="147"/>
    <path d="M48 91h206v110H48zM250 80H390V210H250zM390 105H588V187H390z" fill="url(#paint)"/>
    <path d="M61 102H244V190H61zM398 115H576V177H398zM257 89h125v112H257z" fill="#eff5fa"/>
    <rect id="cell" x="62" y="103" width="60" height="86" fill="#64c8f2" stroke="none"/>
    <g id="piston"><rect x="124" y="139" width="330" height="14"/><rect x="114" y="104" width="20" height="84" rx="3"/><rect x="449" y="117" width="9" height="58"/></g>
    <path id="coil" fill="none" stroke="#b8770a" stroke-width="5"/>
    <g id="fork"><path d="M309 191v-82a11 11 0 0 1 22 0v82z" fill="#f2bc53"/><path d="M320 109V164" stroke="#65461d" stroke-width="7" stroke-linecap="round"/></g>
    <circle cx="320" cy="188" r="10"/><circle id="pin" cy="146" r="7" fill="#50657b"/>
    <rect x="258" y="21" width="124" height="52" rx="9" fill="#21446b"/><path d="M311 73v7h18v-7"/>
    <g stroke="none" text-anchor="middle" font-size="17" font-weight="700" fill="#fff"><text x="290" y="44">ZSC</text><text x="350" y="44">ZSO</text><rect id="zsc" x="270" y="53" width="40" height="9" rx="4"/><rect id="zso" x="330" y="53" width="40" height="9" rx="4"/></g>
    <path d="M16 146H61" stroke="#287cb2" stroke-width="6"/>
    ${caption(50,49,'Поршень','116 58V89L138 122')}
    ${caption(587,54,'Пружина','521 63V103','end')}
    ${caption(51,253,'Кулиса','130 248H202L308 192')}
    ${caption(584,253,'Вал','535 247H420L331 244','end')}
    ${caption(38,458,'Диск · вид сверху','193 453H243L298 374')}
    `:`
    <path d="M209 162V311H431V162h-23v128H232V162Z" fill="url(#paint)"/>
    <rect x="184" y="37" width="272" height="135" rx="40" fill="url(#paint)"/>
    <rect x="198" y="49" width="244" height="109" rx="30" fill="#f5f8fc"/>
    <rect id="cell" x="207" y="110" width="226" height="44" rx="12" fill="#64c8f2" stroke="none"/>
    <path d="M170 112h28v12h-28zM442 112h28v12h-28z" fill="#1e6ccc"/>
    ${[257,320,383].map(x=>`<path class="spring" d="${coil(0,0,4,16,15)}" stroke="#596c81" stroke-width="4" fill="none" data-x="${x}"/>`).join('')}
    <rect x="458" y="196" width="130" height="78" rx="10" fill="#243d52"/><rect x="468" y="207" width="110" height="36" rx="5" fill="#daeae6"/>
    <text id="ma" x="523" y="232" stroke="none" font-weight="700" font-size="20" text-anchor="middle" fill="#154343"></text>
    <path d="M526 196V146H430" stroke="#2579be" fill="none" stroke-width="6"/>
    <path d="M40 339H228Q253 299 283 299H357Q403 306 413 339H600V418H415Q389 456 320 456T225 418H40" fill="url(#slice)"/>
    ${flange(150,379,60)}${flange(462,379,60)}
    <path d="M40 352H232Q265 314 311 314H332Q378 314 414 352H600V404H412Q383 442 320 442T226 404H40" fill="#ceefef"/>
    <path d="M229 352H251V375H294V386H239V363H221ZM346 375H400V394H421V404H389V386H346Z" fill="url(#slice)"/>
    <path d="M298 322V280H342V322" fill="url(#steel)"/>
    <g id="rod">
      <rect x="313" y="127" width="14" height="241"/><rect x="288" y="235" width="64" height="21" rx="4"/>
      <path d="M288 240H240L226 246L240 251H288" fill="#f8b334"/>
      <path d="M313 346L286 363V375H354V363L327 346Z" fill="#e1a237"/>
      <rect x="205" y="127" width="230" height="10" rx="4" fill="#193546"/>
      <rect x="226" y="115" width="188" height="12" rx="5"/>
    </g>
    <path id="arm" fill="none" stroke="#96702d" stroke-width="6"/>
    <path d="M199 201H225M210 216H225M210 231H225M199 246H225" stroke="#fff"/>
    ${caption(24,68,'Пружины','133 63H153L240 81')}
    ${caption(24,155,'Мембрана','141 147L196 119')}
    ${caption(23,222,'Ход, мм','103 218H173')}
    <text x="188" y="206" text-anchor="end">30</text><text x="188" y="251" text-anchor="end">0</text>
    ${caption(622,91,'Позиционер','558 99V193','end')}
    ${caption(40,311,'Плунжер','130 305H169L286 355')}
    `}</g>
    <path id="flow" d="${rot?'M41 320H599 M41 378H599':'M44 380H202Q220 380 220 399H287Q320 399 320 377V367H388V375H596'}" fill="none" stroke="#008779" stroke-width="5" stroke-dasharray="14 12"/>
    ${rot?'<g id="disc" stroke="#294253" stroke-width="2"><rect x="312" y="294" width="16" height="110" rx="7" fill="#ffb331"/><circle cx="320" cy="349" r="11" fill="url(#steel)"/></g>':''}`;
  const get=id=>svg.querySelector('#'+id),set=(id,k,v)=>get(id).setAttribute(k,v);
  return function(s,o,labels){
    svg.classList.toggle('bare',!labels);
    set('cell','opacity',.12+.85*Math.min(1,s.p/(rot?5:2)));
    set('flow','opacity',Math.min(1,o.fraction*5));
    set('flow','stroke-dashoffset',-s.t*65);
    if(rot){
      const dx=84*s.x-42;
      set('piston','transform',`translate(${dx} 0)`);set('cell','width',52+dx);
      set('coil','d',coil(458+dx,146,7,(117-dx)/7,23));
      set('pin','cx',320+dx);set('fork','transform',`rotate(${o.value-45} 320 188)`);
      set('disc','transform',`rotate(${o.value} 320 349)`);
      for(const id of ['zsc','zso'])set(id,'fill',(id==='zsc'?o.shut:o.open)?'#4af7c4':'#687f97');
    }else{
      const dy=-45*s.x;
      const gap=375+dy/2;
      set('flow','d',`M44 380H202Q220 380 220 399H287Q320 399 320 382V${gap}H376H598`);
      set('rod','transform',`translate(0 ${dy})`);
      set('cell','y',133+dy);set('cell','height',22-dy);
      svg.querySelectorAll('.spring').forEach(el=>el.setAttribute('transform',`translate(${el.dataset.x} 50) rotate(90) scale(${(65+dy)/64} 1)`));
      set('arm','d',`M347 ${245+dy}L458 232`);
      get('ma').textContent=String(s.fault==='loop'?0:s.input).replace('.',',')+' мА';
    }
  };
};

// 31-XZV-700: разрез привода шестерня-рейка, цепочка воздуха и шар крана (вид сверху).
function makeEsdSection(svg){
  const coil=(x,y,n,w,h)=>'M'+x+' '+y+' '+Array.from({length:n},()=>`l${w/4} ${-h} ${w/2} ${2*h} ${w/4} ${-h}`).join(' ');
  const cap=(x,y,t,pts,al='start')=>`<g class="label"><path d="M${pts}" stroke="#597187" stroke-width="1.6" fill="none"/><text x="${x}" y="${y}" text-anchor="${al}">${t}</text></g>`;
  const box=(id,x,y,w,h,t)=>`<g><rect id="${id}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="#64c8f2" fill-opacity=".1"/><text x="${x+w/2}" y="${y+h/2+6}" text-anchor="middle" style="font-size:16px">${t}</text></g>`;
  svg.innerHTML=`<defs>
    <linearGradient id="esteel" x2="0" y2="1"><stop stop-color="#788fa6"/><stop offset=".25" stop-color="#f8fcff"/><stop offset=".63" stop-color="#bccbd7"/><stop offset="1" stop-color="#75899d"/></linearGradient>
    <linearGradient id="epaint" x2="0" y2="1"><stop stop-color="#458be3"/><stop offset="1" stop-color="#124386"/></linearGradient>
    <pattern id="eslice" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><rect width="7" height="7" fill="#d9e3ed"/><path d="M0 0V7" stroke="#92a8bf" stroke-width="2"/></pattern>
    </defs><g stroke="#284861" stroke-width="2" stroke-linejoin="round" fill="url(#esteel)">
    <rect x="40" y="64" width="132" height="92" rx="14" fill="url(#epaint)"/><rect x="468" y="64" width="132" height="92" rx="14" fill="url(#epaint)"/>
    <rect x="168" y="58" width="304" height="104" rx="10"/>
    <rect x="52" y="74" width="536" height="72" rx="6" fill="#eff5fa"/>
    <rect id="cell" x="250" y="75" width="140" height="70" fill="#64c8f2" stroke="none"/>
    <path id="sl" fill="none" stroke="#b8770a" stroke-width="5"/><path id="sr" fill="none" stroke="#b8770a" stroke-width="5"/>
    <g id="pl"><rect x="232" y="76" width="18" height="68" rx="3"/><rect x="250" y="80" width="150" height="10" fill="#9fb2c4"/></g>
    <g id="pr"><rect x="390" y="76" width="18" height="68" rx="3"/><rect x="240" y="130" width="150" height="10" fill="#9fb2c4"/></g>
    <g id="pin"><circle cx="320" cy="110" r="22" fill="#d2dde8"/><path d="M320 110V90" stroke="#c3312a" stroke-width="4"/></g>
    <rect x="312" y="18" width="16" height="42"/>
    <rect x="270" y="0" width="100" height="28" rx="6" fill="#1b2733"/>
    <circle id="n0" cx="292" cy="14" r="6"/><circle id="n1" cx="320" cy="14" r="6"/><circle id="n2" cx="348" cy="14" r="6"/>
    <path d="M30 262H600" stroke="#9fb2c4" stroke-width="3" fill="none"/>
    <path id="lSup" d="M30 262H96" stroke="#287cb2" stroke-width="6" fill="none"/>
    <path id="lPos" d="M150 262V226H420" stroke="#287cb2" stroke-width="5" fill="none"/>
    <path id="lMid" d="M560 248V302H430" stroke="#287cb2" stroke-width="5" fill="none"/>
    <path id="lSig" d="M320 302H240V294" stroke="#287cb2" stroke-width="5" fill="none"/>
    <path id="lAct" d="M210 248V162" stroke="#287cb2" stroke-width="7" fill="none"/>
    ${box('bFr',40,242,70,40,'ФР')}${box('bPos',420,204,140,44,'Позиционер')}${box('bSr',480,280,110,44,'SOV РСУ')}${box('bSp',320,280,110,44,'SOV ПАЗ')}${box('bBo',160,248,110,46,'Бустер')}
    <circle cx="150" cy="262" r="5" fill="#284861"/>
    <path d="M30 362H610V418H30Z" fill="url(#eslice)"/>
    <path d="M30 370H610V410H30" fill="#ceefef"/>
    <circle cx="320" cy="390" r="64" fill="url(#esteel)"/>
    <g id="ball"><circle cx="320" cy="390" r="44" fill="#e8eef4"/><rect x="276" y="374" width="88" height="32" fill="#ceefef" stroke="#284861"/></g>
    <path d="M320 326V306" stroke-width="10" stroke="#284861"/>
    ${cap(16,40,'Пружины','40 46L80 74')}
    ${cap(624,40,'Поршень','560 46L404 80','end')}
    ${cap(394,38,'БКВ','374 30L368 18')}
    ${cap(28,468,'Шар · вид сверху','150 462L280 402')}
    ${cap(624,468,'Этан','560 462L520 410','end')}
    </g>
    <path id="flow" d="M34 390H606" fill="none" stroke="#008779" stroke-width="5" stroke-dasharray="14 12"/>`;
  const get=id=>svg.querySelector('#'+id),set=(id,k,v)=>get(id).setAttribute(k,v);
  const tint=(id,p,attr)=>set(id,attr,attr==='stroke-opacity'?.2+.8*Math.min(1,p/4.5):.08+.7*Math.min(1,p/5));
  return function(s,o,labels){
    svg.classList.toggle('bare',!labels);
    const r=o.o,d=56*o.fraction;
    set('pl','transform',`translate(${-d} 0)`);set('pr','transform',`translate(${d} 0)`);
    set('cell','x',250-d);set('cell','width',140+2*d);set('cell','opacity',.12+.85*Math.min(1,r.pAct/5));
    set('sl','d',coil(54,110,7,(178-d)/7,26));set('sr','d',coil(408+d,110,7,(178-d)/7,26));
    set('pin','transform',`rotate(${-o.value} 320 110)`);
    set('ball','transform',`rotate(${90-o.value} 320 390)`);
    r.sensors.forEach((x,i)=>set('n'+i,'fill',x.fault?'#ff6f61':x.damped?'#4af7c4':'#687f97'));
    tint('lSup',r.pSup,'stroke-opacity');tint('lPos',r.pPos,'stroke-opacity');tint('lMid',r.pMid,'stroke-opacity');
    tint('lSig',r.pSig,'stroke-opacity');tint('lAct',r.pAct,'stroke-opacity');
    tint('bFr',r.pSup,'fill-opacity');tint('bPos',r.pPos,'fill-opacity');tint('bSr',r.pMid,'fill-opacity');tint('bSp',r.pSig,'fill-opacity');tint('bBo',r.pAct,'fill-opacity');
    set('flow','opacity',Math.min(1,r.flowRel*5));set('flow','stroke-dashoffset',-s.t*65);
  };
}
