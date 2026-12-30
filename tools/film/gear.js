/* Профили шестерни и рейки привода для ролика, мм. Чистая геометрия: проверка зазора — node tools/film/gear.js */
(root=>{
const R=60,Z=18,M=2*R/Z,A=20*Math.PI/180,PITCH=Math.PI*M,PLAY=.35,AT=176,TOP=M,DEEP=1.25*M;
const inv=a=>Math.tan(a)-a,rb=R*Math.cos(A);
// Половина угла зуба на радиусе r: эвольвента от основной окружности, ниже — радиальный участок.
const half=r=>Math.PI/(2*Z)-PLAY/2/R+inv(A)-inv(Math.acos(Math.min(1,rb/Math.max(r,rb))));
/** Контур шестерни (x, z), зуб 0 смотрит на +z. */
function gear(){const l=[],n=9,r0=R-DEEP,r1=R+TOP,at=(r,a)=>l.push([r*Math.sin(a),r*Math.cos(a)]);
 for(let i=0;i<Z;i++){const c=i*2*Math.PI/Z,rs=Array.from({length:n+1},(_,j)=>r0+(r1-r0)*j/n);for(const r of rs)at(r,c-half(r));at(r1,c);for(const r of rs.reverse())at(r,c+half(r));at(r0,c+Math.PI/Z)}
 return l}
/** Контур рейки (x от поршня, z от оси вала): впадина напротив зуба при закрытом кране. */
function rack(from=0,to=300,back=93){const l=[[to,back],[from,back],[from,R+DEEP]],w=y=>PITCH/4-PLAY/4+Math.tan(A)*(y-R);// w — половина зуба на глубине y
 for(let i=Math.ceil((from+8-AT)/PITCH-.5);;i++){const c=AT+(i+.5)*PITCH;if(c+w(R+DEEP)>to-1)break;l.push([c-w(R+DEEP),R+DEEP],[c-w(R-TOP),R-TOP],[c+w(R-TOP),R-TOP],[c+w(R+DEEP),R+DEEP])}
 l.push([to,R+DEEP]);return l}
const api={gear,rack,R,Z,PITCH,AT};
if(typeof module==='undefined'){root.FilmGear=api;return}
module.exports=api;
if(require.main!==module)return;
// Взаимное внедрение по всему ходу: точки одного контура не должны лежать внутри другого.
const inside=(p,l)=>{let k=false;for(let i=0,j=l.length-1;i<l.length;j=i++){const [a,b]=l[i],[c,d]=l[j];if((b>p[1])!==(d>p[1])&&p[0]<(c-a)*(p[1]-b)/(d-b)+a)k=!k}return k};
const dist=(p,l)=>{let m=1e9;for(let i=0,j=l.length-1;i<l.length;j=i++){const [a,b]=l[i],[c,d]=l[j],u=Math.max(0,Math.min(1,((p[0]-a)*(c-a)+(p[1]-b)*(d-b))/((c-a)**2+(d-b)**2||1)));m=Math.min(m,Math.hypot(p[0]-a-u*(c-a),p[1]-b-u*(d-b)))}return m};
const dense=l=>l.flatMap((p,i)=>{const q=l[(i+1)%l.length];return Array.from({length:6},(_,j)=>[p[0]+(q[0]-p[0])*j/6,p[1]+(q[1]-p[1])*j/6])});
const G=dense(gear()),K=dense(rack());let deep=0,gap=1e9;
for(let s=0;s<=170;s+=.5){const a=-s/R,c=Math.cos(a),n=Math.sin(a),g=gear().map(([x,z])=>[x*c+z*n,z*c-x*n]),gd=G.map(([x,z])=>[x*c+z*n,z*c-x*n]),k=rack().map(([x,z])=>[x-AT-s,z]),kd=K.map(([x,z])=>[x-AT-s,z]);let m=1e9;
 for(const p of gd)if(p[1]>40){const d=dist(p,k);if(inside(p,k))deep=Math.max(deep,d);m=Math.min(m,d)}
 for(const p of kd)if(p[1]<69){const d=dist(p,g);if(inside(p,g))deep=Math.max(deep,d);m=Math.min(m,d)}
 if(s<94)gap=Math.min(gap,1e9,m),api.worst=Math.max(api.worst||0,m)}
console.log('Шаг '+PITCH.toFixed(3)+' мм. Внедрение зубьев по ходу 0…170 мм: '+deep.toFixed(3)+' мм. Зазор в зацеплении: '+gap.toFixed(3)+'…'+api.worst.toFixed(3)+' мм');
process.exitCode=deep>.05?1:0;
})(globalThis);
