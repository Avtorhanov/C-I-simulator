const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=path=>fs.readFileSync(require.resolve('../core/lab/'+path),'utf8');
const {valve}=require('../core/lab/routes.js'),CISim=require('../core/sim-core.js');
const window={};
vm.runInNewContext(read('castings.js'),{window});
const models=window.CICastings;
function section(key){
 const [n,m,data]=models[key],raw=Buffer.from(data,'base64');
 const idx=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);
 const triangles=[];
 for(let j=3*n+m;j<idx.length;j+=3){
  const [a,b,c]=Array.from(idx.slice(j,j+3),k=>[idx[3*k]/50,idx[3*k+1]/50]);
  const cross=([x,y],[u,v])=>[v-y,x-u,u*y-x*v];
  triangles.push({xmin:Math.min(a[0],b[0],c[0]),xmax:Math.max(a[0],b[0],c[0]),
    ymin:Math.min(a[1],b[1],c[1]),ymax:Math.max(a[1],b[1],c[1]),
    lines:[cross(a,b),cross(b,c),cross(c,a)]});
 }
 return (x,y)=>triangles.some(t=>{
  if(x<t.xmin||x>t.xmax||y<t.ymin||y>t.ymax)return false;
  const ds=t.lines.map(([a,b,c])=>a*x+b*y+c);
  return ds.every(d=>d>1e-5)||ds.every(d=>d< -1e-5);
 });
}
function* points(poly,steps=32){
 for(let i=1;i<poly.length;i++){
  const a=poly[i-1],b=poly[i];
  for(let j=0;j<=steps;j++)yield a.map((v,k)=>v+(b[k]-v)*j/steps);
 }
}
test('Every machined part has valid shell triangles and a planar section',()=>{
 for(const [key,[n,m,data]] of Object.entries(models)){
  const arr=Buffer.from(data,'base64'),s=new Int16Array(arr.buffer,arr.byteOffset,arr.length/2);
  assert.ok(m%3===0&&s.length>3*n+m&&s.length%3===0,key);
  for(let i=3*n;i<s.length;i++){
   assert.ok(s[i]>=0&&s[i]<n,key);
   if(i>=3*n+m)assert.equal(s[3*s[i]+2],0,key);
  }
 }
});
const routes={
 globe:[[[-127,0],[-84,-24],[-39,-30],[16,-16],[16,9],[75,16],[125,0]],[-49,23]],
 bonnet:[[[8,102],[8,158]],[50,111]],
 butterfly:[[[-51,18],[51,18]],[40,161]],
 ball:[[[-165,4],[165,4]],[155,105]],
 ballCap:[[[-165,4],[-98,4]],[-140,110]],
 diaphragm:[[[160,426],[120,426]],[143,442]],
 rack:[[[-140,-156],[-140,-95]],[-122,-142]],
 yoke:[[[-101,0],[101,0]],[91,46]],
 fr:[[[-37,-16],[-21,-16],[-21,-26],[4,-26],[4,13],[37,13]],[32,0]],
 frCap:[[[-32,46],[0,46]],[-31,57]],
 avb:[[[-51,-8],[-13,-8],[-6,-8],[-6,2],[6,4],[16,9],[33,-8],[51,-8]],[-40,8]],
 bypass:[[[0,115],[0,106],[85,106],[85,11],[120,11]],[6,91]],
 stack:[[[-53,44.5],[-32,44.5]],[-51,52]],
 pilot:[[[28,-36],[11,-36],[11,-30],[4,-30],[4,-21.7],[12,-21.7],[12,-16],[28,-16]],[21,-28]],
 pilotStem:[[[0,-11],[0,2],[7,2]],[-4,9]],
 frBowl:[[[0,-32],[0,-112]],[29,-60]],
 avbCap:[[[0,80],[0,72],[50.3,72],[50.3,60]],[25,77]],
 elbow:[[[0,-13],[0,0],[13,0]],[-5,0]],
 esv:[[[-17,20],[-17,9.5],[-13.5,7],[-1,7],[0,-20]],[-30,14]],
 esvPilot:[[[37,-17],[52.7,-17],[52.7,0],[61,0]],[53,14]],
 esvBox:[[[56,0],[84,0],[84,36]],[80,-23]],
 esvTerm:[[[84,36],[84,57],[121,57]],[69,40]],
 asdRim:[[[85,-33],[108,-33]],[97,20]],
 asdBlock:[[[103,-13],[110,-13],[110,32],[139,32]],[116,16]],
 cdTube:[[[126,51],[126,39]],[145,47]],
 annubarPipe:[[[4,68],[4,51]],[28,61]],
 holderC:[[[8,69],[8,48]],[2,62]],
 holderP:[[[11,36],[11,8]],[16,22]],
 tank:[[[109,-20],[95,-20],[95,197],[107,197]],[103,110]],
 probe:[[[-10,0],[-5.8,0],[-5.8,59]],[-8.5,10]],
 guard:[[[39,-137],[25,-137]],[32,-119]],
};
for(const [key,[path,wall]] of Object.entries(routes))test(key+' · open bore and surrounding metal',()=>{
 const solid=section(key);
 for(const [x,y] of points(path))assert.ok(!solid(x,y),key+' blocked at '+x+', '+y);
 assert.ok(solid(...wall),key+' missing wall');
});
for(const kind of ['plug','disc','ball'])test(kind+' · three path lines across 181 travel settings',()=>{
 const cast=({plug:['globe'],disc:['butterfly'],ball:['ball','ballCap']})[kind].map(section),shell=(x,y)=>cast.some(f=>f(x,y));
 for(let n=0;n<=180;n++)for(let j=0;j<3;j++){
  const u=n/180,theta=u*Math.PI/2;
  const {pts,q,scale}=valve(kind,u,j);
  assert.ok(q>=0&&q<=1&&scale>=0&&scale<=1);
  if(!u)assert.equal(q,0);
  if(u===1)assert.ok(q>.999);
  if(q<=.0001||scale<=.02)continue;
  for(const [x,y,z] of points(pts,17)){
   const msg=[kind,n,j,x,y,z].join(' ');
   if(kind==='plug'){
    assert.ok(!shell(x,y),msg);
    if(Math.abs(x)<33&&Math.abs(y)<12&&y<0)assert.ok(Math.hypot(x,z)<27,msg);
    if(y>0&&Math.hypot(x,z)<34)assert.ok(y<30*u,msg);
   }
   if(kind==='disc'){
    assert.ok(Math.hypot(y,z)<=146,msg);
    const plane=x*Math.cos(theta)-z*Math.sin(theta),edge=x*Math.sin(theta)+z*Math.cos(theta);
    assert.ok(Math.abs(plane)>=10.5||Math.hypot(edge,y)>=145,msg);
    assert.ok(Math.hypot(x,z)>22,msg);
   }
   if(kind==='ball'){
    assert.ok(Math.hypot(y,z)<=76.001,msg);
    if(Math.hypot(x,y,z)<128)assert.ok(Math.hypot(x*Math.cos(theta)+z*Math.sin(theta),y)<=76.001,msg);
   }
  }
 }
});
for(const id of ['komoto-lv','komoto-xzv','ball','fr','asd','sov','booster'])test(id+' · remove all tracers at pause and zero flow',()=>{
 const ctx=vm.createContext({CISim,document:{body:{dataset:{initial:id}}},el:{}});
 vm.runInContext(['model.js','hmi.js','diagram.js'].map(read).join('\n'),ctx);
 const run=src=>vm.runInContext(src+';drawPneumatic(el,id,s);el.innerHTML',ctx);
 assert.match(run("s=initial();s.cmd=m[5];step(.135)"),/data-tracer/);
 assert.doesNotMatch(run("s.paused=true"),/data-tracer|NaN/);
 assert.doesNotMatch(run("s.paused=false;s.cmd=m[4];step(12)"),/data-tracer|NaN/);
});
