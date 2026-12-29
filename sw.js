/* Offline-first service worker: after one online visit the app opens with no internet.
   Same-origin files are served from cache first and refreshed quietly when online. */
const C='vybe-lite-v24';
const SHELL=['theme-p01.jpg','theme-p02.jpg','theme-p07.jpg','theme-p11.jpg','theme-sm-p01.jpg','theme-sm-p02.jpg','theme-sm-p07.jpg','theme-sm-p11.jpg','theme-sm-storm.jpg','theme-storm.jpg','./','index.html','manifest.json','icon-192.png','icon-512.png','icon-maskable.png',];
const INDEX=new URL('index.html',self.registration.scope).href;
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c=>Promise.all(SHELL.map(u=>fetch(new Request(u,{cache:'reload'})).then(r=>r.ok&&r.status===200?c.put(u==='./'?INDEX:new URL(u,self.registration.scope).href,r):0).catch(()=>{})))));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
function ranged(req,res){
  const m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');if(!m)return res;
  return res.blob().then(b=>{
    const n=b.size;let s=m[1]?+m[1]:0,e=m[2]?+m[2]:n-1;
    if(!m[1]&&m[2]){s=Math.max(0,n-+m[2]);e=n-1}
    e=Math.min(e,n-1);
    return new Response(b.slice(s,e+1),{status:206,headers:{'Content-Type':res.headers.get('Content-Type')||'video/mp4','Content-Range':'bytes '+s+'-'+e+'/'+n,'Content-Length':String(e-s+1),'Accept-Ranges':'bytes'}});
  });
}
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin||u.pathname.endsWith('/sw.js'))return;
  const nav=r.mode==='navigate',key=nav?INDEX:u.origin+u.pathname;
  e.respondWith((async()=>{
    const c=await caches.open(C);
    const hit=await c.match(key);
    const upd=fetch(nav?INDEX:u.href,{cache:'no-cache'}).then(res=>{if(res&&res.status===200)c.put(key,res.clone());return res}).catch(()=>null);
    if(hit){e.waitUntil(upd);return r.headers.get('range')?ranged(r,hit):hit}
    const res=await upd;
    if(res)return r.headers.get('range')?ranged(r,res):res;
    return new Response('offline',{status:503,headers:{'Content-Type':'text/plain'}});
  })());
});
/* send the waiting report as soon as the device is back online, even with the app closed */
const PING='https://audio-auth.adhammadham10102010.workers.dev/ping',KEY='ping-lite';
const box=(mode,fn)=>new Promise((res,rej)=>{const o=indexedDB.open('vybe-stats',1);o.onupgradeneeded=()=>o.result.createObjectStore('s');o.onerror=()=>rej(o.error);
  o.onsuccess=()=>{const db=o.result,tx=db.transaction('s',mode),q=fn(tx.objectStore('s'));tx.oncomplete=()=>{db.close();res(q&&q.result)};tx.onerror=()=>{db.close();rej(tx.error)}}});
async function flush(){
  const body=await box('readonly',s=>s.get(KEY));if(!body)return;
  const r=await fetch(PING,{method:'POST',headers:{'content-type':'application/json'},body});
  if(!r.ok)throw new Error(r.status); /* the browser tries again later */
  if(await box('readonly',s=>s.get(KEY))===body)await box('readwrite',s=>s.delete(KEY));
}
self.addEventListener('sync',e=>{if(e.tag==='vybe-stats')e.waitUntil(flush())});
