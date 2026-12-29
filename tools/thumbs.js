// Снимки стендов для карточек каталога: node tools/thumbs.js [id,id] → icons/units/<id>.webp
// Нужен Playwright с Chromium. Перезапускать после изменения внешнего вида стенда.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),out=path.join(root,'icons/units'),only=process.argv[2]?.split(',');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer((q,r)=>{
 const file=path.join(root,decodeURIComponent(q.url.split('?')[0]));
 if(!file.startsWith(root)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(r);
});
const panels=['ts800','samson','maxonic'];
const target=u=>panels.includes(u.id)?'#hmi .case':u.id==='asd'?'#hmi .case':u.id==='trex'?'#trex':['level','temperature','flow'].includes(u.kind)?'#view':['sg004a','rzu420','h375'].includes(u.id)?'#face':'#stage';
server.listen(0,'127.0.0.1',async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 // Баннеры «Наряда»: прибор снят со стенда того же комплекса, но с другой стороны.
 const jobs={naryad:['units/drives/esd-ball-rp/index.html',{az:-.62,el:.26}],'naryad-fv':['units/drives/globe-manual/index.html',{az:-.5,el:.24}]};
 const units=JSON.parse(fs.readFileSync(path.join(root,'units/index.json'))).filter(u=>!jobs[u.id]);
 const list=[...units,...Object.entries(jobs).map(([id,[path,view]])=>({id,path,view}))].filter(u=>only?only.includes(u.id):true);
 async function worker(){
  for(let u;u=list.shift();){
   const page=await browser.newPage({viewport:{width:430,height:932},deviceScaleFactor:2,serviceWorkers:'block'});
   await page.goto('http://127.0.0.1:'+server.address().port+'/'+u.path);await page.waitForTimeout(700);
   if(u.id==='asd')await page.evaluate(()=>document.querySelector('[data-v="hmi"]').click());
   // Прибор во весь экран, без раздела под ним.
   await page.evaluate(()=>window.CIFrame?.open(''));
   await page.addStyleTag({content:'html,body,main,.fScene,.layout,#scene,#studio,#stage,#rig,#plate{background:transparent!important;border-color:transparent!important}#stage:before,#pad,#expand,#full,.zoom,#zoom,.fRight,.fRead,.fLevel,.fBad,#wide,.viewBar,.partsBtn{display:none!important}#minimal,#view~*{visibility:hidden!important}'});
   await page.waitForTimeout(1500);
   if(u.view){await page.evaluate(v=>{const r=MachineKit.viewer.rig;r.set({...r.get(),...v})},u.view);await page.waitForTimeout(900)}
   const png=await page.locator(target(u)).screenshot({omitBackground:true});
   // Обрезаем прозрачные поля и вписываем в карточку 480 × 400.
   const webp=await page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode();
    const c=new OffscreenCanvas(img.width,img.height),x=c.getContext('2d');x.drawImage(img,0,0);
    const d=x.getImageData(0,0,c.width,c.height).data;let l=c.width,t=c.height,r=0,b=0;
    for(let i=0;i<d.length/4;i++)if(d[i*4+3]>90){const X=i%c.width,Y=i/c.width|0;l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y)}
    const w=r-l+1,h=b-t+1,k=Math.min(480/w,400/h),o=document.createElement('canvas');o.width=480;o.height=400;
    const y=o.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(img,l,t,w,h,(480-w*k)/2,(400-h*k)/2,w*k,h*k);
    return o.toDataURL('image/webp',.82);
   },'data:image/png;base64,'+png.toString('base64'));
   fs.writeFileSync(path.join(out,u.id+'.webp'),Buffer.from(webp.split(',')[1],'base64'));
   console.log(u.id,(fs.statSync(path.join(out,u.id+'.webp')).size/1024).toFixed(1)+' КБ');await page.close();
  }
 }
 await Promise.all([worker(),worker(),worker()]);await browser.close();server.close();
});
