/*
 * Движение среды для всех 3D-стендов.
 *   MachineKit.stream()  — поток частиц по линиям тока. Метка проходит путь по времени, а не по длине:
 *     там, где сечение уже, скорость выше, штрих длиннее и светлее, а частицы идут реже (неразрывность).
 *     За сужением добавляется вихревое отклонение.
 *   MachineKit.pool()    — заполнение полости средой в плоскости разреза: до затвора полость под давлением,
 *     за затвором наполняется по мере открытия.
 *   MachineKit.route()   — трасса трубки или кабеля: прямые и дуги одного радиуса
 *   MachineKit.follow()  — плавное следование рукоятки за заданием
 * Скорость и вид условные: по ним нельзя судить о расходе.
 */
(()=>{
 const T=THREE,drop=new T.IcosahedronGeometry(1,1),axis=new T.Vector3(0,0,1);
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const paint=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
 // Ломаная со скруглёнными поворотами. Скругление лежит внутри угла и не выходит за прямые участки.
 function soften(pts,R){
  const out=[pts[0].concat(0).slice(0,3)];
  for(let i=1;i<pts.length;i++){
   const b=pts[i],c=pts[i+1],a=pts[i-1],B=[b[0],b[1],b[2]||0];
   if(!c){out.push(B);break}
   const A=[a[0],a[1],a[2]||0],D=[c[0],c[1],c[2]||0],l=Math.hypot(...A.map((v,k)=>v-B[k])),m=Math.hypot(...D.map((v,k)=>v-B[k]));
   if(l<1e-6||m<1e-6)continue;
   const d=Math.min(R,l*.46,m*.46),p=A.map((v,k)=>B[k]+(v-B[k])*d/l),q=D.map((v,k)=>B[k]+(v-B[k])*d/m);
   for(let j=0;j<=4;j++){const t=j/4;out.push(p.map((v,k)=>(1-t)*(1-t)*v+2*t*(1-t)*B[k]+t*t*q[k]))}
  }
  return out;
 }
 function stream(parent,{lanes=5,per=26,r=1.5,len=8,color=0x5dffda,fast=0xeafffb,round=8,seed=1,material=paint}={}){
  const n=lanes*per,im=new T.InstancedMesh(drop,material,n);im.frustumCulled=false;im.visible=false;im.userData.flow=true;parent.add(im);
  const slow=new T.Color(color),quick=new T.Color(fast),k=new T.Color();for(let i=0;i<n;i++)im.setColorAt(i,slow);
  let s=seed*2654435761>>>0;const rnd=()=>(s=(s*1664525+1013904223)>>>0)/4294967296;
  const bits=Array.from({length:n},(_,i)=>({o:(Math.floor(i/lanes)+rnd()*.9)/per,size:.65+.6*rnd(),a:rnd()*6.28,b:rnd()*6.28,w:.7+rnd()*.7}));
  const o=new T.Object3D(),v=new T.Vector3(),tracks=[];let phase=0,clock=0,cached;
  function prepare(path,speed){
   for(let l=0;l<lanes;l++){
    const pts=soften(path(l,lanes),round),D=[0],Tm=[0],V=[];
    for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),u=speed?speed((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2):1;
     V[i]=u;D[i]=D[i-1]+d;Tm[i]=Tm[i-1]+d/u;
    }
    tracks[l]={pts,D,Tm,V};
   }
  }
  // q — относительный расход со знаком. key задаёт, когда линии тока нужно пересчитать.
  return {mesh:im,update(dt,q,path,{scale=1,speed=null,swirl=null,key=null}={}){
   im.visible=Number.isFinite(q)&&Math.abs(q)>.0001&&scale>.02;
   if(!im.visible)return;
   if(key===null||key!==cached){prepare(path,speed);cached=key}
   phase=(phase+Math.sign(q)*dt*(.13+.45*Math.sqrt(Math.min(1,Math.abs(q))))+1)%1;clock+=dt;
   for(let i=0;i<n;i++){
    const {pts,D,Tm,V}=tracks[i%lanes],p=bits[i],end=Tm.length-1,at=(phase+p.o)%1,t=at*Tm[end];
    let lo=1,hi=end;while(lo<hi){const m=lo+hi>>1;Tm[m]<t?lo=m+1:hi=m}
    const a=pts[lo-1],b=pts[lo],f=(t-Tm[lo-1])/Math.max(1e-9,Tm[lo]-Tm[lo-1]),u=V[lo]||1;
    v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    o.position.set(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f);
    if(swirl){const w=swirl(o.position.x,o.position.y,o.position.z);if(w){const c=clock*7*p.w;o.position.y+=w*Math.sin(c+p.a);o.position.z+=w*.6*Math.sin(c*1.27+p.b);v.y+=.35*w/12*Math.cos(c+p.a);v.normalize()}}
    o.quaternion.setFromUnitVectors(axis,v);
    const edge=clamp(Math.min(at,1-at)*28),th=r*scale*p.size*edge;
    // На коротком участке штрих укорачивается, чтобы не выйти за поворот канала.
    const room=round>4?Math.max(th,D[end]*.5):Math.max(th,Math.min(D[end]*.12,len*u));
    o.scale.set(th,th,Math.max(th,Math.min(len*p.size*clamp(u,.6,2.6)*edge,room)));
    o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,k.lerpColors(slow,quick,clamp((u-1)/2.2)));
   }
   im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true;
  }};
 }
 // inside(x,y) и up(x,y) — выражения GLSL в мм: принадлежность полости и сторона до затвора (1/0).
 function pool(parent,{w,h,inside,up,color=0x128fae,z=-.4}){
  const u={t:{value:0},q:{value:0},c:{value:new T.Color(color)},side:{value:new T.Vector2(1,0)}};
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
   vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 p;uniform float t,q;uniform vec3 c;uniform vec2 side;
    float h(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 a){vec2 i=floor(a),f=fract(a);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
    void main(){float x=p.x,y=p.y;if(!(${inside}))discard;
     float s=(${up})?side.x:side.y;
     float streak=n(vec2(x/46.-t*1.9,y/5.5))*.6+n(vec2(x/19.-t*3.1,y/3.+7.))*.4;
     float still=n(vec2(x/60.+t*.08,y/60.));
     float k=mix(still,streak,min(1.,q*1.6));
     vec3 col=mix(c*.72,c*1.35+vec3(.08,.12,.12),smoothstep(.35,.85,k));
     gl_FragColor=vec4(col,s*(.40+.22*k));
     #include <colorspace_fragment>
    }`});
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);mesh.position.z=z;mesh.visible=false;mesh.renderOrder=1;parent.add(mesh);
  mesh.userData.section=cut=>{mesh.visible=cut};
  let filled=0;
  return {mesh,update(dt,q){filled+=((q>.001?.35+.65*Math.min(1,q*2):.05)-filled)*(1-Math.exp(-dt*3));u.t.value+=dt*(.25+Math.sqrt(q))*(q>.0005);u.q.value=q;u.side.value.set(1,filled)}};
 }
 // Трасса трубки: ломаная с дугами радиуса R вместо углов. Радиус не больше половины соседнего участка,
 // у крайних участков остаётся прямой хвост под гайку. Точка и касательная берутся точно по длине.
 function route(pts,R){
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,k)=>a.map((v,i)=>v+b[i]*k),len=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const n=pts.length-1,L=[],D=[];for(let i=0;i<n;i++){const v=sub(pts[i+1],pts[i]);L.push(len(v));D.push(v.map(x=>x/len(v)))}
  const room=i=>i===0||i===n-1?L[i]*.85:L[i]/2,segs=[];let from=pts[0],length=0;
  const push=s=>{s.at=length;length+=s.len;segs.push(s)};
  for(let i=1;i<=n;i++){
   const turn=i<n?Math.acos(clamp(dot(D[i-1],D[i]),-1,1)):0;
   if(turn<1e-4){if(i===n){const v=sub(pts[n],from);if(len(v)>1e-6)push({from,d:D[n-1],len:len(v)})}continue}
   const cut=Math.min(R*Math.tan(turn/2),room(i-1),room(i)),r=cut/Math.tan(turn/2),a=add(pts[i],D[i-1],-cut),b=add(pts[i],D[i],cut);
   const v=sub(a,from);if(len(v)>1e-6)push({from,d:D[i-1],len:len(v)});
   const side=add(D[i],D[i-1],-dot(D[i],D[i-1])),nrm=side.map(x=>x/len(side));
   push({c:add(a,nrm,r),nrm,d:D[i-1],r,turn,len:r*turn});from=b;
  }
  function at(s){
   s=clamp(s,0,length);let g=segs[0];for(const q of segs)if(q.at<=s+1e-9)g=q;const t=Math.min(s-g.at,g.len);
   if(!g.r)return [add(g.from,g.d,t),g.d];
   const w=t/g.r;return [g.c.map((c,k)=>c+g.r*(g.d[k]*Math.sin(w)-g.nrm[k]*Math.cos(w))),g.d.map((d,k)=>d*Math.cos(w)+g.nrm[k]*Math.sin(w))];
  }
  // Сечения сетки: концы прямых и дуга с шагом около 9°.
  const stations=[0];for(const g of segs){const k=g.r?Math.max(2,Math.ceil(g.turn/.16)):1;for(let i=1;i<=k;i++)stations.push(g.at+g.len*i/k)}
  // Кривая для TubeGeometry и меток воздуха: u — доля длины либо доля номера сечения.
  function follow(marks){
   const c=new T.Curve(),s=u=>marks?marks[Math.round(u*(marks.length-1))]:u*length;
   c.getPoint=c.getPointAt=(u,o=new T.Vector3())=>o.set(...at(s(u))[0]);c.getTangent=c.getTangentAt=(u,o=new T.Vector3())=>o.set(...at(s(u))[1]);
   c.getLength=()=>length;return c;
  }
  return {length,segs,at,stations,follow};
 }
 // Плавное следование: значение догоняет цель с постоянной времени tau, скорость не выше cap в секунду.
 function follow({tau=.1,cap=Infinity}={}){
  let v=null,old=0;const calm=matchMedia('(prefers-reduced-motion:reduce)');
  const go=want=>{
   const now=performance.now(),dt=Math.min(.1,(now-old)/1000);old=now;
   if(v===null||calm.matches){v=want;go.active=false;return v}
   v+=clamp((want-v)*(1-Math.exp(-dt/tau)),-cap*dt,cap*dt);
   if(Math.abs(want-v)<1e-3)v=want;go.active=v!==want;return v;
  };
  go.active=false;return go;
 }
 Object.assign(MachineKit,{stream,pool,route,follow});
})();
