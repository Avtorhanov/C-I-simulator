// Версия меняется вместе с набором файлов. Кэш ограничен текущим каталогом приложения.
const scope = new URL(self.registration.scope);
const prefix = 'ci-simulator:' + scope.pathname + ':';
const version = prefix + '0.49.1';
const files = [
  'index.html', 'manifest.webmanifest', 'units/index.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'units/komoto-lv/index.html', 'units/komoto-xzv/index.html', 'units/esd-ball-rp/index.html',
  ...['style.css','three.r170.js','kit.js','pcb.js','flow.js','esd-model.js','esd.js','model.js','diagram.js','view3d.js','ui.js','posdock.js','keys3d.js','wheelhint.js','manual-model.js','manual-diagram.js','manual.js','manual.css','wheelhint.css'].map(x=>'core/komoto/'+x),
  ...['komoto-lv','komoto-xzv','esd-ball-rp','globe-manual'].map(id=>'units/drives/'+id+'/index.html'),
  'units/instruments/index.html', 'units/level/index.html', 'units/level/3051l.html', 'units/level/dp.html', 'units/level/a9.html', 'units/temperature/index.html', 'units/flow/index.html',
  ...['model.js','menu.js','faults.js','scheme.js','razbor.js','bodies.js','parts.js','lessons.js','ui.js','style.css'].map(x=>'core/flow/'+x),
  ...['model.js','faults.js','scheme.js','razbor.js','bodies.js','parts.js','lessons.js','ui.js','style.css'].map(x=>'core/temp/'+x),
  ...['model.js','menu.js','lcd.js','scheme.js','razbor.js','bodies.js','parts.js','lessons.js','ui.js','style.css'].map(x=>'core/a9/'+x),
  ...['model.js','echo.js','tank.js','parts5300.js','bodies.js','parts.js','tek-menu.js','tek-lcd.js','tek-lcd.css','lessons.js','ui.js','style.css'].map(x=>'core/level/'+x), 'core/course.js', 'core/course.css',
  ...['style.css','model.js','cell.js','shell.js','view.js','ui.js','bodies/common.js','bodies/manifold.js','units/manifold.js','units/DL.js','level.js','lessonsDL.js',...['CD','CFA','CFC','CFP'].flatMap(k=>['bodies/'+k+'.js','units/'+k+'.js'])].map(x=>'core/instruments/'+x),
  'units/lab/index.html','core/frame.css','core/frame.js','core/dock.css','core/compact.css','core/compact.js',
  ...['castings.js','routes.js','model.js','diagram.js','hmi.js','panels.js','tutor.js','main.js','lab.css','face.css'].map(x=>'core/lab/'+x),
  'units/communicators/index.html', 'units/communicators/sg004a.html', 'units/communicators/rzu420.html', 'units/communicators/h375.html',
  ...['style.css','model.js','manifold306.js','block306.js','view.js','loop.js','hookup.js','terminals3d.js','loop-app.js','pages5300.js','pages644.js','pagesTmass.js','lessonsTmass.js','pagesA9.js','lessonsA9.js','config.css','config-clone.js','clone-app.js','pages-extra.js','pagesTek.js','lessons644.js','lessons-clone.js','lessons-more.js','lessons.js','ui.js','lab.css','trainer.js','study.js','rzu420.js','rzu420-view.js','h375.js','h375-view.js'].map(x=>'core/communicators/'+x),
  'units/gas/index.html', 'core/fullscreen.js', 'core/inspect.js', 'core/quick.js', 'core/nest.js', 'core/inspect.css', 'core/dismantle.js', 'core/dismantle.css', 'core/instruments/razbor.js', 'core/level/razbor.js',
  ...['model.js','hmi.js','signals.js','lessons.js','oled.js','diagram.js','view.js','poly-model.js','poly-hmi.js','poly-lessons.js','poly-face.js','poly-view.js','panel.js','ui.js','panel.css'].map(x=>'core/gas/'+x),
  'units/switchbox/index.html', ...['model.js','body.js','view.js','diagram.js','ui.js','style.css'].map(x=>'core/switchbox/'+x),
  'units/naryad/index.html', ...['jobs.js','model.js','scene.js','kit-esd.js','fv-model.js','fv-scene.js','kit-fv.js','panel.js','meter.js','ui.js','style.css','devices.css'].map(x=>'core/naryad/'+x),
  'core/theme.css', 'core/actions.css', 'core/actions.js', 'core/ops.js', 'core/book.js', 'core/shell.css', 'core/shell.js', 'core/sim-core.js', 'core/sound.js', 'core/sound-flow.js',
  // Снимки стендов для карточек каталога (tools/thumbs.js)
  ...['naryad','naryad-fv','komoto-lv','komoto-xzv','ball','fr','asd','ts800','samson','maxonic','booster','sov','esd-ball-rp','globe-manual','lsb3060','by2m11','3051CD','3051L','dp-level','3051CFA','3051CFC','3051CFP','tmass','5300','tekflex','adl9','aml9','tt644','atom','advant','dgs','polytron','trex','sg004a','rzu420','h375'].map(x=>'icons/units/'+x+'.webp')
];
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(version);
    await cache.addAll(files.map(file => new Request(new URL(file,scope), {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      if (key === 'cis-0.3.1') {
        const previous = await caches.open(key);
        if (await previous.match(new URL('units/esd-ball-rp/scene.js',scope))) await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope.href)) return;
  const url = new URL(request.url);
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  if (!files.includes(url.pathname.slice(scope.pathname.length))) return;
  event.respondWith((async()=>{
    const cache = await caches.open(version);
    return await cache.match(url,{ignoreSearch:true}) || fetch(request);
  })());
});
