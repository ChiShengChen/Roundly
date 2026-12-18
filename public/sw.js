// A connection is required for live meetings. Never cache a room or an invite.
const CACHE='roundly-pixels-v2';
const sprites=['/favicon.svg','/desk.png','/night.png',...Array.from({length:7},(_,i)=>'/seat'+i+'.png')];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(sprites)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(Promise.all([caches.delete('roundly-pixels-v1'),self.clients.claim()])));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==self.location.origin)return;
  if(sprites.includes(u.pathname))e.respondWith(caches.match(r).then(x=>x||fetch(r)));
  else if(r.mode==='navigate')e.respondWith(fetch(r).catch(()=>new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:18vh 10%;background:#111119;color:white;font:18px system-ui"><h1>Roundly</h1><p>網路已中斷。重新連線後就能回到會議。</p><a style="color:#c6acff" href="">重新連線</a></body></html>',{headers:{'Content-Type':'text/html;charset=utf-8'}})));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close()
  e.waitUntil(self.clients.matchAll({type:'window'}).then(w=>w[0]?.focus()))
})
