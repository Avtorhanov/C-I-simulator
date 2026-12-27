// Демонстрационный ролик, 15 с: node tools/film/render.js out.mp4 [--size=1920x1080] [--fps=30] [--jobs=4] [--at=2.5,6 — только кадры, PNG рядом]
// Нужны Playwright с Chromium, ffmpeg, python3 с numpy. Кадры и звук складываются в папку <out>.parts.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'../..'),args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('='))),out=path.resolve(args.find(a=>!a.startsWith('--'))||'film.mp4');
const [w,h]=(flags.size||'1920x1080').split('x').map(Number),fps=+flags.fps||30,jobs=+flags.jobs||4,dir=out+'.parts';fs.mkdirSync(dir,{recursive:true});
// Сцена берёт сборку и разборку стенда напрямую, без его экрана. Сам код стендов не меняется.
const patch={'core/komoto/view3d.js':['if(job)return {T,','let dirty=false;if(job||window.FILM)return {T,','reach=1,dirty=true,','reach=1,','inner.set(mat,m);','inner.set(mat,m);(window.CUTOF??=new Map()).set(m,mat);','const inscription=group(base);','const inscription=group(base);inscription.name="Таблички";'],'core/dismantle.js':['const me={','const me={film(p){plan=p;ord=order(p.steps);wrapAll();return {time,gone,by,tell}},']};
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split(/[?#]/)[0])),k=path.relative(root,f);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});if(!patch[k])return fs.createReadStream(f).pipe(r);
 let s=fs.readFileSync(f,'utf8');for(let i=0;i<patch[k].length;i+=2){const [a,b]=patch[k].slice(i);if(!s.includes(a))console.log('Не найдено место для сцены в '+k);s=s.replace(a,()=>b)}r.end(s)});
server.listen(0,'127.0.0.1',async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']});
 const open=async()=>{const p=await browser.newPage({viewport:{width:w,height:h},serviceWorkers:'block'});p.setDefaultTimeout(0);
  p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|swiftshader|willReadFrequently/i.test(m.text()))console.log('консоль:',m.text().slice(0,900))});p.on('pageerror',e=>console.log('ОШИБКА:',e.stack||e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}/tools/film/page.html?w=${w}&h=${h}&fps=${fps}&ss=${flags.ss||1}`);await p.waitForFunction('window.ready',null,{timeout:60000});return p};
 const shoot=async(p,i,name)=>fs.writeFileSync(name,Buffer.from((await p.evaluate(i=>film.frame(i),i)).split(',')[1],'base64'));
 try{
  if(flags.at){const p=await open();for(const t of flags.at.split(',').map(Number)){const a=Date.now();await shoot(p,Math.round(t*fps),path.join(dir,'at-'+t.toFixed(2).padStart(5,'0')+'.jpg'));console.log(t,((Date.now()-a)/1000).toFixed(1)+' с')}return}
  {const p=await open();fs.writeFileSync(path.join(dir,'track.json'),JSON.stringify(await p.evaluate(()=>film.track())));await p.close()}
  const n=15*fps,todo=[];for(let i=0;i<n;i++)if(!fs.existsSync(path.join(dir,String(i).padStart(4,'0')+'.jpg')))todo.push(i);
  // Каждая страница берёт кадры по порядку: модель идёт только вперёд.
  let done=0;await Promise.all(Array.from({length:jobs},async()=>{const p=await open();for(let i;(i=todo.shift())!==undefined;){await shoot(p,i,path.join(dir,String(i).padStart(4,'0')+'.jpg'));if(++done%30===0)console.log(done+' кадров')}await p.close()}));
  execFileSync('python3',['-B',path.join(__dirname,'sound.py'),path.join(dir,'track.json'),path.join(dir,'sound.wav'),path.join(dir,'music.wav')],{stdio:'inherit'});
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(dir,'%04d.jpg'),'-i',path.join(dir,'sound.wav'),'-c:v','libx264','-preset','slow','-crf',flags.crf||'17','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k','-movflags','+faststart','-t','15',out],{stdio:'inherit'});
  console.log(out,(fs.statSync(out).size/1048576).toFixed(1)+' МБ');
 }finally{await browser.close();server.close()}
});
