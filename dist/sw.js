const version='more-gun-opening-v1';
const files=["/180.png", "/192.png", "/512.png", "/assets/intro-escape-strip.png", "/assets/intro-rage-strip.png", "/assets/roach-topdown.png", "/assets/scene-a-bath.png", "/assets/scene-b-panic.png", "/assets/scene-b-rage.png", "/index.html", "/manifest.webmanifest", "/opening.js", "/style.css"];
self.addEventListener('install',e=>e.waitUntil(
  caches.open(version).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'}))))
));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys()) {
    if(key.startsWith('more-gun-opening-') && key!==version) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const url=new URL(e.request.url);
  if(url.origin!==self.location.origin || e.request.method!=='GET') return;
  const path=url.pathname==='/'?'/index.html':url.pathname;
  if(files.includes(path)) e.respondWith(caches.open(version).then(async cache=>
    (await cache.match(path)) || fetch(e.request)
  ));
});
