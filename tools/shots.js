// Снимки стенда «Приборы» для проверки глазами:
//   node tools/shots.js CFA out.png solid cut:main cut:valves cell xray explode two [--open=b1,eq] [--q=50] [--az=.3 --el=.2 --zoom=2 --dy=0] [--size=430x560] [--opt=skew] [--mf=t3|g5]
// Кадры склеиваются в одну картинку. Ошибки консоли печатаются.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('='))),[k,out,...views]=args.filter(a=>!a.startsWith('--'));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp'};
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split(/[?#]/)[0]));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
server.listen(0,'127.0.0.1',async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']}),[w,h]=(flags.size||'620x620').split('x').map(Number);
 const page=await browser.newPage({viewport:{width:1300,height:900},serviceWorkers:'block'});
 page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|swiftshader/i.test(m.text()))console.log('консоль:',m.text())});page.on('pageerror',e=>console.log('ОШИБКА:',e.stack||e.message));
 // Доступ к виду для флагов ракурса.
 await page.route('**/core/instruments/ui.js',async q=>{const r=await q.fetch();q.fulfill({response:r,body:(await r.text()).replace('view=makeRose(','view=window.__view=makeRose(')})});await page.goto('http://127.0.0.1:'+server.address().port+(k==='L'?'/units/level/3051l.html':k==='DL'?'/units/level/dp.html':'/units/instruments/index.html#'+k));await page.waitForTimeout(800);
 
 await page.addStyleTag({content:`#stage{position:fixed!important;left:0;top:0;width:${w}px!important;height:${h}px!important;z-index:99;background:#24415f}body>*:not(main),header,#bar{visibility:hidden}#stage,#stage *{visibility:visible}#stage [hidden]{display:none!important}.zoom{display:none!important}`});
 if(flags.q)await page.evaluate(v=>{const d=document.querySelector('#drive');d.value=v;d.dispatchEvent(new Event('input'))},flags.q);
 if(flags.opt)await page.evaluate(v=>{const d=document.querySelector('#opt');d.value=v;d.dispatchEvent(new Event('change'))},flags.opt);
 if(flags.mf)await page.evaluate(v=>{const d=document.querySelector('#mf');d.value=v;d.dispatchEvent(new Event('change'))},flags.mf);
 if(flags.fault)await page.selectOption('#fault',flags.fault,{force:true}).catch(e=>console.log(e.message));
 for(const v of (flags.open||'').split(',').filter(Boolean))await page.evaluate(id=>document.getElementById(id).click(),v);
 const files=[];
 for(const v of views){
  await page.evaluate(v=>{const c=(q)=>document.querySelector(q).click();if(v==='two')return c('#two');c('#three');const [m,id]=v.split(':');c(`[data-mode=${m}]`);if(id)c(`#cuts [data-cut="${id}"]`)},v);
  await page.waitForTimeout(900);
  if(flags.az&&v!=='two')await page.evaluate(f=>window.__view.pose(+f.az,+(f.el||.2),+(f.zoom||1),+(f.dy||0)),flags);
  await page.waitForTimeout(v==='two'?250:600);
  files.push((await page.screenshot({clip:{x:0,y:0,width:w,height:h}})).toString('base64'));
 }
 const n=Math.min(3,views.length);const sheet=await browser.newPage();await sheet.setViewportSize({width:n*w,height:Math.ceil(views.length/n)*(h+22)});
 await sheet.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat('+n+','+w+'px);font:14px sans-serif">'+files.map((f,i)=>'<div style="height:'+(h+22)+'px">'+views[i]+'<br><img src="data:image/png;base64,'+f+'"></div>').join(''));
 await sheet.screenshot({path:out});await browser.close();server.close();console.log(out);
});
