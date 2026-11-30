// Only immutable, content-hashed CAD kernels used by the clamp page enter this cache.
const cacheName='clampforge-kernel-v1';
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(event.request.method!=='GET'||u.origin!==self.location.origin||!/^\/assets\/replicad_single-[\w-]+\.wasm$/.test(u.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName),hit=await cache.match(event.request);if(hit)return hit;
    const response=await fetch(event.request);
    if(response.ok){
      await cache.put(event.request,response.clone());
      for(const key of await cache.keys())if(key.url!==u.href)await cache.delete(key);
    }
    return response;
  })());
});
