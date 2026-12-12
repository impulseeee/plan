const version='sg-2c5aae028d', assets=["./apple-touch-icon.png","./assets/index-Bsj1cqee.css","./assets/index-Cb1SbID_.js","./icon-192.png","./icon-512.png","./index.html","./manifest.webmanifest","./meadow-wide.webp","./meadow.webp"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(version).then(c=>c.addAll(assets)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('sg-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch', e => {
  const url=new URL(e.request.url)
  if (e.request.method!=='GET'||url.origin!==self.location.origin) return
  const path=url.pathname===new URL('./',self.location.href).pathname?'./index.html':assets.find(item=>new URL(item,self.location).pathname===url.pathname)
  if (!path) return
  e.respondWith(caches.open(version).then(cache=>cache.match(path)).then(hit=>hit||fetch(e.request)))
})
self.addEventListener('notificationclick', e=>{
  e.notification.close()
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(pages=>pages[0]?pages[0].focus():self.clients.openWindow('./')))
})
