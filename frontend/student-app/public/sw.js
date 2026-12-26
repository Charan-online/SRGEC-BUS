/* global clients */
const cacheName='srgec-offline-v1'
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(['/offline.html','/bus192.png','/bus512.png','/manifest.webmanifest']))
))
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(url.origin!==self.location.origin || event.request.mode!=='navigate' ||
    !/^\/(dashboard|route|tracking|profile|settings|notifications|offline\.html)?\/?$/.test(url.pathname)) return
  event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')))
})
self.addEventListener('push',event=>{
  const data=event.data.json()
  if(Date.now()>data.until) return
  event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'/bus192.png',data:data.path}))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  event.waitUntil(clients.openWindow(event.notification.data==='/tracking'?'/tracking':'/notifications'))
})
