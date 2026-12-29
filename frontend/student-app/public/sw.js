/* global clients */
const cacheName='srgec-offline-v1'
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(['/offline.html','/bus192.png','/bus512.png','/manifest.webmanifest']))
))
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(url.origin!==self.location.origin || event.request.mode!=='navigate' ||
    !/^\/(dashboard|route|tracking|profile|settings|pass|fees|complaints|notifications|offline\.html)?\/?$/.test(url.pathname)) return
  event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')))
})
self.addEventListener('push',event=>{
  const data=event.data.json()
  if(Date.now()>data.until) return
  event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'/bus192.png',data:{path:data.path,bus:data.bus,trip:data.trip}}))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  const data=event.notification.data
  let target='/notifications'
  if(data?.path==='/tracking' || data==='/tracking'){
    target='/tracking?alert=expired'
    if(typeof data.bus==='string' && Number.isSafeInteger(data.trip))
      target='/tracking?'+new URLSearchParams({bus:data.bus,trip:data.trip})
  }
  event.waitUntil(clients.openWindow(target))
})
