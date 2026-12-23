// Notifications are scheduled by an open Callbook page.
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil((async()=>{
   const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true})
   const page=pages.find(p=>p.url.startsWith(self.registration.scope))
   if(page)return page.focus()
   return self.clients.openWindow(self.registration.scope)
 })())
})
