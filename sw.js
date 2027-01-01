// Pagina sempre aggiornata quando c'è rete; immagini, voce e librerie tenute sul telefono.
const V='ts-1',BASE=['./','rete.js','lib/mqtt.min.js','lib/qrcode.js','img/tavolo.webp','img/cartone.webp','img/gettone.webp','img/panariello.webp','img/carte.webp','img/dorso.webp','img/fagiolo.webp','img/fiche.webp','font/serif.woff2','font/sans-400.woff2','font/sans-600.woff2','font/sans-700.woff2','voce.mp3','zitto.mp3'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ts-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||r.headers.has('range'))return;
 const page=r.mode==='navigate',key=page?'./':r;
 if(page||u.pathname.endsWith('.js'))e.respondWith(fetch(r).then(x=>{if(x.ok){const y=x.clone();e.waitUntil(caches.open(V).then(c=>c.put(key,y)))}return x}).catch(()=>caches.match(key)));
 else e.respondWith(caches.match(key).then(x=>x||fetch(r)))});
