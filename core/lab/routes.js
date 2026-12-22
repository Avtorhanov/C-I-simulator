// Centre lines in millimetres, traced from inlet to outlet in the local section.
// Ball overlap is measured along the bisector of pipe and bore at the surface.
(function(root){
 'use strict';
 const pi=Math.PI,clamp01=v=>Math.max(0,Math.min(1,v));
 function valve(kind,x,i){
  const phi=(1-x)*pi/2,free=76-128*Math.sin(phi/2),h=30*x;
   const lane=i-1;let pts,q,scale=1;
   if(kind==='ball'){
    q=clamp01(free/76);scale=clamp01(free/10);
    const y=lane*Math.max(0,free)*.58,z=128*Math.sin(phi/2),a=128*Math.cos(phi/2);
    const Y=lane*56,near=Math.max(Math.abs(y),Math.min(56*Math.abs(lane),30*Math.abs(lane)))*Math.sign(lane);
    pts=[[-614,Y,0],[-265,Y,0],[-165,near,z*.55],[-126,y,z],[-a,y,z],[a,y,-z],[126,y,-z],[190,y,-z*.8],[330,near,0],[614,Y,0]];
   }else if(kind==='plug'){
    q=clamp01(h/13.5);scale=clamp01(h/10);const z=-i*5,side=23-i*3;
    const gap=h*(.26+.2*i);
    pts=[[-312,14*lane,z],[-135,14*lane,z],[-78,-25+6*lane,z],[-36,-32+lane*7,z],[side*.48,-32+lane*7,z],[side,-16,z],[side,gap*.42,z],[25,gap,z],[40,gap,z],[55,14+lane*5,z],[84,19+lane*6,z],[130,14*lane,z],[312,14*lane,z]];
   }else{
    // Disk rotates about Y; route around the upstream tip then along its face.
    const th=x*pi/2,L=145*Math.sin(th),Z=145*Math.cos(th);
    const y=lane*22,limit=Math.sqrt(146**2-y*y),tip=Z+10.5*Math.sin(th);
    const z=-(tip+limit)/2;
    q=1-Math.cos(th);scale=clamp01((limit-tip)/14);
    const Y=lane*82;pts=[[-460,Y,-41],[-300,Y,-41],[-227,(y+Y)/2,-57],[-L-37,y,z],[-L+11*Math.cos(th),y,z],[11,y,-Math.max(42,-z*.83)],[20+L*.3,y,-Math.max(42,-z*.67)],[L+32,y,-52],[330,Y,-41],[459,Y,-41]];
   }
  return {q,pts,scale};
 }
 const api={valve};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.CIFlow=api;
})(globalThis);
