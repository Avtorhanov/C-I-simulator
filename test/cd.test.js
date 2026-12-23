const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const R=require('../core/instruments/model');
const load=(...files)=>{const w={};const box=vm.createContext({window:w,Rose:R,atob});for(const f of files)vm.runInContext(fs.readFileSync(path.join(__dirname,'../core/instruments',f),'utf8'),box);return w};
const {CD}=load('units/CD.js').RoseUnits,bodies=load('bodies/CD.js').RoseBodies.CD;
const c={h:'#fa0',l:'#08f',cam:['#fa0','#08f'],feed:['#fa0','#08f'],f:'#0fc',d:'#456',b:'#123',ink:'#fff',bg:'#000',muted:'#888',dash:0,num:(x,n=2)=>x.toFixed(n),fmt:x=>(x/1000).toFixed(2).replace('.',','),
 text:(x,y,t,k,z=14)=>`<text x="${x}" y="${y}" font-size="${z}">${t}</text>`,path:(d,k,w=3,f='none')=>`<path d="${d}" stroke="${k}" stroke-width="${w}" fill="${f}"/>`};
const states=[...Array(32).keys()].flatMap(n=>['ok','hp','lp','equal','swap','open'].map(f=>[n,f]));
const state=(n,f)=>{const s=R.init('CD');[['block',0],['block',1],['vent',0],['vent',1],['equal']].forEach(([t,i],b)=>{if(n>>b&1)R.valve(s,t,i)});if(f!=='ok')R.fault(s,f);return s};

test('CD · схема: все состояния вентилей и отказов',()=>{
 for(const [n,f] of states){
  const s=state(n,f),r=R.step(s,.5),svg=CD.scheme(c,s,r);
  A.doesNotMatch(svg,/NaN|undefined|null/,n+f);
  for(const v of ['b0','b1','v0','v1','eq'])A.equal(svg.split(`data-valve="${v}"`).length,2,v);
  A.equal(svg.split('пробка').length-1,+(f==='hp'||f==='lp'));
  for(const m of svg.matchAll(/font-size="([\d.]+)"/g))A.ok(+m[1]>=11);
  A.doesNotMatch(CD.facts(s,r),/NaN|undefined/);
 }
});
test('CD · схема: состояние вентиля видно, перепутанные трубки перекрещены',()=>{
 const draw=(n,f='ok')=>{const s=state(n,f);return CD.scheme(c,s,R.read(s))},word=(svg,v)=>svg.split(`data-valve="${v}"`)[1].match(/открыт|закрыт/)[0];
 ['b0','b1','v0','v1','eq'].forEach((v,i)=>{const was=word(draw(0),v),now=word(draw(1<<i),v);A.notEqual(was,now,v);A.equal(was,i<2?'открыт':'закрыт')});
 const lines=svg=>svg.match(/data-part="lines">(.*?)<\/g>/)[1];
 A.match(lines(draw(0)),/M146 [^"]*L104 /);A.match(lines(draw(0,'swap')),/M254 [^"]*L104 /);
});
test('CD · пояснения, разрезы и тела',()=>{
 const n=CD.notes(R.init('CD'));
 for(const k of ['membrane','electrode','oil','isolator','process','vent','equal','block','electronics','primary','lines']){
  const [name,text,refs]=n[k];A.ok(name&&text.length>40&&refs.length,k);
  for(const [label,url] of refs)A.ok(label&&(!url||/^https:\/\/www\.emerson\.com\//.test(url)),k);
 }
 A.equal(new Set(CD.cuts.map(v=>v.id)).size,CD.cuts.length);A.equal(new Set(CD.cuts.map(v=>v.name)).size,CD.cuts.length);
 A.ok(!CD.cuts[0].n);for(const v of CD.cuts){A.ok(v.name.length<=14,v.name);A.ok(n[v.note],v.id);for(const x of [v.n,v.at,v.n2,v.at2].filter(Boolean))A.ok(x.length===3&&x.every(Number.isFinite))}
 for(const k of ['block','procH','procL','chamH','chamL','vented','tube','line','tubeX','lineX','pipe','tap','case','mesh','grid'])A.ok(bodies[k]?.[1]>0,k);
});
// Среда — замкнутые тела. Точка внутри, если луч пересекает поверхность нечётное число раз.
function solid(key){
 const [n,m,blob]=bodies[key],raw=Uint8Array.from(Buffer.from(blob,'base64')).buffer,p=new Int16Array(raw,0,n*3),q=new Uint16Array(raw.slice(n*6),0,m),D=[.5773,.5311,.6202];
 const v=i=>[p[3*i]/50,p[3*i+1]/50,p[3*i+2]/50],sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const T=[];for(let i=0;i<m;i+=3){const a=v(q[i]),e=sub(v(q[i+1]),a),f=sub(v(q[i+2]),a),h=cross(D,f),det=dot(e,h);if(Math.abs(det)>1e-9)T.push([a,e,f,h,det])}
 return o=>{let k=0;for(const [a,e,f,h,det] of T){const s=sub(o,a),u=dot(s,h)/det;if(u<0||u>1)continue;const g=cross(s,e),w=dot(D,g)/det;if(w<0||u+w>1)continue;if(dot(f,g)/det>0)k++}return k%2===1};
}
test('CD · каналы: вход до седла, камера после, HP и LP не сообщаются',()=>{
 const S=Object.fromEntries(['block','procH','procL','chamH','chamL','vented'].map(k=>[k,solid(k)]));
 const iso=(d,k)=>[d*(66-.6264*k),10,22.25-.7795*k];
 const at=(p,want)=>{for(const k in S)A.equal(S[k](p),k===want,k+' '+p)};
 for(const [d,s] of [[-1,'H'],[1,'L']]){
  at([d*29.5,1.3,-1.4],'proc'+s);at(iso(d,37),'proc'+s);        // порт и подход к седлу отсечки
  at(iso(d,31),'cham'+s);at(iso(d,12),'cham'+s);                // полость за седлом
  at([d*27.3,12.6,.2],'cham'+s);at([d*57,10.2,.3],'cham'+s);    // к разделителю и к дренажу
 }
 at([8.2,10.1,3],'chamH');at([8.3,10.2,9],'chamL');at([18,10.1,7.6],'chamL'); // седло уравнительного на z = 6,5
 at([64,10.2,.3],'vented');at([66.2,0,.3],'vented');
 at([0.2,3,-20],'block');at([60.3,2,-3],'block');
});
