// Схема: вид сверху на кулачок каждого датчика, контакт или ток, клеммы. SVG 400 × 316.
(root=>{
 const B=SwitchBox,rad=Math.PI/180,f=x=>x.toFixed(1),ru=(x,n=1)=>x.toFixed(n).replace('.',',');
 const line=(d,c,w=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>',text=(x,y,t,a='start',c='')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'"'+(c?' class="'+c+'"':'')+'>'+t+'</text>';
 function wheel(s,k,x,y,scale,color){
  let d='';for(let i=0;i<=90;i++){const a=i*4,r=B.radius(s,k,s.shaft-a)*scale;d+=(i?'L':'M')+f(x+r*Math.cos(a*rad))+' '+f(y-r*Math.sin(a*rad))}
  const c=Math.cos(s.shaft*rad),q=Math.sin(s.shaft*rad);
  return '<path d="'+d+'Z" fill="'+color+'" stroke="var(--metal-ink)"/><circle cx="'+x+'" cy="'+y+'" r="7" fill="var(--steel)" stroke="var(--metal-ink)"/>'+line('M'+f(x-7*c)+' '+f(y+7*q)+'L'+f(x+7*c)+' '+f(y-7*q),'var(--ink)',2);
 }
 const term=(x,y,n)=>'<rect x="'+x+'" y="'+(y-9)+'" width="22" height="18" rx="3" fill="var(--chip)" stroke="var(--line)"/>'+text(x+11,y+4,n,'middle');
 function namur(s,o){
  return o.ch.map((c,k)=>{
   const y=40+k*100,x=58,scale=2.9,r=B.CAM.lsb3060.lobe,gap=(k===1?s.gap:B.GAP),fx=x+(r+gap)*scale,col=c.fault?'var(--alarm)':c.metal?'var(--ok)':'var(--muted)';
   return wheel(s,k,x,y,scale,'var(--steel)')+'<rect x="'+f(fx)+'" y="'+(y-14)+'" width="62" height="28" rx="4" fill="'+(c.metal?'color-mix(in srgb,var(--ok) 45%,#15191e)':'#15191e')+'" stroke="var(--metal-ink)"/>'+
    line('M'+f(fx+62)+' '+(y-6)+'H270',s.bad.wire&&k===0?'none':'#a0683c',2.4)+(s.bad.wire&&k===0?line('M'+f(fx+62)+' '+(y-6)+'H198M214 '+(y-6)+'H270','#a0683c',2.4)+text(206,y-2,'✕','middle'):'')+line('M'+f(fx+62)+' '+(y+6)+'H270','#4d86e6',2.4)+
    (s.bad.short&&k===1?line('M220 '+(y-6)+'V'+(y+6),'var(--alarm)',4):'')+
    '<rect x="270" y="'+(y-22)+'" width="122" height="44" rx="7" fill="var(--panel)" stroke="'+col+'" stroke-width="1.6"/>'+
    text(331,y-4,c.fault==='off'?'0 мА':ru(c.ma,2)+' мА','middle')+text(331,y+12,c.fault==='off'?'нет питания':c.fault==='break'?'обрыв':c.fault==='short'?'замыкание':c.metal?'металл есть':'металла нет','middle','m')+
    text(4,y+50,k===2?'Датчик 3 · вероятно PST, сверить':'Датчик '+(k+1)+' · «'+c.name+'»','start')+text(262,y-11,'+','middle')+text(262,y+19,'−','middle')+text(392,y+38,'зазор '+ru(c.gap)+' мм','end','m');
  }).join('')+text(200,311,'Номера клемм: по схеме под крышкой вашего блока','middle','m');
 }
 function spdt(s,o){
  return [1,0].map((k,row)=>{
   const c=o.ch[k],y=72+row*142,x=62,scale=2.7,n=1+k*3,R=B.radius(s,k)*scale,X=x+R+7,px=166,col=on=>on?'var(--ok)':'var(--muted)';
   const ny=[y+36,y,y-36],colors=['#4d86e6','var(--ink)','#a0683c'];
   return wheel(s,k,x,y,scale,k?'#e9a912':'#c4261d')+'<circle cx="'+f(X)+'" cy="'+y+'" r="6" fill="var(--steel2)" stroke="var(--metal-ink)"/>'+'<path d="M'+f(X+6)+' '+y+'H'+(px+14)+'" stroke="var(--metal-ink)" stroke-width="2" stroke-dasharray="5 4"/>'+
    '<rect x="'+(px-36)+'" y="'+(y-50)+'" width="90" height="100" rx="7" fill="none" stroke="var(--line)" stroke-dasharray="4 3"/>'+
    [['НЗ',ny[0]],['',ny[1]],['НО',ny[2]]].map(([t,q])=>'<circle cx="'+(px+(t?0:40))+'" cy="'+q+'" r="3.5" fill="var(--ink)"/>'+(t?text(px-9,q+4,t,'end'):'')).join('')+
    line('M'+(px+40)+' '+y+'L'+px+' '+(c.pressed?y-36:y+36),col(true),3)+
    ny.map((q,i)=>{const from=i===1?px+40:px,cut=s.bad.wire&&k===0&&i===2;return cut?line('M'+from+' '+q+'H252M268 '+q+'H300',colors[i],2.4)+text(260,q+4,'✕','middle'):line('M'+from+' '+q+'H300',colors[i],2.4)}).join('')+
    ny.map((q,i)=>term(300,q,n+i)).join('')+
    text(332,y+22,n+'–'+(n+1),'start','m')+text(332,y+37,c.nc?'замкнут':'разомкнут')+text(332,y-32,(n+1)+'–'+(n+2),'start','m')+text(332,y-17,c.no?'замкнут':'разомкнут')+
    text(4,y+62,'«'+c.name+'»');
  }).join('');
 }
 root.switchboxDiagram=(svg,s,o)=>{svg.setAttribute('viewBox',s.id==='by2m11'?'0 0 400 316':'0 -30 400 346');svg.innerHTML=s.id==='by2m11'?spdt(s,o):namur(s,o)};
})(window);
