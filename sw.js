const C='gambit-v5',F=['.','index.html','app.js?v=5','styles.css?v=5','chess.js','gambits.js','gambits-a.js','gambits-b.js','gambits-c.js','scan.js','openings.js','manifest.webmanifest','icon.svg','icon-maskable.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(resp=>{const copy=resp.clone();caches.open(C).then(c=>c.put(e.request,copy));return resp;}))));
