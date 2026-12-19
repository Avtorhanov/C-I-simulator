// Версия меняется вместе с набором файлов. Кэш ограничен текущим каталогом приложения.
const scope = new URL(self.registration.scope);
const prefix = 'ci-simulator:' + scope.pathname + ':';
const version = prefix + '0.5.0';
const files = [
  'index.html', 'manifest.webmanifest', 'units/index.json',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  'units/komoto-lv/index.html','units/komoto-xzv/index.html',
  ...['style.css','three.r170.js','kit.js','model.js','diagram.js','view3d.js','ui.js'].map(x=>'core/komoto/'+x),
  'core/theme.css', 'core/bench.css', 'core/bench.js', 'core/sim-core.js',
  ...['esd-ball-rp', 'ctl-globe-diaph', 'tik-vv'].flatMap(id =>
    ['index.html','scene.js','unit.css'].map(name=>'units/'+id+'/'+name)),
  'units/esd-ball-rp/sim.js','units/esd-ball-rp/details.js','units/tik-vv/sim.js'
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
