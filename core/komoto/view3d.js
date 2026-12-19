/*
 * Photo references IMG_2471…2475, 2478, 2479. In millimetres under a 0.001 root.
 * The 30 mm scale is legible. Envelope dimensions below are illustrative.
 * LV: pipe OD 100, casing Ø350, flange Ø178, stem Ø16. XZV: bore 300,
 * cylinder Ø216, return housing Ø144. No inferred DN or factory option code.
 * Assembly: steel spools, machined flanges, bolts, seat, plug/disc, shaft,
 * bonnet, yoke, coupling, piston, springs, blue cases, tubing, gauges, indicator.
 * The view consumes model.js only. No timing or secondary position integrator.
 */
window.makeKomoto3D = function(canvas) {
  const T=THREE,{GEO:G,MAT:M,studioEnvironment,section}=MachineKit;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.localClippingEnabled=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.96;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.015,18);
  scene.environment=studioEnvironment(renderer,'night');
  const key=new T.DirectionalLight(0xfff7ee,2.1);
  key.position.set(3,5,4);scene.add(key);
  const rim=new T.DirectionalLight(0xcfe8ff,1.6);
  rim.position.set(-4,3,-4);scene.add(rim);
  const pi=Math.PI;
  const metal=M.steel({roughness:.52}),dark=M.steelDark({roughness:.83}),
    cast=M.aluminium({roughness:.78,color:[.48,.54,.60]}),blue=M.paint({color:0x0756ba,roughness:.82,clearcoat:.32}),
    ink=M.plastic({color:0x192a3b}),brass=M.brass(),seal=M.rubber(),
    bright=M.stainless({roughness:.46}), gold=M.paint({color:0xffae21}),
    signal=M.paint({color:0x00a28a}),white=M.enamel();
  const inner=new Map();
  function noCut(mat){
    if(!inner.has(mat)){
      const m=mat.clone();m.clippingPlanes=null;m.side=T.FrontSide;
      inner.set(mat,m);
    }
    return inner.get(mat);
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function mesh(parent,g,m,x=0,y=0,z=0,axis='y',shell=false){
    const a=new T.Mesh(g,shell?m:noCut(m));a.position.set(x,y,z);
    if(axis==='x')a.rotation.z=-pi/2;
    if(axis==='z')a.rotation.x=pi/2;
    parent.add(a);return a;
  }
  const cylinder=(p,m,r,h,x,y,z,axis='y',hole=0,shell=false)=>mesh(p,G.disc(r,h,Math.min(2,h*.14),48,hole),m,x,y,z,axis,shell);
  const block=(p,m,w,h,d,x,y,z,b=3,shell=false)=>mesh(p,G.rbox(w,h,d,b,2),m,x,y,z,'y',shell);
  const hose=(p,m,r,pts)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),36,r,10),m);
  function bolts(p,r,n,size,h,x,y,axis='y',phase=pi/8){
    const g=group(p,x,y);
    if(axis==='x')g.rotation.z=-pi/2;
    for(let i=0;i<n;i++){
      const a=i*2*pi/n+phase;
      mesh(g,new T.CylinderGeometry(size,size,h,6),metal,Math.sin(a)*r,0,Math.cos(a)*r,'y',true);
    }
  }
  function plate(p,label,w,h,x,y,z,light=true){
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle=light?'#dce4e9':'#11253a';ctx.fillRect(0,0,512,128);
    ctx.fillStyle=light?'#122940':'#90ffe6';ctx.font='bold 76px monospace';ctx.textAlign='center';ctx.fillText(label,256,91,478);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const t=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    t.position.set(x,y,z);p.add(t);return t;
  }
  function gauge(p,x,y,z,r){
    cylinder(p,bright,r,16,x,y,z,'z');
    cylinder(p,white,r*.87,2,x,y,z+8,'z');
    const dial=group(p,x,y,z+10);
    for(let i=-5;i<=5;i++){
      const g=group(dial);g.rotation.z=i*.46;
      block(g,ink,1.1,r*.14,1,0,r*.73,0,.2);
    }
    const needle=group(dial,0,0,1.2);
    block(needle,ink,1.7,r*.85,1.5,0,r*.24,0,.5);
    cylinder(needle,brass,2.4,2,0,0,1,'z');
    return needle;
  }
  const assets=[];
  function build(rot){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),detail=group(root);
    const cover=group(head), extern=group(detail), L=rot?465:314, R=rot?150:41;
    const flange=rot?76:153,F=rot?215:89;
    for(const sign of [-1,1]){
      const spool=group(base);
      if(sign<0)spool.rotation.y=pi;
      cylinder(spool,cast,R+9,L-flange, (L+flange)/2,0,0,'x',R,true);
      cylinder(spool,metal,R+14,18,L-9,0,0,'x',R,true);
      for(const x of [flange-13,flange+13])cylinder(spool,cast,F,24,x,0,0,'x',R,true);
      cylinder(spool,seal,F-12,2,flange,0,0,'x',R,true);
      for(const x of [flange-31,flange+31])bolts(spool,F-15,rot?12:8,rot?12:9,13,x,0,'x',pi/(rot?12:8));
      if(rot)bolts(spool,F-15,12,8,105,0,0,'x',pi/12);
      else cylinder(spool,cast,52,68,95,0,0,'x',R,true);
    }
    let move;
    if(!rot){
      mesh(base,G.lathe([[34,-81],[58,-74],[86,-47],[94,-20],[94,20],[83,48],[58,69],[54,92],[38,92],[38,59],[68,36],[78,6],[67,-37],[37,-60],[0,-60],[0,-81]],64),cast,0,0,0,'y',true);
      cylinder(base,brass,50,12,0,-6,0,'y',27,true);
      for(const k of [-1,1])block(base,cast,18,55,72,k*46,k===1?-31:23,0,3,true);
      for(const y of [86,105])cylinder(base,metal,75,18,0,y,0,'y',16,true);
      bolts(base,62,8,8,12,0,120);
      cylinder(base,cast,43,56,0,135,0,'y',12,true);
      cylinder(drive,blue,90,16,0,168,0,'y',15,true);
      for(const k of [-1,1]){
        block(drive,blue,22,194,54,86*k,264,0,7);
        block(drive,blue,36,26,52,81*k,184,0,6);
      }
      cylinder(drive,blue,104,22,0,363,0,'y',20,true);
      const stem=group(base);
      cylinder(stem,bright,8,440,0,236,0);
      mesh(stem,G.lathe([[0,-16],[20,-16],[23,-7],[28,0],[34,0],[34,10],[23,21],[8,24],[0,24]]),bright);
      block(stem,metal,53,33,36,0,244,0);
      for(const k of [-1,1])cylinder(stem,dark,6,9,15*k,244,20,'z');
      block(stem,gold,61,6,10,-53,244,23);
      block(drive,white,23,61,3,-88,259,28);
      for(let j=0;j<=6;j++)block(drive,ink,j%2?7:14,1.3,1,-89,244+j*5,30,.3);
      mesh(head,G.lathe([[12,371],[105,371],[128,377],[140,389],[145,405],[145,473],[137,473],[137,407],[124,388],[12,382]]),blue,0,0,0,'y',true);
      mesh(cover,G.lathe([[138,488],[145,488],[145,547],[141,561],[130,571],[110,576],[0,576],[0,567],[107,567],[126,562],[137,545]]),blue,0,0,0,'y',true);
      for(const y of [474,487])cylinder(y===474?head:cover,blue,175,10,0,y,0,'y',136,true);
      cylinder(head,seal,174,3,0,480.5,0,'y',134,true);
      for(const y of [464,497])bolts(y===464?head:cover,160,14,8,11,0,y);
      const membrane=group(head);
      cylinder(membrane,seal,135,6,0,454,0);
      cylinder(membrane,cast,118,10,0,462,0);
      const springs=[];
      for(let i=0;i<6;i++)springs.push(mesh(head,G.spring(21,3.8,5,100,100),dark,79*Math.cos(i*pi/3),467,79*Math.sin(i*pi/3)));
      block(cover,metal,79,64,5,0,524,146,2,true);
      const badge=group(cover);
      plate(badge,'KOMOTO',68,16,0,544,149);
      plate(badge,'AO-3607',68,14,0,523,149);
      block(extern,ink,154,89,85,105,258,108,11);
      block(extern,dark,147,84,12,105,258,153,6);
      block(extern,ink,87,36,7,102,267,160);
      plate(extern,'4–20 mA',75,23,102,267,164,false);
      plate(extern,'Power-Genex',81,14,102,236,160);
      block(extern,metal,55,80,20,197,255,124);
      block(extern,cast,225,6,128,136,319,104,2);
      block(extern,metal,16,124,48,96,258,46);
      cylinder(extern,brass,10,43,201,253,123,'x');
      const dial=gauge(extern,201,280,145,20);
      const feedGauge=gauge(extern,201,233,145,20);
      cylinder(extern,metal,19,70,262,243,120);
      cylinder(extern,dark,24,8,262,283,120);
      const supply=gauge(extern,262,243,141,19);
      hose(extern,bright,4,[[260,228,118],[245,197,118],[215,201,118],[202,227,118]]);
      hose(extern,metal,4,[[154,286,90],[179,306,81],[182,355,36],[166,416,10],[137,416,10]]);
      hose(extern,seal,7,[[34,252,117],[3,252,117],[-59,229,109],[-90,190,75],[-90,174,32]]);
      move=(s,o,e)=>{
        badge.visible=extern.visible;
        stem.position.y=30*s.x;
        membrane.position.y=30*s.x;
        for(const a of springs){a.position.y=467+30*s.x;a.scale.y=1-.30*s.x}
        dial.rotation.z=2.3-4.6*s.p/2.5;
        supply.rotation.z=feedGauge.rotation.z=2.3-4.6*o.supply/6;
        drive.position.y=e*37;head.position.y=e*90;cover.position.y=e*115;
        detail.position.x=86*e;detail.position.z=75*e;
      };
    }else{
      cylinder(base,cast,184,104,0,0,0,'x',149,true);
      cylinder(base,dark,155,22,0,0,0,'x',146,true);
      const shaft=group(base);
      cylinder(shaft,bright,145,21,0,0,0,'x');
      cylinder(shaft,metal,22,694,0,171,0);
      cylinder(base,cast,57,104,0,218,0,'y',23,true);
      for(const y of [262,285])cylinder(base,metal,94,22,0,y,0,'y',26,true);
      bolts(base,78,10,11,14,0,303);
      cylinder(drive,metal,45,103,0,346,0,'y',26,true);
      cylinder(drive,cast,112,16,0,390,0,'y',30,true);
      const Y=491;
      block(head,blue,204,182,192,0,Y,0,24,true);
      cylinder(head,blue,107,21,0,410,0,'y',31,true);
      cylinder(head,blue,108,298,-250,Y,0,'x',99,true);
      for(const x of [-399,-110]){
        cylinder(head,blue,124,19,x,Y,0,'x',x===-110?23:0,true);
        bolts(head,115,8,10,14,x+(x===-399?-16:16),Y,'x');
      }
      bolts(head,115,8,5,290,-255,Y,'x');
      cylinder(cover,blue,72,322,263,Y,0,'x',65,true);
      cylinder(cover,blue,78,15,423,Y,0,'x',0,true);
      cylinder(head,blue,83,21,109,Y,0,'x',20,true);
      const slide=group(head);
      cylinder(slide,cast,98,28,-251,Y,0,'x');
      cylinder(slide,seal,99,10,-251,Y,0,'x');
      cylinder(slide,bright,14,462,-20,Y,0,'x');
      cylinder(slide,metal,61,14,210,Y,0,'x');
      const spring=mesh(head,G.spring(43,7,8,200,170),gold,217,Y,0,'x');
      const crank=group(head,0,Y,0);
      cylinder(crank,brass,38,103,0,0,0);
      block(crank,brass,32,28,92,0,0,37);
      block(slide,metal,25,29,60,0,Y,26);
      cylinder(slide,metal,12,53,0,Y,52);
      block(extern,metal,222,10,225,0,587,0);
      block(extern,metal,242,9,224,0,724,7);
      block(extern,metal,224,142,8,0,655,-100);
      block(extern,metal,112,12,86,0,597,0);
      block(extern,blue,147,78,106,0,641,0,12);
      cylinder(extern,bright,41,12,0,685,0);
      const pointer=group(extern,0,696,0);
      block(pointer,gold,66,10,16,0,0,0);
      plate(extern,'2 × SPDT',109,28,0,650,54);
      const zso=block(extern,signal,44,10,5,32,621,54);
      const zsc=block(extern,gold,44,10,5,-32,621,54);
      block(extern,cast,150,80,54,2,530,121,7);
      cylinder(extern,dark,26,82,80,534,130,'x');
      cylinder(extern,metal,26,90,-99,527,133);
      cylinder(extern,brass,12,46,-84,527,133,"x");
      const dial=gauge(extern,-100,542,158,22);
      hose(extern,bright,5,[[-105,555,133],[-164,569,132],[-246,572,130],[-368,570,125],[-371,547,79]]);
      hose(extern,bright,4,[[82,540,146],[134,539,126],[155,512,105],[109,489,85],[91,491,79]]);
      plate(extern,'AO-3811',106,28,2,530,150);
      move=(s,o,e)=>{
        zsc.material=noCut(o.shut?gold:ink);zso.material=noCut(o.open?signal:ink);
        shaft.rotation.y=pointer.rotation.y=o.fraction*pi/2;
        crank.rotation.y=shaft.rotation.y-pi/4;
        slide.position.x=52*(2*s.x-1);
        spring.position.x=217+slide.position.x;spring.scale.y=(199-slide.position.x)/200;
        dial.rotation.z=2.3-4.6*o.supply/6;
        head.position.y=e*98;cover.position.x=e*160;detail.position.y=e*219;
      };
    }
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes)covers.push([a,a.material])});
    const glass=new T.MeshPhysicalMaterial({color:0x5997dd,transparent:true,opacity:.17,roughness:.32,depthWrite:false});
    return {root,move,extern,covers,glass};
  }
  let az,el,zoom,pan,dirty=true,last='',active;
  function home(rot){az=rot?-.48:.51;el=.22;zoom=1;pan=0;dirty=true}
  function scale(v){zoom=Math.max(.65,Math.min(3.8,zoom*v));dirty=true}
  let touches=new Map();
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)};
  canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const a=touches.get(e.pointerId);if(!a)return;
    const b=[...touches.values()].find(x=>x!==a);
    if(b){
      const dist=u=>Math.hypot(u.clientX-b.clientX,u.clientY-b.clientY);
      scale(dist(e)/Math.max(1,dist(a)));
      pan=Math.max(-.42,Math.min(.42,pan+(e.clientY-a.clientY)/canvas.clientHeight/zoom));
    }else if(e.shiftKey){
      pan=Math.max(-.42,Math.min(.42,pan+(e.clientY-a.clientY)/canvas.clientHeight/zoom));
    }else{
      az-=(e.clientX-a.clientX)*.009;
      el=Math.min(1.48,Math.max(-1.48,el+(e.clientY-a.clientY)*.008));
    }
    touches.set(e.pointerId,e);dirty=true;
  };
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-.001*e.deltaY))};
  canvas.ondblclick=()=>home(active);
  function render(s,o,mode,labels,force=false){
    const rot=s.rot,i=+rot;
    if(active!==rot){active=rot;home(rot);assets[i]??=build(rot);assets.forEach((v,j)=>v.root.visible=i===j)}
    const a=assets[i],w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const k=[w,h,mode,labels,o.open,s.x.toFixed(5),s.p.toFixed(3),o.supply].join();
    if(!dirty && k===last && !force)return;
    last=k;dirty=false;
    const dpr=Math.min(window.devicePixelRatio,2,1250/Math.max(w,h));
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))renderer.setSize(Math.floor(w*dpr),Math.floor(h*dpr),false);
    const e=mode==='explode'?1:0,cut=mode==='cut';
    section(cut);
    a.extern.visible=!cut && mode!=='xray';
    for(const [m,original] of a.covers)m.material=mode==='xray'?a.glass:original;
    a.move(s,o,e);
    const center=(rot?.25:.245)+pan+.095*e;
    camera.aspect=w/h;
    const r=Math.max(rot?1.18:.82,(rot?1.18:.82)/camera.aspect)*(1+.25*e)/zoom;
    const dist=r/(2*Math.tan(29*pi/360));
    camera.position.set(dist*Math.cos(el)*Math.sin(az),center+dist*Math.sin(el),dist*Math.cos(el)*Math.cos(az));
    camera.lookAt(0,center,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
    if(labels){
      // Project each attachment again after camera and mechanism motion.
      const mounts=rot ? [[-.26,.49+.098*e,0],[.32+.16*e,.49+.098*e,0],[0,0,0]]
        : [[0,.454+.09*e+.03*s.x,0],a.extern.visible?[.105+.086*e,.26,.16+.075*e]:[0,.25,0],[0,.03*s.x+.01,0]];
      const nodes=canvas.parentElement.querySelectorAll('#marks span');
      const screen=canvas.getBoundingClientRect();
      const bounds=Array.from(nodes,m=>m.getBoundingClientRect());
      mounts.forEach((v,j)=>{
        const pt=new T.Vector3(...v).project(camera);
        const box=bounds[j],tag=nodes[j],line=tag.nextElementSibling;
        tag.style.visibility=line.style.visibility=Math.max(Math.abs(pt.x),Math.abs(pt.y))>1?'hidden':'visible';
        const x=box.x-screen.x+box.width/2,y=box.y-screen.y+box.height/2;
        const dx=(pt.x+1)*w/2-x,dy=(1-pt.y)*h/2-y;
        Object.assign(line.style,{left:x+'px',top:y+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
      });
    }
    return renderer.info.render;
  }
  function view(a,b,z,p=0){az=a;el=b;zoom=z;pan=p;dirty=true}
  function orbit(k){view(az+(k==='ArrowLeft'?-.13:k==='ArrowRight'?.13:0),Math.max(-1.48,Math.min(1.48,el+(k==='ArrowDown'?-.1:k==='ArrowUp'?.1:0))),zoom,pan)}
  return {render,home,scale,view,orbit};
};
